<script setup>
import { onLaunch } from '@dcloudio/uni-app';
import { store } from './utils/store';

onLaunch(() => {
  // 未登录时统一跳转到登录页
  if (!store.token) {
    uni.reLaunch({ url: '/pages/login/login' });
  }
});
</script>

<style>
/* ============ 全局主题变量与基础样式（H5 / 小程序通用） ============ */
page,
:root {
  --primary: #2f5bea;
  --primary-dark: #1f47c9;
  --primary-light: #eef3ff;
  --success: #12b76a;
  --success-light: #e8f8f0;
  --warning: #f79009;
  --warning-light: #fff6e6;
  --danger: #f04438;
  --danger-light: #feeceb;
  --text: #1d2939;
  --muted: #667085;
  --border: #eaecf0;
  --bg: #f5f7fb;
  --card: #ffffff;
  background-color: var(--bg);
  color: var(--text);
  font-size: 14px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

view,
text,
input,
textarea,
button {
  box-sizing: border-box;
}

.page {
  padding: 12px 12px 28px;
  max-width: 1120px;
  margin: 0 auto;
}

.page-title {
  font-size: 19px;
  font-weight: 700;
  color: var(--text);
}

.page-subtitle {
  font-size: 12px;
  color: var(--muted);
  margin-top: 4px;
}

.card {
  background: var(--card);
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 1px 2px rgba(16, 24, 40, 0.04);
  border: 1px solid var(--border);
}

.card + .card {
  margin-top: 12px;
}

.section-title {
  font-size: 15px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.section-title .extra {
  font-size: 12px;
  font-weight: 400;
  color: var(--primary);
}

.muted {
  color: var(--muted);
}

.small {
  font-size: 12px;
}

.bold {
  font-weight: 600;
}

.flex {
  display: flex;
  align-items: center;
}

.flex-between {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.flex-wrap {
  flex-wrap: wrap;
}

.mt8 { margin-top: 8px; }
.mt12 { margin-top: 12px; }
.ml8 { margin-left: 8px; }
.mr8 { margin-right: 8px; }

/* 按钮 */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  border: 1px solid var(--border);
  background: #fff;
  color: var(--text);
  line-height: 1;
}

.btn-primary {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}

.btn-danger {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}

.btn-ghost {
  background: var(--primary-light);
  border-color: transparent;
  color: var(--primary);
}

.btn-sm {
  height: 30px;
  padding: 0 10px;
  font-size: 12px;
  border-radius: 7px;
}

.btn + .btn {
  margin-left: 8px;
}

.btn-block {
  width: 100%;
  display: flex;
}

.btn[disabled],
.btn.disabled {
  opacity: 0.55;
}

/* 表单 */
.field {
  margin-bottom: 12px;
}

.field-label {
  display: block;
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 6px;
}

.field-input,
.field-textarea,
.field-picker {
  width: 100%;
  min-height: 38px;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
  background: #fff;
  color: var(--text);
}

.field-textarea {
  height: 78px;
}

.field-picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.field-picker .placeholder {
  color: #98a2b3;
}

.form-grid {
  display: flex;
  flex-wrap: wrap;
  margin: 0 -6px;
}

.form-grid .field {
  width: 100%;
  padding: 0 6px;
}

@media (min-width: 720px) {
  .form-grid .field.half {
    width: 50%;
  }
}

/* 标签 */
.tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 18px;
  background: #f2f4f7;
  color: var(--muted);
}

.tag-blue { background: var(--primary-light); color: var(--primary); }
.tag-green { background: var(--success-light); color: var(--success); }
.tag-orange { background: var(--warning-light); color: var(--warning); }
.tag-red { background: var(--danger-light); color: var(--danger); }
.tag-gray { background: #f2f4f7; color: var(--muted); }

/* 筛选区 */
.filter-card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px;
  margin-bottom: 12px;
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.search-input {
  flex: 1;
  min-width: 150px;
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0 10px;
  font-size: 13px;
  background: #f9fafb;
}

.filter-select {
  height: 36px;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 0 10px;
  font-size: 13px;
  background: #fff;
  color: var(--text);
  min-width: 108px;
}

/* 列表卡片 */
.item-card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 10px;
}

.item-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.item-title {
  font-size: 15px;
  font-weight: 600;
}

.item-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--muted);
}

.item-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}

.item-actions .btn + .btn {
  margin-left: 0;
}

/* 空状态 */
.empty {
  text-align: center;
  padding: 36px 12px;
  color: #98a2b3;
  font-size: 13px;
}

/* 弹窗 */
.mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(16, 24, 40, 0.45);
  z-index: 998;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.popup {
  width: 100%;
  max-width: 560px;
  max-height: 86vh;
  background: #fff;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.popup-header {
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 700;
}

.popup-close {
  color: var(--muted);
  font-size: 20px;
  line-height: 1;
  padding: 2px 6px;
}

.popup-body {
  padding: 14px 16px;
  overflow-y: auto;
}

.popup-footer {
  padding: 12px 16px;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: flex-end;
  background: #fcfcfd;
}

/* 分页 */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 14px 0 4px;
  font-size: 12px;
  color: var(--muted);
}

/* 状态卡片 */
.stat-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.stat-card {
  flex: 1 1 30%;
  min-width: 104px;
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px;
}

.stat-value {
  font-size: 23px;
  font-weight: 700;
  margin-top: 4px;
}

.stat-label {
  font-size: 12px;
  color: var(--muted);
}

.stat-card.warn .stat-value {
  color: var(--warning);
}

/* 快捷入口 */
.quick-grid {
  display: flex;
  flex-wrap: wrap;
  margin: -5px;
}

.quick-item {
  width: 25%;
  padding: 5px;
}

@media (min-width: 720px) {
  .quick-item {
    width: 12.5%;
  }
}

.quick-inner {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 4px;
  text-align: center;
}

.quick-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  margin: 0 auto 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
}

.quick-text {
  font-size: 11px;
  color: var(--text);
}

/* 简易柱状图 */
.chart {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  height: 150px;
  padding: 10px 0 0;
}

.bar-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  justify-content: flex-end;
}

.bar-wrap {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.bar {
  width: 60%;
  max-width: 26px;
  background: linear-gradient(180deg, #6f95ff, #2f5bea);
  border-radius: 6px 6px 2px 2px;
  min-height: 3px;
}

.bar-label {
  font-size: 10px;
  color: var(--muted);
  margin-top: 6px;
}

.rank-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.rank-index {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--primary-light);
  color: var(--primary);
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 8px;
}

.rank-body {
  flex: 1;
}

.rank-name {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  margin-bottom: 5px;
}

.rank-track {
  height: 7px;
  background: #eef1f6;
  border-radius: 999px;
  overflow: hidden;
}

.rank-fill {
  height: 100%;
  background: linear-gradient(90deg, #6f95ff, #2f5bea);
  border-radius: 999px;
}

/* 详情 */
.detail-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px dashed var(--border);
  font-size: 13px;
}

.detail-row:last-child {
  border-bottom: none;
}

.detail-label {
  color: var(--muted);
  flex-shrink: 0;
}

.detail-value {
  text-align: right;
  word-break: break-all;
}

.total-line {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0 0;
  font-weight: 700;
}

.total-amount {
  color: var(--danger);
  font-size: 20px;
}

/* 数量步进 */
.qty-row {
  display: flex;
  align-items: center;
}

.qty-btn {
  width: 28px;
  height: 28px;
  border: 1px solid var(--border);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  color: var(--muted);
  background: #fff;
}

.qty-input {
  width: 52px;
  height: 28px;
  border: 1px solid var(--border);
  border-radius: 6px;
  text-align: center;
  margin: 0 6px;
  font-size: 13px;
}

/* AI 对话 */
.chat-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--bg);
}

.chat-list {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
}

.msg {
  display: flex;
  margin-bottom: 14px;
}

.msg.user {
  justify-content: flex-end;
}

.msg-bubble {
  max-width: 82%;
  padding: 10px 12px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.msg.ai .msg-bubble {
  background: #fff;
  border: 1px solid var(--border);
  border-top-left-radius: 4px;
}

.msg.user .msg-bubble {
  background: var(--primary);
  color: #fff;
  border-top-right-radius: 4px;
}

.msg-role {
  font-size: 10px;
  color: #98a2b3;
  margin-bottom: 4px;
}

.chat-input-bar {
  background: #fff;
  border-top: 1px solid var(--border);
  padding: 8px 10px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.chat-input {
  flex: 1;
  height: 38px;
  border: 1px solid var(--border);
  border-radius: 19px;
  padding: 0 14px;
  font-size: 13px;
  background: #f9fafb;
}

.chat-send {
  height: 38px;
  padding: 0 16px;
  border-radius: 19px;
  background: var(--primary);
  color: #fff;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}

.mic-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--primary-light);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}

.mic-btn.recording {
  background: var(--danger);
  color: #fff;
}

.suggestion-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 6px 0;
}

.suggestion-chip {
  font-size: 11px;
  padding: 5px 9px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--border);
  color: var(--muted);
}
</style>