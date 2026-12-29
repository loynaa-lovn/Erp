/**
 * 轻量全局状态：保存 token 与当前用户
 * 不引入 Pinia/Vuex，使用 Vue3 的 reactive，便于课程理解
 */
import { reactive } from 'vue';

export const store = reactive({
  token: uni.getStorageSync('erp_token') || '',
  user: uni.getStorageSync('erp_user') || null
});

/** 登录成功后保存状态 */
export function setLogin(token, user) {
  store.token = token;
  store.user = user;
  uni.setStorageSync('erp_token', token);
  uni.setStorageSync('erp_user', user);
}

/** 更新用户信息（资料修改后） */
export function setUser(user) {
  store.user = user;
  uni.setStorageSync('erp_user', user);
}

/** 退出登录 */
export function clearLogin() {
  store.token = '';
  store.user = null;
  uni.removeStorageSync('erp_token');
  uni.removeStorageSync('erp_user');
}

/** 权限判断：管理员拥有 * 全部权限 */
export function hasPermission(code) {
  const permissions = (store.user && store.user.permissions) || [];
  return permissions.includes('*') || permissions.includes(code);
}

export function isAdmin() {
  return !!store.user && store.user.role_code === 'admin';
}