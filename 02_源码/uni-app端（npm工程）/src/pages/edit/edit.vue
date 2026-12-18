<template>
  <view class="editor">
    <scroll-view class="editor__body" scroll-y>
      <!-- 标题 -->
      <view class="card editor__card">
        <input
          class="editor__title"
          v-model="title"
          placeholder="给这条笔记起个标题"
          placeholder-class="editor__ph"
          maxlength="40"
        />
        <view class="editor__meta">
          <text class="editor__count" :class="titleCount >= 35 ? 'editor__count--warn' : ''">{{ titleCount }}/40</text>
          <text class="muted">{{ id ? '编辑模式' : '新笔记' }}</text>
        </view>
        <text v-if="errors.title" class="editor__error">{{ errors.title }}</text>
      </view>

      <!-- 正文 -->
      <view class="card editor__card">
        <textarea
          class="editor__content"
          v-model="content"
          placeholder="写点什么…（支持换行，最多 2000 字）"
          placeholder-class="editor__ph"
          maxlength="2000"
          :auto-height="false"
          :show-confirm-bar="false"
        />
        <view class="editor__meta">
          <text class="editor__count" :class="contentCount >= 1900 ? 'editor__count--warn' : ''">{{ contentCount }}/2000</text>
        </view>
        <text v-if="errors.content" class="editor__error">{{ errors.content }}</text>
      </view>

      <!-- 分类 -->
      <view class="card editor__card">
        <text class="editor__section">归类</text>
        <view class="cats">
          <view :class="['cat', categoryId === null ? 'cat--active' : '']" @click="categoryId = null">
            <text class="cat__text">未分类</text>
          </view>
          <view
            v-for="cat in categories"
            :key="cat.id"
            :class="['cat', categoryId === cat.id ? 'cat--active' : '']"
            @click="categoryId = cat.id"
          >
            <text class="cat__dot" :style="{ backgroundColor: cat.color }"></text>
            <text class="cat__text">{{ cat.name }}</text>
          </view>
        </view>
        <view v-if="!categories.length" class="cats__tip" @click="goCategory">
          <text class="cats__tip-text">还没有分类，去创建一个 →</text>
        </view>
      </view>

      <!-- 置顶 -->
      <view class="card editor__card editor__row">
        <view>
          <text class="editor__section">置顶这条笔记</text>
          <text class="editor__hint">置顶后固定显示在列表最前面</text>
        </view>
        <switch :checked="pinned" color="#4C6FFF" @change="onPinChange" />
      </view>
    </scroll-view>

    <!-- 底部操作条 -->
    <view class="editor__bar">
      <view class="btn btn-ghost editor__cancel" @click="cancel">
        <text class="editor__cancel-text">取消</text>
      </view>
      <button class="btn btn-primary editor__save" :loading="saving" :disabled="saving" @click="save">
        {{ saving ? '保存中…' : '保存笔记' }}
      </button>
    </view>
  </view>
</template>

<script>
import { noteApi } from '../../api'
import { validateNote } from '../../utils/validate'
import { toastError } from '../../utils/request'
import { charCount } from '../../utils/format'

export default {
  data () {
    return {
      id: null,
      title: '',
      content: '',
      categoryId: null,
      pinned: false,
      categories: [],
      errors: {},
      saving: false,
      baseVersion: null,
      baseSnapshot: null
    }
  },
  computed: {
    titleCount () {
      return charCount(this.title)
    },
    contentCount () {
      return charCount(this.content)
    }
  },
  onLoad (options) {
    this._syncHandler = (payload) => this.onSync(payload)
    uni.$on('sync', this._syncHandler)
    uni.$on('sync:resync', this._syncHandler)
    if (options && options.id) {
      this.id = Number(options.id)
      uni.setNavigationBarTitle({ title: '编辑笔记' })
    }
    this.loadCategories()
    if (this.id) this.loadNote()
  },
  onUnload () {
    if (this._syncHandler) {
      uni.$off('sync', this._syncHandler)
      uni.$off('sync:resync', this._syncHandler)
    }
  },
  methods: {
    snapshotFrom (note) {
      return {
        title: note.title || '',
        content: note.content || '',
        categoryId: note.categoryId === undefined ? null : note.categoryId,
        pinned: !!note.pinned
      }
    },
    applyNote (note) {
      this.title = note.title || ''
      this.content = note.content || ''
      this.categoryId = note.categoryId === undefined ? null : note.categoryId
      this.pinned = !!note.pinned
      this.baseVersion = note.version || 1
      this.baseSnapshot = this.snapshotFrom(note)
    },
    sameAsBase () {
      if (!this.baseSnapshot) return false
      const current = this.snapshotFrom({
        title: this.title,
        content: this.content,
        categoryId: this.categoryId,
        pinned: this.pinned
      })
      return JSON.stringify(current) === JSON.stringify(this.baseSnapshot)
    },
    onSync (payload) {
      if (!payload || payload.entity !== 'notes' || !this.id) return
      if (payload.noteId && Number(payload.noteId) !== this.id) return
      if (payload.action === 'delete' || payload.action === 'purge') {
        uni.showToast({ title: '笔记已在其他端删除', icon: 'none', duration: 1500 })
        setTimeout(() => uni.navigateBack(), 600)
        return
      }
      if (!payload.note || this.saving) return
      if (this.sameAsBase()) {
        this.applyNote(payload.note)
        uni.showToast({ title: '已同步其他端的修改', icon: 'none' })
      } else {
        uni.showToast({ title: '其他端已更新，保存时将自动合并', icon: 'none', duration: 2000 })
      }
    },
    async loadCategories () {
      try {
        this.categories = await this.$store.dispatch('loadCategories')
        // 新建时默认落在第一个分类，减少一次点击
        if (!this.id && this.categoryId === null && this.categories.length) {
          this.categoryId = this.categories[0].id
        }
      } catch (err) {
        this.categories = []
      }
    },
    async loadNote () {
      try {
        const res = await noteApi.detail(this.id)
        this.applyNote(res.note)
      } catch (err) {
        toastError(err)
        setTimeout(() => uni.navigateBack(), 800)
      }
    },
    onPinChange (e) {
      this.pinned = e.detail.value
    },
    goCategory () {
      uni.switchTab({ url: '/pages/category/category' })
    },
    cancel () {
      if (this.title.trim() || this.content.trim()) {
        uni.showModal({
          title: '放弃编辑',
          content: '当前内容还没有保存，确定离开吗？',
          success: (res) => {
            if (res.confirm) uni.navigateBack()
          }
        })
        return
      }
      uni.navigateBack()
    },
    async save () {
      if (this.saving) return
      const errors = validateNote({ title: this.title, content: this.content })
      this.errors = errors
      if (Object.keys(errors).length) {
        uni.showToast({ title: Object.values(errors)[0], icon: 'none' })
        return
      }
      this.saving = true
      const payload = {
        title: this.title.trim(),
        content: this.content,
        categoryId: this.categoryId,
        pinned: this.pinned
      }
      try {
        if (this.id) {
          // 携带打开时的版本与基线快照：其他端只改不同字段时由服务端自动三方合并
          if (this.baseVersion) payload.baseVersion = this.baseVersion
          if (this.baseSnapshot) payload.base = this.baseSnapshot
          const res = await noteApi.update(this.id, payload)
          uni.showToast({ title: (res && res.merged) ? '已合并其他端修改' : '已保存', icon: 'success' })
        } else {
          await noteApi.create(payload)
          uni.showToast({ title: '已保存', icon: 'success' })
        }
        setTimeout(() => uni.navigateBack(), 420)
      } catch (err) {
        if (err && err.code === 'NOTE_CONFLICT' && this.id) {
          this.saving = false
          this.handleConflict(err, payload)
          return
        }
        if (err && err.fields) this.errors = err.fields
        toastError(err)
      } finally {
        this.saving = false
      }
    },
    handleConflict (err, payload) {
      const serverNote = err.serverNote || (err.payload && err.payload.serverNote)
      const serverVersion = err.serverVersion || (err.payload && err.payload.serverVersion)
      uni.showModal({
        title: '笔记已在其他端更新',
        content: (err.message || '这条笔记的内容已在其他端修改') + '。选择“覆盖保存”以你的内容为准；选择“载入最新”放弃本次修改。',
        confirmText: '覆盖保存',
        cancelText: '载入最新',
        success: async (res) => {
          if (res.confirm) {
            this.saving = true
            try {
              const forcePayload = Object.assign({}, payload)
              delete forcePayload.baseVersion
              delete forcePayload.base
              await noteApi.update(this.id, forcePayload)
              uni.showToast({ title: '已覆盖保存', icon: 'success' })
              setTimeout(() => uni.navigateBack(), 420)
            } catch (e) {
              if (e && e.fields) this.errors = e.fields
              toastError(e)
            } finally {
              this.saving = false
            }
          } else if (serverNote) {
            this.applyNote(serverNote)
            if (serverVersion) this.baseVersion = serverVersion
            uni.showToast({ title: '已载入其他端最新版本', icon: 'none' })
          }
        }
      })
    }
  }
}
</script>

<style scoped>
.editor {
  min-height: 100vh;
  background: #f4f6fb;
  padding-bottom: 180rpx;
  box-sizing: border-box;
}

.editor__body {
  padding: 24rpx 28rpx 20rpx;
  box-sizing: border-box;
}

.editor__card {
  padding: 26rpx 30rpx;
  margin-bottom: 22rpx;
}

.editor__title {
  font-size: 34rpx;
  font-weight: 600;
  color: #1d2333;
  line-height: 48rpx;
  height: 60rpx;
}

.editor__ph {
  color: #b3bacb;
  font-weight: 400;
}

.editor__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10rpx;
}

.editor__count {
  font-size: 21rpx;
  color: #a7aebf;
}

.editor__count--warn {
  color: #e5484d;
}

.editor__content {
  width: 100%;
  height: 320rpx;
  font-size: 28rpx;
  line-height: 44rpx;
  color: #1d2333;
  box-sizing: border-box;
}

.editor__error {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #e5484d;
}

.editor__section {
  display: block;
  font-size: 26rpx;
  color: #3a4257;
  font-weight: 500;
  margin-bottom: 16rpx;
}

.editor__hint {
  display: block;
  font-size: 22rpx;
  color: #a7aebf;
  margin-top: 6rpx;
}

.cats {
  display: flex;
  flex-wrap: wrap;
}

.cat {
  display: flex;
  align-items: center;
  height: 60rpx;
  padding: 0 24rpx;
  margin: 0 16rpx 16rpx 0;
  border-radius: 999rpx;
  background: #f7f8fc;
  border: 1rpx solid #e8ebf3;
}

.cat--active {
  background: #eef1fb;
  border-color: #4c6fff;
}

.cat__dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-right: 10rpx;
}

.cat__text {
  font-size: 24rpx;
  color: #5b6478;
}

.cat--active .cat__text {
  color: #4c6fff;
  font-weight: 500;
}

.cats__tip {
  margin-top: 8rpx;
}

.cats__tip-text {
  font-size: 23rpx;
  color: #4c6fff;
}

.editor__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.editor__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  padding: 18rpx 28rpx calc(18rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(18rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  box-shadow: 0 -6rpx 24rpx rgba(31, 45, 94, 0.06);
  z-index: 10;
}

.editor__cancel {
  width: 180rpx;
  margin-right: 20rpx;
}

.editor__cancel-text {
  font-size: 28rpx;
  color: #4c6fff;
}

.editor__save {
  flex: 1;
  margin: 0;
}
</style>
