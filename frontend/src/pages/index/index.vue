<script setup>
import { computed, ref } from 'vue';
import { onShow } from '@dcloudio/uni-app';
import { dashboardApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { store, hasPermission } from '../../utils/store';
import { QUICK_MENUS } from '../../utils/menus';
import { money, datetime, orderStatusClass } from '../../utils/format';

const summary = ref({
  customerCount: 0,
  supplierCount: 0,
  productCount: 0,
  todayOrderCount: 0,
  lowStockCount: 0,
  monthOrderAmount: 0,
  lowStockList: [],
  recentOrders: []
});
const trend = ref([]);
const rank = ref([]);
const loading = ref(false);

const quickMenus = computed(() => QUICK_MENUS.filter((item) => hasPermission(item.permission)));
const maxAmount = computed(() => Math.max(...trend.value.map((t) => t.amount), 1));
const maxQty = computed(() => Math.max(...rank.value.map((r) => Number(r.total_qty)), 1));

const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
});

const userName = computed(() => (store.user && store.user.real_name) || '用户');
const roleName = computed(() => (store.user && store.user.role_name) || '');

onShow(() => {
  if (!checkAuth('dashboard:view')) return;
  loadData();
});

async function loadData() {
  loading.value = true;
  try {
    const [summaryData, trendData, rankData] = await Promise.all([
      dashboardApi.summary(),
      dashboardApi.orderTrend(7),
      dashboardApi.salesRank(5)
    ]);
    summary.value = summaryData;
    trend.value = trendData;
    rank.value = rankData;
  } catch (e) {
    // 错误提示已统一处理
  } finally {
    loading.value = false;
  }
}

function barHeight(item) {
  const percent = (Number(item.amount) / maxAmount.value) * 100;
  return `${Math.max(4, percent)}%`;
}

function goMenu(path) {
  uni.navigateTo({ url: path });
}

function goOrders() {
  uni.switchTab({ url: '/pages/order/list' });
}

function goLowStock() {
  uni.navigateTo({ url: '/pages/product/list?lowStock=1' });
}

function goOrderDetail(id) {
  uni.navigateTo({ url: `/pages/order/detail?id=${id}` });
}

function goAi() {
  uni.navigateTo({ url: '/pages/ai/chat' });
}
</script>

<template>
  <view class="page">
    <!-- 顶部欢迎 -->
    <view class="hero">
      <view class="flex-between">
        <view>
          <view class="hero-greeting">{{ greeting }}，{{ userName }}</view>
          <view class="hero-role">{{ roleName }} · 小微企业简易 ERP 工作台</view>
        </view>
        <view class="hero-badge">本月 {{ money(summary.monthOrderAmount) }}</view>
      </view>
    </view>

    <!-- AI 助手入口 -->
    <view class="ai-banner" @click="goAi">
      <view class="ai-banner-left">
        <view class="ai-logo">AI</view>
        <view>
          <view class="ai-title">智能业务助手</view>
          <view class="ai-sub">支持语音提问、业务查询、报告生成</view>
        </view>
      </view>
      <view class="ai-go">去提问 ›</view>
    </view>

    <!-- 数据卡片 -->
    <view class="stat-grid" style="margin-bottom: 12px">
      <view class="stat-card">
        <view class="stat-label">客户总数</view>
        <view class="stat-value">{{ summary.customerCount }}</view>
      </view>
      <view class="stat-card">
        <view class="stat-label">供应商总数</view>
        <view class="stat-value">{{ summary.supplierCount }}</view>
      </view>
      <view class="stat-card">
        <view class="stat-label">商品总数</view>
        <view class="stat-value">{{ summary.productCount }}</view>
      </view>
      <view class="stat-card">
        <view class="stat-label">今日新增订单</view>
        <view class="stat-value">{{ summary.todayOrderCount }}</view>
      </view>
      <view class="stat-card warn">
        <view class="stat-label">库存预警商品</view>
        <view class="stat-value">{{ summary.lowStockCount }}</view>
      </view>
    </view>

    <!-- 快捷入口 -->
    <view class="card">
      <view class="section-title">
        <text>快捷入口</text>
        <text class="extra">{{ quickMenus.length }} 个模块</text>
      </view>
      <view class="quick-grid">
        <view v-for="item in quickMenus" :key="item.path" class="quick-item" @click="goMenu(item.path)">
          <view class="quick-inner">
            <view class="quick-icon" :style="{ color: item.color, background: item.bg }">{{ item.icon }}</view>
            <view class="quick-text">{{ item.title }}</view>
          </view>
        </view>
      </view>
    </view>

    <!-- 订单趋势 -->
    <view class="card">
      <view class="section-title">
        <text>近 7 天订单趋势</text>
        <text class="extra" @click="goOrders">查看订单 ›</text>
      </view>
      <view class="chart">
        <view v-for="item in trend" :key="item.date" class="bar-item">
          <text style="font-size: 9px; color: #98a2b3">{{ item.amount > 0 ? item.amount.toFixed(0) : '' }}</text>
          <view class="bar-wrap">
            <view class="bar" :style="{ height: barHeight(item) }"></view>
          </view>
          <text class="bar-label">{{ item.label }}</text>
        </view>
      </view>
      <view class="flex-between mt8 small muted">
        <text>柱形高度代表当日有效订单金额</text>
        <text>单位：元</text>
      </view>
    </view>

    <!-- 销量排行 -->
    <view class="card">
      <view class="section-title">
        <text>商品销量排行 TOP5</text>
      </view>
      <view v-if="rank.length === 0" class="empty">暂无销量数据</view>
      <view v-for="(item, index) in rank" :key="item.id" class="rank-row">
        <view class="rank-index">{{ index + 1 }}</view>
        <view class="rank-body">
          <view class="rank-name">
            <text class="bold">{{ item.name }}</text>
            <text class="muted">{{ item.total_qty }} 件</text>
          </view>
          <view class="rank-track">
            <view class="rank-fill" :style="{ width: `${(Number(item.total_qty) / maxQty) * 100}%` }"></view>
          </view>
        </view>
      </view>
    </view>

    <!-- 库存预警 -->
    <view class="card">
      <view class="section-title">
        <text>库存预警</text>
        <text class="extra" @click="goLowStock">查看全部 ›</text>
      </view>
      <view v-if="summary.lowStockList.length === 0" class="empty">库存充足，暂无预警商品</view>
      <view v-for="item in summary.lowStockList" :key="item.id" class="warning-row">
        <view class="flex-between">
          <text class="bold">{{ item.name }}</text>
          <text class="tag tag-red">库存 {{ item.stock }}</text>
        </view>
        <view class="small muted mt8">{{ item.category_name }} · 预警阈值 {{ item.warn_stock }}</view>
      </view>
    </view>

    <!-- 最近订单 -->
    <view class="card">
      <view class="section-title">
        <text>最近销售订单</text>
        <text class="extra" @click="goOrders">全部订单 ›</text>
      </view>
      <view v-if="summary.recentOrders.length === 0" class="empty">暂无订单</view>
      <view
        v-for="item in summary.recentOrders"
        :key="item.id"
        class="order-row"
        @click="goOrderDetail(item.id)"
      >
        <view class="flex-between">
          <text class="bold">{{ item.order_no }}</text>
          <text class="tag" :class="orderStatusClass(item.status)">{{ item.status }}</text>
        </view>
        <view class="flex-between mt8 small muted">
          <text>{{ item.customer_name }}</text>
          <text>{{ money(item.total_amount) }}</text>
        </view>
        <view class="small muted mt8">{{ datetime(item.created_at) }}</view>
      </view>
    </view>
  </view>
</template>

<style scoped>
.hero {
  background: linear-gradient(135deg, #2f5bea, #4f7bff);
  border-radius: 14px;
  padding: 18px 16px;
  color: #fff;
  margin-bottom: 12px;
}

.hero-greeting {
  font-size: 19px;
  font-weight: 700;
}

.hero-role {
  font-size: 11px;
  opacity: 0.85;
  margin-top: 5px;
}

.hero-badge {
  font-size: 11px;
  padding: 5px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.ai-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border: 1px solid #d8e2ff;
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 12px;
}

.ai-banner-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ai-logo {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: linear-gradient(135deg, #12b76a, #0e9f5d);
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ai-title {
  font-size: 14px;
  font-weight: 700;
}

.ai-sub {
  font-size: 11px;
  color: var(--muted);
  margin-top: 2px;
}

.ai-go {
  font-size: 12px;
  color: var(--primary);
  font-weight: 600;
}

.warning-row {
  padding: 10px 0;
  border-bottom: 1px dashed var(--border);
}

.warning-row:last-child {
  border-bottom: none;
}

.order-row {
  padding: 10px 0;
  border-bottom: 1px dashed var(--border);
}

.order-row:last-child {
  border-bottom: none;
}
</style>