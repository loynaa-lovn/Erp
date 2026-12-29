/**
 * 全局异常处理 & 404 处理中间件
 * 所有接口都返回统一格式，前端只需判断 code 字段
 */
function notFound(req, res) {
  res.status(404).json({ code: 404, message: `接口不存在：${req.method} ${req.path}`, data: null });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[服务器异常]', err);
  }
  res.status(status).json({
    code: status,
    message: err.message || '服务器内部错误',
    data: null
  });
}

module.exports = { notFound, errorHandler };