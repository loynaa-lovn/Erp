/**
 * 格式化工具
 */

/** 金额格式化：1234.5 -> ¥1,234.50 */
export function money(value) {
  const num = Number(value || 0);
  return `¥${num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** 日期时间去掉秒：2026-12-06 10:20:30 -> 2026-12-06 10:20 */
export function datetime(value) {
  if (!value) return '-';
  return String(value).replace('T', ' ').slice(0, 16);
}

/** 只取日期部分 */
export function dateOnly(value) {
  if (!value) return '-';
  return String(value).replace('T', ' ').slice(0, 10);
}

/** 订单状态对应的标签样式 */
export function orderStatusClass(status) {
  const map = {
    待审核: 'tag-orange',
    已确认: 'tag-blue',
    已完成: 'tag-green',
    已取消: 'tag-gray'
  };
  return map[status] || 'tag-gray';
}

/** 单据状态对应的标签样式 */
export function docStatusClass(status) {
  return status === '正常' ? 'tag-green' : 'tag-gray';
}

/** 客户等级样式 */
export function levelClass(level) {
  return level === 'A' ? 'tag-green' : level === 'B' ? 'tag-blue' : 'tag-gray';
}

/** 员工状态样式 */
export function employeeStatusClass(status) {
  return status === '在职' ? 'tag-green' : 'tag-gray';
}

/** 今日日期字符串 yyyy-MM-dd */
export function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}