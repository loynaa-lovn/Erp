<script setup>
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { inboundApi, productApi, supplierApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { money } from '../../utils/format';
import VoiceButton from '../../components/VoiceButton.vue';
import EmptyState from '../../components/EmptyState.vue';

const suppliers = ref([]);
const products = ref([]);
const submitting = ref(false);

const form = reactive({
  supplierId: '',
  remark: '',
  items: [{ productId: '', quantity: 1, price: '' }]
});

const totalAmount = computed(() =>
  form.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0)
);

onLoad(async () => {
  if (!checkAuth('inbound:add')) return;
  try {
    const [supplierData, productData] = await Promise.all([
      supplierApi.list({ page: 1, pageSize: 100 }),
      productApi.list({ page: 1, pageSize: 100 })
    ]);
    suppliers.value = supplierData.list;
    products.value = productData.list;
    if (suppliers.value.length) form.supplierId = suppliers.value[0].id;
    if (products.value.length) selectProduct(0, 0);
  } catch (e) {
    // 统一错误提示
  }
});

function selectProduct(index, productIndex) {
  const product = products.value[productIndex];
  if (!product) return;
  form.items[index].productId = product.id;
  form.items[index].price = Number(product.purchase_price);
}

function productIndex(item) {
  return products.value.findIndex((p) => String(p.id) === String(item.productId));
}

function productName(item) {
  const product = products.value.find((p) => String(p.id) === String(item.productId));
  return product ? product.name : '请选择商品';
}

function supplierNameOf() {
  const supplier = suppliers.value.find((s) => String(s.id) === String(form.supplierId));
  return supplier ? supplier.name : '';
}

function addItem() {
  if (!products.value.length) {
    uni.showToast({ title: '请先在商品管理中新增商品', icon: 'none' });
    return;
  }
  form.items.push({ productId: products.value[0].id, quantity: 1, price: Number(products.value[0].purchase_price) });
}

function removeItem(index) {
  if (form.items.length === 1) {
    uni.showToast({ title: '至少保留一条商品', icon: 'none' });
    return;
  }
  form.items.splice(index, 1);
}

function changeQty(item, delta) {
  const next = Number(item.quantity) + delta;
  item.quantity = next < 1 ? 1 : next;
}

function appendRemark(text) {
  form.remark = form.remark ? `${form.remark} ${text}` : text;
}

async function submit() {
  if (!form.supplierId) return uni.showToast({ title: '请选择供应商', icon: 'none' });
  if (!form.items.length) return uni.showToast({ title: '请添加入库商品', icon: 'none' });
  for (const item of form.items) {
    if (!item.productId) return uni.showToast({ title: '请选择入库商品', icon: 'none' });
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) {
      return uni.showToast({ title: '入库数量必须为正整数', icon: 'none' });
    }
  }

  submitting.value = true;
  try {
    const data = await inboundApi.create({
      supplierId: form.supplierId,
      remark: form.remark,
      items: form.items.map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity),
        price: Number(item.price)
      }))
    });
    uni.showToast({ title: '入库成功', icon: 'success' });
    setTimeout(() => {
      uni.redirectTo({ url: `/pages/inbound/detail?id=${data.id}` });
    }, 400);
  } catch (e) {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <view class="page">
    <view class="page-title">新建入库单</view>
    <view class="page-subtitle" style="margin-bottom: 12px">提交后系统会自动增加对应商品库存并生成流水</view>

    <view class="card">
      <view class="field">
        <text class="field-label">供应商 *</text>
        <picker
          :range="suppliers.map((s) => s.name)"
          :value="Math.max(0, suppliers.findIndex((s) => String(s.id) === String(form.supplierId)))"
          @change="(e) => (form.supplierId = suppliers[e.detail.value].id)"
        >
          <view class="field-picker">
            <text :class="{ placeholder: !form.supplierId }">
              {{ supplierNameOf() || '请选择供应商' }}
            </text>
            <text class="muted">›</text>
          </view>
        </picker>
      </view>

      <view class="section-title"><text>入库商品</text><text class="extra" @click="addItem">+ 添加商品</text></view>

      <EmptyState v-if="form.items.length === 0" text="请添加入库商品" />

      <view v-for="(item, index) in form.items" :key="index" class="line-item">
        <view class="flex-between">
          <text class="small bold">商品 {{ index + 1 }}</text>
          <text class="small" style="color: #f04438" @click="removeItem(index)">移除</text>
        </view>
        <view class="field mt8">
          <picker :range="products.map((p) => `${p.name}（库存 ${p.stock}）`)" :value="Math.max(0, productIndex(item))" @change="(e) => selectProduct(index, e.detail.value)">
            <view class="field-picker">
              <text :class="{ placeholder: !item.productId }">{{ productName(item) }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="flex-between">
          <view class="flex">
            <text class="small muted">单价</text>
            <input class="qty-input" style="width: 76px" type="digit" v-model="item.price" />
          </view>
          <view class="qty-row">
            <view class="qty-btn" @click="changeQty(item, -1)">-</view>
            <input class="qty-input" type="number" v-model="item.quantity" />
            <view class="qty-btn" @click="changeQty(item, 1)">+</view>
          </view>
        </view>
        <view class="flex-between small muted mt8">
          <text>小计</text>
          <text class="bold" style="color: var(--text)">{{ money(Number(item.price || 0) * Number(item.quantity || 0)) }}</text>
        </view>
      </view>

      <view class="field mt12">
        <view class="flex-between">
          <text class="field-label">备注</text>
          <VoiceButton @result="appendRemark" />
        </view>
        <textarea class="field-textarea" v-model="form.remark" placeholder="可填写采购说明，也可用语音输入" />
      </view>

      <view class="total-line">
        <text>入库总金额</text>
        <text class="total-amount">{{ money(totalAmount) }}</text>
      </view>
    </view>

    <view class="btn btn-primary btn-block mt12" @click="submit">
      {{ submitting ? '提交中...' : '提交入库' }}
    </view>
  </view>
</template>

<style scoped>
.line-item {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px;
  margin-bottom: 10px;
  background: #fcfcfd;
}
</style>