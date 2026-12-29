<script setup>
import { computed, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { orderApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { datetime, money, orderStatusClass } from '../../utils/format';
import EmptyState from '../../components/EmptyState.vue';

const order = ref(null);
const loading = ref(true);
const canEdit = hasPermission('order:edit');
const canVoid = hasPermission('order:void');

const canModify = computed(() => order.value && order.value.status === '待审核' && canEdit);
const canConfirm = computed(() => order.value && order.value.status === '待审核' && canEdit);
const canComplete = computed(() => order.value && order.value.status === '已确认' && canEdit);
const canCancel = computed(
  () => order.value && ['待审核', '已确认'].includes(order.value.status) && canVoid
);

onLoad(async (options) => {
  if (!checkAuth('order:view')) return;
  await loadDetail(options.id);
});

async function loadDetail(id) {
  try {
    order.value = await orderApi.detail(id);
  } finally {
    loading.value = false;
  }
}

function changeStatus(target) {
  uni.showModal({
    title: '状态变更',
    content: `确定将订单状态变更为「${target}」吗？`,
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await orderApi.changeStatus(order.value.id, target);
        uni.showToast({ title: `已更新为${target}`, icon: 'success' });
        loadDetail(order.value.id);
      } catch (e) {
        // 统一错误提示
      }
    }
  });
}

function goEdit() {
  uni.navigateTo({ url: `/pages/order/form?id=${order.value.id}` });
}

function goPreview() {
  uni.navigateTo({ url: `/pages/order/preview?id=${order.value.id}` });
}
</script>

<template>
  <view class="page">
    <EmptyState v-if="!loading && !order" text="订单不存在" />

    <template v-if="order">
      <view class="card">
        <view class="flex-between">
          <view class="page-title">{{ order.order_no }}</view>
          <text class="tag" :class="orderStatusClass(order.status)">{{ order.status }}</text>
        </view>
        <view class="detail-row mt12"><text class="detail-label">客户名称</text><text class="detail-value">{{ order.customer_name }}</text></view>
        <view class="detail-row"><text class="detail-label">联系人</text><text class="detail-value">{{ order.customer_contact || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">联系电话</text><text class="detail-value">{{ order.customer_phone || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">收货地址</text><text class="detail-value">{{ order.customer_address || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">创建时间</text><text class="detail-value">{{ datetime(order.created_at) }}</text></view>
        <view class="detail-row"><text class="detail-label">制单人</text><text class="detail-value">{{ order.operator_name }}</text></view>
        <view class="detail-row"><text class="detail-label">订单备注</text><text class="detail-value">{{ order.remark || '-' }}</text></view>
      </view>

      <view class="card">
        <view class="section-title"><text>订单明细</text><text class="extra">{{ order.items.length }} 种商品</text></view>
        <view v-for="item in order.items" :key="item.id" class="detail-line">
          <view class="flex-between">
            <text class="bold">{{ item.product_name }}</text>
            <text>{{ money(item.amount) }}</text>
          </view>
          <view class="small muted mt8">
            {{ item.spec || '无规格' }} · {{ money(item.price) }} × {{ item.quantity }} {{ item.unit }}
          </view>
        </view>
        <view class="total-line">
          <text>订单总金额</text>
          <text class="total-amount">{{ money(order.total_amount) }}</text>
        </view>
      </view>

      <view class="card">
        <view class="section-title"><text>状态流转</text></view>
        <view class="flow-row">
          <view v-for="(step, index) in ['待审核', '已确认', '已完成']" :key="step" class="flow-step">
            <view
              class="flow-dot"
              :class="{
                done: ['已确认', '已完成'].indexOf(order.status) >= index,
                current: order.status === step
              }"
            ></view>
            <text class="small" :class="{ bold: order.status === step }">{{ step }}</text>
          </view>
          <text v-if="order.status === '已取消'" class="tag tag-gray">该订单已取消</text>
        </view>
      </view>

      <view class="action-bar">
        <view class="btn" @click="goPreview">单据预览</view>
        <view v-if="canModify" class="btn btn-ghost" @click="goEdit">编辑订单</view>
        <view v-if="canConfirm" class="btn btn-primary" @click="changeStatus('已确认')">审核通过</view>
        <view v-if="canComplete" class="btn btn-primary" @click="changeStatus('已完成')">完成订单</view>
        <view v-if="canCancel" class="btn btn-danger" @click="changeStatus('已取消')">取消订单</view>
      </view>
    </template>
  </view>
</template>

<style scoped>
.detail-line {
  padding: 10px 0;
  border-bottom: 1px dashed var(--border);
}

.detail-line:last-of-type {
  border-bottom: none;
}

.flow-row {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.flow-step {
  display: flex;
  align-items: center;
  gap: 6px;
}

.flow-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #d0d5dd;
}

.flow-dot.done {
  background: var(--success);
}

.flow-dot.current {
  box-shadow: 0 0 0 4px var(--primary-light);
  background: var(--primary);
}

.action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.action-bar .btn + .btn {
  margin-left: 0;
}
</style>