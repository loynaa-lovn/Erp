/**
 * 小微企业简易 ERP 管理系统 - Express 后端入口
 * 技术栈：Node.js + Express + MySQL(mysql2) + JWT
 * 启动：npm start（默认 http://127.0.0.1:3000）
 */
const express = require('express');
const cors = require('cors');
const config = require('./config');
const { pool } = require('./config/db');
const apiRouter = require('./routes');
const operationLog = require('./middleware/operationLog');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

// 跨域：H5 前端、小程序开发工具、FastAPI 服务均可访问
app.use(cors());
// 请求体解析
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// 全局操作日志（只记录写操作）
app.use(operationLog);

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ code: 0, message: 'ok', data: { service: 'erp-server', time: new Date().toISOString() } });
});

// 业务接口
app.use('/api', apiRouter);

// 404 与全局异常处理
app.use(notFound);
app.use(errorHandler);

// 启动前先检测数据库连接，便于快速定位配置问题
async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('✅ MySQL 连接成功：', `${config.db.host}:${config.db.port}/${config.db.database}`);
  } catch (err) {
    console.error('❌ MySQL 连接失败，请检查 server/.env 配置：', err.message);
    process.exit(1);
  }

  app.listen(config.port, () => {
    console.log(`✅ ERP 后端服务已启动：http://127.0.0.1:${config.port}`);
    console.log(`   健康检查：http://127.0.0.1:${config.port}/api/health`);
  });
}

start();

module.exports = app;