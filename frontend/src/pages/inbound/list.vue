<script setup>
import { reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { inboundApi, supplierApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { datetime, docStatusClass, money } from '../../utils/format';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const suppliers = ref([]);

const filters = reactive({
  keyword: '',
  supplierId: '',
  status: '',
  startDate: '',
  endDate: ''
});

const canAdd = hasPermission('inbound:add');
const canVoid = hasPermission('inbound:void');

onShow(() => {
  if (!checkAuth('inbound:view')) return;
  loadSuppliers();
  loadList();
});

async function loadSuppliers() {
  try {
    const data = await supplierApi.list({ page: 1, pageSize: 100 });
    suppliers.value = data.list;
  } catch (e) {
    suppliers.value = [];
  }
}

async function loadList() {
  loading.value = true;
  try {
    const data = await inboundApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      supplierId: filters.supplierId,
      status: filters.status,
      startDate: filters.startDate,
      endDate: filters.endDate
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
  filters.supplierId = '';
  filters.status = '';
  filters.startDate = '';
  filters.endDate = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function pickSupplier(e) {
  if (e.detail.value === 0) filters.supplierId = '';
  else filters.supplierId = suppliers.value[e.detail.value - 1].id;
}

function filterSupplierName() {
  const supplier = suppliers.value.find((s) => String(s.id) === String(filters.supplierId));
  return supplier ? supplier.name : '';
}

function goCreate() {
  uni.navigateTo({ url: '/pages/inbound/form' });
}

function goDetail(item) {
  uni.navigateTo({ url: `/pages/inbound/detail?id=${item.id}` });
}

function voidOrder(item) {
  uni.showModal({
    title: '作废入库单',
    content: `确定作废 ${item.order_no} 吗？作废后会自动冲回库存。`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await inboundApi.void(item.id);
        uni.showToast({ title: '已作废', icon: 'success' });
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
        <view class="page-title">入库单</view>
        <view class="page-subtitle">采购入库、库存增加与单据作废</view>
      </view>
      <view v-if="canAdd" class="btn btn-primary btn-sm" @click="goCreate">新建入库单</view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="搜索入库单号" @confirm="search" />
        <picker :range="['全部供应商', ...suppliers.map((s) => s.name)]" @change="pickSupplier">
          <view class="filter-select">
            {{ filters.supplierId ? filterSupplierName() : '全部供应商' }}
          </view>
        </picker>
        <picker :range="['全部状态', '正常', '已作废']" @change="(e) => (filters.status = e.detail.value === 0 ? '' : (e.detail.value === 1 ? '正常' : '已作废'))">
          <view class="filter-select">{{ filters.status || '全部状态' }}</view>
        </picker>
      </view>
      <view class="filter-row mt8">
        <picker mode="date" :value="filters.startDate" @change="(e) => (filters.startDate = e.detail.value)">
          <view class="filter-select">{{ filters.startDate || '开始日期' }}</view>
        </picker>
        <text class="muted small">至</text>
        <picker mode="date" :value="filters.endDate" @change="(e) => (filters.endDate = e.detail.value)">
          <view class="filter-select">{{ filters.endDate || '结束日期' }}</view>
        </picker>
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
        <view class="btn btn-sm" @click="reset">重置</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无入库单" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view>
          <view class="item-title">{{ item.order_no }}</view>
          <view class="small muted mt8">{{ item.supplier_name }}</view>
        </view>
        <text class="tag" :class="docStatusClass(item.status)">{{ item.status }}</text>
      </view>
      <view class="item-meta">
        <text>商品 {{ item.item_count }} 种</text>
        <text>金额：{{ money(item.total_amount) }}</text>
        <text>操作人：{{ item.operator_name }}</text>
      </view>
      <view class="item-meta">
        <text>{{ datetime(item.created_at) }}</text>
      </view>
      <view class="item-actions">
        <view class="btn btn-sm" @click="goDetail(item)">查看详情</view>
        <view v-if="canVoid && item.status === '正常'" class="btn btn-sm btn-danger" @click="voidOrder(item)">作废</view>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />
  </view>
</template>