/**
 * 登录鉴权与权限校验中间件
 * 1. 校验 JWT，解析当前用户
 * 2. 每次请求从数据库读取角色权限，保证权限修改后立即生效
 * 3. requirePermission 实现按钮级细粒度权限控制
 */
const jwt = require('jsonwebtoken');
const config = require('../config');
const { queryOne } = require('../config/db');
const { ApiError } = require('../utils/response');

/** 必须登录 */
async function authRequired(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new ApiError('请先登录', 401);

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret);
    } catch (e) {
      throw new ApiError('登录状态已失效，请重新登录', 401);
    }

    const user = await queryOne(
      `SELECT u.id, u.username, u.real_name, u.phone, u.email, u.role_id, u.status,
              r.role_code, r.role_name, r.permissions
         FROM sys_user u
         JOIN sys_role r ON u.role_id = r.id
        WHERE u.id = ?`,
      [payload.id]
    );

    if (!user) throw new ApiError('用户不存在', 401);
    if (user.status !== 1) throw new ApiError('账号已被禁用，请联系管理员', 403);

    let permissions = [];
    try {
      permissions = JSON.parse(user.permissions || '[]');
    } catch (e) {
      permissions = [];
    }
    delete user.permissions;

    req.user = { ...user, permissions };
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * 权限校验中间件
 * @param {string} code 权限编码，如 employee:add
 */
function requirePermission(code) {
  return (req, res, next) => {
    const permissions = (req.user && req.user.permissions) || [];
    if (permissions.includes('*') || permissions.includes(code)) return next();
    next(new ApiError('没有该操作权限', 403));
  };
}

module.exports = { authRequired, requirePermission };