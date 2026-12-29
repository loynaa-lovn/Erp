<script setup>
import { reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { customerApi, orderApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { datetime, money, orderStatusClass } from '../../utils/format';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const customers = ref([]);
const statusList = ['', '待审核', '已确认', '已完成', '已取消'];

const filters = reactive({
  keyword: '',
  customerId: '',
  status: '',
  startDate: '',
  endDate: ''
});

const canAdd = hasPermission('order:add');

onShow(() => {
  if (!checkAuth('order:view')) return;
  loadCustomers();
  loadList();
});

async function loadCustomers() {
  try {
    const data = await customerApi.list({ page: 1, pageSize: 100 });
    customers.value = data.list;
  } catch (e) {
    customers.value = [];
  }
}

async function loadList() {
  loading.value = true;
  try {
    const data = await orderApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      customerId: filters.customerId,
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

function selectStatus(status) {
  filters.status = status;
  search();
}

function reset() {
  filters.keyword = '';
  filters.customerId = '';
  filters.status = '';
  filters.startDate = '';
  filters.endDate = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function pickCustomer(e) {
  if (e.detail.value === 0) filters.customerId = '';
  else filters.customerId = customers.value[e.detail.value - 1].id;
}

function filterCustomerName() {
  const customer = customers.value.find((c) => String(c.id) === String(filters.customerId));
  return customer ? customer.name : '';
}

function goCreate() {
  uni.navigateTo({ url: '/pages/order/form' });
}

function goDetail(item) {
  uni.navigateTo({ url: `/pages/order/detail?id=${item.id}` });
}
</script>

<template>
  <view class="page">
    <view class="flex-between" style="margin-bottom: 10px">
      <view>
        <view class="page-title">销售订单</view>
        <view class="page-subtitle">订单创建、状态流转与单据预览</view>
      </view>
      <view v-if="canAdd" class="btn btn-primary btn-sm" @click="goCreate">新建订单</view>
    </view>

    <view class="status-tabs">
      <view
        v-for="status in statusList"
        :key="status || 'all'"
        class="status-tab"
        :class="{ active: filters.status === status }"
        @click="selectStatus(status)"
      >
        {{ status || '全部' }}
      </view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="搜索订单号 / 客户名称" @confirm="search" />
        <picker :range="['全部客户', ...customers.map((c) => c.name)]" @change="pickCustomer">
          <view class="filter-select">
            {{ filters.customerId ? filterCustomerName() : '全部客户' }}
          </view>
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

    <EmptyState v-if="!loading && list.length === 0" text="暂无销售订单" />

    <view v-for="item in list" :key="item.id" class="item-card" @click="goDetail(item)">
      <view class="item-head">
        <view>
          <view class="item-title">{{ item.order_no }}</view>
          <view class="small muted mt8">{{ item.customer_name }}</view>
        </view>
        <text class="tag" :class="orderStatusClass(item.status)">{{ item.status }}</text>
      </view>
      <view class="flex-between mt12">
        <text class="tag tag-gray">{{ item.item_count }} 种商品</text>
        <text class="bold" style="color: #f04438">{{ money(item.total_amount) }}</text>
      </view>
      <view class="item-meta">
        <text>{{ datetime(item.created_at) }}</text>
        <text>制单人：{{ item.operator_name }}</text>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />
  </view>
</template>

<style scoped>
.status-tabs {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 10px;
}

.status-tab {
  flex-shrink: 0;
  padding: 6px 13px;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--border);
  font-size: 12px;
  color: var(--muted);
}

.status-tab.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  font-weight: 600;
}
</style>