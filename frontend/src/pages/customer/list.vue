<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { customerApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { levelClass } from '../../utils/format';
import FormPopup from '../../components/FormPopup.vue';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);

const filters = reactive({ keyword: '', level: '' });

const showForm = ref(false);
const saving = ref(false);
const editingId = ref(null);
const form = reactive({
  name: '',
  contact: '',
  phone: '',
  address: '',
  level: 'B',
  source: '',
  remark: ''
});

const canAdd = hasPermission('customer:add');
const canEdit = hasPermission('customer:edit');
const canDelete = hasPermission('customer:delete');

onLoad(() => {
  if (!checkAuth('customer:view')) return;
  loadList();
});

async function loadList() {
  loading.value = true;
  try {
    const data = await customerApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      level: filters.level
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
  filters.level = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function openCreate() {
  editingId.value = null;
  Object.assign(form, { name: '', contact: '', phone: '', address: '', level: 'B', source: '', remark: '' });
  showForm.value = true;
}

function openEdit(item) {
  editingId.value = item.id;
  Object.assign(form, {
    name: item.name,
    contact: item.contact || '',
    phone: item.phone || '',
    address: item.address || '',
    level: item.level,
    source: item.source || '',
    remark: item.remark || ''
  });
  showForm.value = true;
}

async function save() {
  if (!form.name.trim()) return uni.showToast({ title: '请输入客户名称', icon: 'none' });
  saving.value = true;
  try {
    const payload = { ...form };
    if (editingId.value) {
      await customerApi.update(editingId.value, payload);
      uni.showToast({ title: '修改成功', icon: 'success' });
    } else {
      await customerApi.create(payload);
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
    title: '删除确认',
    content: `确定删除客户「${item.name}」吗？存在订单的客户无法删除。`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await customerApi.remove(item.id);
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
  uni.navigateTo({ url: `/pages/customer/detail?id=${item.id}` });
}
</script>

<template>
  <view class="page">
    <view class="flex-between" style="margin-bottom: 10px">
      <view>
        <view class="page-title">客户管理</view>
        <view class="page-subtitle">客户档案、等级与联系信息维护</view>
      </view>
      <view v-if="canAdd" class="btn btn-primary btn-sm" @click="openCreate">新增客户</view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input
          class="search-input"
          v-model="filters.keyword"
          placeholder="搜索客户名称 / 联系人 / 电话"
          @confirm="search"
        />
        <picker
          :range="['全部等级', 'A 级', 'B 级', 'C 级']"
          @change="(e) => (filters.level = e.detail.value === 0 ? '' : ['A', 'B', 'C'][e.detail.value - 1])"
        >
          <view class="filter-select">{{ filters.level ? `${filters.level} 级` : '全部等级' }}</view>
        </picker>
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
        <view class="btn btn-sm" @click="reset">重置</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无客户数据" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view class="item-title">{{ item.name }}</view>
        <text class="tag" :class="levelClass(item.level)">{{ item.level }} 级客户</text>
      </view>
      <view class="item-meta">
        <text>联系人：{{ item.contact || '-' }}</text>
        <text>电话：{{ item.phone || '-' }}</text>
        <text>来源：{{ item.source || '-' }}</text>
      </view>
      <view class="item-meta">
        <text>地址：{{ item.address || '-' }}</text>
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
      :title="editingId ? '编辑客户' : '新增客户'"
      :loading="saving"
      @close="showForm = false"
      @confirm="save"
    >
      <view class="form-grid">
        <view class="field">
          <text class="field-label">客户名称 *</text>
          <input class="field-input" v-model="form.name" placeholder="请输入客户名称" />
        </view>
        <view class="field half">
          <text class="field-label">对接联系人</text>
          <input class="field-input" v-model="form.contact" placeholder="请输入联系人" />
        </view>
        <view class="field half">
          <text class="field-label">联系电话</text>
          <input class="field-input" v-model="form.phone" placeholder="请输入联系电话" />
        </view>
        <view class="field half">
          <text class="field-label">客户等级</text>
          <picker :range="['A 级', 'B 级', 'C 级']" :value="['A', 'B', 'C'].indexOf(form.level)" @change="(e) => (form.level = ['A', 'B', 'C'][e.detail.value])">
            <view class="field-picker">
              <text>{{ form.level }} 级</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field half">
          <text class="field-label">客户来源</text>
          <input class="field-input" v-model="form.source" placeholder="如：展会 / 老客户推荐" />
        </view>
        <view class="field">
          <text class="field-label">地址</text>
          <input class="field-input" v-model="form.address" placeholder="请输入客户地址" />
        </view>
        <view class="field">
          <text class="field-label">备注</text>
          <textarea class="field-textarea" v-model="form.remark" placeholder="选填" />
        </view>
      </view>
    </FormPopup>
  </view>
</template>