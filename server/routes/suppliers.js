/**
 * 供应商管理接口（加分项）
 * GET    /api/suppliers      分页列表（关键词筛选）
 * POST   /api/suppliers      新增
 * PUT    /api/suppliers/:id  编辑
 * DELETE /api/suppliers/:id  删除
 */
const express = require('express');
const { query, queryOne, execute } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分页查询 */
router.get('/', requirePermission('supplier:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    where.push('(name LIKE ? OR contact LIKE ? OR phone LIKE ? OR main_products LIKE ?)');
    const like = `%${keyword.trim()}%`;
    params.push(like, like, like, like);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM scm_supplier ${whereSql}`, params);
  const list = await query(
    `SELECT * FROM scm_supplier ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 新增供应商 */
router.post('/', requirePermission('supplier:add'), asyncHandler(async (req, res) => {
  const { name, contact = '', phone = '', address = '', main_products = '', remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name'], ApiError);

  const result = await execute(
    `INSERT INTO scm_supplier (name, contact, phone, address, main_products, remark)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [name.trim(), contact, phone, address, main_products, remark]
  );
  return success(res, { id: result.insertId }, '供应商新增成功');
}));

/** 编辑供应商 */
router.put('/:id', requirePermission('supplier:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, contact = '', phone = '', address = '', main_products = '', remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name'], ApiError);
  const exists = await queryOne('SELECT id FROM scm_supplier WHERE id = ?', [id]);
  if (!exists) throw new ApiError('供应商不存在', 404);

  await execute(
    `UPDATE scm_supplier SET name = ?, contact = ?, phone = ?, address = ?, main_products = ?, remark = ?
      WHERE id = ?`,
    [name.trim(), contact, phone, address, main_products, remark, id]
  );
  return success(res, null, '供应商修改成功');
}));

/** 删除供应商（存在入库单时禁止删除） */
router.delete('/:id', requirePermission('supplier:delete'), asyncHandler(async (req, res) => {
  const inCount = await queryOne('SELECT COUNT(*) AS total FROM stock_in_order WHERE supplier_id = ?', [req.params.id]);
  if (inCount.total > 0) throw new ApiError('该供应商存在入库单，不能删除');

  const result = await execute('DELETE FROM scm_supplier WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError('供应商不存在', 404);
  return success(res, null, '供应商已删除');
}));

module.exports = router;