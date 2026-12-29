/**
 * 统一返回格式工具
 * 成功：{ code: 0, message: '操作成功', data: ... }
 * 失败：{ code: 400/401/403/404/500, message: '错误说明', data: null }
 */

function success(res, data = null, message = '操作成功') {
  return res.json({ code: 0, message, data });
}

/** 分页数据结构 */
function pageData(list, total, page, pageSize) {
  return {
    list,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize) || 0
  };
}

/** 业务异常，交给全局错误中间件统一处理 */
class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

/** 包装 async 路由，自动捕获异常 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** 解析分页参数 */
function getPager(req) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 10));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** 去掉对象中的 undefined / null 空值，便于动态拼接 SQL */
function compact(obj) {
  const result = {};
  Object.keys(obj).forEach((key) => {
    if (obj[key] !== undefined && obj[key] !== null) result[key] = obj[key];
  });
  return result;
}

module.exports = { success, pageData, ApiError, asyncHandler, getPager, compact };