/**
 * FastAPI AI 服务调用封装
 * 与业务后端分开端口（默认 8000），统一处理返回格式
 */
import { AI_BASE } from './config';

function aiRequest(url, method = 'POST', data = {}, options = {}) {
  const { loading = false, silent = false } = options;
  return new Promise((resolve, reject) => {
    if (loading) uni.showLoading({ title: 'AI 思考中', mask: true });

    uni.request({
      url: `${AI_BASE}${url}`,
      method,
      data,
      timeout: 60000,
      header: { 'Content-Type': 'application/json' },
      success(res) {
        const body = res.data || {};
        if (res.statusCode >= 200 && res.statusCode < 300 && body.code === 0) {
          resolve(body.data);
          return;
        }
        const message = body.message || body.detail || `AI 服务请求失败（${res.statusCode}）`;
        if (!silent) uni.showToast({ title: message, icon: 'none' });
        reject(new Error(message));
      },
      fail(err) {
        const message = '无法连接 AI 服务，请先启动 FastAPI（端口 8000）';
        if (!silent) uni.showToast({ title: message, icon: 'none' });
        reject(new Error(err.errMsg || message));
      },
      complete() {
        if (loading) uni.hideLoading();
      }
    });
  });
}

/** 健康检查：AI 服务是否可用、是否已配置大模型 */
export function getAiHealth() {
  return aiRequest('/api/ai/health', 'GET', {}, { silent: true });
}

/** 快捷问题 */
export function getSuggestions() {
  return aiRequest('/api/ai/suggestions', 'GET', {}, { silent: true });
}

/** 智能对话 */
export function aiChat(message, history = []) {
  return aiRequest('/api/ai/chat', 'POST', { message, history }, { loading: true });
}

/** 智能文本生成 */
export function aiGenerate(type, context = '', customerName = '') {
  return aiRequest('/api/ai/generate', 'POST', { type, context, customerName }, { loading: true });
}

/** 上传录音文件进行语音识别（小程序 / App 兜底方案） */
export function uploadSpeech(filePath) {
  return new Promise((resolve, reject) => {
    uni.showLoading({ title: '识别中', mask: true });
    uni.uploadFile({
      url: `${AI_BASE}/api/ai/speech/recognize`,
      filePath,
      name: 'file',
      timeout: 60000,
      success(res) {
        let body = {};
        try {
          body = JSON.parse(res.data);
        } catch (e) {
          body = {};
        }
        if (body.code === 0 && body.data) {
          resolve(body.data.text);
        } else {
          const message = body.message || body.detail || '语音识别失败';
          uni.showToast({ title: message, icon: 'none' });
          reject(new Error(message));
        }
      },
      fail(err) {
        uni.showToast({ title: '语音上传失败，请检查 AI 服务', icon: 'none' });
        reject(new Error(err.errMsg || '语音上传失败'));
      },
      complete() {
        uni.hideLoading();
      }
    });
  });
}