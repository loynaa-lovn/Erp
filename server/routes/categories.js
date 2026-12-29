/**
 * 商品分类接口
 * GET    /api/categories       分类列表（含商品数量）
 * POST   /api/categories       新增分类
 * PUT    /api/categories/:id   编辑分类
 * DELETE /api/categories/:id   删除分类
 */
const express = require('express');
const { query, queryOne, execute } = require('../config/db');
const { success, ApiError, asyncHandler } = require('../utils/response');
const { requireFields } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分类列表 */
router.get('/', asyncHandler(async (req, res) => {
  const list = await query(
    `SELECT c.*, (SELECT COUNT(*) FROM goods_product p WHERE p.category_id = c.id) AS product_count
       FROM goods_category c ORDER BY c.id ASC`
  );
  return success(res, list);
}));

/** 新增分类 */
router.post('/', requirePermission('category:manage'), asyncHandler(async (req, res) => {
  const { name, remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name'], ApiError);
  const exists = await queryOne('SELECT id FROM goods_category WHERE name = ?', [name.trim()]);
  if (exists) throw new ApiError('分类名称已存在');

  const result = await execute('INSERT INTO goods_category (name, remark) VALUES (?, ?)', [name.trim(), remark]);
  return success(res, { id: result.insertId }, '分类新增成功');
}));

/** 编辑分类 */
router.put('/:id', requirePermission('category:manage'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name'], ApiError);

  const exists = await queryOne('SELECT id FROM goods_category WHERE name = ? AND id <> ?', [name.trim(), id]);
  if (exists) throw new ApiError('分类名称已存在');

  const result = await execute('UPDATE goods_category SET name = ?, remark = ? WHERE id = ?', [name.trim(), remark, id]);
  if (!result.affectedRows) throw new ApiError('分类不存在', 404);
  return success(res, null, '分类修改成功');
}));

/** 删除分类（分类下有商品时禁止删除） */
router.delete('/:id', requirePermission('category:manage'), asyncHandler(async (req, res) => {
  const productCount = await queryOne('SELECT COUNT(*) AS total FROM goods_product WHERE category_id = ?', [req.params.id]);
  if (productCount.total > 0) throw new ApiError('该分类下存在商品，不能删除');

  const result = await execute('DELETE FROM goods_category WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError('分类不存在', 404);
  return success(res, null, '分类已删除');
}));

module.exports = router;