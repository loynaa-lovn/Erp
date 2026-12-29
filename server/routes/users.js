/**
 * 用户管理接口（管理员）
 * GET    /api/users        分页列表 + 关键词/角色/状态筛选
 * POST   /api/users        新增用户
 * PUT    /api/users/:id    编辑用户
 * DELETE /api/users/:id    删除用户
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const { query, queryOne, execute } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 分页查询用户 */
router.get('/', requirePermission('user:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', roleId = '', status = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    where.push('(u.username LIKE ? OR u.real_name LIKE ? OR u.phone LIKE ?)');
    const like = `%${keyword.trim()}%`;
    params.push(like, like, like);
  }
  if (roleId) {
    where.push('u.role_id = ?');
    params.push(roleId);
  }
  if (status !== '') {
    where.push('u.status = ?');
    params.push(status);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM sys_user u ${whereSql}`, params);
  const list = await query(
    `SELECT u.id, u.username, u.real_name, u.phone, u.email, u.role_id, u.status,
            u.last_login, u.created_at, r.role_name, r.role_code
       FROM sys_user u JOIN sys_role r ON u.role_id = r.id
       ${whereSql}
      ORDER BY u.id ASC
      LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 新增用户 */
router.post('/', requirePermission('user:add'), asyncHandler(async (req, res) => {
  const { username, password, real_name, phone, email, role_id, status } = req.body || {};
  requireFields(req.body || {}, ['username', 'password', 'real_name', 'role_id'], ApiError);

  const exists = await queryOne('SELECT id FROM sys_user WHERE username = ?', [username.trim()]);
  if (exists) throw new ApiError('登录账号已存在');

  const role = await queryOne('SELECT id FROM sys_role WHERE id = ?', [role_id]);
  if (!role) throw new ApiError('角色不存在');

  const hash = await bcrypt.hash(String(password), 10);
  const result = await execute(
    `INSERT INTO sys_user (username, password, real_name, phone, email, role_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [username.trim(), hash, real_name.trim(), phone || '', email || '', role_id, status === 0 ? 0 : 1]
  );
  return success(res, { id: result.insertId }, '用户新增成功');
}));

/** 编辑用户 */
router.put('/:id', requirePermission('user:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { real_name, phone, email, role_id, status, password } = req.body || {};
  const user = await queryOne('SELECT id FROM sys_user WHERE id = ?', [id]);
  if (!user) throw new ApiError('用户不存在', 404);

  if (id === req.user.id && status === 0) throw new ApiError('不能禁用当前登录账号');
  if (role_id) {
    const role = await queryOne('SELECT id FROM sys_role WHERE id = ?', [role_id]);
    if (!role) throw new ApiError('角色不存在');
  }

  await execute(
    `UPDATE sys_user SET real_name = ?, phone = ?, email = ?, role_id = ?, status = ? WHERE id = ?`,
    [
      (real_name || '').trim(),
      phone || '',
      email || '',
      role_id || req.user.role_id,
      status === 0 ? 0 : 1,
      id
    ]
  );

  // 管理员可选择重置密码；不填则保持原密码
  if (password && String(password).trim()) {
    if (String(password).length < 6) throw new ApiError('密码长度不能少于6位');
    const hash = await bcrypt.hash(String(password), 10);
    await execute('UPDATE sys_user SET password = ? WHERE id = ?', [hash, id]);
  }

  return success(res, null, '用户修改成功');
}));

/** 删除用户 */
router.delete('/:id', requirePermission('user:delete'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) throw new ApiError('不能删除当前登录账号');

  const user = await queryOne(
    `SELECT u.id, r.role_code FROM sys_user u JOIN sys_role r ON u.role_id = r.id WHERE u.id = ?`,
    [id]
  );
  if (!user) throw new ApiError('用户不存在', 404);

  if (user.role_code === 'admin') {
    const adminCount = await queryOne(
      `SELECT COUNT(*) AS total FROM sys_user u JOIN sys_role r ON u.role_id = r.id WHERE r.role_code = 'admin'`
    );
    if (adminCount.total <= 1) throw new ApiError('系统至少需要保留一个管理员账号');
  }

  await execute('DELETE FROM sys_user WHERE id = ?', [id]);
  return success(res, null, '用户已删除');
}));

module.exports = router;