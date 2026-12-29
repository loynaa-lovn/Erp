<script setup>
defineProps({
  text: { type: String, default: '暂无数据' }
});
</script>

<template>
  <view class="empty">
    <view style="font-size: 28px; color: #d0d5dd; margin-bottom: 6px">◇</view>
    <text>{{ text }}</text>
  </view>
</template>