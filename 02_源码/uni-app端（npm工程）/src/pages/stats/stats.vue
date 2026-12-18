<template>
  <view class="page-wrap stats">
    <view class="overview">
      <view class="overview__item card">
        <text class="overview__num">{{ stats.total }}</text>
        <text class="overview__label">全部笔记</text>
      </view>
      <view class="overview__item card">
        <text class="overview__num">{{ stats.weekNew }}</text>
        <text class="overview__label">本周新增</text>
      </view>
      <view class="overview__item card">
        <text class="overview__num">{{ stats.pinned }}</text>
        <text class="overview__label">置顶笔记</text>
      </view>
      <view class="overview__item card">
        <text class="overview__num">{{ stats.trash }}</text>
        <text class="overview__label">回收站</text>
      </view>
    </view>

    <view v-if="error" class="card error">
      <text class="error__text">{{ error }}</text>
      <view class="error__btn" @click="load"><text class="error__btn-text">重试</text></view>
    </view>

    <template v-else>
      <!-- 分类分布 -->
      <view class="card block">
        <view class="block__head">
          <text class="block__title">分类分布</text>
          <text class="muted">{{ stats.categoryCount }} 个分类</text>
        </view>
        <view v-if="!stats.byCategory.length" class="block__empty">
          <text class="muted">还没有分类数据</text>
        </view>
        <view v-else class="bars">
          <view class="bar" v-for="item in stats.byCategory" :key="item.id">
            <view class="bar__top">
              <text class="bar__name">{{ item.name }}</text>
              <text class="bar__value">{{ item.count }}</text>
            </view>
            <view class="bar__track">
              <view class="bar__fill" :style="{ width: percent(item.count) + '%', backgroundColor: item.color }"></view>
            </view>
          </view>
        </view>
      </view>

      <!-- 近 7 天趋势 -->
      <view class="card block">
        <view class="block__head">
          <text class="block__title">近 7 天新增</text>
          <text class="muted">共 {{ weekSum }} 条</text>
        </view>
        <view class="trend">
          <view class="trend__item" v-for="(d, i) in stats.trend" :key="i">
            <view class="trend__bar-wrap">
              <view class="trend__bar" :style="{ height: trendHeight(d.count) + 'rpx' }">
                <text v-if="d.count" class="trend__num">{{ d.count }}</text>
              </view>
            </view>
            <text class="trend__label">{{ d.label }}</text>
          </view>
        </view>
      </view>

      <view class="card block">
        <view class="block__head">
          <text class="block__title">最近活跃</text>
        </view>
        <text class="block__line">最后一次编辑：{{ lastActiveText }}</text>
        <text class="block__line">统计范围：仅当前登录账号的数据</text>
      </view>
    </template>
  </view>
</template>

<script>
import { statsApi } from '../../api'
import { formatDateTime } from '../../utils/format'
import { toastError } from '../../utils/request'
import { STORAGE_KEYS } from '../../utils/config'

export default {
  data () {
    return {
      stats: {
        total: 0,
        weekNew: 0,
        pinned: 0,
        trash: 0,
        categoryCount: 0,
        byCategory: [],
        trend: [],
        lastActive: null
      },
      error: ''
    }
  },
  computed: {
    weekSum () {
      return this.stats.trend.reduce((sum, d) => sum + d.count, 0)
    },
    lastActiveText () {
      return this.stats.lastActive ? formatDateTime(this.stats.lastActive) : '暂无编辑记录'
    }
  },
  onLoad () {
    this._syncHandler = (payload) => this.onSync(payload)
    uni.$on('sync', this._syncHandler)
    uni.$on('sync:resync', this._syncHandler)
  },
  onUnload () {
    if (this._syncHandler) {
      uni.$off('sync', this._syncHandler)
      uni.$off('sync:resync', this._syncHandler)
    }
  },
  onShow () {
    if (!uni.getStorageSync(STORAGE_KEYS.token)) {
      uni.reLaunch({ url: '/pages/login/login' })
      return
    }
    this.load()
  },
  methods: {
    onSync (payload) {
      if (!payload) return
      if (['notes', 'categories', 'profile'].indexOf(payload.entity) === -1) return
      if (this._syncTimer) clearTimeout(this._syncTimer)
      this._syncTimer = setTimeout(() => { this.load() }, 150)
    },
    async load () {
      this.error = ''
      try {
        const res = await statsApi.summary()
        this.stats = res
      } catch (err) {
        this.error = err.message || '统计加载失败'
        if (err && err.code !== 'NETWORK_ERROR') toastError(err)
      }
    },
    percent (count) {
      if (!this.stats.total) return 0
      const p = Math.round((count / this.stats.total) * 100)
      return Math.max(p, count > 0 ? 6 : 0)
    },
    trendHeight (count) {
      const max = Math.max(1, ...this.stats.trend.map(d => d.count))
      return 12 + Math.round((count / max) * 120)
    }
  }
}
</script>

<style scoped>
.stats {
  min-height: 100vh;
}

.overview {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
}

.overview__item {
  width: 48.5%;
  padding: 26rpx 28rpx;
  margin-bottom: 18rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.overview__num {
  font-size: 46rpx;
  font-weight: 700;
  color: #1d2333;
  line-height: 56rpx;
}

.overview__label {
  margin-top: 6rpx;
  font-size: 23rpx;
  color: #8b93a7;
}

.block {
  padding: 28rpx 30rpx 30rpx;
  margin-top: 12rpx;
}

.block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 22rpx;
}

.block__title {
  font-size: 30rpx;
  font-weight: 600;
  color: #1d2333;
}

.block__empty {
  padding: 40rpx 0;
  text-align: center;
}

.block__line {
  display: block;
  font-size: 25rpx;
  color: #5b6478;
  line-height: 44rpx;
}

.bar {
  margin-bottom: 22rpx;
}

.bar__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10rpx;
}

.bar__name {
  font-size: 25rpx;
  color: #3a4257;
}

.bar__value {
  font-size: 23rpx;
  color: #8b93a7;
}

.bar__track {
  height: 16rpx;
  border-radius: 8rpx;
  background: #f1f3f9;
  overflow: hidden;
}

.bar__fill {
  height: 100%;
  border-radius: 8rpx;
}

.trend {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding-top: 10rpx;
}

.trend__item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.trend__bar-wrap {
  height: 140rpx;
  display: flex;
  align-items: flex-end;
}

.trend__bar {
  width: 34rpx;
  border-radius: 12rpx;
  background: linear-gradient(180deg, #6f5bff 0%, #4c6fff 100%);
  display: flex;
  align-items: flex-start;
  justify-content: center;
}

.trend__num {
  font-size: 18rpx;
  color: #ffffff;
  line-height: 26rpx;
  margin-top: 4rpx;
}

.trend__label {
  margin-top: 12rpx;
  font-size: 20rpx;
  color: #a7aebf;
}

.error {
  padding: 50rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.error__text {
  font-size: 25rpx;
  color: #8b93a7;
  text-align: center;
}

.error__btn {
  margin-top: 24rpx;
  padding: 12rpx 40rpx;
  background: #eef1fb;
  border-radius: 999rpx;
}

.error__btn-text {
  font-size: 25rpx;
  color: #4c6fff;
}
</style>
