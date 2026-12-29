/**
 * 角色管理接口
 * GET    /api/roles              角色列表（含用户数、权限）
 * GET    /api/roles/permissions  权限字典（用于权限配置界面）
 * POST   /api/roles              新增角色
 * PUT    /api/roles/:id          编辑角色及权限
 * DELETE /api/roles/:id          删除角色
 */
const express = require('express');
const { query, queryOne, execute } = require('../config/db');
const { success, ApiError, asyncHandler } = require('../utils/response');
const { requireFields } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');
const permissionCatalog = require('../constants/permissions');

const router = express.Router();
router.use(authRequired);

/** 权限字典 */
router.get('/permissions', asyncHandler(async (req, res) => {
  return success(res, permissionCatalog);
}));

/** 角色列表 */
router.get('/', asyncHandler(async (req, res) => {
  const roles = await query(
    `SELECT r.*, (SELECT COUNT(*) FROM sys_user u WHERE u.role_id = r.id) AS user_count
       FROM sys_role r ORDER BY r.id ASC`
  );
  const list = roles.map((r) => {
    let permissions = [];
    try {
      permissions = JSON.parse(r.permissions || '[]');
    } catch (e) {
      permissions = [];
    }
    return { ...r, permissions };
  });
  return success(res, list);
}));

/** 新增角色 */
router.post('/', requirePermission('user:edit'), asyncHandler(async (req, res) => {
  const { role_code, role_name, permissions = [], remark = '' } = req.body || {};
  requireFields(req.body || {}, ['role_code', 'role_name'], ApiError);
  if (!/^[a-zA-Z][a-zA-Z0-9_]{1,31}$/.test(role_code)) {
    throw new ApiError('角色编码需以字母开头，只能包含字母、数字、下划线');
  }
  const exists = await queryOne('SELECT id FROM sys_role WHERE role_code = ?', [role_code]);
  if (exists) throw new ApiError('角色编码已存在');

  const result = await execute(
    'INSERT INTO sys_role (role_code, role_name, permissions, remark) VALUES (?, ?, ?, ?)',
    [role_code, role_name, JSON.stringify(permissions), remark]
  );
  return success(res, { id: result.insertId }, '角色新增成功');
}));

/** 编辑角色与权限（内置管理员角色始终拥有全部权限） */
router.put('/:id', requirePermission('user:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { role_name, permissions = [], remark = '' } = req.body || {};
  const role = await queryOne('SELECT * FROM sys_role WHERE id = ?', [id]);
  if (!role) throw new ApiError('角色不存在', 404);

  const finalPermissions = role.role_code === 'admin' ? ['*'] : permissions;
  await execute('UPDATE sys_role SET role_name = ?, permissions = ?, remark = ? WHERE id = ?', [
    (role_name || role.role_name).trim(),
    JSON.stringify(finalPermissions),
    remark,
    id
  ]);
  return success(res, null, '角色修改成功');
}));

/** 删除角色（内置角色与有用户的角色不可删除） */
router.delete('/:id', requirePermission('user:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const role = await queryOne('SELECT * FROM sys_role WHERE id = ?', [id]);
  if (!role) throw new ApiError('角色不存在', 404);
  if (['admin', 'operator', 'viewer'].includes(role.role_code)) {
    throw new ApiError('系统内置角色不能删除');
  }
  const used = await queryOne('SELECT COUNT(*) AS total FROM sys_user WHERE role_id = ?', [id]);
  if (used.total > 0) throw new ApiError('该角色下还有用户，不能删除');

  await execute('DELETE FROM sys_role WHERE id = ?', [id]);
  return success(res, null, '角色已删除');
}));

module.exports = router;