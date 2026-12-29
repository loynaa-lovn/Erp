<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { supplierApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import FormPopup from '../../components/FormPopup.vue';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const keyword = ref('');

const showForm = ref(false);
const saving = ref(false);
const editingId = ref(null);
const form = reactive({ name: '', contact: '', phone: '', address: '', main_products: '', remark: '' });

const canAdd = hasPermission('supplier:add');
const canEdit = hasPermission('supplier:edit');
const canDelete = hasPermission('supplier:delete');

onLoad(() => {
  if (!checkAuth('supplier:view')) return;
  loadList();
});

async function loadList() {
  loading.value = true;
  try {
    const data = await supplierApi.list({ page: page.value, pageSize, keyword: keyword.value });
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

function changePage(next) {
  page.value = next;
  loadList();
}

function openCreate() {
  editingId.value = null;
  Object.assign(form, { name: '', contact: '', phone: '', address: '', main_products: '', remark: '' });
  showForm.value = true;
}

function openEdit(item) {
  editingId.value = item.id;
  Object.assign(form, {
    name: item.name,
    contact: item.contact || '',
    phone: item.phone || '',
    address: item.address || '',
    main_products: item.main_products || '',
    remark: item.remark || ''
  });
  showForm.value = true;
}

async function save() {
  if (!form.name.trim()) return uni.showToast({ title: '请输入供应商名称', icon: 'none' });
  saving.value = true;
  try {
    if (editingId.value) {
      await supplierApi.update(editingId.value, { ...form });
      uni.showToast({ title: '修改成功', icon: 'success' });
    } else {
      await supplierApi.create({ ...form });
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
    content: `确定删除供应商「${item.name}」吗？存在入库单的供应商无法删除。`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await supplierApi.remove(item.id);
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
        <view class="page-title">供应商管理</view>
        <view class="page-subtitle">采购来源与供应商档案维护</view>
      </view>
      <view v-if="canAdd" class="btn btn-primary btn-sm" @click="openCreate">新增供应商</view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input
          class="search-input"
          v-model="keyword"
          placeholder="搜索供应商名称 / 联系人 / 主营产品"
          @confirm="search"
        />
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无供应商数据" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view class="item-title">{{ item.name }}</view>
        <text class="tag tag-blue">供应商</text>
      </view>
      <view class="item-meta">
        <text>联系人：{{ item.contact || '-' }}</text>
        <text>电话：{{ item.phone || '-' }}</text>
      </view>
      <view class="item-meta">
        <text>主营产品：{{ item.main_products || '-' }}</text>
      </view>
      <view class="item-meta">
        <text>地址：{{ item.address || '-' }}</text>
      </view>
      <view class="item-actions">
        <view v-if="canEdit" class="btn btn-sm btn-ghost" @click="openEdit(item)">编辑</view>
        <view v-if="canDelete" class="btn btn-sm btn-danger" @click="removeItem(item)">删除</view>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />

    <FormPopup
      :visible="showForm"
      :title="editingId ? '编辑供应商' : '新增供应商'"
      :loading="saving"
      @close="showForm = false"
      @confirm="save"
    >
      <view class="form-grid">
        <view class="field">
          <text class="field-label">供应商名称 *</text>
          <input class="field-input" v-model="form.name" placeholder="请输入供应商名称" />
        </view>
        <view class="field half">
          <text class="field-label">联系人</text>
          <input class="field-input" v-model="form.contact" placeholder="请输入联系人" />
        </view>
        <view class="field half">
          <text class="field-label">电话</text>
          <input class="field-input" v-model="form.phone" placeholder="请输入电话" />
        </view>
        <view class="field">
          <text class="field-label">主营产品</text>
          <input class="field-input" v-model="form.main_products" placeholder="如：办公文具、数码配件" />
        </view>
        <view class="field">
          <text class="field-label">地址</text>
          <input class="field-input" v-model="form.address" placeholder="请输入地址" />
        </view>
        <view class="field">
          <text class="field-label">备注</text>
          <textarea class="field-textarea" v-model="form.remark" placeholder="选填" />
        </view>
      </view>
    </FormPopup>
  </view>
</template>