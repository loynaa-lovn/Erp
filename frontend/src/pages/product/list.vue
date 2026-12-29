<script setup>
import { computed, reactive, ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { categoryApi, productApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { hasPermission } from '../../utils/store';
import { money } from '../../utils/format';
import FormPopup from '../../components/FormPopup.vue';
import Pager from '../../components/Pager.vue';
import EmptyState from '../../components/EmptyState.vue';

const list = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const categories = ref([]);

const filters = reactive({ keyword: '', categoryId: '', status: '', lowStock: '' });

const showForm = ref(false);
const saving = ref(false);
const editingId = ref(null);
const form = reactive({
  name: '',
  category_id: '',
  spec: '',
  unit: '件',
  purchase_price: 0,
  sale_price: 0,
  stock: 0,
  warn_stock: 10,
  status: 1,
  remark: ''
});

// 分类管理
const showCategory = ref(false);
const catForm = reactive({ id: null, name: '', remark: '' });
const catSaving = ref(false);

// 库存调整
const showAdjust = ref(false);
const adjustTarget = ref(null);
const adjustSaving = ref(false);
const adjustForm = reactive({ direction: '1', qty: '', remark: '' });

const canAdd = hasPermission('product:add');
const canEdit = hasPermission('product:edit');
const canDelete = hasPermission('product:delete');
const canCategory = hasPermission('category:manage');
const canAdjust = hasPermission('stock:adjust');

const categoryNames = computed(() => categories.value.map((c) => c.name));

onLoad((options) => {
  if (!checkAuth('product:view')) return;
  if (options && options.lowStock === '1') filters.lowStock = '1';
  loadCategories();
  loadList();
});

async function loadCategories() {
  try {
    categories.value = await categoryApi.list();
  } catch (e) {
    categories.value = [];
  }
}

function filterCategoryName() {
  const category = categories.value.find((c) => String(c.id) === String(filters.categoryId));
  return category ? category.name : '';
}

function formCategoryName() {
  const category = categories.value.find((c) => String(c.id) === String(form.category_id));
  return category ? category.name : '';
}

function toggleLowStock() {
  filters.lowStock = filters.lowStock === '1' ? '' : '1';
  search();
}

const adjustTitle = computed(() => `库存调整 - ${adjustTarget.value ? adjustTarget.value.name : ''}`);
const adjustStockText = computed(() =>
  adjustTarget.value ? `${adjustTarget.value.stock} ${adjustTarget.value.unit}` : '0'
);

async function loadList() {
  loading.value = true;
  try {
    const data = await productApi.list({
      page: page.value,
      pageSize,
      keyword: filters.keyword,
      categoryId: filters.categoryId,
      status: filters.status,
      lowStock: filters.lowStock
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
  filters.categoryId = '';
  filters.status = '';
  filters.lowStock = '';
  search();
}

function changePage(next) {
  page.value = next;
  loadList();
}

function pickCategory(e) {
  if (e.detail.value === 0) filters.categoryId = '';
  else filters.categoryId = categories.value[e.detail.value - 1].id;
}

function openCreate() {
  if (categories.value.length === 0) {
    return uni.showToast({ title: '请先新增商品分类', icon: 'none' });
  }
  editingId.value = null;
  Object.assign(form, {
    name: '',
    category_id: categories.value[0].id,
    spec: '',
    unit: '件',
    purchase_price: 0,
    sale_price: 0,
    stock: 0,
    warn_stock: 10,
    status: 1,
    remark: ''
  });
  showForm.value = true;
}

function openEdit(item) {
  editingId.value = item.id;
  Object.assign(form, {
    name: item.name,
    category_id: item.category_id,
    spec: item.spec || '',
    unit: item.unit || '件',
    purchase_price: Number(item.purchase_price),
    sale_price: Number(item.sale_price),
    stock: item.stock,
    warn_stock: item.warn_stock,
    status: item.status,
    remark: item.remark || ''
  });
  showForm.value = true;
}

async function save() {
  if (!form.name.trim()) return uni.showToast({ title: '请输入商品名称', icon: 'none' });
  if (!form.category_id) return uni.showToast({ title: '请选择商品分类', icon: 'none' });
  if (Number(form.sale_price) < 0 || Number(form.purchase_price) < 0) {
    return uni.showToast({ title: '单价不能为负数', icon: 'none' });
  }
  saving.value = true;
  try {
    const payload = { ...form };
    if (editingId.value) {
      await productApi.update(editingId.value, payload);
      uni.showToast({ title: '修改成功', icon: 'success' });
    } else {
      await productApi.create(payload);
      uni.showToast({ title: '新增成功', icon: 'success' });
    }
    showForm.value = false;
    loadList();
  } catch (e) {
    // 统一错误提示
  } finally {
    saving.value = false;
  }
}

function removeItem(item) {
  uni.showModal({
    title: '删除确认',
    content: `确定删除商品「${item.name}」吗？已被单据引用的商品无法删除。`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await productApi.remove(item.id);
        uni.showToast({ title: '已删除', icon: 'success' });
        if (list.value.length === 1 && page.value > 1) page.value -= 1;
        loadList();
      } catch (e) {
        // 统一错误提示
      }
    }
  });
}

/* ---------- 分类管理 ---------- */
function openCategory() {
  catForm.id = null;
  catForm.name = '';
  catForm.remark = '';
  showCategory.value = true;
  loadCategories();
}

function editCategory(item) {
  catForm.id = item.id;
  catForm.name = item.name;
  catForm.remark = item.remark || '';
}

async function saveCategory() {
  if (!catForm.name.trim()) return uni.showToast({ title: '请输入分类名称', icon: 'none' });
  catSaving.value = true;
  try {
    if (catForm.id) {
      await categoryApi.update(catForm.id, { name: catForm.name, remark: catForm.remark });
      uni.showToast({ title: '分类已修改', icon: 'success' });
    } else {
      await categoryApi.create({ name: catForm.name, remark: catForm.remark });
      uni.showToast({ title: '分类已新增', icon: 'success' });
    }
    catForm.id = null;
    catForm.name = '';
    catForm.remark = '';
    await loadCategories();
    loadList();
  } catch (e) {
    // 统一错误提示
  } finally {
    catSaving.value = false;
  }
}

function removeCategory(item) {
  uni.showModal({
    title: '删除分类',
    content: `确定删除分类「${item.name}」吗？分类下有商品时无法删除。`,
    confirmColor: '#f04438',
    success: async (res) => {
      if (!res.confirm) return;
      try {
        await categoryApi.remove(item.id);
        uni.showToast({ title: '已删除', icon: 'success' });
        loadCategories();
        loadList();
      } catch (e) {
        // 统一错误提示
      }
    }
  });
}

/* ---------- 库存调整 ---------- */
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
    loadList();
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
        <view class="page-title">商品管理</view>
        <view class="page-subtitle">商品档案、分类与库存阈值维护</view>
      </view>
      <view class="flex">
        <view v-if="canCategory" class="btn btn-sm" @click="openCategory">分类管理</view>
        <view v-if="canAdd" class="btn btn-primary btn-sm" @click="openCreate">新增商品</view>
      </view>
    </view>

    <view class="filter-card">
      <view class="filter-row">
        <input class="search-input" v-model="filters.keyword" placeholder="搜索商品名称 / 规格" @confirm="search" />
        <picker :range="['全部分类', ...categoryNames]" :value="0" @change="pickCategory">
          <view class="filter-select">
            {{ filters.categoryId ? filterCategoryName() : '全部分类' }}
          </view>
        </picker>
        <picker :range="['全部状态', '上架', '下架']" @change="(e) => (filters.status = e.detail.value === 0 ? '' : (e.detail.value === 1 ? 1 : 0))">
          <view class="filter-select">{{ filters.status === '' ? '全部状态' : filters.status === 1 ? '上架' : '下架' }}</view>
        </picker>
        <view class="btn btn-sm" :class="filters.lowStock === '1' ? 'btn-danger' : ''" @click="toggleLowStock">
          {{ filters.lowStock === '1' ? '仅看预警中' : '仅看预警' }}
        </view>
        <view class="btn btn-primary btn-sm" @click="search">查询</view>
        <view class="btn btn-sm" @click="reset">重置</view>
      </view>
    </view>

    <EmptyState v-if="!loading && list.length === 0" text="暂无商品数据" />

    <view v-for="item in list" :key="item.id" class="item-card">
      <view class="item-head">
        <view>
          <view class="item-title">{{ item.name }}</view>
          <view class="small muted mt8">{{ item.category_name }} · {{ item.spec || '无规格' }}</view>
        </view>
        <text class="tag" :class="item.is_low_stock ? 'tag-red' : 'tag-green'">
          {{ item.is_low_stock ? '库存预警' : '库存正常' }}
        </text>
      </view>
      <view class="item-meta">
        <text>采购价：{{ money(item.purchase_price) }}</text>
        <text>销售价：{{ money(item.sale_price) }}</text>
        <text>库存：{{ item.stock }} {{ item.unit }}</text>
        <text>预警阈值：{{ item.warn_stock }}</text>
      </view>
      <view class="item-actions">
        <view v-if="canAdjust" class="btn btn-sm" @click="openAdjust(item)">库存调整</view>
        <view v-if="canEdit" class="btn btn-sm btn-ghost" @click="openEdit(item)">编辑</view>
        <view v-if="canDelete" class="btn btn-sm btn-danger" @click="removeItem(item)">删除</view>
      </view>
    </view>

    <Pager v-if="total > 0" :total="total" :page="page" :page-size="pageSize" @change="changePage" />

    <!-- 商品表单 -->
    <FormPopup
      :visible="showForm"
      :title="editingId ? '编辑商品' : '新增商品'"
      :loading="saving"
      @close="showForm = false"
      @confirm="save"
    >
      <view class="form-grid">
        <view class="field">
          <text class="field-label">商品名称 *</text>
          <input class="field-input" v-model="form.name" placeholder="请输入商品名称" />
        </view>
        <view class="field half">
          <text class="field-label">商品分类 *</text>
          <picker
            :range="categoryNames"
            :value="Math.max(0, categories.findIndex((c) => String(c.id) === String(form.category_id)))"
            @change="(e) => (form.category_id = categories[e.detail.value].id)"
          >
            <view class="field-picker">
              <text>{{ formCategoryName() || '请选择分类' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field half">
          <text class="field-label">规格</text>
          <input class="field-input" v-model="form.spec" placeholder="如：A4 500张/包" />
        </view>
        <view class="field half">
          <text class="field-label">单位</text>
          <input class="field-input" v-model="form.unit" placeholder="件 / 个 / 包" />
        </view>
        <view class="field half">
          <text class="field-label">采购单价（元）</text>
          <input class="field-input" type="digit" v-model="form.purchase_price" />
        </view>
        <view class="field half">
          <text class="field-label">销售单价（元）</text>
          <input class="field-input" type="digit" v-model="form.sale_price" />
        </view>
        <view class="field half">
          <text class="field-label">库存数量</text>
          <input class="field-input" type="number" v-model="form.stock" />
        </view>
        <view class="field half">
          <text class="field-label">库存预警阈值</text>
          <input class="field-input" type="number" v-model="form.warn_stock" />
        </view>
        <view class="field half">
          <text class="field-label">商品状态</text>
          <picker :range="['上架', '下架']" :value="form.status === 1 ? 0 : 1" @change="(e) => (form.status = e.detail.value === 0 ? 1 : 0)">
            <view class="field-picker">
              <text>{{ form.status === 1 ? '上架' : '下架' }}</text>
              <text class="muted">›</text>
            </view>
          </picker>
        </view>
        <view class="field">
          <text class="field-label">备注</text>
          <textarea class="field-textarea" v-model="form.remark" placeholder="选填" />
        </view>
      </view>
    </FormPopup>

    <!-- 分类管理 -->
    <FormPopup
      :visible="showCategory"
      title="商品分类管理"
      :confirm-text="catForm.id ? '保存修改' : '新增分类'"
      :loading="catSaving"
      @close="showCategory = false"
      @confirm="saveCategory"
    >
      <view class="field">
        <text class="field-label">{{ catForm.id ? '编辑分类' : '新增分类' }}</text>
        <input class="field-input" v-model="catForm.name" placeholder="请输入分类名称" />
      </view>
      <view class="field">
        <text class="field-label">备注</text>
        <input class="field-input" v-model="catForm.remark" placeholder="选填" />
      </view>
      <view v-if="catForm.id" class="btn btn-sm" style="margin-bottom: 10px" @click="catForm.id = null; catForm.name = ''; catForm.remark = ''">
        取消编辑，改为新增
      </view>

      <view class="section-title"><text>已分类（{{ categories.length }}）</text></view>
      <view v-for="cat in categories" :key="cat.id" class="cat-row">
        <view>
          <view class="bold">{{ cat.name }}</view>
          <view class="small muted">{{ cat.product_count }} 个商品 {{ cat.remark ? '· ' + cat.remark : '' }}</view>
        </view>
        <view class="flex">
          <view class="btn btn-sm btn-ghost" @click="editCategory(cat)">编辑</view>
          <view class="btn btn-sm btn-danger" @click="removeCategory(cat)">删除</view>
        </view>
      </view>
    </FormPopup>

    <!-- 库存调整 -->
    <FormPopup
      :visible="showAdjust"
      :title="adjustTitle"
      :loading="adjustSaving"
      @close="showAdjust = false"
      @confirm="saveAdjust"
    >
      <view class="card" style="background: #f9fafb; border: none; margin-bottom: 12px">
        <view class="flex-between small">
          <text class="muted">当前库存</text>
          <text class="bold">{{ adjustStockText }}</text>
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
.cat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px dashed var(--border);
}

.cat-row:last-child {
  border-bottom: none;
}
</style>