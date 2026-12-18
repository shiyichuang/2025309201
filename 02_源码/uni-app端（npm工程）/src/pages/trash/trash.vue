<template>
  <view class="page-wrap trash">
    <view class="tipbar">
      <text class="tipbar__text">回收站中的笔记不会计入统计，可随时恢复；彻底删除后无法找回。</text>
    </view>

    <view v-if="loading" class="loading"><text class="muted">加载中…</text></view>

    <empty-state
      v-else-if="!notes.length"
      title="回收站是空的"
      desc="删除的笔记会先来到这里，避免误删"
      icon="🗑"
    />

    <view v-else class="list">
      <view class="item card" v-for="note in notes" :key="note.id">
        <view class="item__head">
          <text class="item__title">{{ note.title }}</text>
          <text class="tag item__cat" :style="{ color: note.categoryColor, backgroundColor: note.categoryColor + '1A' }">{{ note.categoryName }}</text>
        </view>
        <text class="item__desc">{{ preview(note.content) }}</text>
        <view class="item__foot">
          <text class="muted">删除于 {{ deletedText(note.deletedAt) }}</text>
          <view class="item__actions">
            <text class="item__action" @click="restore(note)">恢复</text>
            <text class="item__action item__action--danger" @click="purge(note)">彻底删除</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import EmptyState from '../../components/empty-state.vue'
import { noteApi } from '../../api'
import { excerpt, formatDateTime } from '../../utils/format'
import { toastError } from '../../utils/request'
import { STORAGE_KEYS } from '../../utils/config'

export default {
  components: { EmptyState },
  data () {
    return {
      notes: [],
      loading: true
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
      if (!payload || payload.entity !== 'notes') return
      if (this._syncTimer) clearTimeout(this._syncTimer)
      this._syncTimer = setTimeout(() => { this.load() }, 150)
    },
    async load () {
      this.loading = true
      try {
        const res = await noteApi.trash()
        this.notes = res.list
      } catch (err) {
        toastError(err)
        this.notes = []
      } finally {
        this.loading = false
      }
    },
    preview (content) {
      return excerpt(content, 40) || '（无正文）'
    },
    deletedText (value) {
      return formatDateTime(value)
    },
    async restore (note) {
      try {
        await noteApi.restore(note.id)
        uni.showToast({ title: '已恢复', icon: 'success' })
        this.load()
      } catch (err) {
        toastError(err)
      }
    },
    purge (note) {
      uni.showModal({
        title: '彻底删除',
        content: `「${note.title}」将被永久删除，无法恢复，确定吗？`,
        confirmColor: '#E5484D',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await noteApi.purge(note.id)
            uni.showToast({ title: '已彻底删除', icon: 'none' })
            this.load()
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
.trash {
  min-height: 100vh;
}

.tipbar {
  padding: 18rpx 24rpx;
  background: rgba(76, 111, 255, 0.08);
  border-radius: 16rpx;
  margin-bottom: 22rpx;
}

.tipbar__text {
  font-size: 22rpx;
  color: #4c6fff;
  line-height: 34rpx;
}

.loading {
  padding: 120rpx 0;
  text-align: center;
}

.item {
  padding: 26rpx 30rpx 22rpx;
  margin-bottom: 18rpx;
}

.item__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item__title {
  flex: 1;
  min-width: 0;
  font-size: 29rpx;
  color: #3a4257;
  font-weight: 500;
}

.item__cat {
  margin-left: 16rpx;
  font-size: 20rpx;
}

.item__desc {
  display: block;
  margin-top: 12rpx;
  font-size: 24rpx;
  color: #8b93a7;
  line-height: 36rpx;
}

.item__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18rpx;
}

.item__actions {
  display: flex;
}

.item__action {
  font-size: 24rpx;
  color: #4c6fff;
  padding: 8rpx 14rpx;
}

.item__action--danger {
  color: #e5484d;
}
</style>
