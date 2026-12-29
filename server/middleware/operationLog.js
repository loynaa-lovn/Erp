/**
 * 全局操作日志中间件
 * 自动记录所有新增、修改、删除、作废、状态变更操作，
 * 日志内容包含：操作人、时间、模块、动作、请求地址、参数、IP、结果
 */
const { execute } = require('../config/db');
const { sanitizeParams } = require('../utils/helper');

// 路径前缀 -> 业务模块名称
const MODULE_MAP = {
  auth: '登录认证',
  users: '用户管理',
  roles: '角色管理',
  employees: '员工管理',
  customers: '客户管理',
  suppliers: '供应商管理',
  categories: '商品分类',
  products: '商品管理',
  inbound: '入库单',
  outbound: '出库单',
  stock: '库存管理',
  orders: '销售订单'
};

function resolveModule(path) {
  const match = path.match(/^\/api\/([^/]+)/);
  return (match && MODULE_MAP[match[1]]) || '系统';
}

function resolveAction(req) {
  const path = req.path || '';
  if (path.includes('/void')) return '作废';
  if (path.includes('/status')) return '状态变更';
  if (path.includes('/logout')) return '退出登录';
  if (path.includes('/adjust-stock')) return '库存调整';
  if (path.includes('/password')) return '修改密码';
  if (path.includes('/permissions')) return '权限配置';
  if (req.method === 'POST') return '新增';
  if (req.method === 'PUT' || req.method === 'PATCH') return '修改';
  if (req.method === 'DELETE') return '删除';
  return '其他';
}

function operationLog(req, res, next) {
  // 只记录写操作，GET 查询不记录，避免日志过多
  const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  if (!isWrite) return next();

  res.on('finish', () => {
    // 登录接口在路由内单独记录；未登录请求也无需记录操作日志
    if (!req.user || req.path === '/api/auth/login') return;
    // 记录失败的写操作，但参数中排除密码
    const log = {
      user_id: req.user.id,
      username: req.user.username,
      real_name: req.user.real_name,
      module: resolveModule(req.path),
      action: resolveAction(req),
      method: req.method,
      url: req.originalUrl,
      params: sanitizeParams(req.body || {}),
      ip: (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().slice(0, 50),
      status: res.statusCode < 400 ? 1 : 0
    };

    execute(
      `INSERT INTO sys_operation_log
       (user_id, username, real_name, module, action, method, url, params, ip, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [log.user_id, log.username, log.real_name, log.module, log.action, log.method, log.url, log.params, log.ip, log.status]
    ).catch((err) => console.error('写入操作日志失败：', err.message));
  });

  next();
}

module.exports = operationLog;