<script setup>
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { orderApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { datetime, money } from '../../utils/format';
import EmptyState from '../../components/EmptyState.vue';

const data = ref(null);
const loading = ref(true);

onLoad(async (options) => {
  if (!checkAuth('order:view')) return;
  try {
    data.value = await orderApi.preview(options.id);
  } finally {
    loading.value = false;
  }
});

function printPage() {
  // #ifdef H5
  window.print();
  // #endif
}
</script>

<template>
  <view class="page">
    <EmptyState v-if="!loading && !data" text="订单不存在" />

    <template v-if="data">
      <view class="paper">
        <view class="paper-head">
          <view class="company">{{ data.company }}</view>
          <view class="doc-title">销售订单</view>
          <view class="doc-no">单号：{{ data.order_no }}</view>
        </view>

        <view class="info-grid">
          <view class="info-item"><text class="label">客户名称</text><text>{{ data.customer_name }}</text></view>
          <view class="info-item"><text class="label">联系人</text><text>{{ data.customer_contact || '-' }}</text></view>
          <view class="info-item"><text class="label">联系电话</text><text>{{ data.customer_phone || '-' }}</text></view>
          <view class="info-item"><text class="label">订单状态</text><text>{{ data.status }}</text></view>
          <view class="info-item"><text class="label">制单时间</text><text>{{ datetime(data.created_at) }}</text></view>
          <view class="info-item"><text class="label">制单人</text><text>{{ data.operator_name }}</text></view>
          <view class="info-item full"><text class="label">收货地址</text><text>{{ data.customer_address || '-' }}</text></view>
        </view>

        <view class="table">
          <view class="table-row table-head">
            <text class="col-no">序号</text>
            <text class="col-name">商品名称</text>
            <text class="col-spec">规格</text>
            <text class="col-qty">数量</text>
            <text class="col-price">单价</text>
            <text class="col-amount">金额</text>
          </view>
          <view v-for="(item, index) in data.items" :key="item.id" class="table-row">
            <text class="col-no">{{ index + 1 }}</text>
            <text class="col-name">{{ item.product_name }}</text>
            <text class="col-spec">{{ item.spec || '-' }}</text>
            <text class="col-qty">{{ item.quantity }} {{ item.unit }}</text>
            <text class="col-price">{{ money(item.price) }}</text>
            <text class="col-amount">{{ money(item.amount) }}</text>
          </view>
        </view>

        <view class="paper-total">
          <text>合计金额（元）：</text>
          <text class="amount">{{ money(data.total_amount) }}</text>
        </view>

        <view class="paper-remark">
          <text class="label">备注：</text>
          <text>{{ data.remark || '无' }}</text>
        </view>

        <view class="paper-foot">
          <text>打印时间：{{ data.printTime }}</text>
          <text>制单人签字：____________</text>
        </view>
      </view>

      <view class="btn btn-primary btn-block mt12 print-btn" @click="printPage">打印 / 保存为 PDF</view>
      <view class="small muted" style="text-align: center; margin-top: 8px">
        H5 端点击打印后，可在浏览器打印窗口选择“另存为 PDF”
      </view>
    </template>
  </view>
</template>

<style scoped>
.paper {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 20px 16px;
}

.paper-head {
  text-align: center;
  border-bottom: 2px solid #1d2939;
  padding-bottom: 12px;
  margin-bottom: 14px;
}

.company {
  font-size: 13px;
  color: var(--muted);
  letter-spacing: 1px;
}

.doc-title {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 6px;
  margin: 6px 0;
}

.doc-no {
  font-size: 12px;
  color: var(--muted);
}

.info-grid {
  display: flex;
  flex-wrap: wrap;
  margin: 0 -4px 12px;
}

.info-item {
  width: 50%;
  padding: 4px;
  font-size: 12px;
  display: flex;
  gap: 6px;
}

.info-item.full {
  width: 100%;
}

.info-item .label {
  color: var(--muted);
  flex-shrink: 0;
}

.table {
  border: 1px solid #1d2939;
}

.table-row {
  display: flex;
  border-bottom: 1px solid #d0d5dd;
  font-size: 11px;
}

.table-row:last-child {
  border-bottom: none;
}

.table-head {
  background: #f2f4f7;
  font-weight: 700;
}

.table-row text {
  padding: 7px 5px;
  border-right: 1px solid #d0d5dd;
  word-break: break-all;
}

.table-row text:last-child {
  border-right: none;
}

.col-no { width: 9%; text-align: center; }
.col-name { width: 27%; }
.col-spec { width: 20%; }
.col-qty { width: 14%; text-align: right; }
.col-price { width: 15%; text-align: right; }
.col-amount { width: 15%; text-align: right; }

.paper-total {
  text-align: right;
  padding: 12px 4px;
  font-size: 13px;
  border-bottom: 1px solid var(--border);
}

.paper-total .amount {
  font-size: 19px;
  font-weight: 800;
  color: #f04438;
}

.paper-remark {
  padding: 12px 4px;
  font-size: 12px;
  line-height: 1.7;
}

.paper-remark .label {
  color: var(--muted);
}

.paper-foot {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--muted);
  margin-top: 18px;
}

@media print {
  .print-btn {
    display: none !important;
  }
  .page {
    padding: 0;
  }
  .paper {
    border: none;
  }
}
</style>