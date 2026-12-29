/**
 * MySQL 连接池封装
 * 使用 mysql2/promise，直接编写 SQL，便于课程设计讲解
 */
const mysql = require('mysql2/promise');
const config = require('./index');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // 直接返回日期字符串，避免前端处理时区问题
  dateStrings: true,
  charset: 'utf8mb4',
  // 兼容 MySQL 8 默认的 caching_sha2_password 认证方式
  allowPublicKeyRetrieval: true
});

/** 执行查询，返回记录数组 */
async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** 执行查询，返回第一条记录 */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length ? rows[0] : null;
}

/** 执行写操作，返回 result（含 insertId / affectedRows） */
async function execute(sql, params = []) {
  const [result] = await pool.query(sql, params);
  return result;
}

/**
 * 事务封装：回调内的所有操作要么全部成功，要么全部回滚
 * 用法：await transaction(async (conn) => { await conn.query(...) })
 */
async function transaction(handler) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await handler(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, queryOne, execute, transaction };