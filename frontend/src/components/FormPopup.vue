<script setup>
defineProps({
  visible: { type: Boolean, default: false },
  title: { type: String, default: '' },
  confirmText: { type: String, default: '保存' },
  loading: { type: Boolean, default: false }
});
const emit = defineEmits(['close', 'confirm']);
</script>

<template>
  <view v-if="visible" class="mask" @click="emit('close')">
    <view class="popup" @click.stop>
      <view class="popup-header">
        <text>{{ title }}</text>
        <text class="popup-close" @click="emit('close')">×</text>
      </view>
      <scroll-view scroll-y class="popup-body">
        <slot />
      </scroll-view>
      <view class="popup-footer">
        <view class="btn" @click="emit('close')">取消</view>
        <view class="btn btn-primary" :class="{ disabled: loading }" @click="loading ? null : emit('confirm')">
          {{ loading ? '处理中...' : confirmText }}
        </view>
      </view>
    </view>
  </view>
</template>