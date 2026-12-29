/**
 * 权限校验工具：页面进入时调用
 */
import { store, hasPermission } from './store';

/**
 * @param {string} permission 页面所需权限编码，不传只校验登录
 * @returns {boolean} 是否允许继续加载页面
 */
export function checkAuth(permission) {
  if (!store.token) {
    uni.reLaunch({ url: '/pages/login/login' });
    return false;
  }
  if (permission && !hasPermission(permission)) {
    uni.showToast({ title: '当前角色没有访问权限', icon: 'none' });
    setTimeout(() => {
      const pages = getCurrentPages();
      if (pages.length > 1) uni.navigateBack();
      else uni.switchTab({ url: '/pages/index/index' });
    }, 500);
    return false;
  }
  return true;
}