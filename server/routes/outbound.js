/**
 * 出库单接口（销售出库）
 * GET  /api/outbound          分页列表
 * GET  /api/outbound/:id      出库单详情
 * POST /api/outbound          新建出库单（校验并扣减库存）
 * POST /api/outbound/:id/void 作废出库单（自动回补库存）
 */
const express = require('express');
const { query, queryOne, transaction } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields, isPositiveInt, generateOrderNo } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分页查询出库单 */
router.get('/', requirePermission('outbound:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', customerId = '', status = '', startDate = '', endDate = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    const like = `%${keyword.trim()}%`;
    where.push('(o.order_no LIKE ? OR c.name LIKE ?)');
    params.push(like, like);
  }
  if (customerId) {
    where.push('o.customer_id = ?');
    params.push(customerId);
  }
  if (status) {
    where.push('o.status = ?');
    params.push(status);
  }
  if (startDate) {
    where.push('o.created_at >= ?');
    params.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    where.push('o.created_at <= ?');
    params.push(`${endDate} 23:59:59`);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(
    `SELECT COUNT(*) AS total FROM stock_out_order o JOIN crm_customer c ON o.customer_id = c.id ${whereSql}`,
    params
  );
  const list = await query(
    `SELECT o.*, c.name AS customer_name, u.real_name AS operator_name,
            (SELECT COUNT(*) FROM stock_out_item it WHERE it.outbound_id = o.id) AS item_count
       FROM stock_out_order o
       JOIN crm_customer c ON o.customer_id = c.id
       JOIN sys_user u ON o.operator_id = u.id
       ${whereSql}
      ORDER BY o.id DESC
      LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 出库单详情 */
router.get('/:id', requirePermission('outbound:view'), asyncHandler(async (req, res) => {
  const order = await queryOne(
    `SELECT o.*, c.name AS customer_name, c.contact AS customer_contact, c.phone AS customer_phone,
            u.real_name AS operator_name
       FROM stock_out_order o
       JOIN crm_customer c ON o.customer_id = c.id
       JOIN sys_user u ON o.operator_id = u.id
      WHERE o.id = ?`,
    [req.params.id]
  );
  if (!order) throw new ApiError('出库单不存在', 404);

  const items = await query(
    `SELECT it.*, p.name AS product_name, p.spec, p.unit
       FROM stock_out_item it JOIN goods_product p ON it.product_id = p.id
      WHERE it.outbound_id = ?`,
    [req.params.id]
  );
  return success(res, { ...order, items });
}));

/** 新建出库单：校验库存 -> 扣减库存 -> 写流水 */
router.post('/', requirePermission('outbound:add'), asyncHandler(async (req, res) => {
  const { customerId, remark = '', items } = req.body || {};
  requireFields(req.body || {}, ['customerId', 'items'], ApiError);
  if (!Array.isArray(items) || items.length === 0) throw new ApiError('请至少添加一条出库商品');

  const customer = await queryOne('SELECT id FROM crm_customer WHERE id = ?', [customerId]);
  if (!customer) throw new ApiError('客户不存在');

  const normalized = [];
  for (const item of items) {
    if (!item.productId) throw new ApiError('出库商品不能为空');
    if (!isPositiveInt(item.quantity)) throw new ApiError('出库数量必须为正整数');
    if (item.price !== undefined && (Number.isNaN(Number(item.price)) || Number(item.price) < 0)) {
      throw new ApiError('出库单价必须为非负数字');
    }
    normalized.push({
      productId: Number(item.productId),
      quantity: Number(item.quantity),
      price: item.price === undefined || item.price === '' ? null : Number(item.price)
    });
  }

  const orderNo = generateOrderNo('CK');
  const result = await transaction(async (conn) => {
    let totalAmount = 0;
    const detail = [];

    for (const item of normalized) {
      const [rows] = await conn.query('SELECT * FROM goods_product WHERE id = ? FOR UPDATE', [item.productId]);
      const product = rows[0];
      if (!product) throw new ApiError(`商品ID ${item.productId} 不存在`);
      if (product.stock < item.quantity) {
        throw new ApiError(`商品「${product.name}」库存不足，当前库存 ${product.stock}`);
      }
      const price = item.price === null ? Number(product.sale_price) : item.price;
      const amount = Number((price * item.quantity).toFixed(2));
      totalAmount += amount;
      detail.push({ ...item, price, amount, productName: product.name, before: product.stock });
    }

    const [orderResult] = await conn.query(
      `INSERT INTO stock_out_order (order_no, customer_id, operator_id, total_amount, status, remark)
       VALUES (?, ?, ?, ?, '正常', ?)`,
      [orderNo, customerId, req.user.id, Number(totalAmount.toFixed(2)), remark]
    );
    const outboundId = orderResult.insertId;

    for (const item of detail) {
      await conn.query(
        `INSERT INTO stock_out_item (outbound_id, product_id, quantity, price, amount) VALUES (?, ?, ?, ?, ?)`,
        [outboundId, item.productId, item.quantity, item.price, item.amount]
      );

      const after = item.before - item.quantity;
      await conn.query('UPDATE goods_product SET stock = ? WHERE id = ?', [after, item.productId]);
      await conn.query(
        `INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id)
         VALUES (?, '出库', ?, ?, ?, ?, ?, ?)`,
        [item.productId, -item.quantity, item.before, after, orderNo, `销售出库：${item.productName}`, req.user.id]
      );
    }

    return { id: outboundId, orderNo, totalAmount: Number(totalAmount.toFixed(2)) };
  });

  return success(res, result, '出库成功，库存已扣减');
}));

/** 作废出库单：回补库存 */
router.post('/:id/void', requirePermission('outbound:void'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  await transaction(async (conn) => {
    const [orders] = await conn.query('SELECT * FROM stock_out_order WHERE id = ? FOR UPDATE', [id]);
    const order = orders[0];
    if (!order) throw new ApiError('出库单不存在', 404);
    if (order.status === '已作废') throw new ApiError('该出库单已作废');

    const [items] = await conn.query('SELECT * FROM stock_out_item WHERE outbound_id = ?', [id]);
    for (const item of items) {
      const [rows] = await conn.query('SELECT stock, name FROM goods_product WHERE id = ? FOR UPDATE', [item.product_id]);
      const product = rows[0];
      const after = product.stock + item.quantity;

      await conn.query('UPDATE goods_product SET stock = ? WHERE id = ?', [after, item.product_id]);
      await conn.query(
        `INSERT INTO stock_flow (product_id, flow_type, change_qty, before_qty, after_qty, biz_no, remark, operator_id)
         VALUES (?, '调整', ?, ?, ?, ?, '出库单作废回补', ?)`,
        [item.product_id, item.quantity, product.stock, after, order.order_no, req.user.id]
      );
    }

    await conn.query(`UPDATE stock_out_order SET status = '已作废' WHERE id = ?`, [id]);
  });

  return success(res, null, '出库单已作废，库存已回补');
}));

module.exports = router;