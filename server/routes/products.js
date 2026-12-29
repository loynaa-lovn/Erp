/**
 * 商品 & 库存接口
 * GET    /api/products               分页列表（关键词/分类/状态/低库存筛选）
 * GET    /api/products/:id           商品详情
 * POST   /api/products               新增商品
 * PUT    /api/products/:id           编辑商品
 * DELETE /api/products/:id           删除商品
 * POST   /api/products/:id/adjust-stock  库存调整（生成库存流水）
 */
const express = require('express');
const { query, queryOne, execute, transaction } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields, isNonNegativeNumber } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分页查询商品 */
router.get('/', requirePermission('product:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', categoryId = '', status = '', lowStock = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    where.push('(p.name LIKE ? OR p.spec LIKE ?)');
    const like = `%${keyword.trim()}%`;
    params.push(like, like);
  }
  if (categoryId) {
    where.push('p.category_id = ?');
    params.push(categoryId);
  }
  if (status !== '') {
    where.push('p.status = ?');
    params.push(status);
  }
  if (lowStock === '1') {
    where.push('p.stock <= p.warn_stock');
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM goods_product p ${whereSql}`, params);
  const list = await query(
    `SELECT p.*, c.name AS category_name,
            CASE WHEN p.stock <= p.warn_stock THEN 1 ELSE 0 END AS is_low_stock
       FROM goods_product p JOIN goods_category c ON p.category_id = c.id
       ${whereSql}
      ORDER BY p.id DESC
      LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 商品详情 */
router.get('/:id', requirePermission('product:view'), asyncHandler(async (req, res) => {
  const product = await queryOne(
    `SELECT p.*, c.name AS category_name,
            CASE WHEN p.stock <= p.warn_stock THEN 1 ELSE 0 END AS is_low_stock
       FROM goods_product p JOIN goods_category c ON p.category_id = c.id
      WHERE p.id = ?`,
    [req.params.id]
  );
  if (!product) throw new ApiError('商品不存在', 404);

  const flows = await query(
    `SELECT * FROM stock_flow WHERE product_id = ? ORDER BY id DESC LIMIT 10`,
    [req.params.id]
  );
  return success(res, { ...product, recentFlows: flows });
}));

/** 新增商品 */
router.post('/', requirePermission('product:add'), asyncHandler(async (req, res) => {
  const {
    name, category_id, spec = '', unit = '件',
    purchase_price = 0, sale_price = 0, stock = 0, warn_stock = 10, status = 1, remark = ''
  } = req.body || {};
  requireFields(req.body || {}, ['name', 'category_id'], ApiError);
  if (!isNonNegativeNumber(purchase_price) || !isNonNegativeNumber(sale_price)) {
    throw new ApiError('采购单价和销售单价必须为非负数字');
  }
  if (!Number.isInteger(Number(stock)) || Number(stock) < 0) throw new ApiError('库存数量必须为非负整数');

  const category = await queryOne('SELECT id FROM goods_category WHERE id = ?', [category_id]);
  if (!category) throw new ApiError('商品分类不存在');

  const result = await execute(
    `INSERT INTO goods_product
     (name, category_id, spec, unit, purchase_price, sale_price, stock, warn_stock, status, remark)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [name.trim(), category_id, spec, unit, purchase_price, sale_price, Number(stock), Number(warn_stock) || 0, status === 0 ? 0 : 1, remark]
  );
  return success(res, { id: result.insertId }, '商品新增成功');
}));

/** 编辑商品 */
router.put('/:id', requirePermission('product:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const {
    name, category_id, spec = '', unit = '件',
    purchase_price = 0, sale_price = 0, stock = 0, warn_stock = 10, status = 1, remark = ''
  } = req.body || {};
  requireFields(req.body || {}, ['name', 'category_id'], ApiError);
  if (!isNonNegativeNumber(purchase_price) || !isNonNegativeNumber(sale_price)) {
    throw new ApiError('采购单价和销售单价必须为非负数字');
  }
  if (!Number.isInteger(Number(stock)) || Number(stock) < 0) throw new ApiError('库存数量必须为非负整数');

  const exists = await queryOne('SELECT id FROM goods_product WHERE id = ?', [id]);
  if (!exists) throw new ApiError('商品不存在', 404);

  // 使用事务：库存数量被手工修改时同步写入库存流水，保证可追溯
  await transaction(async (conn) => {
    const [rows] = await conn.query('SELECT stock, name FROM goods_product WHERE id = ? FOR UPDATE', [id]);
    const before = rows[0].stock;

    await conn.query(
      `UPDATE goods_product
          SET name = ?, category_id = ?, spec = ?, unit = ?, purchase_price = ?, sale_price = ?,
              stock = ?, warn_stock = ?, status = ?, remark = ?
        WHERE id = ?`,
      [name.trim(), category_id, spec, unit, purchase_price, sale_price, Number(stock), Number(warn_stock) || 0, status === 0 ? 0 : 1, remark, id]
    );

    if (Number(stock) !== before) {
      await conn.query(
        `INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id)
         VALUES (?, '调整', ?, ?, ?, '', '编辑商品时调整库存', ?)`,
        [id, Number(stock) - before, before, Number(stock), req.user.id]
      );
    }
  });
  return success(res, null, '商品修改成功');
}));

/** 删除商品（存在业务单据引用时禁止删除） */
router.delete('/:id', requirePermission('product:delete'), asyncHandler(async (req, res) => {
  const id = req.params.id;
  const refs = [
    ['stock_in_item', 'inbound_id', '入库单'],
    ['stock_out_item', 'outbound_id', '出库单'],
    ['sales_order_item', 'order_id', '销售订单']
  ];
  for (const [table, , label] of refs) {
    const row = await queryOne(`SELECT COUNT(*) AS total FROM ${table} WHERE product_id = ?`, [id]);
    if (row.total > 0) throw new ApiError(`该商品已被${label}引用，不能删除，可将状态改为下架`);
  }

  const result = await execute('DELETE FROM goods_product WHERE id = ?', [id]);
  if (!result.affectedRows) throw new ApiError('商品不存在', 404);
  return success(res, null, '商品已删除');
}));

/** 库存调整：正数增加，负数减少，并记录库存流水 */
router.post('/:id/adjust-stock', requirePermission('stock:adjust'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { changeQty, remark = '' } = req.body || {};
  if (!Number.isInteger(Number(changeQty)) || Number(changeQty) === 0) {
    throw new ApiError('调整数量必须为非零整数');
  }
  const delta = Number(changeQty);

  const result = await transaction(async (conn) => {
    const [rows] = await conn.query('SELECT * FROM goods_product WHERE id = ? FOR UPDATE', [id]);
    const product = rows[0];
    if (!product) throw new ApiError('商品不存在', 404);

    const after = product.stock + delta;
    if (after < 0) throw new ApiError('调整后库存不能小于0');

    await conn.query('UPDATE goods_product SET stock = ? WHERE id = ?', [after, id]);
    await conn.query(
      `INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id)
       VALUES (?, '调整', ?, ?, ?, '', ?, ?)`,
      [id, delta, product.stock, after, remark || '手动库存调整', req.user.id]
    );
    return { before: product.stock, after };
  });

  return success(res, result, '库存调整成功');
}));

module.exports = router;