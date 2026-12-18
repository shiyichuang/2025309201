<script>
import { STORAGE_KEYS } from './utils/config'
import { startSync } from './utils/sync'

export default {
  onLaunch () {
    // 启动时校验本地登录态：有令牌则静默刷新一次用户资料
    const token = uni.getStorageSync(STORAGE_KEYS.token)
    if (!token) return
    startSync(token)
    this.$store.dispatch('refreshProfile').catch(() => {
      // 令牌过期由 request.js 统一处理（清空并回登录页）
    })
  },
  onShow () {},
  onHide () {}
}
</script>

<style>
/* ---------- 全局基础样式（同时作用于 H5 与小程序端） ---------- */
page {
  background-color: #f4f6fb;
  color: #1d2333;
  font-size: 28rpx;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
  -webkit-font-smoothing: antialiased;
}

.page-wrap {
  padding: 24rpx 28rpx 60rpx;
  box-sizing: border-box;
}

.card {
  background-color: #ffffff;
  border-radius: 24rpx;
  box-shadow: 0 8rpx 30rpx rgba(31, 45, 94, 0.06);
}

.muted {
  color: #8b93a7;
  font-size: 24rpx;
}

.row {
  display: flex;
  align-items: center;
}

.between {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.btn {
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 30rpx;
  text-align: center;
  border: none;
}

.btn-primary {
  background: linear-gradient(135deg, #4c6fff 0%, #6f5bff 100%);
  color: #ffffff;
  box-shadow: 0 10rpx 24rpx rgba(76, 111, 255, 0.28);
}

.btn-primary[disabled] {
  opacity: 0.6;
}

.btn-ghost {
  background: #eef1fb;
  color: #4c6fff;
}

.btn-danger {
  background: #fff0f0;
  color: #e5484d;
}

.tag {
  display: inline-block;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  line-height: 32rpx;
}

.divider {
  height: 1rpx;
  background: #eef0f6;
}

.text-ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
