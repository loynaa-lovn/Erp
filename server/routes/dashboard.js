/**
 * 数据统计看板接口
 * GET /api/dashboard/summary      首页汇总卡片
 * GET /api/dashboard/order-trend  订单趋势（最近 N 天）
 * GET /api/dashboard/sales-rank   商品销量排行
 */
const express = require('express');
const { query, queryOne } = require('../config/db');
const { success, asyncHandler } = require('../utils/response');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 首页汇总数据 */
router.get('/summary', requirePermission('dashboard:view'), asyncHandler(async (req, res) => {
  const [customerRow, supplierRow, productRow, todayOrderRow, lowStockRow, monthRow] = await Promise.all([
    queryOne('SELECT COUNT(*) AS total FROM crm_customer'),
    queryOne('SELECT COUNT(*) AS total FROM scm_supplier'),
    queryOne('SELECT COUNT(*) AS total FROM goods_product'),
    queryOne('SELECT COUNT(*) AS total FROM sales_order WHERE created_at >= CURDATE()'),
    queryOne('SELECT COUNT(*) AS total FROM goods_product WHERE stock <= warn_stock AND status = 1'),
    queryOne(
      `SELECT IFNULL(SUM(total_amount), 0) AS total FROM sales_order
        WHERE status <> '已取消' AND created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`
    )
  ]);

  const lowStockList = await query(
    `SELECT p.id, p.name, p.spec, p.stock, p.warn_stock, c.name AS category_name
       FROM goods_product p JOIN goods_category c ON p.category_id = c.id
      WHERE p.stock <= p.warn_stock AND p.status = 1
      ORDER BY p.stock ASC LIMIT 5`
  );

  const recentOrders = await query(
    `SELECT o.id, o.order_no, o.total_amount, o.status, o.created_at, c.name AS customer_name
       FROM sales_order o JOIN crm_customer c ON o.customer_id = c.id
      ORDER BY o.id DESC LIMIT 5`
  );

  return success(res, {
    customerCount: customerRow.total,
    supplierCount: supplierRow.total,
    productCount: productRow.total,
    todayOrderCount: todayOrderRow.total,
    lowStockCount: lowStockRow.total,
    monthOrderAmount: Number(monthRow.total),
    lowStockList,
    recentOrders
  });
}));

/** 订单趋势：按天统计订单数量与有效金额 */
router.get('/order-trend', requirePermission('dashboard:view'), asyncHandler(async (req, res) => {
  const days = Math.min(30, Math.max(1, parseInt(req.query.days, 10) || 7));

  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const pad = (n) => String(n).padStart(2, '0');
  const startStr = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())} 00:00:00`;

  const rows = await query(
    `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date,
            COUNT(*) AS order_count,
            IFNULL(SUM(CASE WHEN status <> '已取消' THEN total_amount ELSE 0 END), 0) AS amount
       FROM sales_order
      WHERE created_at >= ?
      GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')`,
    [startStr]
  );
  const map = {};
  rows.forEach((r) => {
    map[r.date] = r;
  });

  const list = [];
  for (let i = 0; i < days; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const row = map[key];
    list.push({
      date: key,
      label: key.slice(5), // MM-DD，便于图表横轴显示
      orderCount: row ? row.order_count : 0,
      amount: row ? Number(row.amount) : 0
    });
  }

  return success(res, list);
}));

/** 商品销量排行（排除已取消订单） */
router.get('/sales-rank', requirePermission('dashboard:view'), asyncHandler(async (req, res) => {
  const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 5));
  const list = await query(
    `SELECT p.id, p.name, p.spec, p.unit,
            SUM(it.quantity) AS total_qty,
            SUM(it.amount) AS total_amount
       FROM sales_order_item it
       JOIN sales_order o ON it.order_id = o.id
       JOIN goods_product p ON it.product_id = p.id
      WHERE o.status <> '已取消'
      GROUP BY p.id, p.name, p.spec, p.unit
      ORDER BY total_qty DESC
      LIMIT ?`,
    [limit]
  );
  return success(res, list.map((r) => ({ ...r, total_amount: Number(r.total_amount) })));
}));

module.exports = router;