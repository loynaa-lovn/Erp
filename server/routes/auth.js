/**
 * 登录认证相关接口
 * POST /api/auth/login     登录
 * POST /api/auth/logout    退出登录
 * GET  /api/auth/profile   获取当前用户信息与权限
 * PUT  /api/auth/profile   修改个人资料
 * PUT  /api/auth/password  修改密码
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const { queryOne, execute } = require('../config/db');
const { success, ApiError, asyncHandler } = require('../utils/response');
const { requireFields, sanitizeParams } = require('../utils/helper');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

/** 登录：校验账号密码 -> 生成 JWT */
router.post('/login', asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  requireFields(req.body || {}, ['username', 'password'], ApiError);

  const user = await queryOne(
    `SELECT u.*, r.role_code, r.role_name, r.permissions
       FROM sys_user u JOIN sys_role r ON u.role_id = r.id
      WHERE u.username = ?`,
    [username.trim()]
  );

  if (!user) throw new ApiError('账号或密码错误', 400);
  if (user.status !== 1) throw new ApiError('账号已被禁用，请联系管理员', 403);

  const matched = await bcrypt.compare(password, user.password);
  if (!matched) throw new ApiError('账号或密码错误', 400);

  await execute('UPDATE sys_user SET last_login = NOW() WHERE id = ?', [user.id]);

  let permissions = [];
  try {
    permissions = JSON.parse(user.permissions || '[]');
  } catch (e) {
    permissions = [];
  }

  const token = jwt.sign({ id: user.id, username: user.username }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn
  });

  // 登录成功日志（登录接口没有经过 authRequired，因此在这里手动记录）
  await execute(
    `INSERT INTO sys_operation_log
     (user_id, username, real_name, module, action, method, url, params, ip, status)
     VALUES (?, ?, ?, '登录认证', '登录', 'POST', '/api/auth/login', ?, ?, 1)`,
    [user.id, user.username, user.real_name, sanitizeParams({ username }), (req.socket.remoteAddress || '').slice(0, 50)]
  );

  return success(res, {
    token,
    user: {
      id: user.id,
      username: user.username,
      real_name: user.real_name,
      phone: user.phone,
      email: user.email,
      role_id: user.role_id,
      role_code: user.role_code,
      role_name: user.role_name,
      permissions
    }
  }, '登录成功');
}));

/** 退出登录（JWT 无状态，前端清除 token 即可，这里记录日志） */
router.post('/logout', authRequired, asyncHandler(async (req, res) => {
  return success(res, null, '已退出登录');
}));

/** 获取当前登录用户信息 */
router.get('/profile', authRequired, asyncHandler(async (req, res) => {
  const { permissions, ...user } = req.user;
  return success(res, { ...user, permissions });
}));

/** 修改个人资料 */
router.put('/profile', authRequired, asyncHandler(async (req, res) => {
  const { real_name, phone, email } = req.body || {};
  if (!real_name || !String(real_name).trim()) throw new ApiError('姓名不能为空');
  await execute('UPDATE sys_user SET real_name = ?, phone = ?, email = ? WHERE id = ?', [
    String(real_name).trim(),
    phone || '',
    email || '',
    req.user.id
  ]);
  return success(res, null, '个人资料已更新');
}));

/** 修改密码 */
router.put('/password', authRequired, asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body || {};
  requireFields(req.body || {}, ['oldPassword', 'newPassword'], ApiError);
  if (String(newPassword).length < 6) throw new ApiError('新密码长度不能少于6位');

  const user = await queryOne('SELECT password FROM sys_user WHERE id = ?', [req.user.id]);
  const matched = await bcrypt.compare(oldPassword, user.password);
  if (!matched) throw new ApiError('原密码不正确');

  const hash = await bcrypt.hash(newPassword, 10);
  await execute('UPDATE sys_user SET password = ? WHERE id = ?', [hash, req.user.id]);
  return success(res, null, '密码修改成功，请重新登录');
}));

module.exports = router;