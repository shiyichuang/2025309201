<template>
  <view class="page-wrap detail">
    <view v-if="loading" class="detail__loading">
      <text class="muted">加载中…</text>
    </view>

    <view v-else-if="error" class="card detail__error">
      <text class="detail__error-title">无法打开这条笔记</text>
      <text class="detail__error-desc">{{ error }}</text>
      <view class="btn btn-ghost detail__error-btn" @click="goBack">
        <text class="detail__error-btn-text">返回列表</text>
      </view>
    </view>

    <block v-else-if="note">
      <view class="card detail__card">
        <view class="detail__head">
          <text class="detail__title">{{ note.title }}</text>
          <view v-if="note.pinned" class="detail__pin"><text class="detail__pin-text">置顶</text></view>
        </view>
        <view class="detail__meta">
          <text class="tag detail__cat" :style="{ color: note.categoryColor, backgroundColor: note.categoryColor + '1A' }">{{ note.categoryName }}</text>
          <text class="muted">更新于 {{ updatedText }}</text>
        </view>
        <view class="divider detail__divider"></view>
        <text class="detail__content" :selectable="true">{{ note.content || '（这条笔记还没有正文）' }}</text>
        <view class="detail__foot">
          <text class="muted">创建于 {{ createdText }}</text>
        </view>
      </view>

      <view class="detail__actions">
        <view class="btn btn-ghost detail__action" @click="togglePin">
          <text class="detail__action-text">{{ note.pinned ? '取消置顶' : '置顶' }}</text>
        </view>
        <view class="btn btn-primary detail__action" @click="goEdit">
          <text class="detail__action-text detail__action-text--light">编辑</text>
        </view>
      </view>

      <view class="detail__danger" @click="remove">
        <text class="detail__danger-text">删除到回收站</text>
      </view>
    </block>
  </view>
</template>

<script>
import { noteApi } from '../../api'
import { formatDateTime } from '../../utils/format'
import { toastError } from '../../utils/request'

export default {
  data () {
    return {
      id: null,
      note: null,
      loading: true,
      error: ''
    }
  },
  computed: {
    updatedText () {
      return formatDateTime(this.note && this.note.updatedAt)
    },
    createdText () {
      return formatDateTime(this.note && this.note.createdAt)
    }
  },
  onLoad (options) {
    this._syncHandler = (payload) => this.onSync(payload)
    uni.$on('sync', this._syncHandler)
    uni.$on('sync:resync', this._syncHandler)
    this.id = options && options.id ? Number(options.id) : null
    if (!this.id) {
      this.loading = false
      this.error = '缺少笔记编号，请从列表进入'
      return
    }
    this.load()
  },
  onShow () {
    // 从编辑页返回后刷新，保证展示的是最新内容
    if (this.id && this.note) this.load()
  },
  onUnload () {
    if (this._syncHandler) {
      uni.$off('sync', this._syncHandler)
      uni.$off('sync:resync', this._syncHandler)
    }
  },
  methods: {
    onSync (payload) {
      if (!payload || payload.entity !== 'notes' || !this.id) return
      if (payload.noteId && Number(payload.noteId) !== this.id) return
      if (payload.action === 'delete' || payload.action === 'purge') {
        uni.showToast({ title: '笔记已在其他端删除', icon: 'none' })
      }
      this.load()
    },
    async load () {
      this.loading = true
      this.error = ''
      try {
        const res = await noteApi.detail(this.id)
        if (res.note && res.note.deleted) {
          this.note = null
          this.error = '这条笔记已在其他端删除到回收站'
          return
        }
        this.note = res.note
      } catch (err) {
        this.note = null
        this.error = err.message || '请稍后重试'
      } finally {
        this.loading = false
      }
    },
    goBack () {
      uni.navigateBack()
    },
    goEdit () {
      uni.navigateTo({ url: `/pages/edit/edit?id=${this.id}` })
    },
    async togglePin () {
      try {
        const res = await noteApi.setPinned(this.id, !this.note.pinned)
        this.note = res.note
        uni.showToast({ title: res.note.pinned ? '已置顶' : '已取消置顶', icon: 'none' })
      } catch (err) {
        toastError(err)
      }
    },
    remove () {
      uni.showModal({
        title: '删除笔记',
        content: '删除后可在「回收站」中恢复，确定继续吗？',
        confirmColor: '#E5484D',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await noteApi.remove(this.id)
            uni.showToast({ title: '已移入回收站', icon: 'none' })
            setTimeout(() => uni.navigateBack(), 500)
          } catch (err) {
            toastError(err)
          }
        }
      })
    }
  }
}
</script>

<style scoped>
.detail {
  min-height: 100vh;
  padding-bottom: 80rpx;
}

.detail__loading {
  padding: 120rpx 0;
  text-align: center;
}

.detail__card {
  padding: 36rpx 34rpx 30rpx;
}

.detail__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.detail__title {
  flex: 1;
  min-width: 0;
  font-size: 40rpx;
  font-weight: 700;
  line-height: 56rpx;
  color: #1d2333;
}

.detail__pin {
  margin-left: 16rpx;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: rgba(255, 176, 58, 0.16);
}

.detail__pin-text {
  font-size: 20rpx;
  color: #c07d00;
}

.detail__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
}

.detail__cat {
  font-size: 21rpx;
}

.detail__divider {
  margin: 26rpx 0;
}

.detail__content {
  display: block;
  font-size: 29rpx;
  line-height: 50rpx;
  color: #333b4d;
  word-break: break-all;
}

.detail__foot {
  margin-top: 36rpx;
}

.detail__actions {
  display: flex;
  margin-top: 28rpx;
}

.detail__action {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 88rpx;
  line-height: 88rpx;
}

.detail__action:first-child {
  margin-right: 20rpx;
}

.detail__action-text {
  font-size: 28rpx;
  color: #4c6fff;
}

.detail__action-text--light {
  color: #ffffff;
}

.detail__danger {
  margin-top: 40rpx;
  text-align: center;
}

.detail__danger-text {
  font-size: 25rpx;
  color: #e5484d;
}

.detail__error {
  padding: 60rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.detail__error-title {
  font-size: 30rpx;
  color: #3a4257;
  font-weight: 600;
}

.detail__error-desc {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: #8b93a7;
  text-align: center;
}

.detail__error-btn {
  margin-top: 28rpx;
  padding: 0 44rpx;
}

.detail__error-btn-text {
  font-size: 26rpx;
  color: #4c6fff;
}
</style>
