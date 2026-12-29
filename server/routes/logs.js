/**
 * 操作日志查询接口
 * GET /api/logs 分页列表（关键词/模块/日期筛选）
 */
const express = require('express');
const { query, queryOne } = require('../config/db');
const { success, pageData, asyncHandler, getPager } = require('../utils/response');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

router.get('/', requirePermission('log:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', module: moduleName = '', startDate = '', endDate = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    const like = `%${keyword.trim()}%`;
    where.push('(username LIKE ? OR real_name LIKE ? OR action LIKE ? OR url LIKE ?)');
    params.push(like, like, like, like);
  }
  if (moduleName) {
    where.push('module = ?');
    params.push(moduleName);
  }
  if (startDate) {
    where.push('created_at >= ?');
    params.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    where.push('created_at <= ?');
    params.push(`${endDate} 23:59:59`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM sys_operation_log ${whereSql}`, params);
  const list = await query(
    `SELECT * FROM sys_operation_log ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

module.exports = router;