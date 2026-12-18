<template>
  <view class="empty">
    <view class="empty__icon">
      <text class="empty__icon-text">{{ icon }}</text>
    </view>
    <text class="empty__title">{{ title }}</text>
    <text v-if="desc" class="empty__desc">{{ desc }}</text>
    <view v-if="actionText" class="empty__action" @click="$emit('action')">
      <text class="empty__action-text">{{ actionText }}</text>
    </view>
  </view>
</template>

<script>
export default {
  name: 'EmptyState',
  props: {
    title: { type: String, default: '这里还什么都没有' },
    desc: { type: String, default: '' },
    actionText: { type: String, default: '' },
    icon: { type: String, default: '✦' }
  }
}
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 90rpx 40rpx;
}

.empty__icon {
  width: 120rpx;
  height: 120rpx;
  border-radius: 50%;
  background: #eef1fb;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24rpx;
}

.empty__icon-text {
  font-size: 52rpx;
  color: #9fb0ff;
}

.empty__title {
  font-size: 29rpx;
  color: #3a4257;
  font-weight: 500;
}

.empty__desc {
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #8b93a7;
  text-align: center;
  line-height: 36rpx;
}

.empty__action {
  margin-top: 28rpx;
  padding: 14rpx 40rpx;
  border-radius: 999rpx;
  background: #eef1fb;
}

.empty__action-text {
  font-size: 25rpx;
  color: #4c6fff;
}
</style>
