/**
 * 网络请求封装
 * 1. 自动携带 JWT
 * 2. 统一处理后端返回格式 { code, message, data }
 * 3. 401 自动跳转登录页
 */
import { store, clearLogin } from './store';
import { API_BASE } from './config';

let redirecting = false;

function handleUnauthorized() {
  clearLogin();
  if (redirecting) return;
  redirecting = true;
  uni.showToast({ title: '登录已失效，请重新登录', icon: 'none' });
  setTimeout(() => {
    redirecting = false;
    uni.reLaunch({ url: '/pages/login/login' });
  }, 600);
}

export function request(options) {
  const { url, method = 'GET', data = {}, loading = false, silent = false } = options;

  return new Promise((resolve, reject) => {
    if (loading) uni.showLoading({ title: '加载中', mask: true });

    uni.request({
      url: `${API_BASE}${url}`,
      method,
      data,
      timeout: 20000,
      header: {
        'Content-Type': 'application/json',
        Authorization: store.token ? `Bearer ${store.token}` : ''
      },
      success(res) {
        const body = res.data || {};
        if (res.statusCode === 401) {
          handleUnauthorized();
          reject(new Error(body.message || '登录已失效'));
          return;
        }
        if (body.code === 0) {
          resolve(body.data);
          return;
        }
        const message = body.message || `请求失败（${res.statusCode}）`;
        if (!silent) uni.showToast({ title: message, icon: 'none' });
        reject(new Error(message));
      },
      fail(err) {
        if (!silent) uni.showToast({ title: '网络异常，请检查后端服务是否启动', icon: 'none' });
        reject(new Error(err.errMsg || '网络异常'));
      },
      complete() {
        if (loading) uni.hideLoading();
      }
    });
  });
}

export const get = (url, data, options = {}) => request({ url, method: 'GET', data, ...options });
export const post = (url, data, options = {}) => request({ url, method: 'POST', data, ...options });
export const put = (url, data, options = {}) => request({ url, method: 'PUT', data, ...options });
export const del = (url, data, options = {}) => request({ url, method: 'DELETE', data, ...options });