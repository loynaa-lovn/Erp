/**
 * 通用小工具：单号生成、参数校验、脱敏
 */

/** 生成业务单号，如 SO20261206143025123 */
function generateOrderNo(prefix) {
  const d = new Date();
  const pad = (n, len = 2) => String(n).padStart(len, '0');
  const datePart =
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    pad(d.getSeconds()) +
    pad(d.getMilliseconds(), 3);
  const random = pad(Math.floor(Math.random() * 100), 2);
  return prefix + datePart + random; // 总长度不超过 32
}

/** 校验必填字段，缺失时抛出业务异常 */
function requireFields(body, fields, ApiError) {
  const missing = fields.filter((f) => {
    const v = body[f];
    return v === undefined || v === null || String(v).trim() === '';
  });
  if (missing.length) {
    throw new ApiError(`缺少必填参数：${missing.join('、')}`);
  }
}

/** 校验正整数 */
function isPositiveInt(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0;
}

/** 校验非负数字 */
function isNonNegativeNumber(value) {
  return value !== '' && !Number.isNaN(Number(value)) && Number(value) >= 0;
}

/** 日志参数脱敏，避免明文密码落库 */
function sanitizeParams(body = {}) {
  const copy = { ...body };
  ['password', 'oldPassword', 'newPassword', 'confirmPassword'].forEach((key) => {
    if (copy[key] !== undefined) copy[key] = '******';
  });
  return JSON.stringify(copy).slice(0, 1500);
}

module.exports = { generateOrderNo, requireFields, isPositiveInt, isNonNegativeNumber, sanitizeParams };