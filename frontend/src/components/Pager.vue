<script setup>
import { computed } from 'vue';

const props = defineProps({
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  pageSize: { type: Number, default: 10 }
});
const emit = defineEmits(['change']);

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)));

function go(target) {
  if (target < 1 || target > totalPages.value || target === props.page) return;
  emit('change', target);
}
</script>

<template>
  <view class="pager">
    <view class="btn btn-sm" :class="{ disabled: page <= 1 }" @click="go(page - 1)">上一页</view>
    <text>第 {{ page }} / {{ totalPages }} 页 · 共 {{ total }} 条</text>
    <view class="btn btn-sm" :class="{ disabled: page >= totalPages }" @click="go(page + 1)">下一页</view>
  </view>
</template>