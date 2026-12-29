/**
 * 接口统一管理：按业务模块分组，页面直接调用
 */
import { get, post, put, del } from '../utils/request';

/* ---------------- 登录认证 ---------------- */
export const authApi = {
  login: (data) => post('/auth/login', data),
  logout: () => post('/auth/logout'),
  profile: () => get('/auth/profile'),
  updateProfile: (data) => put('/auth/profile', data),
  changePassword: (data) => put('/auth/password', data)
};

/* ---------------- 用户管理 ---------------- */
export const userApi = {
  list: (params) => get('/users', params),
  create: (data) => post('/users', data),
  update: (id, data) => put(`/users/${id}`, data),
  remove: (id) => del(`/users/${id}`)
};

/* ---------------- 角色管理 ---------------- */
export const roleApi = {
  list: () => get('/roles'),
  permissions: () => get('/roles/permissions'),
  create: (data) => post('/roles', data),
  update: (id, data) => put(`/roles/${id}`, data),
  remove: (id) => del(`/roles/${id}`)
};

/* ---------------- 员工管理 ---------------- */
export const employeeApi = {
  list: (params) => get('/employees', params),
  positions: () => get('/employees/positions'),
  detail: (id) => get(`/employees/${id}`),
  create: (data) => post('/employees', data),
  update: (id, data) => put(`/employees/${id}`, data),
  remove: (id) => del(`/employees/${id}`)
};

/* ---------------- 客户管理 ---------------- */
export const customerApi = {
  list: (params) => get('/customers', params),
  detail: (id) => get(`/customers/${id}`),
  create: (data) => post('/customers', data),
  update: (id, data) => put(`/customers/${id}`, data),
  remove: (id) => del(`/customers/${id}`)
};

/* ---------------- 供应商管理 ---------------- */
export const supplierApi = {
  list: (params) => get('/suppliers', params),
  create: (data) => post('/suppliers', data),
  update: (id, data) => put(`/suppliers/${id}`, data),
  remove: (id) => del(`/suppliers/${id}`)
};

/* ---------------- 商品分类 ---------------- */
export const categoryApi = {
  list: () => get('/categories'),
  create: (data) => post('/categories', data),
  update: (id, data) => put(`/categories/${id}`, data),
  remove: (id) => del(`/categories/${id}`)
};

/* ---------------- 商品 & 库存 ---------------- */
export const productApi = {
  list: (params) => get('/products', params),
  detail: (id) => get(`/products/${id}`),
  create: (data) => post('/products', data),
  update: (id, data) => put(`/products/${id}`, data),
  remove: (id) => del(`/products/${id}`),
  adjustStock: (id, data) => post(`/products/${id}/adjust-stock`, data)
};

/* ---------------- 入库单 ---------------- */
export const inboundApi = {
  list: (params) => get('/inbound', params),
  detail: (id) => get(`/inbound/${id}`),
  create: (data) => post('/inbound', data),
  void: (id) => post(`/inbound/${id}/void`)
};

/* ---------------- 出库单 ---------------- */
export const outboundApi = {
  list: (params) => get('/outbound', params),
  detail: (id) => get(`/outbound/${id}`),
  create: (data) => post('/outbound', data),
  void: (id) => post(`/outbound/${id}/void`)
};

/* ---------------- 库存流水 ---------------- */
export const stockApi = {
  flows: (params) => get('/stock/flows', params),
  warning: () => get('/stock/warning')
};

/* ---------------- 销售订单 ---------------- */
export const orderApi = {
  list: (params) => get('/orders', params),
  detail: (id) => get(`/orders/${id}`),
  preview: (id) => get(`/orders/${id}/preview`),
  create: (data) => post('/orders', data),
  update: (id, data) => put(`/orders/${id}`, data),
  changeStatus: (id, status) => post(`/orders/${id}/status`, { status })
};

/* ---------------- 看板 ---------------- */
export const dashboardApi = {
  summary: () => get('/dashboard/summary'),
  orderTrend: (days = 7) => get('/dashboard/order-trend', { days }),
  salesRank: (limit = 5) => get('/dashboard/sales-rank', { limit })
};

/* ---------------- 操作日志 ---------------- */
export const logApi = {
  list: (params) => get('/logs', params)
};