<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { roleApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import FormPopup from '../../components/FormPopup.vue';
import EmptyState from '../../components/EmptyState.vue';

const roles = ref([]);
const catalog = ref([]);
const loading = ref(false);

const showForm = ref(false);
const saving = ref(false);
const editingRole = ref(null);
const form = reactive({ role_code: '', role_name: '', remark: '', permissions: [] });

const canEdit = hasPermission('user:edit');

onLoad(() => {
  if (!checkAuth('user:view')) return;
  loadAll();
});

async function loadAll() {
  loading.value = true;
  try {
    const [roleData, catalogData] = await Promise.all([roleApi.list(), roleApi.permissions()]);
    roles.value = roleData;
    catalog.value = catalogData;
  } finally {
    loading.value = false;
  }
}

function permissionCount(role) {
  return role.permissions.includes('*') ? '全部权限' : `${role.permissions.length} 项权限`;
}

function openCreate() {
  editingRole.value = null;
  Object.assign(form, { role_code: '', role_name: '', remark: '', permissions: [] });
  showForm.value = true;
}

function openEdit(role) {
  editingRole.value = role;
  Object.assign(form, {
    role_code: role.role_code,
    role_name: role.role_name,
    remark: role.remark || '',
    permissions: role.permissions.includes('*') ? ['*'] : [...role.permissions]
  });
  showForm.value = true;
}

function isChecked(code) {
  return form.permissions.includes('*') || form.permissions.includes(code);
}

function togglePermission(code) {
  if (editingRole.value && editingRole.value.role_code === 'admin') return;
  const index = form.permissions.indexOf(code);
  if (index >= 0) form.permissions.splice(index, 1);
  else form.permissions.push(code);
}

async function save() {
  if (!form.role_name.trim()) return uni.showToast({ title: '请输入角色名称', icon: 'none' });
  if (!editingRole.value && !form.role_code.trim()) return uni.showToast({ title: '请输入角色编码', icon: 'none' });

  saving.value = true;
  try {
    if (editingRole.value) {
      await roleApi.update(editingRole.value.id, {
        role_name: form.role_name,
        remark: form.remark,
        permissions: form.permissions
      });
      uni.showToast({ title: '角色已修改', icon: 'success' });
    } else {
      await roleApi.create({
        role_code: form.role_code,
        role_name: form.role_name,
        remark: form.remark,
        permissions: form.permissions
      });
      uni.showToast({ title: '角色已新增', icon: 'success' });
    }
    showForm.value = false;
    loadAll();
  } catch (e) {
    // 统一错误提示
  } finally {
    saving.value = false;
  }
}

function removeRole(role) {
  uni.showModal({
    title: '删除角色',
    content: `确定删除角色「${role.role_name}」吗？`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await roleApi.remove(role.id);
        uni.showToast({ title: '已删除', icon: 'success' });
        loadAll();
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
        <view class="page-title">角色权限</view>
        <view class="page-subtitle">角色决定菜单与按钮可见性，权限即时生效</view>
      </view>
      <view v-if="canEdit" class="btn btn-primary btn-sm" @click="openCreate">新增角色</view>
    </view>

    <EmptyState v-if="!loading && roles.length === 0" text="暂无角色数据" />

    <view v-for="role in roles" :key="role.id" class="item-card">
      <view class="item-head">
        <view>
          <view class="item-title">{{ role.role_name }}</view>
          <view class="small muted mt8">编码：{{ role.role_code }} · {{ permissionCount(role) }}</view>
        </view>
        <text class="tag tag-blue">{{ role.user_count }} 个用户</text>
      </view>
      <view v-if="role.remark" class="small muted mt8">备注：{{ role.remark }}</view>
      <view class="item-actions">
        <view v-if="canEdit" class="btn btn-sm btn-ghost" @click="openEdit(role)">配置权限</view>
        <view
          v-if="canEdit && !['admin', 'operator', 'viewer'].includes(role.role_code)"
          class="btn btn-sm btn-danger"
          @click="removeRole(role)"
        >
          删除
        </view>
        <view v-else-if="canEdit" class="small muted" style="align-self: center">系统内置角色</view>
      </view>
    </view>

    <FormPopup
      :visible="showForm"
      :title="editingRole ? '编辑角色与权限' : '新增角色'"
      :loading="saving"
      @close="showForm = false"
      @confirm="save"
    >
      <view class="form-grid">
        <view class="field half">
          <text class="field-label">角色名称 *</text>
          <input class="field-input" v-model="form.role_name" placeholder="如：仓库管理员" />
        </view>
        <view class="field half">
          <text class="field-label">角色编码 *</text>
          <input class="field-input" v-model="form.role_code" :disabled="!!editingRole" placeholder="如：warehouse" />
        </view>
        <view class="field">
          <text class="field-label">备注</text>
          <input class="field-input" v-model="form.remark" placeholder="选填" />
        </view>
      </view>

      <view v-if="editingRole && editingRole.role_code === 'admin'" class="admin-tip">
        管理员角色默认拥有全部权限，无需单独配置。
      </view>

      <view v-else>
        <view class="section-title"><text>功能权限</text><text class="extra">勾选即授权</text></view>
        <view v-for="group in catalog" :key="group.group" class="permission-group">
          <view class="group-title">{{ group.group }}</view>
          <view class="permission-list">
            <view
              v-for="item in group.items"
              :key="item.code"
              class="permission-item"
              :class="{ checked: isChecked(item.code) }"
              @click="togglePermission(item.code)"
            >
              <view class="checkbox" :class="{ checked: isChecked(item.code) }">{{ isChecked(item.code) ? '✓' : '' }}</view>
              <text>{{ item.name }}</text>
            </view>
          </view>
        </view>
      </view>
    </FormPopup>
  </view>
</template>

<style scoped>
.permission-group {
  margin-bottom: 14px;
}

.group-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--muted);
  margin-bottom: 6px;
}

.permission-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.permission-item {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 9px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12px;
  background: #fff;
}

.permission-item.checked {
  border-color: #b8c8ff;
  background: var(--primary-light);
  color: var(--primary);
}

.checkbox {
  width: 14px;
  height: 14px;
  border: 1px solid #d0d5dd;
  border-radius: 4px;
  font-size: 10px;
  line-height: 12px;
  text-align: center;
  color: #fff;
}

.checkbox.checked {
  background: var(--primary);
  border-color: var(--primary);
}

.admin-tip {
  background: var(--primary-light);
  color: var(--primary);
  font-size: 12px;
  padding: 8px 10px;
  border-radius: 8px;
}
</style>