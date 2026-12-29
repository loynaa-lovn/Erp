/**
 * 员工管理接口
 * GET    /api/employees            分页列表（岗位/状态/入职时间范围/关键词）
 * GET    /api/employees/positions  岗位下拉选项
 * GET    /api/employees/:id        员工详情
 * POST   /api/employees            新增
 * PUT    /api/employees/:id        编辑
 * DELETE /api/employees/:id        删除
 */
const express = require('express');
const { query, queryOne, execute } = require('../config/db');
const { success, pageData, ApiError, asyncHandler, getPager } = require('../utils/response');
const { requireFields } = require('../utils/helper');
const { authRequired, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authRequired);

/** 岗位选项（供筛选下拉使用） */
router.get('/positions', asyncHandler(async (req, res) => {
  const rows = await query('SELECT DISTINCT position FROM hr_employee ORDER BY position');
  return success(res, rows.map((r) => r.position));
}));

/** 分页查询 */
router.get('/', requirePermission('employee:view'), asyncHandler(async (req, res) => {
  const { page, pageSize, offset } = getPager(req);
  const { keyword = '', position = '', status = '', hireStart = '', hireEnd = '' } = req.query;

  const where = [];
  const params = [];
  if (keyword.trim()) {
    where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ?)');
    const like = `%${keyword.trim()}%`;
    params.push(like, like, like);
  }
  if (position) {
    where.push('position = ?');
    params.push(position);
  }
  if (status) {
    where.push('status = ?');
    params.push(status);
  }
  if (hireStart) {
    where.push('hire_date >= ?');
    params.push(hireStart);
  }
  if (hireEnd) {
    where.push('hire_date <= ?');
    params.push(hireEnd);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const totalRow = await queryOne(`SELECT COUNT(*) AS total FROM hr_employee ${whereSql}`, params);
  const list = await query(
    `SELECT * FROM hr_employee ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );
  return success(res, pageData(list, totalRow.total, page, pageSize));
}));

/** 员工详情 */
router.get('/:id', requirePermission('employee:view'), asyncHandler(async (req, res) => {
  const employee = await queryOne('SELECT * FROM hr_employee WHERE id = ?', [req.params.id]);
  if (!employee) throw new ApiError('员工不存在', 404);
  return success(res, employee);
}));

/** 新增员工 */
router.post('/', requirePermission('employee:add'), asyncHandler(async (req, res) => {
  const { name, position, phone = '', email = '', hire_date, status = '在职', remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name', 'position', 'hire_date'], ApiError);
  if (!['在职', '离职'].includes(status)) throw new ApiError('员工状态不正确');

  const result = await execute(
    `INSERT INTO hr_employee (name, position, phone, email, hire_date, status, remark)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [name.trim(), position.trim(), phone, email, hire_date, status, remark]
  );
  return success(res, { id: result.insertId }, '员工新增成功');
}));

/** 编辑员工 */
router.put('/:id', requirePermission('employee:edit'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const { name, position, phone = '', email = '', hire_date, status = '在职', remark = '' } = req.body || {};
  requireFields(req.body || {}, ['name', 'position', 'hire_date'], ApiError);

  const exists = await queryOne('SELECT id FROM hr_employee WHERE id = ?', [id]);
  if (!exists) throw new ApiError('员工不存在', 404);
  if (!['在职', '离职'].includes(status)) throw new ApiError('员工状态不正确');

  await execute(
    `UPDATE hr_employee SET name = ?, position = ?, phone = ?, email = ?, hire_date = ?, status = ?, remark = ?
      WHERE id = ?`,
    [name.trim(), position.trim(), phone, email, hire_date, status, remark, id]
  );
  return success(res, null, '员工修改成功');
}));

/** 删除员工 */
router.delete('/:id', requirePermission('employee:delete'), asyncHandler(async (req, res) => {
  const result = await execute('DELETE FROM hr_employee WHERE id = ?', [req.params.id]);
  if (!result.affectedRows) throw new ApiError('员工不存在', 404);
  return success(res, null, '员工已删除');
}));

module.exports = router;