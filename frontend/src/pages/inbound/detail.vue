<script setup>
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { inboundApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { datetime, docStatusClass, money } from '../../utils/format';
import EmptyState from '../../components/EmptyState.vue';

const order = ref(null);
const loading = ref(true);
const canVoid = hasPermission('inbound:void');

onLoad(async (options) => {
  if (!checkAuth('inbound:view')) return;
  await loadDetail(options.id);
});

async function loadDetail(id) {
  try {
    order.value = await inboundApi.detail(id);
  } finally {
    loading.value = false;
  }
}

function voidOrder() {
  uni.showModal({
    title: '作废入库单',
    content: `确定作废 ${order.value.order_no} 吗？作废后会自动冲回库存。`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await inboundApi.void(order.value.id);
        uni.showToast({ title: '已作废', icon: 'success' });
        loadDetail(order.value.id);
      } catch (e) {
        // 统一错误提示
      }
    }
  });
}
</script>

<template>
  <view class="page">
    <EmptyState v-if="!loading && !order" text="入库单不存在" />

    <template v-if="order">
      <view class="card">
        <view class="flex-between">
          <view class="page-title">{{ order.order_no }}</view>
          <text class="tag" :class="docStatusClass(order.status)">{{ order.status }}</text>
        </view>
        <view class="detail-row mt12"><text class="detail-label">供应商</text><text class="detail-value">{{ order.supplier_name }}</text></view>
        <view class="detail-row"><text class="detail-label">供应商联系人</text><text class="detail-value">{{ order.supplier_contact || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">联系电话</text><text class="detail-value">{{ order.supplier_phone || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">入库时间</text><text class="detail-value">{{ datetime(order.created_at) }}</text></view>
        <view class="detail-row"><text class="detail-label">操作人</text><text class="detail-value">{{ order.operator_name }}</text></view>
        <view class="detail-row"><text class="detail-label">备注</text><text class="detail-value">{{ order.remark || '-' }}</text></view>
      </view>

      <view class="card">
        <view class="section-title"><text>入库明细</text><text class="extra">{{ order.items.length }} 种商品</text></view>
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
          <text>入库总金额</text>
          <text class="total-amount">{{ money(order.total_amount) }}</text>
        </view>
      </view>

      <view v-if="canVoid && order.status === '正常'" class="btn btn-danger btn-block mt12" @click="voidOrder">
        作废该入库单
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
</style>