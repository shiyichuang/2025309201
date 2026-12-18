<template>
  <view class="note-card" hover-class="note-card--hover" @click="$emit('select', note)" @longpress="$emit('more', note)">
    <view class="note-card__head">
      <text class="note-card__title">{{ note.title }}</text>
      <view v-if="note.pinned" class="note-card__pin">
        <text class="note-card__pin-dot"></text>
        <text class="note-card__pin-text">置顶</text>
      </view>
    </view>
    <text v-if="note.content" class="note-card__desc">{{ preview }}</text>
    <view class="note-card__foot">
      <text class="tag note-card__cat" :style="{ color: note.categoryColor, backgroundColor: note.categoryColor + '1A' }">{{ note.categoryName }}</text>
      <text class="muted">{{ time }}</text>
    </view>
  </view>
</template>

<script>
import { excerpt, timeAgo } from '../utils/format'

export default {
  name: 'NoteCard',
  props: {
    note: {
      type: Object,
      required: true
    }
  },
  computed: {
    preview () {
      return excerpt(this.note.content, 52)
    },
    time () {
      return timeAgo(this.note.updatedAt)
    }
  }
}
</script>

<style scoped>
.note-card {
  position: relative;
  padding: 28rpx 30rpx 24rpx;
  margin-bottom: 22rpx;
  background: #ffffff;
  border-radius: 24rpx;
  box-shadow: 0 8rpx 30rpx rgba(31, 45, 94, 0.06);
}

.note-card--hover {
  background: #fafbff;
}

.note-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.note-card__title {
  flex: 1;
  min-width: 0;
  font-size: 31rpx;
  font-weight: 600;
  line-height: 44rpx;
  color: #1d2333;
}

.note-card__pin {
  display: flex;
  align-items: center;
  margin-left: 16rpx;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  background: rgba(255, 176, 58, 0.14);
}

.note-card__pin-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: #ffb03a;
  margin-right: 8rpx;
}

.note-card__pin-text {
  font-size: 20rpx;
  color: #c07d00;
}

.note-card__desc {
  display: block;
  margin-top: 12rpx;
  font-size: 25rpx;
  line-height: 38rpx;
  color: #6b7387;
}

.note-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
}

.note-card__cat {
  font-size: 21rpx;
}
</style>
