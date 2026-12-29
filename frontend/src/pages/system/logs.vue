<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { logApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { datetime } from '../../utils/format';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 12;
const loading = ref(false);

const modules = ['', '登录认证', '用户管理', '角色管理', '员工管理', '客户管理', '供应商管理', '商品分类', '商品管理', '入库单', '出库单', '库存管理', '销售订单'];

const filters = reactive({
  keyword: '',
  module: '',
  startDate: '',
  endDate: ''
});

onLoad(() => {
  if (!checkAuth('log:view')) return;
  loadList();
});

async function loadList() {
  loading.value = true;
  try {
    const data = await logApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      module: filters.module,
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
  filters.module = '';
  filters.startDate = '';
  filters.endDate = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function pickModule(e) {
  filters.module = modules[e.detail.value];
  search();
}

function moduleTag(moduleName) {
  if (moduleName === '销售订单' || moduleName === '入库单' || moduleName === '出库单') return 'tag-blue';
  if (moduleName === '用户管理' || moduleName === '角色管理') return 'tag-orange';
  return 'tag-gray';
}
</script>

<template>
  <view class="page">
    <view class="page-title">操作日志</view>
    <view class="page-subtitle" style="margin-bottom: 10px">记录谁在什么时间做了什么操作，便于审计追溯</view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="操作人 / 动作 / 接口地址" @confirm="search" />
        <picker :range="modules.map((m) => m || '全部模块')" @change="pickModule">
          <view class="filter-select">{{ filters.module || '全部模块' }}</view>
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

    <EmptyState v-if="!loading && list.length === 0" text="暂无操作日志" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view class="item-title">{{ item.real_name }} <text class="small muted">@{{ item.username }}</text></view>
        <text class="tag" :class="item.status === 1 ? 'tag-green' : 'tag-red'">{{ item.status === 1 ? '成功' : '失败' }}</text>
      </view>
      <view class="flex mt8" style="gap: 6px; flex-wrap: wrap">
        <text class="tag" :class="moduleTag(item.module)">{{ item.module }}</text>
        <text class="tag tag-blue">{{ item.action }}</text>
        <text class="tag tag-gray">{{ item.method }}</text>
      </view>
      <view class="item-meta">
        <text>接口：{{ item.url }}</text>
        <text>IP：{{ item.ip || '-' }}</text>
      </view>
      <view class="item-meta">
        <text>时间：{{ datetime(item.created_at) }}</text>
      </view>
      <view class="log-params">参数：{{ item.params || '无' }}</view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />
  </view>
</template>

<style scoped>
.log-params {
  margin-top: 8px;
  padding: 7px 9px;
  background: #f9fafb;
  border-radius: 7px;
  font-size: 11px;
  color: var(--muted);
  word-break: break-all;
}
</style>