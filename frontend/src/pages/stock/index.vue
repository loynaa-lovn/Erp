<script setup>
import { computed, reactive, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { categoryApi, dashboardApi, productApi, stockApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { money } from '../../utils/format';
import FormPopup from '../../components/FormPopup.vue';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const summary = ref({ productCount: 0, lowStockCount: 0 });
const warnings = ref([]);
const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const categories = ref([]);
const filters = reactive({ keyword: '', categoryId: '' });

const showAdjust = ref(false);
const adjustTarget = ref(null);
const adjustSaving = ref(false);
const adjustForm = reactive({ direction: '1', qty: '', remark: '' });

const canAdjust = hasPermission('stock:adjust');
const categoryNames = computed(() => categories.value.map((c) => c.name));

onShow(() => {
  if (!checkAuth('stock:view')) return;
  loadAll();
});

async function loadAll() {
  loadList();
  try {
    const [summaryData, warningData, categoryData] = await Promise.all([
      dashboardApi.summary(),
      stockApi.warning(),
      categoryApi.list()
    ]);
    summary.value = summaryData;
    warnings.value = warningData;
    categories.value = categoryData;
  } catch (e) {
    // 统一错误提示
  }
}

async function loadList() {
  loading.value = true;
  try {
    const data = await productApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      categoryId: filters.categoryId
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

function changePage(next) {
  page.value = next;
  loadList();
}

function pickCategory(e) {
  if (e.detail.value === 0) filters.categoryId = '';
  else filters.categoryId = categories.value[e.detail.value - 1].id;
  search();
}

function filterCategoryName() {
  const category = categories.value.find((c) => String(c.id) === String(filters.categoryId));
  return category ? category.name : '';
}

function goFlows() {
  uni.navigateTo({ url: '/pages/stock/flows' });
}

function goProducts() {
  uni.navigateTo({ url: '/pages/product/list' });
}

function openAdjust(item) {
  adjustTarget.value = item;
  adjustForm.direction = '1';
  adjustForm.qty = '';
  adjustForm.remark = '';
  showAdjust.value = true;
}

async function saveAdjust() {
  const qty = Number(adjustForm.qty);
  if (!Number.isInteger(qty) || qty <= 0) {
    return uni.showToast({ title: '请输入正整数调整数量', icon: 'none' });
  }
  adjustSaving.value = true;
  try {
    await productApi.adjustStock(adjustTarget.value.id, {
      changeQty: adjustForm.direction === '1' ? qty : -qty,
      remark: adjustForm.remark || '手动库存调整'
    });
    uni.showToast({ title: '库存调整成功', icon: 'success' });
    showAdjust.value = false;
    loadAll();
  } catch (e) {
    // 统一错误提示
  } finally {
    adjustSaving.value = false;
  }
}
</script>

<template>
  <view class="page">
    <view class="flex-between" style="margin-bottom: 10px">
      <view>
        <view class="page-title">库存管理</view>
        <view class="page-subtitle">库存查询、预警与流水追溯</view>
      </view>
      <view class="flex">
        <view class="btn btn-sm" @click="goProducts">商品档案</view>
        <view class="btn btn-primary btn-sm" @click="goFlows">库存流水</view>
      </view>
    </view>

    <view class="stat-grid" style="margin-bottom: 12px">
      <view class="stat-card">
        <view class="stat-label">商品总数</view>
        <view class="stat-value">{{ summary.productCount }}</view>
      </view>
      <view class="stat-card warn">
        <view class="stat-label">预警商品</view>
        <view class="stat-value">{{ summary.lowStockCount }}</view>
      </view>
      <view class="stat-card">
        <view class="stat-label">本月订单额</view>
        <view class="stat-value" style="font-size: 16px">{{ money(summary.monthOrderAmount) }}</view>
      </view>
    </view>

    <view v-if="warnings.length > 0" class="card warning-card">
      <view class="section-title">
        <text>库存预警提醒</text>
        <text class="extra" @click="goProducts">去补货 ›</text>
      </view>
      <view v-for="item in warnings.slice(0, 3)" :key="item.id" class="flex-between" style="padding: 6px 0">
        <text class="small">{{ item.name }}（{{ item.category_name }}）</text>
        <text class="tag tag-red">库存 {{ item.stock }} / 阈值 {{ item.warn_stock }}</text>
      </view>
      <view v-if="warnings.length > 3" class="small muted mt8">另有 {{ warnings.length - 3 }} 个商品库存不足</view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="搜索商品名称 / 规格" @confirm="search" />
        <picker :range="['全部分类', ...categoryNames]" @change="pickCategory">
          <view class="filter-select">
            {{ filters.categoryId ? filterCategoryName() : '全部分类' }}
          </view>
        </picker>
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无商品库存数据" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view>
          <view class="item-title">{{ item.name }}</view>
          <view class="small muted mt8">{{ item.category_name }} · {{ item.spec || '无规格' }}</view>
        </view>
        <text class="tag" :class="item.stock <= item.warn_stock ? 'tag-red' : 'tag-green'">
          {{ item.stock }} {{ item.unit }}
        </text>
      </view>
      <view class="item-meta">
        <text>销售价：{{ money(item.sale_price) }}</text>
        <text>预警阈值：{{ item.warn_stock }}</text>
        <text>状态：{{ item.status === 1 ? '上架' : '下架' }}</text>
      </view>
      <view v-if="canAdjust" class="item-actions">
        <view class="btn btn-sm btn-ghost" @click="openAdjust(item)">库存调整</view>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />

    <FormPopup
      :visible="showAdjust"
      :title="`库存调整 - ${adjustTarget ? adjustTarget.name : ''}`"
      :loading="adjustSaving"
      @close="showAdjust = false"
      @confirm="saveAdjust"
    >
      <view class="card" style="background: #f9fafb; border: none; margin-bottom: 12px">
        <view class="flex-between small">
          <text class="muted">当前库存</text>
          <text class="bold">{{ adjustTarget ? adjustTarget.stock : 0 }} {{ adjustTarget ? adjustTarget.unit : '' }}</text>
        </view>
      </view>
      <view class="form-grid">
        <view class="field half">
          <text class="field-label">调整方向</text>
          <picker :range="['增加库存', '减少库存']" :value="adjustForm.direction === '1' ? 0 : 1" @change="(e) => (adjustForm.direction = e.detail.value === 0 ? '1' : '-1')">
            <view class="field-picker">
              <text>{{ adjustForm.direction === '1' ? '增加库存' : '减少库存' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field half">
          <text class="field-label">调整数量</text>
          <input class="field-input" type="number" v-model="adjustForm.qty" placeholder="请输入正整数" />
        </view>
        <view class="field">
          <text class="field-label">调整原因</text>
          <input class="field-input" v-model="adjustForm.remark" placeholder="如：盘点差异" />
        </view>
      </view>
    </FormPopup>
  </view>
</template>

<style scoped>
.warning-card {
  border-color: #fecdca;
  background: #fffcfc;
}
</style>