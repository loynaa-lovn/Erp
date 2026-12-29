<script setup>
import { ref } from 'vue';
import { onLoad } from '@dcloudio/uni-app';
import { employeeApi } from '../../api/index';
import { checkAuth } from '../../utils/guard';
import { dateOnly, datetime, employeeStatusClass } from '../../utils/format';
import EmptyState from '../../components/EmptyState.vue';

const employee = ref(null);
const loading = ref(true);

onLoad(async (options) => {
  if (!checkAuth('employee:view')) return;
  try {
    employee.value = await employeeApi.detail(options.id);
  } finally {
    loading.value = false;
  }
});

function goBack() {
  uni.navigateBack();
}
</script>

<template>
  <view class="page">
    <EmptyState v-if="!loading && !employee" text="员工不存在或已删除" />

    <template v-if="employee">
      <view class="card profile-head">
        <view class="avatar">{{ employee.name.slice(0, 1) }}</view>
        <view class="ml8">
          <view class="page-title">{{ employee.name }}</view>
          <view class="flex mt8" style="gap: 6px">
            <text class="tag tag-blue">{{ employee.position }}</text>
            <text class="tag" :class="employeeStatusClass(employee.status)">{{ employee.status }}</text>
          </view>
        </view>
      </view>

      <view class="card">
        <view class="section-title"><text>基本信息</text></view>
        <view class="detail-row"><text class="detail-label">员工编号</text><text class="detail-value">#{{ employee.id }}</text></view>
        <view class="detail-row"><text class="detail-label">手机号</text><text class="detail-value">{{ employee.phone || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">邮箱</text><text class="detail-value">{{ employee.email || '-' }}</text></view>
        <view class="detail-row"><text class="detail-label">入职时间</text><text class="detail-value">{{ dateOnly(employee.hire_date) }}</text></view>
        <view class="detail-row"><text class="detail-label">创建时间</text><text class="detail-value">{{ datetime(employee.created_at) }}</text></view>
        <view class="detail-row"><text class="detail-label">备注</text><text class="detail-value">{{ employee.remark || '-' }}</text></view>
      </view>

      <view class="btn btn-block mt12" @click="goBack">返回列表</view>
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
  background: var(--primary-light);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: 700;
}
</style>