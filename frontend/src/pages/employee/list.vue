<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { employeeApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { dateOnly, employeeStatusClass } from '../../utils/format';
import FormPopup from '../../components/FormPopup.vue';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const positions = ref([]);

const filters = reactive({
  keyword: '',
  position: '',
  status: '',
  hireStart: '',
  hireEnd: ''
});

const showForm = ref(false);
const saving = ref(false);
const editingId = ref(null);
const form = reactive({
  name: '',
  position: '',
  phone: '',
  email: '',
  hire_date: '',
  status: '在职',
  remark: ''
});

const canAdd = hasPermission('employee:add');
const canEdit = hasPermission('employee:edit');
const canDelete = hasPermission('employee:delete');

onLoad(() => {
  if (!checkAuth('employee:view')) return;
  loadPositions();
  loadList();
});

async function loadPositions() {
  try {
    positions.value = await employeeApi.positions();
  } catch (e) {
    positions.value = [];
  }
}

async function loadList() {
  loading.value = true;
  try {
    const data = await employeeApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      position: filters.position,
      status: filters.status,
      hireStart: filters.hireStart,
      hireEnd: filters.hireEnd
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
  filters.position = '';
  filters.status = '';
  filters.hireStart = '';
  filters.hireEnd = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function openCreate() {
  editingId.value = null;
  Object.assign(form, {
    name: '',
    position: '',
    phone: '',
    email: '',
    hire_date: '',
    status: '在职',
    remark: ''
  });
  showForm.value = true;
}

function openEdit(item) {
  editingId.value = item.id;
  Object.assign(form, {
    name: item.name,
    position: item.position,
    phone: item.phone || '',
    email: item.email || '',
    hire_date: dateOnly(item.hire_date),
    status: item.status,
    remark: item.remark || ''
  });
  showForm.value = true;
}

async function save() {
  if (!form.name.trim()) return uni.showToast({ title: '请输入员工姓名', icon: 'none' });
  if (!form.position) return uni.showToast({ title: '请选择岗位', icon: 'none' });
  if (!form.hire_date) return uni.showToast({ title: '请选择入职时间', icon: 'none' });

  saving.value = true;
  try {
    const payload = { ...form };
    if (editingId.value) {
      await employeeApi.update(editingId.value, payload);
      uni.showToast({ title: '修改成功', icon: 'success' });
    } else {
      await employeeApi.create(payload);
      uni.showToast({ title: '新增成功', icon: 'success' });
    }
    showForm.value = false;
    loadPositions();
    loadList();
  } catch (e) {
    // 统一错误提示
  } finally {
    saving.value = false;
  }
}

function removeItem(item) {
  uni.showModal({
    title: '删除确认',
    content: `确定删除员工「${item.name}」吗？`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await employeeApi.remove(item.id);
        uni.showToast({ title: '已删除', icon: 'success' });
        if (list.value.length === 1 && page.value > 1) page.value -= 1;
        loadList();
      } catch (e) {
        // 统一错误提示
      }
    }
  });
}

function goDetail(item) {
  uni.navigateTo({ url: `/pages/employee/detail?id=${item.id}` });
}
</script>

<template>
  <view class="page">
    <view class="flex-between" style="margin-bottom: 10px">
      <view>
        <view class="page-title">员工管理</view>
        <view class="page-subtitle">员工档案的查询、新增与维护</view>
      </view>
      <view v-if="canAdd" class="btn btn-primary btn-sm" @click="openCreate">新增员工</view>
    </view>

    <!-- 筛选 -->
    <view class="filter-card">
      <view class="filter-row">
        <input
          class="search-input"
          v-model="filters.keyword"
          placeholder="搜索姓名 / 手机号 / 邮箱"
          @confirm="search"
        />
        <picker :range="positions" :value="Math.max(0, positions.indexOf(filters.position))" @change="(e) => (filters.position = positions[e.detail.value])">
          <view class="filter-select">{{ filters.position || '全部岗位' }}</view>
        </picker>
        <picker :range="['全部状态', '在职', '离职']" @change="(e) => (filters.status = e.detail.value === 0 ? '' : (e.detail.value === 1 ? '在职' : '离职'))">
          <view class="filter-select">{{ filters.status || '全部状态' }}</view>
        </picker>
      </view>
      <view class="filter-row mt8">
        <picker mode="date" :value="filters.hireStart" @change="(e) => (filters.hireStart = e.detail.value)">
          <view class="filter-select">{{ filters.hireStart || '入职开始日期' }}</view>
        </picker>
        <text class="muted small">至</text>
        <picker mode="date" :value="filters.hireEnd" @change="(e) => (filters.hireEnd = e.detail.value)">
          <view class="filter-select">{{ filters.hireEnd || '入职结束日期' }}</view>
        </picker>
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
        <view class="btn btn-sm" @click="reset">重置</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无员工数据" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view class="item-title">{{ item.name }}</view>
        <text class="tag" :class="employeeStatusClass(item.status)">{{ item.status }}</text>
      </view>
      <view class="item-meta">
        <text>岗位：{{ item.position }}</text>
        <text>手机：{{ item.phone || '-' }}</text>
        <text>入职：{{ dateOnly(item.hire_date) }}</text>
      </view>
      <view v-if="item.email" class="item-meta">
        <text>邮箱：{{ item.email }}</text>
      </view>
      <view class="item-actions">
        <view class="btn btn-sm" @click="goDetail(item)">查看详情</view>
        <view v-if="canEdit" class="btn btn-sm btn-ghost" @click="openEdit(item)">编辑</view>
        <view v-if="canDelete" class="btn btn-sm btn-danger" @click="removeItem(item)">删除</view>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />

    <FormPopup
      :visible="showForm"
      :title="editingId ? '编辑员工' : '新增员工'"
      :loading="saving"
      @close="showForm = false"
      @confirm="save"
    >
      <view class="form-grid">
        <view class="field half">
          <text class="field-label">员工姓名 *</text>
          <input class="field-input" v-model="form.name" placeholder="请输入姓名" />
        </view>
        <view class="field half">
          <text class="field-label">岗位 *</text>
          <picker :range="positions" :value="Math.max(0, positions.indexOf(form.position))" @change="(e) => (form.position = positions[e.detail.value])">
            <view class="field-picker">
              <text :class="{ placeholder: !form.position }">{{ form.position || '请选择岗位' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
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
          <text class="field-label">入职时间 *</text>
          <picker mode="date" :value="form.hire_date" @change="(e) => (form.hire_date = e.detail.value)">
            <view class="field-picker">
              <text :class="{ placeholder: !form.hire_date }">{{ form.hire_date || '请选择入职时间' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field half">
          <text class="field-label">员工状态</text>
          <picker :range="['在职', '离职']" :value="form.status === '在职' ? 0 : 1" @change="(e) => (form.status = e.detail.value === 0 ? '在职' : '离职')">
            <view class="field-picker">
              <text>{{ form.status }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field-label">备注</text>
          <textarea class="field-textarea" v-model="form.remark" placeholder="选填" />
        </view>
      </view>
    </FormPopup>
  </view>
</template>