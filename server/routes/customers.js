/**
 * 客户管理接口
 * GET    /api/customers      分页列表（关键词/等级筛选）
 * GET    /api/customers/:id  客户详情
 * POST   /api/customers      新增
 * PUT    /api/customers/:id  编辑
 * DELETE /api/customers/:id  删除
 */
const express = require('express');
const { query, queryOne, execute } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分页查询 */
router.get('/', requirePermission('customer:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', level = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    where.push('(name LIKE ? OR contact LIKE ? OR phone LIKE ?)');
    const like = `%${keyword.trim()}%`;
    params.push(like, like, like);
  }
  if (level) {
    where.push('level = ?');
    params.push(level);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM crm_customer ${whereSql}`, params);
  const list = await query(
    `SELECT * FROM crm_customer ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 客户详情（附带最近订单，便于详情页展示） */
router.get('/:id', requirePermission('customer:view'), asyncHandler(async (req, res) => {
  const customer = await queryOne('SELECT * FROM crm_customer WHERE id = ?', [req.params.id]);
  if (!customer) throw new ApiError('客户不存在', 404);

  const orders = await query(
    `SELECT id, order_no, total_amount, status, created_at
       FROM sales_order WHERE customer_id = ? ORDER BY id DESC LIMIT 5`,
    [req.params.id]
  );
  return success(res, { ...customer, recentOrders: orders });
}));

/** 新增客户 */
router.post('/', requirePermission('customer:add'), asyncHandler(async (req, res) => {
  const { name, contact = '', phone = '', address = '', level = 'B', source = '', remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name'], ApiError);
  if (!['A', 'B', 'C'].includes(level)) throw new ApiError('客户等级只能是 A/B/C');

  const result = await execute(
    `INSERT INTO crm_customer (name, contact, phone, address, level, source, remark)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name.trim(), contact, phone, address, level, source, remark]
  );
  return success(res, { id: result.insertId }, '客户新增成功');
}));

/** 编辑客户 */
router.put('/:id', requirePermission('customer:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, contact = '', phone = '', address = '', level = 'B', source = '', remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name'], ApiError);
  if (!['A', 'B', 'C'].includes(level)) throw new ApiError('客户等级只能是 A/B/C');

  const exists = await queryOne('SELECT id FROM crm_customer WHERE id = ?', [id]);
  if (!exists) throw new ApiError('客户不存在', 404);

  await execute(
    `UPDATE crm_customer SET name = ?, contact = ?, phone = ?, address = ?, level = ?, source = ?, remark = ?
      WHERE id = ?`,
    [name.trim(), contact, phone, address, level, source, remark, id]
  );
  return success(res, null, '客户修改成功');
}));

/** 删除客户（存在订单时禁止删除，保证历史单据可追溯） */
router.delete('/:id', requirePermission('customer:delete'), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const orderCount = await queryOne('SELECT COUNT(*) AS total FROM sales_order WHERE customer_id = ?', [id]);
  if (orderCount.total > 0) throw new ApiError('该客户存在销售订单，不能删除');

  const outCount = await queryOne('SELECT COUNT(*) AS total FROM stock_out_order WHERE customer_id = ?', [id]);
  if (outCount.total > 0) throw new ApiError('该客户存在出库单，不能删除');

  const result = await execute('DELETE FROM crm_customer WHERE id = ?', [id]);
  if (!result.affectedRows) throw new ApiError('客户不存在', 404);
  return success(res, null, '客户已删除');
}));

module.exports = router;