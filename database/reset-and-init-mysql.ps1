# ============================================================
# Reset MySQL root password to 123456 and initialize ERP database
# Run this file from an elevated (Administrator) PowerShell window.
# The script will:
#   1. stop the MySQL Windows service
#   2. start a temporary mysqld with --init-file to reset root password
#   3. shut the temporary instance down
#   4. restart the MySQL service
#   5. import schema.sql and seed.sql
# Existing databases are NOT deleted.
# ============================================================
$ErrorActionPreference = 'Stop'

$mysqlHome = 'D:\MySQL\mysql-8.0.23-winx64'
$iniFile   = Join-Path $mysqlHome 'mysql.ini'
$mysqld    = Join-Path $mysqlHome 'bin\mysqld.exe'
$mysql     = Join-Path $mysqlHome 'bin\mysql.exe'
$mysqladmin= Join-Path $mysqlHome 'bin\mysqladmin.exe'
$logFile   = Join-Path $PSScriptRoot 'mysql-setup.log'
$schema    = Join-Path $PSScriptRoot 'schema.sql'
$seed      = Join-Path $PSScriptRoot 'seed.sql'

# MySQL 在 Windows 下无法正确处理含中文的 --init-file 路径，
# 因此把临时文件统一放到纯英文目录。
$workDir   = 'C:\Windows\Temp\erp_setup'
$initFile  = Join-Path $workDir 'reset-root.sql'
$tempSchema= Join-Path $workDir 'schema.sql'
$tempSeed  = Join-Path $workDir 'seed.sql'
$tempOut   = Join-Path $workDir 'mysqld.out.log'
$tempErr   = Join-Path $workDir 'mysqld.err.log'

function Write-Log($message) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $message"
    Write-Host $line
    Add-Content -Path $logFile -Value $line -Encoding UTF8
}

function Wait-ServiceState($name, $state, $timeoutSeconds = 60) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        $svc = Get-Service -Name $name -ErrorAction SilentlyContinue
        if ($svc -and $svc.Status -eq $state) { return $true }
        Start-Sleep -Milliseconds 800
    }
    return $false
}

function Test-MysqlReady($tries = 40) {
    for ($i = 0; $i -lt $tries; $i++) {
        & $mysql -uroot -p123456 --protocol=tcp --connect-timeout=2 -e "SELECT 1;" 2>$null | Out-Null
        if ($LASTEXITCODE -eq 0) { return $true }
        Start-Sleep -Milliseconds 800
    }
    return $false
}

$tempProcess = $null
try {
    Write-Log '=== ERP MySQL setup started ==='

    if (-not (Test-Path $mysqld)) { throw "mysqld.exe not found: $mysqld" }
    if (-not (Test-Path $schema)) { throw "schema.sql not found: $schema" }
    if (-not (Test-Path $seed))   { throw "seed.sql not found: $seed" }

    # 准备纯英文路径下的初始化文件
    New-Item -ItemType Directory -Force -Path $workDir | Out-Null
    Copy-Item $schema $tempSchema -Force
    Copy-Item $seed   $tempSeed   -Force
    Set-Content -Path $initFile `
        -Value "ALTER USER 'root'@'localhost' IDENTIFIED WITH mysql_native_password BY '123456';`r`nFLUSH PRIVILEGES;" `
        -Encoding ASCII

    Write-Log 'Stopping MySQL service...'
    Stop-Service -Name 'MySQL' -Force
    if (-not (Wait-ServiceState 'MySQL' 'Stopped')) { throw 'MySQL service did not stop in time.' }
    Write-Log 'MySQL service stopped.'

    # 使用 --init-file 重置密码；--skip-grant-tables 在 MySQL 8 会同时关闭 TCP 监听，不可用
    $started = $false
    for ($attempt = 1; $attempt -le 3; $attempt++) {
        Write-Log "Starting temporary MySQL instance (attempt $attempt)..."
        Remove-Item $tempOut, $tempErr -Force -ErrorAction SilentlyContinue
        $tempProcess = Start-Process -FilePath $mysqld `
            -ArgumentList @("--defaults-file=$iniFile", "--init-file=$initFile", '--console') `
            -RedirectStandardOutput $tempOut -RedirectStandardError $tempErr `
            -WindowStyle Hidden -PassThru
        Start-Sleep -Seconds 3

        if (Test-MysqlReady 20) {
            $started = $true
            break
        }

        Write-Log 'Temporary instance did not become ready, retrying...'
        if ($tempProcess -and -not $tempProcess.HasExited) {
            Stop-Process -Id $tempProcess.Id -Force -ErrorAction SilentlyContinue
        }
        $tempProcess = $null
        if (Test-Path $tempErr) {
            Get-Content $tempErr -Tail 8 -ErrorAction SilentlyContinue | ForEach-Object { Write-Log "  $_" }
        }
        Start-Sleep -Seconds 3
    }
    if (-not $started) { throw 'Temporary MySQL instance did not start after 3 attempts.' }
    Write-Log 'Temporary instance is ready. Root password has been reset to 123456.'

    Write-Log 'Shutting down temporary MySQL instance...'
    & $mysqladmin -uroot -p123456 --protocol=tcp shutdown 2>$null | Out-Null
    Start-Sleep -Seconds 2
    if ($tempProcess -and -not $tempProcess.HasExited) {
        Stop-Process -Id $tempProcess.Id -Force -ErrorAction SilentlyContinue
    }
    $tempProcess = $null
    Write-Log 'Temporary instance stopped.'

    Write-Log 'Starting MySQL service...'
    Start-Service -Name 'MySQL'
    if (-not (Wait-ServiceState 'MySQL' 'Running')) { throw 'MySQL service did not start in time.' }
    Start-Sleep -Seconds 2
    Write-Log 'MySQL service is running.'

    $schemaPath = $tempSchema -replace '\\', '/'
    $seedPath   = $tempSeed   -replace '\\', '/'

    Write-Log 'Importing database/schema.sql ...'
    & $mysql -uroot -p123456 --default-character-set=utf8mb4 -e "source $schemaPath" 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'schema.sql import failed.' }
    Write-Log 'schema.sql imported.'

    Write-Log 'Importing database/seed.sql ...'
    & $mysql -uroot -p123456 --default-character-set=utf8mb4 -e "source $seedPath" 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'seed.sql import failed.' }
    Write-Log 'seed.sql imported.'

    Write-Log 'Verifying data...'
    $result = & $mysql -uroot -p123456 -N -e "SELECT CONCAT('users=', COUNT(*)) FROM erp_system.sys_user;" 2>$null
    Write-Log "Verification result: $result"

    Write-Log '=== SUCCESS: root password is 123456, erp_system is ready ==='
} catch {
    Write-Log ("ERROR: " + $_.Exception.Message)
    if ($tempProcess -and -not $tempProcess.HasExited) {
        Stop-Process -Id $tempProcess.Id -Force -ErrorAction SilentlyContinue
    }
    $svc = Get-Service -Name 'MySQL' -ErrorAction SilentlyContinue
    if ($svc -and $svc.Status -ne 'Running') {
        try { Start-Service -Name 'MySQL'; Write-Log 'MySQL service restarted after error.' } catch { Write-Log 'Failed to restart MySQL service.' }
    }
} finally {
    Write-Host ''
    Write-Host 'Log file:' $logFile
    Read-Host 'Press Enter to close this window'
}