<template>
  <view class="page-wrap home">
    <!-- 顶部问候 + 概览 -->
    <view class="hero card">
      <view class="hero__top">
        <view>
          <text class="hero__greet">{{ greet }}，{{ displayName }}</text>
          <text class="hero__date">{{ today }}</text>
        </view>
        <view class="hero__avatar" @click="goMine">
          <text class="hero__avatar-text">{{ avatarText }}</text>
        </view>
      </view>
      <view class="hero__stats">
        <view class="hero__stat">
          <text class="hero__num">{{ stats.total }}</text>
          <text class="hero__label">全部笔记</text>
        </view>
        <view class="hero__stat">
          <text class="hero__num">{{ stats.weekNew }}</text>
          <text class="hero__label">本周新增</text>
        </view>
        <view class="hero__stat">
          <text class="hero__num">{{ stats.pinned }}</text>
          <text class="hero__label">置顶</text>
        </view>
      </view>
    </view>

    <!-- 搜索 -->
    <view class="search">
      <text class="search__icon">⌕</text>
      <input
        class="search__input"
        v-model="keyword"
        placeholder="搜索标题或正文"
        placeholder-class="search__ph"
        confirm-type="search"
        @input="onKeywordInput"
        @confirm="loadNotes"
      />
      <text v-if="keyword" class="search__clear" @click="clearKeyword">×</text>
    </view>

    <!-- 分类筛选 -->
    <scroll-view class="chips" scroll-x :show-scrollbar="false">
      <view class="chips__inner">
        <view :class="['chip', activeCategoryId === 0 ? 'chip--active' : '']" @click="selectCategory(0)">
          <text class="chip__text">全部</text>
        </view>
        <view
          v-for="cat in categories"
          :key="cat.id"
          :class="['chip', activeCategoryId === cat.id ? 'chip--active' : '']"
          @click="selectCategory(cat.id)"
        >
          <text class="chip__dot" :style="{ backgroundColor: cat.color }"></text>
          <text class="chip__text">{{ cat.name }}</text>
        </view>
      </view>
    </scroll-view>

    <!-- 排序 -->
    <view class="sortbar">
      <text class="sortbar__total">{{ total }} 条结果</text>
      <view class="sortbar__tabs">
        <text
          v-for="item in sortOptions"
          :key="item.value"
          :class="['sortbar__tab', sort === item.value ? 'sortbar__tab--active' : '']"
          @click="changeSort(item.value)"
        >{{ item.label }}</text>
      </view>
    </view>

    <!-- 加载中骨架 -->
    <view v-if="loading" class="skeleton">
      <view class="skeleton__item" v-for="n in 3" :key="n">
        <view class="skeleton__line skeleton__line--title"></view>
        <view class="skeleton__line"></view>
        <view class="skeleton__line skeleton__line--short"></view>
      </view>
    </view>

    <!-- 请求失败 -->
    <view v-else-if="error" class="error card">
      <text class="error__title">加载失败</text>
      <text class="error__desc">{{ error }}</text>
      <view class="error__btn" @click="retry">
        <text class="error__btn-text">重新加载</text>
      </view>
    </view>

    <!-- 空状态 -->
    <empty-state
      v-else-if="!notes.length"
      :title="keyword || activeCategoryId ? '没有匹配的笔记' : '还没有笔记'"
      :desc="keyword || activeCategoryId ? '换个关键字或切回「全部」试试' : '记录第一条想法，它会自动同步到云端'"
      :action-text="keyword || activeCategoryId ? '清空筛选' : '写第一条笔记'"
      :icon="keyword || activeCategoryId ? '⌕' : '✎'"
      @action="onEmptyAction"
    />

    <!-- 列表 -->
    <view v-else class="list">
      <note-card
        v-for="note in notes"
        :key="note.id"
        :note="note"
        @select="goDetail"
        @more="openMore"
      />
    </view>

    <!-- 新建按钮 -->
    <view class="fab" @click="goCreate">
      <text class="fab__plus">＋</text>
    </view>
  </view>
</template>

<script>
import NoteCard from '../../components/note-card.vue'
import EmptyState from '../../components/empty-state.vue'
import { noteApi, statsApi } from '../../api'
import { greeting, todayText } from '../../utils/format'
import { toastError } from '../../utils/request'
import { STORAGE_KEYS } from '../../utils/config'

export default {
  components: { NoteCard, EmptyState },
  data () {
    return {
      keyword: '',
      categories: [],
      activeCategoryId: 0,
      sort: 'updated',
      sortOptions: [
        { label: '最近更新', value: 'updated' },
        { label: '最新创建', value: 'created' },
        { label: '标题', value: 'title' }
      ],
      notes: [],
      total: 0,
      loading: true,
      error: '',
      stats: { total: 0, weekNew: 0, pinned: 0 },
      timer: null
    }
  },
  computed: {
    greet () {
      return greeting()
    },
    today () {
      return todayText()
    },
    displayName () {
      return this.$store.getters.displayName
    },
    avatarText () {
      const name = this.displayName || ''
      return name ? name.slice(0, 1) : '拾'
    }
  },
  onLoad () {
    this._syncHandler = (payload) => this.onSync(payload)
    uni.$on('sync', this._syncHandler)
    uni.$on('sync:resync', this._syncHandler)
  },
  onShow () {
    if (!uni.getStorageSync(STORAGE_KEYS.token)) {
      uni.reLaunch({ url: '/pages/login/login' })
      return
    }
    this.bootstrap()
  },
  onPullDownRefresh () {
    this.bootstrap().finally(() => uni.stopPullDownRefresh())
  },
  onUnload () {
    if (this.timer) clearTimeout(this.timer)
    if (this._syncTimer) clearTimeout(this._syncTimer)
    if (this._syncHandler) {
      uni.$off('sync', this._syncHandler)
      uni.$off('sync:resync', this._syncHandler)
    }
  },
  methods: {
    onSync (payload) {
      if (!payload || ['notes', 'categories', 'profile'].indexOf(payload.entity) === -1) return
      if (this._syncTimer) clearTimeout(this._syncTimer)
      this._syncTimer = setTimeout(() => {
        this.bootstrap()
        if (payload.entity === 'profile') this.$store.dispatch('refreshProfile').catch(() => {})
      }, 120)
    },
    async bootstrap () {
      await Promise.all([this.loadCategories(), this.loadNotes(), this.loadStats()])
    },
    async loadCategories () {
      try {
        const list = await this.$store.dispatch('loadCategories')
        this.categories = list
        // 分类被删除后，若当前筛选已不存在则回到"全部"
        if (this.activeCategoryId && !list.some(c => c.id === this.activeCategoryId)) {
          this.activeCategoryId = 0
        }
      } catch (err) {
        // 分类失败不阻塞主流程
      }
    },
    async loadNotes () {
      this.loading = true
      this.error = ''
      try {
        const params = { sort: this.sort, pageSize: 50 }
        if (this.keyword.trim()) params.keyword = this.keyword.trim()
        if (this.activeCategoryId) params.categoryId = this.activeCategoryId
        const res = await noteApi.list(params)
        this.notes = res.list
        this.total = res.total
      } catch (err) {
        this.notes = []
        this.total = 0
        this.error = err.message || '请稍后重试'
      } finally {
        this.loading = false
      }
    },
    async loadStats () {
      try {
        const res = await statsApi.summary()
        this.stats = { total: res.total, weekNew: res.weekNew, pinned: res.pinned }
      } catch (err) {
        this.stats = { total: 0, weekNew: 0, pinned: 0 }
      }
    },
    onKeywordInput () {
      if (this.timer) clearTimeout(this.timer)
      this.timer = setTimeout(() => { this.loadNotes() }, 320)
    },
    clearKeyword () {
      this.keyword = ''
      this.loadNotes()
    },
    selectCategory (id) {
      this.activeCategoryId = id
      this.loadNotes()
    },
    changeSort (sort) {
      if (this.sort === sort) return
      this.sort = sort
      this.loadNotes()
    },
    retry () {
      this.loadNotes()
    },
    onEmptyAction () {
      if (this.keyword || this.activeCategoryId) {
        this.keyword = ''
        this.activeCategoryId = 0
        this.loadNotes()
      } else {
        this.goCreate()
      }
    },
    goCreate () {
      uni.navigateTo({ url: '/pages/edit/edit' })
    },
    goDetail (note) {
      uni.navigateTo({ url: `/pages/detail/detail?id=${note.id}` })
    },
    goMine () {
      uni.switchTab({ url: '/pages/mine/mine' })
    },
    openMore (note) {
      uni.showActionSheet({
        itemList: [note.pinned ? '取消置顶' : '置顶笔记', '删除到回收站'],
        success: (res) => {
          if (res.tapIndex === 0) this.togglePin(note)
          if (res.tapIndex === 1) this.removeNote(note)
        }
      })
    },
    async togglePin (note) {
      try {
        await noteApi.setPinned(note.id, !note.pinned)
        uni.showToast({ title: note.pinned ? '已取消置顶' : '已置顶', icon: 'none' })
        this.loadNotes()
        this.loadStats()
      } catch (err) {
        toastError(err)
      }
    },
    removeNote (note) {
      uni.showModal({
        title: '删除笔记',
        content: `「${note.title}」将移入回收站，可在回收站恢复。`,
        confirmColor: '#E5484D',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await noteApi.remove(note.id)
            uni.showToast({ title: '已移入回收站', icon: 'none' })
            this.loadNotes()
            this.loadStats()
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
.home {
  min-height: 100vh;
  padding-bottom: 180rpx;
}

.hero {
  padding: 30rpx 32rpx 26rpx;
  background: linear-gradient(140deg, #4c6fff 0%, #6a5bff 100%);
  color: #ffffff;
}

.hero__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.hero__greet {
  display: block;
  font-size: 36rpx;
  font-weight: 600;
}

.hero__date {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: rgba(255, 255, 255, 0.78);
}

.hero__avatar {
  width: 76rpx;
  height: 76rpx;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero__avatar-text {
  font-size: 30rpx;
  color: #ffffff;
  font-weight: 600;
}

.hero__stats {
  display: flex;
  margin-top: 30rpx;
  padding-top: 26rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.16);
}

.hero__stat {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.hero__num {
  font-size: 40rpx;
  font-weight: 700;
  line-height: 48rpx;
}

.hero__label {
  margin-top: 4rpx;
  font-size: 22rpx;
  color: rgba(255, 255, 255, 0.72);
}

.search {
  display: flex;
  align-items: center;
  margin: 24rpx 0 18rpx;
  padding: 0 26rpx;
  height: 84rpx;
  background: #ffffff;
  border-radius: 20rpx;
  box-shadow: 0 6rpx 22rpx rgba(31, 45, 94, 0.05);
}

.search__icon {
  font-size: 34rpx;
  color: #a7aebf;
  margin-right: 12rpx;
}

.search__input {
  flex: 1;
  font-size: 27rpx;
  color: #1d2333;
}

.search__ph {
  color: #b3bacb;
}

.search__clear {
  font-size: 34rpx;
  color: #b3bacb;
  padding-left: 14rpx;
}

.chips {
  width: 100%;
  white-space: nowrap;
}

.chips__inner {
  display: flex;
  padding-bottom: 6rpx;
}

.chip {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  height: 58rpx;
  padding: 0 26rpx;
  margin-right: 16rpx;
  border-radius: 999rpx;
  background: #ffffff;
  border: 1rpx solid #e8ebf3;
}

.chip--active {
  background: #4c6fff;
  border-color: #4c6fff;
}

.chip__dot {
  width: 12rpx;
  height: 12rpx;
  border-radius: 50%;
  margin-right: 10rpx;
}

.chip__text {
  font-size: 25rpx;
  color: #5b6478;
}

.chip--active .chip__text {
  color: #ffffff;
  font-weight: 500;
}

.sortbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 22rpx 0 14rpx;
}

.sortbar__total {
  font-size: 23rpx;
  color: #8b93a7;
}

.sortbar__tabs {
  display: flex;
}

.sortbar__tab {
  font-size: 23rpx;
  color: #8b93a7;
  padding: 6rpx 16rpx;
  border-radius: 12rpx;
}

.sortbar__tab--active {
  color: #4c6fff;
  background: #eef1fb;
  font-weight: 500;
}

.skeleton__item {
  padding: 28rpx 30rpx;
  background: #ffffff;
  border-radius: 24rpx;
  margin-bottom: 22rpx;
}

.skeleton__line {
  height: 20rpx;
  border-radius: 10rpx;
  background: #eef0f6;
  margin-bottom: 16rpx;
}

.skeleton__line--title {
  width: 55%;
  height: 26rpx;
}

.skeleton__line--short {
  width: 35%;
  margin-bottom: 0;
}

.error {
  padding: 50rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.error__title {
  font-size: 30rpx;
  color: #3a4257;
  font-weight: 600;
}

.error__desc {
  margin-top: 14rpx;
  font-size: 24rpx;
  color: #8b93a7;
  text-align: center;
  line-height: 36rpx;
}

.error__btn {
  margin-top: 28rpx;
  padding: 14rpx 44rpx;
  background: #eef1fb;
  border-radius: 999rpx;
}

.error__btn-text {
  font-size: 25rpx;
  color: #4c6fff;
}

.fab {
  position: fixed;
  right: 36rpx;
  bottom: 150rpx;
  width: 108rpx;
  height: 108rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #4c6fff 0%, #6f5bff 100%);
  box-shadow: 0 14rpx 30rpx rgba(76, 111, 255, 0.36);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 20;
}

.fab__plus {
  font-size: 54rpx;
  color: #ffffff;
  line-height: 54rpx;
}
</style>
