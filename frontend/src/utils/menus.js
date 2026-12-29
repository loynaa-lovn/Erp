/**
 * 首页快捷入口配置：根据权限自动过滤
 * icon 使用中文单字，不依赖第三方图标库
 */
export const QUICK_MENUS = [
  { title: '员工', icon: '员', color: '#2f5bea', bg: '#eef3ff', path: '/pages/employee/list', permission: 'employee:view' },
  { title: '客户', icon: '客', color: '#12b76a', bg: '#e8f8f0', path: '/pages/customer/list', permission: 'customer:view' },
  { title: '供应商', icon: '供', color: '#7a5af8', bg: '#f1edff', path: '/pages/supplier/list', permission: 'supplier:view' },
  { title: '商品', icon: '品', color: '#f79009', bg: '#fff6e6', path: '/pages/product/list', permission: 'product:view' },
  { title: '入库', icon: '入', color: '#0ba5ec', bg: '#e7f6fe', path: '/pages/inbound/list', permission: 'inbound:view' },
  { title: '出库', icon: '出', color: '#f04438', bg: '#feeceb', path: '/pages/outbound/list', permission: 'outbound:view' },
  { title: '流水', icon: '流', color: '#475467', bg: '#f2f4f7', path: '/pages/stock/flows', permission: 'stock:view' },
  { title: '用户', icon: '户', color: '#2f5bea', bg: '#eef3ff', path: '/pages/system/users', permission: 'user:view' },
  { title: '角色', icon: '角', color: '#7a5af8', bg: '#f1edff', path: '/pages/system/roles', permission: 'user:view' },
  { title: '日志', icon: '志', color: '#667085', bg: '#f2f4f7', path: '/pages/system/logs', permission: 'log:view' },
  { title: '智能助手', icon: 'AI', color: '#12b76a', bg: '#e8f8f0', path: '/pages/ai/chat', permission: 'ai:use' }
];