<template>
  <view class="page-wrap mine">
    <!-- 个人信息 -->
    <view class="profile card">
      <view class="profile__top">
        <view class="profile__avatar">
          <text class="profile__avatar-text">{{ avatarText }}</text>
        </view>
        <view class="profile__info">
          <text class="profile__name">{{ displayName }}</text>
          <text class="profile__account">@{{ username }} · 加入于 {{ joinDate }}</text>
        </view>
        <text class="profile__edit" @click="openNickname">改昵称</text>
      </view>
      <view class="profile__stats">
        <view class="profile__stat">
          <text class="profile__num">{{ stats.total }}</text>
          <text class="profile__label">笔记</text>
        </view>
        <view class="profile__stat">
          <text class="profile__num">{{ stats.categoryCount }}</text>
          <text class="profile__label">分类</text>
        </view>
        <view class="profile__stat">
          <text class="profile__num">{{ stats.weekNew }}</text>
          <text class="profile__label">本周新增</text>
        </view>
      </view>
    </view>

    <!-- 功能入口 -->
    <view class="menu card">
      <view class="menu__item" @click="goTrash">
        <text class="menu__icon">🗑</text>
        <text class="menu__text">回收站</text>
        <text class="menu__value">{{ stats.trash }} 条</text>
        <text class="menu__arrow">›</text>
      </view>
      <view class="divider"></view>
      <view class="menu__item" @click="goCategory">
        <text class="menu__icon">▤</text>
        <text class="menu__text">分类管理</text>
        <text class="menu__arrow">›</text>
      </view>
      <view class="divider"></view>
      <view class="menu__item" @click="goStats">
        <text class="menu__icon">◷</text>
        <text class="menu__text">数据统计</text>
        <text class="menu__arrow">›</text>
      </view>
      <view class="divider"></view>
      <view class="menu__item" @click="showAbout">
        <text class="menu__icon">ⓘ</text>
        <text class="menu__text">关于本项目</text>
        <text class="menu__value">v1.0.0</text>
        <text class="menu__arrow">›</text>
      </view>
    </view>

    <view class="btn btn-danger logout" @click="logout">
      <text class="logout__text">退出登录</text>
    </view>

    <text class="tip">登录态保存在本地，退出后会清空令牌与用户信息</text>

    <!-- 昵称编辑弹层 -->
    <view v-if="nicknameVisible" class="mask" @click="closeNickname">
      <view class="panel card" @click.stop>
        <text class="panel__title">修改昵称</text>
        <input
          class="panel__input"
          v-model="nicknameDraft"
          placeholder="最多 12 个字符"
          placeholder-class="panel__ph"
          maxlength="12"
        />
        <view class="panel__actions">
          <view class="btn btn-ghost panel__btn" @click="closeNickname">
            <text class="panel__btn-text">取消</text>
          </view>
          <button class="btn btn-primary panel__btn" :loading="saving" :disabled="saving" @click="saveNickname">
            保存
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import { statsApi, authApi } from '../../api'
import { formatDate } from '../../utils/format'
import { toastError } from '../../utils/request'
import { STORAGE_KEYS } from '../../utils/config'

export default {
  data () {
    return {
      stats: { total: 0, categoryCount: 0, weekNew: 0, trash: 0 },
      nicknameVisible: false,
      nicknameDraft: '',
      saving: false
    }
  },
  computed: {
    user () {
      return this.$store.state.user || {}
    },
    displayName () {
      return this.$store.getters.displayName
    },
    username () {
      return this.user.username || ''
    },
    avatarText () {
      const name = this.displayName || ''
      return name ? name.slice(0, 1) : '拾'
    },
    joinDate () {
      return this.user.createdAt ? formatDate(this.user.createdAt) : '—'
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
      this._syncTimer = setTimeout(() => {
        this.load()
        if (payload.entity === 'profile') this.$store.dispatch('refreshProfile').catch(() => {})
      }, 150)
    },
    async load () {
      try {
        const res = await statsApi.summary()
        this.stats = res
      } catch (err) {
        toastError(err)
      }
    },
    openNickname () {
      this.nicknameDraft = this.displayName
      this.nicknameVisible = true
    },
    closeNickname () {
      if (this.saving) return
      this.nicknameVisible = false
    },
    async saveNickname () {
      const nickname = this.nicknameDraft.trim()
      if (!nickname) {
        uni.showToast({ title: '昵称不能为空', icon: 'none' })
        return
      }
      this.saving = true
      try {
        const res = await authApi.updateNickname(nickname)
        this.$store.commit('setUser', res.user)
        uni.showToast({ title: '已更新', icon: 'success' })
        this.nicknameVisible = false
      } catch (err) {
        toastError(err)
      } finally {
        this.saving = false
      }
    },
    goTrash () {
      uni.navigateTo({ url: '/pages/trash/trash' })
    },
    goCategory () {
      uni.switchTab({ url: '/pages/category/category' })
    },
    goStats () {
      uni.switchTab({ url: '/pages/stats/stats' })
    },
    showAbout () {
      uni.showModal({
        title: '拾光笔记 v1.0.0',
        content: 'uni-app（Vue2）跨端客户端 + Node.js/Express 后端。笔记数据按账号隔离，仅本人可见。',
        showCancel: false,
        confirmText: '知道了'
      })
    },
    logout () {
      uni.showModal({
        title: '退出登录',
        content: '退出后需要重新输入账号密码，确定吗？',
        confirmColor: '#E5484D',
        success: (res) => {
          if (!res.confirm) return
          this.$store.dispatch('logout')
          uni.reLaunch({ url: '/pages/login/login' })
        }
      })
    }
  }
}
</script>

<style scoped>
.mine {
  min-height: 100vh;
}

.profile {
  padding: 32rpx 32rpx 8rpx;
}

.profile__top {
  display: flex;
  align-items: center;
}

.profile__avatar {
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #4c6fff 0%, #8b5cff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
}

.profile__avatar-text {
  font-size: 42rpx;
  color: #ffffff;
  font-weight: 600;
}

.profile__info {
  flex: 1;
  min-width: 0;
  margin-left: 24rpx;
}

.profile__name {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  color: #1d2333;
}

.profile__account {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #8b93a7;
}

.profile__edit {
  font-size: 23rpx;
  color: #4c6fff;
  padding: 8rpx 4rpx;
}

.profile__stats {
  display: flex;
  margin-top: 30rpx;
  padding: 24rpx 0 20rpx;
  border-top: 1rpx solid #eef0f6;
}

.profile__stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.profile__num {
  font-size: 34rpx;
  font-weight: 700;
  color: #1d2333;
}

.profile__label {
  margin-top: 4rpx;
  font-size: 21rpx;
  color: #8b93a7;
}

.menu {
  margin-top: 22rpx;
  padding: 6rpx 0;
}

.menu__item {
  display: flex;
  align-items: center;
  padding: 28rpx 30rpx;
}

.menu__icon {
  font-size: 30rpx;
  width: 48rpx;
  color: #6b7387;
}

.menu__text {
  flex: 1;
  font-size: 28rpx;
  color: #1d2333;
}

.menu__value {
  font-size: 23rpx;
  color: #8b93a7;
  margin-right: 8rpx;
}

.menu__arrow {
  font-size: 30rpx;
  color: #c4c9d6;
}

.logout {
  margin-top: 34rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logout__text {
  font-size: 28rpx;
  color: #e5484d;
}

.tip {
  display: block;
  margin-top: 22rpx;
  text-align: center;
  font-size: 21rpx;
  color: #a7aebf;
}

.mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(20, 26, 45, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.panel {
  width: 580rpx;
  padding: 36rpx 34rpx 30rpx;
}

.panel__title {
  display: block;
  font-size: 31rpx;
  font-weight: 600;
  color: #1d2333;
  margin-bottom: 24rpx;
}

.panel__input {
  height: 84rpx;
  padding: 0 24rpx;
  background: #f7f8fc;
  border: 1rpx solid #e8ebf3;
  border-radius: 16rpx;
  font-size: 27rpx;
  box-sizing: border-box;
}

.panel__ph {
  color: #b3bacb;
}

.panel__actions {
  display: flex;
  margin-top: 28rpx;
}

.panel__btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 84rpx;
  line-height: 84rpx;
  margin-left: 16rpx;
}

.panel__btn:first-child {
  margin-left: 0;
}

.panel__btn-text {
  font-size: 27rpx;
  color: #4c6fff;
}
</style>
