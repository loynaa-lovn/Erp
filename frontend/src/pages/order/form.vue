<script setup>
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { customerApi, orderApi, productApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { money } from '../../utils/format';
import VoiceButton from '../../components/VoiceButton.vue';
import EmptyState from '../../components/EmptyState.vue';

const customers = ref([]);
const products = ref([]);
const submitting = ref(false);
const editingId = ref(null);

const form = reactive({
  customerId: '',
  remark: '',
  items: [{ productId: '', quantity: 1, price: 0 }]
});

const totalAmount = computed(() =>
  form.items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0), 0)
);

const pageTitle = computed(() => (editingId.value ? '编辑订单' : '新建销售订单'));

onLoad(async (options) => {
  const isEdit = !!(options && options.id);
  if (!checkAuth(isEdit ? 'order:edit' : 'order:add')) return;
  if (isEdit) editingId.value = options.id;

  try {
    const [customerData, productData] = await Promise.all([
      customerApi.list({ page: 1, pageSize: 100 }),
      productApi.list({ page: 1, pageSize: 100 })
    ]);
    customers.value = customerData.list;
    products.value = productData.list;

    if (isEdit) {
      uni.setNavigationBarTitle({ title: '编辑订单' });
      const detail = await orderApi.detail(options.id);
      form.customerId = detail.customer_id;
      form.remark = detail.remark || '';
      form.items = detail.items.map((item) => ({
        productId: item.product_id,
        quantity: item.quantity,
        price: Number(item.price)
      }));
    } else {
      if (customers.value.length) form.customerId = customers.value[0].id;
      if (products.value.length) selectProduct(0, 0);
    }
  } catch (e) {
    // 统一错误提示
  }
});

function selectProduct(index, productIndex) {
  const product = products.value[productIndex];
  if (!product) return;
  form.items[index].productId = product.id;
  form.items[index].price = Number(product.sale_price);
}

function productIndex(item) {
  return products.value.findIndex((p) => String(p.id) === String(item.productId));
}

function customerNameOf() {
  const customer = customers.value.find((c) => String(c.id) === String(form.customerId));
  return customer ? customer.name : '';
}

function productName(item) {
  const product = products.value.find((p) => String(p.id) === String(item.productId));
  return product ? `${product.name}（${product.spec || '无规格'}）` : '请选择商品';
}

function addItem() {
  if (!products.value.length) {
    uni.showToast({ title: '请先在商品管理中新增商品', icon: 'none' });
    return;
  }
  form.items.push({ productId: products.value[0].id, quantity: 1, price: Number(products.value[0].sale_price) });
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
  if (!form.customerId) return uni.showToast({ title: '请选择客户', icon: 'none' });
  for (const item of form.items) {
    if (!item.productId) return uni.showToast({ title: '请选择订单商品', icon: 'none' });
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) <= 0) {
      return uni.showToast({ title: '购买数量必须为正整数', icon: 'none' });
    }
  }

  submitting.value = true;
  try {
    const payload = {
      customerId: form.customerId,
      remark: form.remark,
      items: form.items.map((item) => ({ productId: item.productId, quantity: Number(item.quantity) }))
    };
    if (editingId.value) {
      await orderApi.update(editingId.value, payload);
      uni.showToast({ title: '订单已修改', icon: 'success' });
      setTimeout(() => uni.redirectTo({ url: `/pages/order/detail?id=${editingId.value}` }), 400);
    } else {
      const data = await orderApi.create(payload);
      uni.showToast({ title: '订单创建成功', icon: 'success' });
      setTimeout(() => uni.redirectTo({ url: `/pages/order/detail?id=${data.id}` }), 400);
    }
  } catch (e) {
    // 统一错误提示
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <view class="page">
    <view class="page-title">{{ pageTitle }}</view>
    <view class="page-subtitle" style="margin-bottom: 12px">系统自动读取商品销售价并计算订单总金额</view>

    <view class="card">
      <view class="field">
        <text class="field-label">客户 *</text>
        <picker
          :range="customers.map((c) => c.name)"
          :value="Math.max(0, customers.findIndex((c) => String(c.id) === String(form.customerId)))"
          @change="(e) => (form.customerId = customers[e.detail.value].id)"
        >
          <view class="field-picker">
            <text :class="{ placeholder: !form.customerId }">
              {{ customerNameOf() || '请选择客户' }}
            </text>
            <text class="muted">›</text>
          </view>
        </picker>
      </view>

      <view class="section-title"><text>订单明细</text><text class="extra" @click="addItem">+ 添加商品</text></view>

      <EmptyState v-if="form.items.length === 0" text="请添加订单商品" />

      <view v-for="(item, index) in form.items" :key="index" class="line-item">
        <view class="flex-between">
          <text class="small bold">商品 {{ index + 1 }}</text>
          <text class="small" style="color: #f04438" @click="removeItem(index)">移除</text>
        </view>
        <view class="field mt8">
          <picker :range="products.map((p) => p.name)" :value="Math.max(0, productIndex(item))" @change="(e) => selectProduct(index, e.detail.value)">
            <view class="field-picker">
              <text :class="{ placeholder: !item.productId }">{{ productName(item) }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="flex-between">
          <text class="small muted">单价 {{ money(item.price) }}</text>
          <view class="qty-row">
            <view class="qty-btn" @click="changeQty(item, -1)">-</view>
            <input class="qty-input" type="number" v-model="item.quantity" />
            <view class="qty-btn" @click="changeQty(item, 1)">+</view>
          </view>
        </view>
        <view class="flex-between small muted mt8">
          <text>单品金额</text>
          <text class="bold" style="color: var(--text)">{{ money(Number(item.price || 0) * Number(item.quantity || 0)) }}</text>
        </view>
      </view>

      <view class="field mt12">
        <view class="flex-between">
          <text class="field-label">订单备注</text>
          <VoiceButton @result="appendRemark" />
        </view>
        <textarea class="field-textarea" v-model="form.remark" placeholder="可填写发货要求，也可用语音输入" />
      </view>

      <view class="total-line">
        <text>订单总金额</text>
        <text class="total-amount">{{ money(totalAmount) }}</text>
      </view>
    </view>

    <view class="btn btn-primary btn-block mt12" @click="submit">
      {{ submitting ? '提交中...' : editingId ? '保存修改' : '提交订单' }}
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