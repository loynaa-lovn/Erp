<script setup>
import { reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { stockApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { datetime } from '../../utils/format';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 12;
const loading = ref(false);

const filters = reactive({
  keyword: '',
  flowType: '',
  startDate: '',
  endDate: ''
});

onLoad(() => {
  if (!checkAuth('stock:view')) return;
  loadList();
});

async function loadList() {
  loading.value = true;
  try {
    const data = await stockApi.flows({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      flowType: filters.flowType,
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
  filters.flowType = '';
  filters.startDate = '';
  filters.endDate = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function flowClass(type) {
  if (type === '入库') return 'tag-green';
  if (type === '出库') return 'tag-orange';
  return 'tag-blue';
}
</script>

<template>
  <view class="page">
    <view class="page-title">库存流水</view>
    <view class="page-subtitle" style="margin-bottom: 10px">所有入库、出库、库存调整记录，可全程追溯</view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="商品名称 / 单号 / 备注" @confirm="search" />
        <picker :range="['全部类型', '入库', '出库', '调整']" @change="(e) => (filters.flowType = e.detail.value === 0 ? '' : ['入库', '出库', '调整'][e.detail.value - 1])">
          <view class="filter-select">{{ filters.flowType || '全部类型' }}</view>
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

    <EmptyState v-if="!loading && list.length === 0" text="暂无库存流水记录" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view class="item-title">{{ item.product_name }}</view>
        <text class="tag" :class="flowClass(item.flow_type)">{{ item.flow_type }}</text>
      </view>
      <view class="flex-between mt8">
        <text class="small muted">{{ item.spec || '无规格' }}</text>
        <text class="bold" :style="{ color: item.change_qty > 0 ? '#12b76a' : '#f04438' }">
          {{ item.change_qty > 0 ? '+' : '' }}{{ item.change_qty }} {{ item.unit }}
        </text>
      </view>
      <view class="item-meta">
        <text>变动前：{{ item.before_qty }}</text>
        <text>变动后：{{ item.after_qty }}</text>
        <text>关联单号：{{ item.biz_no || '无' }}</text>
      </view>
      <view class="item-meta">
        <text>{{ datetime(item.created_at) }}</text>
        <text>操作人：{{ item.operator_name || '-' }}</text>
      </view>
      <view v-if="item.remark" class="small muted mt8">备注：{{ item.remark }}</view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />
  </view>
</template>