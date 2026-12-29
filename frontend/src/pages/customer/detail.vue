<script setup>
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { customerApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { datetime, levelClass, money, orderStatusClass } from '../../utils/format';
import EmptyState from '../../components/EmptyState.vue';

const customer = ref(null);
const loading = ref(true);

onLoad(async (options) => {
  if (!checkAuth('customer:view')) return;
  try {
    customer.value = await customerApi.detail(options.id);
  } finally {
    loading.value = false;
  }
});

function goOrder(id) {
  uni.navigateTo({ url: `/pages/order/detail?id=${id}` });
}
</script>

<template>
  <view class="page">
    <EmptyState v-if="!loading && !customer" text="客户不存在或已删除" />

    <template v-if="customer">
      <view class="card profile-head">
        <view class="avatar">{{ customer.name.slice(0, 1) }}</view>
        <view class="ml8" style="flex: 1">
          <view class="page-title">{{ customer.name }}</view>
          <view class="flex mt8" style="gap: 6px">
            <text class="tag" :class="levelClass(customer.level)">{{ customer.level }} 级客户</text>
            <text class="tag tag-gray">来源：{{ customer.source || '未知' }}</text>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="section-title"><text>联系信息</text></view>
        <view class="detail-row"><text class="detail-label">对接联系人</text><text class="detail-value">{{ customer.contact || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">联系电话</text><text class="detail-value">{{ customer.phone || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">地址</text><text class="detail-value">{{ customer.address || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">创建时间</text><text class="detail-value">{{ datetime(customer.created_at) }}</text></view>
        <view class="detail-row"><text class="detail-label">备注</text><text class="detail-value">{{ customer.remark || '-' }}</text></view>
      </view>

      <view class="card">
        <view class="section-title">
          <text>最近订单</text>
          <text class="extra">{{ customer.recentOrders.length }} 条</text>
        </view>
        <EmptyState v-if="customer.recentOrders.length === 0" text="该客户暂无订单" />
        <view v-for="order in customer.recentOrders" :key="order.id" class="order-row" @click="goOrder(order.id)">
          <view class="flex-between">
            <text class="bold">{{ order.order_no }}</text>
            <text class="tag" :class="orderStatusClass(order.status)">{{ order.status }}</text>
          </view>
          <view class="flex-between mt8 small muted">
            <text>{{ datetime(order.created_at) }}</text>
            <text>{{ money(order.total_amount) }}</text>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.profile-head {
  display: flex;
  align-items: center;
}

.avatar {
  width: 52px;
  height: 52px;
  border-radius: 14px;
  background: var(--success-light);
  color: var(--success);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
  flex-shrink: 0;
}

.order-row {
  padding: 10px 0;
  border-bottom: 1px dashed var(--border);
}

.order-row:last-child {
  border-bottom: none;
}
</style>