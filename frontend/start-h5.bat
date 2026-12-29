@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo  ERP Frontend (uni-app H5)
echo ============================================
if not exist node_modules (
  echo First run, installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed. Please check Node.js and network.
    pause
    exit /b 1
  )
)
echo Starting dev server, browser will open automatically...
call npm run dev:h5
pause
