<script setup>
import { ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { authApi } from '../../api/index';
import { setLogin, store } from '../../utils/store';

const username = ref('admin');
const password = ref('123456');
const loading = ref(false);

const demoAccounts = [
  { label: '管理员', username: 'admin', desc: '全部权限' },
  { label: '业务操作员', username: 'operator', desc: '业务录入' },
  { label: '只读查看员', username: 'viewer', desc: '仅查看' }
];

onShow(() => {
  if (store.token) {
    uni.reLaunch({ url: '/pages/index/index' });
  }
});

function fillAccount(item) {
  username.value = item.username;
  password.value = '123456';
}

async function handleLogin() {
  if (!username.value.trim()) {
    uni.showToast({ title: '请输入账号', icon: 'none' });
    return;
  }
  if (!password.value) {
    uni.showToast({ title: '请输入密码', icon: 'none' });
    return;
  }

  loading.value = true;
  try {
    const data = await authApi.login({
      username: username.value.trim(),
      password: password.value
    });
    setLogin(data.token, data.user);
    uni.showToast({ title: '登录成功', icon: 'success' });
    setTimeout(() => uni.reLaunch({ url: '/pages/index/index' }), 400);
  } catch (e) {
    // 错误提示已在 request 中统一处理
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <view class="login-page">
    <view class="brand">
      <view class="brand-logo">ERP</view>
      <view class="brand-title">小微企业简易 ERP</view>
      <view class="brand-sub">客户 · 库存 · 订单 · 数据看板一体化管理</view>
    </view>

    <view class="login-card">
      <view class="login-title">账号登录</view>
      <view class="field">
        <text class="field-label">登录账号</text>
        <input class="field-input" v-model="username" placeholder="请输入登录账号" @confirm="handleLogin" />
      </view>
      <view class="field">
        <text class="field-label">登录密码</text>
        <input
          class="field-input"
          v-model="password"
          password
          placeholder="请输入登录密码"
          @confirm="handleLogin"
        />
      </view>
      <view class="btn btn-primary btn-block login-btn" @click="handleLogin">
        {{ loading ? '登录中...' : '登 录' }}
      </view>

      <view class="demo-title">演示账号（密码均为 123456，点击自动填充）</view>
      <view class="demo-list">
        <view v-for="item in demoAccounts" :key="item.username" class="demo-item" @click="fillAccount(item)">
          <view class="demo-name">{{ item.label }}</view>
          <view class="demo-account">{{ item.username }}</view>
          <view class="demo-desc">{{ item.desc }}</view>
        </view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  background: linear-gradient(160deg, #2f5bea 0%, #4d7cff 45%, #f5f7fb 45%, #f5f7fb 100%);
  padding: 0 18px 30px;
}

.brand {
  padding: 70px 6px 26px;
  color: #fff;
}

.brand-logo {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 17px;
  margin-bottom: 16px;
}

.brand-title {
  font-size: 25px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.brand-sub {
  font-size: 12px;
  opacity: 0.85;
  margin-top: 8px;
}

.login-card {
  background: #fff;
  border-radius: 16px;
  padding: 22px 18px 18px;
  box-shadow: 0 12px 30px rgba(16, 24, 40, 0.12);
  max-width: 460px;
  margin: 0 auto;
}

.login-title {
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 18px;
}

.login-btn {
  height: 44px;
  margin-top: 6px;
  font-size: 15px;
  border-radius: 10px;
}

.demo-title {
  font-size: 11px;
  color: var(--muted);
  margin: 18px 0 8px;
}

.demo-list {
  display: flex;
  gap: 8px;
}

.demo-item {
  flex: 1;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 6px;
  text-align: center;
  background: #fcfcfd;
}

.demo-name {
  font-size: 11px;
  font-weight: 600;
}

.demo-account {
  font-size: 11px;
  color: var(--primary);
  margin-top: 3px;
}

.demo-desc {
  font-size: 10px;
  color: var(--muted);
  margin-top: 2px;
}

@media (min-width: 720px) {
  .brand {
    text-align: center;
    padding-top: 90px;
  }
  .brand-logo {
    margin: 0 auto 16px;
  }
}
</style>