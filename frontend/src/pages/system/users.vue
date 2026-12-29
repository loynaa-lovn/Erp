<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { roleApi, userApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { datetime } from '../../utils/format';
import FormPopup from '../../components/FormPopup.vue';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const roles = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);

const filters = reactive({ keyword: '', roleId: '', status: '' });

const showForm = ref(false);
const saving = ref(false);
const editingId = ref(null);
const form = reactive({
  username: '',
  password: '',
  real_name: '',
  phone: '',
  email: '',
  role_id: '',
  status: 1
});

const canAdd = hasPermission('user:add');
const canEdit = hasPermission('user:edit');
const canDelete = hasPermission('user:delete');

onLoad(() => {
  if (!checkAuth('user:view')) return;
  loadRoles();
  loadList();
});

async function loadRoles() {
  try {
    roles.value = await roleApi.list();
  } catch (e) {
    roles.value = [];
  }
}

function roleNameOf(value) {
  const role = roles.value.find((r) => String(r.id) === String(value));
  return role ? role.role_name : '';
}

async function loadList() {
  loading.value = true;
  try {
    const data = await userApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      roleId: filters.roleId,
      status: filters.status
    });
    list.value = data.list;
    total.value = data.total;
  } finally {
    loading.value = false;
  }
}

function search() {
  page.value = 1;
  loadList();
}

function reset() {
  filters.keyword = '';
  filters.roleId = '';
  filters.status = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function pickRole(e) {
  if (e.detail.value === 0) filters.roleId = '';
  else filters.roleId = roles.value[e.detail.value - 1].id;
}

function openCreate() {
  editingId.value = null;
  Object.assign(form, {
    username: '',
    password: '123456',
    real_name: '',
    phone: '',
    email: '',
    role_id: roles.value.length ? roles.value[0].id : '',
    status: 1
  });
  showForm.value = true;
}

function openEdit(item) {
  editingId.value = item.id;
  Object.assign(form, {
    username: item.username,
    password: '',
    real_name: item.real_name,
    phone: item.phone || '',
    email: item.email || '',
    role_id: item.role_id,
    status: item.status
  });
  showForm.value = true;
}

async function save() {
  if (!form.username.trim()) return uni.showToast({ title: '请输入登录账号', icon: 'none' });
  if (!form.real_name.trim()) return uni.showToast({ title: '请输入姓名', icon: 'none' });
  if (!form.role_id) return uni.showToast({ title: '请选择角色', icon: 'none' });
  if (!editingId.value && (!form.password || form.password.length < 6)) {
    return uni.showToast({ title: '初始密码不能少于6位', icon: 'none' });
  }

  saving.value = true;
  try {
    if (editingId.value) {
      await userApi.update(editingId.value, { ...form });
      uni.showToast({ title: '修改成功', icon: 'success' });
    } else {
      await userApi.create({ ...form });
      uni.showToast({ title: '新增成功', icon: 'success' });
    }
    showForm.value = false;
    loadList();
  } catch (e) {
    // 统一错误提示
  } finally {
    saving.value = false;
  }
}

function removeItem(item) {
  uni.showModal({
    title: '删除用户',
    content: `确定删除用户「${item.username}」吗？`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await userApi.remove(item.id);
        uni.showToast({ title: '已删除', icon: 'success' });
        if (list.value.length === 1 && page.value > 1) page.value -= 1;
        loadList();
      } catch (e) {
        // 统一错误提示
      }
    }
  });
}
</script>

<template>
  <view class="page">
    <view class="flex-between" style="margin-bottom: 10px">
      <view>
        <view class="page-title">用户管理</view>
        <view class="page-subtitle">登录账号、角色与状态管理</view>
      </view>
      <view v-if="canAdd" class="btn btn-primary btn-sm" @click="openCreate">新增用户</view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="搜索账号 / 姓名 / 手机号" @confirm="search" />
        <picker :range="['全部角色', ...roles.map((r) => r.role_name)]" @change="pickRole">
          <view class="filter-select">
            {{ filters.roleId ? roleNameOf(filters.roleId) : '全部角色' }}
          </view>
        </picker>
        <picker :range="['全部状态', '启用', '禁用']" @change="(e) => (filters.status = e.detail.value === 0 ? '' : (e.detail.value === 1 ? 1 : 0))">
          <view class="filter-select">{{ filters.status === '' ? '全部状态' : filters.status === 1 ? '启用' : '禁用' }}</view>
        </picker>
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
        <view class="btn btn-sm" @click="reset">重置</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无用户数据" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view>
          <view class="item-title">{{ item.real_name }} <text class="small muted">@{{ item.username }}</text></view>
          <view class="small muted mt8">{{ item.role_name }}</view>
        </view>
        <text class="tag" :class="item.status === 1 ? 'tag-green' : 'tag-gray'">{{ item.status === 1 ? '启用' : '禁用' }}</text>
      </view>
      <view class="item-meta">
        <text>手机：{{ item.phone || '-' }}</text>
        <text>邮箱：{{ item.email || '-' }}</text>
      </view>
      <view class="item-meta">
        <text>最近登录：{{ datetime(item.last_login) }}</text>
      </view>
      <view class="item-actions">
        <view v-if="canEdit" class="btn btn-sm btn-ghost" @click="openEdit(item)">编辑 / 重置密码</view>
        <view v-if="canDelete" class="btn btn-sm btn-danger" @click="removeItem(item)">删除</view>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />

    <FormPopup
      :visible="showForm"
      :title="editingId ? '编辑用户' : '新增用户'"
      :loading="saving"
      @close="showForm = false"
      @confirm="save"
    >
      <view class="form-grid">
        <view class="field half">
          <text class="field-label">登录账号 *</text>
          <input class="field-input" v-model="form.username" :disabled="!!editingId" placeholder="请输入登录账号" />
        </view>
        <view class="field half">
          <text class="field-label">{{ editingId ? '重置密码（留空不修改）' : '初始密码 *' }}</text>
          <input class="field-input" v-model="form.password" password placeholder="至少6位" />
        </view>
        <view class="field half">
          <text class="field-label">姓名 *</text>
          <input class="field-input" v-model="form.real_name" placeholder="请输入姓名" />
        </view>
        <view class="field half">
          <text class="field-label">手机号</text>
          <input class="field-input" v-model="form.phone" placeholder="请输入手机号" />
        </view>
        <view class="field half">
          <text class="field-label">邮箱</text>
          <input class="field-input" v-model="form.email" placeholder="请输入邮箱" />
        </view>
        <view class="field half">
          <text class="field-label">角色 *</text>
          <picker
            :range="roles.map((r) => r.role_name)"
            :value="Math.max(0, roles.findIndex((r) => String(r.id) === String(form.role_id)))"
            @change="(e) => (form.role_id = roles[e.detail.value].id)"
          >
            <view class="field-picker">
              <text>{{ roleNameOf(form.role_id) || '请选择角色' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field half">
          <text class="field-label">账号状态</text>
          <picker :range="['启用', '禁用']" :value="form.status === 1 ? 0 : 1" @change="(e) => (form.status = e.detail.value === 0 ? 1 : 0)">
            <view class="field-picker">
              <text>{{ form.status === 1 ? '启用' : '禁用' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
      </view>
    </FormPopup>
  </view>
</template>