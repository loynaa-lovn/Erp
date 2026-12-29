/**
 * 入库单接口
 * GET  /api/inbound          分页列表（单号/供应商/状态/日期）
 * GET  /api/inbound/:id      入库单详情
 * POST /api/inbound          新建入库单（自动增加库存）
 * POST /api/inbound/:id/void 作废入库单（自动冲回库存）
 */
const express = require('express');
const { query, queryOne, execute, transaction } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields, isPositiveInt, generateOrderNo } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分页查询入库单 */
router.get('/', requirePermission('inbound:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', supplierId = '', status = '', startDate = '', endDate = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    where.push('i.order_no LIKE ?');
    params.push(`%${keyword.trim()}%`);
  }
  if (supplierId) {
    where.push('i.supplier_id = ?');
    params.push(supplierId);
  }
  if (status) {
    where.push('i.status = ?');
    params.push(status);
  }
  if (startDate) {
    where.push('i.created_at >= ?');
    params.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    where.push('i.created_at <= ?');
    params.push(`${endDate} 23:59:59`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM stock_in_order i ${whereSql}`, params);
  const list = await query(
    `SELECT i.*, s.name AS supplier_name, u.real_name AS operator_name,
            (SELECT COUNT(*) FROM stock_in_item it WHERE it.inbound_id = i.id) AS item_count
       FROM stock_in_order i
       JOIN scm_supplier s ON i.supplier_id = s.id
       JOIN sys_user u ON i.operator_id = u.id
       ${whereSql}
      ORDER BY i.id DESC
      LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 入库单详情 */
router.get('/:id', requirePermission('inbound:view'), asyncHandler(async (req, res) => {
  const order = await queryOne(
    `SELECT i.*, s.name AS supplier_name, s.contact AS supplier_contact, s.phone AS supplier_phone,
            u.real_name AS operator_name
       FROM stock_in_order i
       JOIN scm_supplier s ON i.supplier_id = s.id
       JOIN sys_user u ON i.operator_id = u.id
      WHERE i.id = ?`,
    [req.params.id]
  );
  if (!order) throw new ApiError('入库单不存在', 404);

  const items = await query(
    `SELECT it.*, p.name AS product_name, p.spec, p.unit
       FROM stock_in_item it JOIN goods_product p ON it.product_id = p.id
      WHERE it.inbound_id = ?`,
    [req.params.id]
  );
  return success(res, { ...order, items });
}));

/** 新建入库单：事务内写主表、明细、增加库存、写库存流水 */
router.post('/', requirePermission('inbound:add'), asyncHandler(async (req, res) => {
  const { supplierId, remark = '', items } = req.body || {};
  requireFields(req.body || {}, ['supplierId', 'items'], ApiError);
  if (!Array.isArray(items) || items.length === 0) throw new ApiError('请至少添加一条入库商品');

  const supplier = await queryOne('SELECT id FROM scm_supplier WHERE id = ?', [supplierId]);
  if (!supplier) throw new ApiError('供应商不存在');

  // 参数校验
  const normalized = [];
  for (const item of items) {
    if (!item.productId) throw new ApiError('入库商品不能为空');
    if (!isPositiveInt(item.quantity)) throw new ApiError('入库数量必须为正整数');
    if (item.price !== undefined && (Number.isNaN(Number(item.price)) || Number(item.price) < 0)) {
      throw new ApiError('入库单价必须为非负数字');
    }
    normalized.push({
      productId: Number(item.productId),
      quantity: Number(item.quantity),
      price: item.price === undefined || item.price === '' ? null : Number(item.price)
    });
  }

  const orderNo = generateOrderNo('RK');
  const result = await transaction(async (conn) => {
    let totalAmount = 0;
    const detail = [];

    for (const item of normalized) {
      const [rows] = await conn.query('SELECT * FROM goods_product WHERE id = ? FOR UPDATE', [item.productId]);
      const product = rows[0];
      if (!product) throw new ApiError(`商品ID ${item.productId} 不存在`);
      const price = item.price === null ? Number(product.purchase_price) : item.price;
      const amount = Number((price * item.quantity).toFixed(2));
      totalAmount += amount;
      detail.push({ ...item, price, amount, productName: product.name });
    }

    const [orderResult] = await conn.query(
      `INSERT INTO stock_in_order (order_no, supplier_id, operator_id, total_amount, status, remark)
       VALUES (?, ?, ?, ?, '正常', ?)`,
      [orderNo, supplierId, req.user.id, Number(totalAmount.toFixed(2)), remark]
    );
    const inboundId = orderResult.insertId;

    for (const item of detail) {
      await conn.query(
        `INSERT INTO stock_in_item (inbound_id, product_id, quantity, price, amount) VALUES (?, ?, ?, ?, ?)`,
        [inboundId, item.productId, item.quantity, item.price, item.amount]
      );

      const [productRows] = await conn.query('SELECT stock, name FROM goods_product WHERE id = ?', [item.productId]);
      const before = productRows[0].stock;
      const after = before + item.quantity;

      await conn.query('UPDATE goods_product SET stock = ? WHERE id = ?', [after, item.productId]);
      await conn.query(
        `INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id)
         VALUES (?, '入库', ?, ?, ?, ?, ?, ?)`,
        [item.productId, item.quantity, before, after, orderNo, `入库：${item.productName}`, req.user.id]
      );
    }

    return { id: inboundId, orderNo, totalAmount: Number(totalAmount.toFixed(2)) };
  });

  return success(res, result, '入库成功，库存已增加');
}));

/** 作废入库单：冲回库存，保留单据记录 */
router.post('/:id/void', requirePermission('inbound:void'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  await transaction(async (conn) => {
    const [orders] = await conn.query('SELECT * FROM stock_in_order WHERE id = ? FOR UPDATE', [id]);
    const order = orders[0];
    if (!order) throw new ApiError('入库单不存在', 404);
    if (order.status === '已作废') throw new ApiError('该入库单已作废');

    const [items] = await conn.query('SELECT * FROM stock_in_item WHERE inbound_id = ?', [id]);
    for (const item of items) {
      const [rows] = await conn.query('SELECT stock, name FROM goods_product WHERE id = ? FOR UPDATE', [item.product_id]);
      const product = rows[0];
      const after = product.stock - item.quantity;
      if (after < 0) throw new ApiError(`商品「${product.name}」当前库存不足，无法作废该入库单`);

      await conn.query('UPDATE goods_product SET stock = ? WHERE id = ?', [after, item.product_id]);
      await conn.query(
        `INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id)
         VALUES (?, '调整', ?, ?, ?, ?, '入库单作废冲回', ?)`,
        [item.product_id, -item.quantity, product.stock, after, order.order_no, req.user.id]
      );
    }

    await conn.query(`UPDATE stock_in_order SET status = '已作废' WHERE id = ?`, [id]);
  });

  return success(res, null, '入库单已作废，库存已冲回');
}));

module.exports = router;