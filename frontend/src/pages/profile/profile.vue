<script setup>
import { reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { authApi } from '../../api/index';
import { getAiHealth } from '../../utils/ai';
import { checkAuth } from '../../utils/guard';
import { clearLogin, hasPermission, setUser, store } from '../../utils/store';
import FormPopup from '../../components/FormPopup.vue';

const profile = ref(store.user || {});
const aiStatus = ref(null);
const aiChecking = ref(true);

const showProfileForm = ref(false);
const profileSaving = ref(false);
const profileForm = reactive({ real_name: '', phone: '', email: '' });

const showPasswordForm = ref(false);
const passwordSaving = ref(false);
const passwordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });

const menuItems = [
  { title: '智能助手', desc: '语音问答 / 报告生成', path: '/pages/ai/chat', permission: 'ai:use' },
  { title: '用户管理', desc: '账号与角色分配', path: '/pages/system/users', permission: 'user:view' },
  { title: '角色权限', desc: '菜单与按钮权限配置', path: '/pages/system/roles', permission: 'user:view' },
  { title: '操作日志', desc: '审计所有写操作', path: '/pages/system/logs', permission: 'log:view' }
];

onShow(() => {
  if (!checkAuth()) return;
  loadProfile();
  loadAiStatus();
});

async function loadProfile() {
  try {
    const data = await authApi.profile();
    profile.value = data;
    setUser(data);
  } catch (e) {
    // 统一错误提示
  }
}

async function loadAiStatus() {
  aiChecking.value = true;
  try {
    aiStatus.value = await getAiHealth();
  } catch (e) {
    aiStatus.value = null;
  } finally {
    aiChecking.value = false;
  }
}

function visibleMenus() {
  return menuItems.filter((item) => hasPermission(item.permission));
}

function goPage(path) {
  uni.navigateTo({ url: path });
}

function openProfileForm() {
  profileForm.real_name = profile.value.real_name || '';
  profileForm.phone = profile.value.phone || '';
  profileForm.email = profile.value.email || '';
  showProfileForm.value = true;
}

async function saveProfile() {
  if (!profileForm.real_name.trim()) return uni.showToast({ title: '请输入姓名', icon: 'none' });
  profileSaving.value = true;
  try {
    await authApi.updateProfile({ ...profileForm });
    uni.showToast({ title: '资料已更新', icon: 'success' });
    showProfileForm.value = false;
    loadProfile();
  } catch (e) {
    // 统一错误提示
  } finally {
    profileSaving.value = false;
  }
}

function openPasswordForm() {
  passwordForm.oldPassword = '';
  passwordForm.newPassword = '';
  passwordForm.confirmPassword = '';
  showPasswordForm.value = true;
}

async function savePassword() {
  if (!passwordForm.oldPassword) return uni.showToast({ title: '请输入原密码', icon: 'none' });
  if (!passwordForm.newPassword || passwordForm.newPassword.length < 6) {
    return uni.showToast({ title: '新密码至少6位', icon: 'none' });
  }
  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
    return uni.showToast({ title: '两次输入的新密码不一致', icon: 'none' });
  }

  passwordSaving.value = true;
  try {
    await authApi.changePassword({
      oldPassword: passwordForm.oldPassword,
      newPassword: passwordForm.newPassword
    });
    uni.showToast({ title: '密码已修改，请重新登录', icon: 'success' });
    clearLogin();
    setTimeout(() => uni.reLaunch({ url: '/pages/login/login' }), 800);
  } catch (e) {
    // 统一错误提示
  } finally {
    passwordSaving.value = false;
  }
}

function logout() {
  uni.showModal({
    title: '退出登录',
    content: '确定退出当前账号吗？',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await authApi.logout();
      } catch (e) {
        // 退出失败也清除本地状态
      }
      clearLogin();
      uni.reLaunch({ url: '/pages/login/login' });
    }
  });
}
</script>

<template>
  <view class="page">
    <view class="profile-card">
      <view class="avatar">{{ (profile.real_name || '用').slice(0, 1) }}</view>
      <view style="flex: 1">
        <view class="name">{{ profile.real_name || '未登录' }}</view>
        <view class="role">{{ profile.role_name }} · @{{ profile.username }}</view>
        <view class="contact">{{ profile.phone || '未填写手机号' }} · {{ profile.email || '未填写邮箱' }}</view>
      </view>
    </view>

    <view class="card">
      <view class="section-title">
        <text>AI 服务状态</text>
        <text class="tag" :class="aiStatus ? 'tag-green' : 'tag-orange'">
          {{ aiChecking ? '检测中' : aiStatus ? '已连接' : '未连接' }}
        </text>
      </view>
      <view v-if="aiStatus" class="small muted">
        模型：{{ aiStatus.llm_enabled ? aiStatus.llm_model : '未配置大模型，使用内置规则引擎' }}
      </view>
      <view v-else-if="!aiChecking" class="small muted">
        FastAPI 服务未启动，AI 对话与语音识别不可用（不影响业务功能）
      </view>
      <view class="small muted mt8">数据库：{{ aiStatus ? aiStatus.database : '-' }}</view>
    </view>

    <view class="card menu-card">
      <view v-for="item in visibleMenus()" :key="item.path" class="menu-row" @click="goPage(item.path)">
        <view>
          <view class="bold">{{ item.title }}</view>
          <view class="small muted">{{ item.desc }}</view>
        </view>
        <text class="muted">›</text>
      </view>
    </view>

    <view class="card menu-card">
      <view class="menu-row" @click="openProfileForm">
        <view>
          <view class="bold">个人资料</view>
          <view class="small muted">修改姓名、手机号与邮箱</view>
        </view>
        <text class="muted">›</text>
      </view>
      <view class="menu-row" @click="openPasswordForm">
        <view>
          <view class="bold">修改密码</view>
          <view class="small muted">密码使用 bcrypt 加密存储</view>
        </view>
        <text class="muted">›</text>
      </view>
      <view class="menu-row" @click="logout">
        <view>
          <view class="bold" style="color: #f04438">退出登录</view>
          <view class="small muted">清除本地登录状态</view>
        </view>
        <text class="muted">›</text>
      </view>
    </view>

    <view class="small muted" style="text-align: center; margin-top: 14px">
      小微企业简易 ERP 管理系统 · v1.0.0
    </view>

    <FormPopup
      :visible="showProfileForm"
      title="编辑个人资料"
      :loading="profileSaving"
      @close="showProfileForm = false"
      @confirm="saveProfile"
    >
      <view class="field">
        <text class="field-label">姓名 *</text>
        <input class="field-input" v-model="profileForm.real_name" />
      </view>
      <view class="field">
        <text class="field-label">手机号</text>
        <input class="field-input" v-model="profileForm.phone" />
      </view>
      <view class="field">
        <text class="field-label">邮箱</text>
        <input class="field-input" v-model="profileForm.email" />
      </view>
    </FormPopup>

    <FormPopup
      :visible="showPasswordForm"
      title="修改密码"
      :loading="passwordSaving"
      @close="showPasswordForm = false"
      @confirm="savePassword"
    >
      <view class="field">
        <text class="field-label">原密码 *</text>
        <input class="field-input" v-model="passwordForm.oldPassword" password />
      </view>
      <view class="field">
        <text class="field-label">新密码 *（至少6位）</text>
        <input class="field-input" v-model="passwordForm.newPassword" password />
      </view>
      <view class="field">
        <text class="field-label">确认新密码 *</text>
        <input class="field-input" v-model="passwordForm.confirmPassword" password />
      </view>
    </FormPopup>
  </view>
</template>

<style scoped>
.profile-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: linear-gradient(135deg, #2f5bea, #4f7bff);
  border-radius: 14px;
  padding: 20px 16px;
  color: #fff;
  margin-bottom: 12px;
}

.avatar {
  width: 54px;
  height: 54px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  font-weight: 700;
  flex-shrink: 0;
}

.name {
  font-size: 19px;
  font-weight: 700;
}

.role {
  font-size: 12px;
  opacity: 0.9;
  margin-top: 4px;
}

.contact {
  font-size: 11px;
  opacity: 0.78;
  margin-top: 4px;
}

.menu-card {
  padding: 4px 14px;
}

.menu-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}

.menu-row:last-child {
  border-bottom: none;
}
</style>