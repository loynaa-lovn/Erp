/**
 * 销售订单接口
 * GET  /api/orders            分页列表（时间/客户/状态/关键词）
 * GET  /api/orders/:id        订单详情（含明细）
 * GET  /api/orders/:id/preview 单据预览数据
 * POST /api/orders            新建订单（自动计算金额）
 * PUT  /api/orders/:id        编辑订单（仅待审核状态）
 * POST /api/orders/:id/status 状态流转
 */
const express = require('express');
const { query, queryOne, transaction } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields, isPositiveInt, generateOrderNo } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

const STATUS_LIST = ['待审核', '已确认', '已完成', '已取消'];
// 订单状态流转规则
const STATUS_FLOW = {
  待审核: ['已确认', '已取消'],
  已确认: ['已完成', '已取消'],
  已完成: [],
  已取消: []
};

function hasPermission(user, code) {
  return user.permissions.includes('*') || user.permissions.includes(code);
}

/** 校验并整理订单明细（价格以商品当前销售价为准，防止前端篡改） */
async function buildItems(conn, items) {
  if (!Array.isArray(items) || items.length === 0) throw new ApiError('请至少添加一条订单商品');
  const detail = [];
  for (const item of items) {
    if (!item.productId) throw new ApiError('订单商品不能为空');
    if (!isPositiveInt(item.quantity)) throw new ApiError('购买数量必须为正整数');

    const [rows] = await conn.query('SELECT * FROM goods_product WHERE id = ?', [item.productId]);
    const product = rows[0];
    if (!product) throw new ApiError(`商品ID ${item.productId} 不存在`);

    const price = Number(product.sale_price);
    const amount = Number((price * Number(item.quantity)).toFixed(2));
    detail.push({
      productId: Number(item.productId),
      quantity: Number(item.quantity),
      price,
      amount,
      productName: product.name
    });
  }
  return detail;
}

/** 分页查询订单 */
router.get('/', requirePermission('order:view'), asyncHandler(async (req, res) => {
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
    `SELECT COUNT(*) AS total FROM sales_order o JOIN crm_customer c ON o.customer_id = c.id ${whereSql}`,
    params
  );
  const list = await query(
    `SELECT o.*, c.name AS customer_name, u.real_name AS operator_name,
            (SELECT COUNT(*) FROM sales_order_item it WHERE it.order_id = o.id) AS item_count
       FROM sales_order o
       JOIN crm_customer c ON o.customer_id = c.id
       JOIN sys_user u ON o.operator_id = u.id
       ${whereSql}
      ORDER BY o.id DESC
      LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 查询订单详情（内部复用） */
async function getOrderDetail(id) {
  const order = await queryOne(
    `SELECT o.*, c.name AS customer_name, c.contact AS customer_contact, c.phone AS customer_phone,
            c.address AS customer_address, u.real_name AS operator_name
       FROM sales_order o
       JOIN crm_customer c ON o.customer_id = c.id
       JOIN sys_user u ON o.operator_id = u.id
      WHERE o.id = ?`,
    [id]
  );
  if (!order) throw new ApiError('订单不存在', 404);

  const items = await query(
    `SELECT it.*, p.name AS product_name, p.spec, p.unit
       FROM sales_order_item it JOIN goods_product p ON it.product_id = p.id
      WHERE it.order_id = ?`,
    [id]
  );
  return { ...order, items };
}

/** 订单详情 */
router.get('/:id', requirePermission('order:view'), asyncHandler(async (req, res) => {
  return success(res, await getOrderDetail(req.params.id));
}));

/** 单据预览（附公司抬头，供前端打印样式展示） */
router.get('/:id/preview', requirePermission('order:view'), asyncHandler(async (req, res) => {
  const detail = await getOrderDetail(req.params.id);
  return success(res, {
    company: '小微企业简易ERP管理系统',
    printTime: new Date().toLocaleString('zh-CN', { hour12: false }),
    ...detail
  });
}));

/** 新建订单 */
router.post('/', requirePermission('order:add'), asyncHandler(async (req, res) => {
  const { customerId, remark = '', items } = req.body || {};
  requireFields(req.body || {}, ['customerId', 'items'], ApiError);

  const customer = await queryOne('SELECT id FROM crm_customer WHERE id = ?', [customerId]);
  if (!customer) throw new ApiError('客户不存在');

  const orderNo = generateOrderNo('SO');
  const result = await transaction(async (conn) => {
    const detail = await buildItems(conn, items);
    const totalAmount = Number(detail.reduce((sum, it) => sum + it.amount, 0).toFixed(2));

    const [orderResult] = await conn.query(
      `INSERT INTO sales_order (order_no, customer_id, total_amount, status, remark, operator_id)
       VALUES (?, ?, ?, '待审核', ?, ?)`,
      [orderNo, customerId, totalAmount, remark, req.user.id]
    );
    const orderId = orderResult.insertId;

    for (const it of detail) {
      await conn.query(
        `INSERT INTO sales_order_item (order_id, product_id, quantity, price, amount) VALUES (?, ?, ?, ?, ?)`,
        [orderId, it.productId, it.quantity, it.price, it.amount]
      );
    }
    return { id: orderId, orderNo, totalAmount };
  });

  return success(res, result, '订单创建成功');
}));

/** 编辑订单（仅待审核状态允许修改） */
router.put('/:id', requirePermission('order:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { customerId, remark = '', items } = req.body || {};
  requireFields(req.body || {}, ['customerId', 'items'], ApiError);

  const order = await queryOne('SELECT * FROM sales_order WHERE id = ?', [id]);
  if (!order) throw new ApiError('订单不存在', 404);
  if (order.status !== '待审核') throw new ApiError('只有「待审核」状态的订单才能编辑');

  const customer = await queryOne('SELECT id FROM crm_customer WHERE id = ?', [customerId]);
  if (!customer) throw new ApiError('客户不存在');

  await transaction(async (conn) => {
    const detail = await buildItems(conn, items);
    const totalAmount = Number(detail.reduce((sum, it) => sum + it.amount, 0).toFixed(2));

    await conn.query('UPDATE sales_order SET customer_id = ?, total_amount = ?, remark = ? WHERE id = ?', [
      customerId, totalAmount, remark, id
    ]);
    await conn.query('DELETE FROM sales_order_item WHERE order_id = ?', [id]);
    for (const it of detail) {
      await conn.query(
        `INSERT INTO sales_order_item (order_id, product_id, quantity, price, amount) VALUES (?, ?, ?, ?, ?)`,
        [id, it.productId, it.quantity, it.price, it.amount]
      );
    }
  });

  return success(res, null, '订单修改成功');
}));

/** 状态流转：待审核 -> 已确认 -> 已完成；待审核/已确认 -> 已取消 */
router.post('/:id/status', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!STATUS_LIST.includes(status)) throw new ApiError('订单状态不正确');

  const order = await queryOne('SELECT * FROM sales_order WHERE id = ?', [id]);
  if (!order) throw new ApiError('订单不存在', 404);

  // 取消订单属于高风险操作，需要 order:void 权限
  const needPermission = status === '已取消' ? 'order:void' : 'order:edit';
  if (!hasPermission(req.user, needPermission)) throw new ApiError('没有该操作权限', 403);

  const allowed = STATUS_FLOW[order.status] || [];
  if (!allowed.includes(status)) {
    throw new ApiError(`订单当前状态为「${order.status}」，不能变更为「${status}」`);
  }

  await query('UPDATE sales_order SET status = ? WHERE id = ?', [status, id]);
  return success(res, null, `订单状态已更新为「${status}」`);
}));

module.exports = router;