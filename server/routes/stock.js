/**
 * 库存查询接口
 * GET /api/stock/flows    库存流水（可按商品、类型、日期筛选）
 * GET /api/stock/warning  库存预警商品列表
 */
const express = require('express');
const { query, queryOne } = require('../config/db');
const { success, pageData, asyncHandler, getPager } = require('../utils/response');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 库存流水分页查询 */
router.get('/flows', requirePermission('stock:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', productId = '', flowType = '', startDate = '', endDate = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    const like = `%${keyword.trim()}%`;
    where.push('(p.name LIKE ? OR f.biz_no LIKE ? OR f.remark LIKE ?)');
    params.push(like, like, like);
  }
  if (productId) {
    where.push('f.product_id = ?');
    params.push(productId);
  }
  if (flowType) {
    where.push('f.flow_type = ?');
    params.push(flowType);
  }
  if (startDate) {
    where.push('f.created_at >= ?');
    params.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    where.push('f.created_at <= ?');
    params.push(`${endDate} 23:59:59`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total FROM stock_flow f JOIN goods_product p ON f.product_id = p.id ${whereSql}`,
    params
  );
  const list = await query(
    `SELECT f.*, p.name AS product_name, p.spec, p.unit, u.real_name AS operator_name
       FROM stock_flow f
       JOIN goods_product p ON f.product_id = p.id
       LEFT JOIN sys_user u ON f.operator_id = u.id
       ${whereSql}
      ORDER BY f.id DESC
      LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 库存预警列表：库存 <= 预警阈值 */
router.get('/warning', requirePermission('stock:view'), asyncHandler(async (req, res) => {
  const list = await query(
    `SELECT p.*, c.name AS category_name
       FROM goods_product p JOIN goods_category c ON p.category_id = c.id
      WHERE p.stock <= p.warn_stock AND p.status = 1
      ORDER BY p.stock ASC`
  );
  return success(res, list);
}));

module.exports = router;