/**
 * 全局配置：统一从 .env 读取，避免把账号密码写死在代码里
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

module.exports = {
  port: Number(process.env.PORT) || 3000,
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'erp_system'
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'erp_system_jwt_secret',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  },
  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000'
};