<template>
  <view class="page-wrap category">
    <view class="head card">
      <view>
        <text class="head__title">分类管理</text>
        <text class="head__desc">共 {{ categories.length }} 个分类，{{ totalNotes }} 条笔记</text>
      </view>
      <view class="head__add" @click="openCreate">
        <text class="head__add-text">＋ 新建</text>
      </view>
    </view>

    <view v-if="loading" class="loading">
      <text class="muted">加载中…</text>
    </view>

    <empty-state
      v-else-if="!categories.length"
      title="还没有分类"
      desc="按「学习 / 生活 / 工作」把笔记分开，检索会更快"
      action-text="新建第一个分类"
      icon="▤"
      @action="openCreate"
    />

    <view v-else class="list">
      <view class="cat card" v-for="cat in categories" :key="cat.id">
        <view class="cat__main">
          <view class="cat__dot" :style="{ backgroundColor: cat.color }"></view>
          <view class="cat__info">
            <text class="cat__name">{{ cat.name }}</text>
            <text class="cat__count">{{ cat.count }} 条笔记</text>
          </view>
        </view>
        <view class="cat__actions">
          <text class="cat__action" @click="openEdit(cat)">编辑</text>
          <text class="cat__action cat__action--danger" @click="remove(cat)">删除</text>
        </view>
      </view>
    </view>

    <!-- 新建 / 编辑弹层 -->
    <view v-if="panelVisible" class="mask" @click="closePanel">
      <view class="panel card" @click.stop>
        <text class="panel__title">{{ editingId ? '编辑分类' : '新建分类' }}</text>
        <view class="field">
          <text class="field__label">名称（最多 12 字）</text>
          <input
            class="field__input"
            v-model="form.name"
            placeholder="例如：课程笔记"
            placeholder-class="field__ph"
            maxlength="12"
            @confirm="submit"
          />
          <text v-if="formError" class="field__error">{{ formError }}</text>
        </view>
        <text class="field__label">颜色</text>
        <view class="colors">
          <view
            v-for="color in colorOptions"
            :key="color"
            :class="['colors__item', form.color === color ? 'colors__item--active' : '']"
            :style="{ backgroundColor: color }"
            @click="form.color = color"
          ></view>
        </view>
        <view class="panel__actions">
          <view class="btn btn-ghost panel__btn" @click="closePanel">
            <text class="panel__btn-text">取消</text>
          </view>
          <button class="btn btn-primary panel__btn panel__btn--save" :loading="saving" :disabled="saving" @click="submit">
            保存
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script>
import EmptyState from '../../components/empty-state.vue'
import { categoryApi } from '../../api'
import { validateCategory } from '../../utils/validate'
import { toastError } from '../../utils/request'
import { STORAGE_KEYS } from '../../utils/config'

export default {
  components: { EmptyState },
  data () {
    return {
      categories: [],
      loading: true,
      panelVisible: false,
      editingId: null,
      form: { name: '', color: '#4C6FFF' },
      formError: '',
      saving: false,
      colorOptions: ['#4C6FFF', '#61DDAA', '#F6BD16', '#FF7A45', '#8B5CFF', '#22A06B', '#EB5757', '#36CFC9']
    }
  },
  computed: {
    totalNotes () {
      return this.categories.reduce((sum, c) => sum + c.count, 0)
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
      if (['categories', 'notes', 'profile'].indexOf(payload.entity) === -1) return
      if (this._syncTimer) clearTimeout(this._syncTimer)
      this._syncTimer = setTimeout(() => { this.load() }, 150)
    },
    async load () {
      this.loading = true
      try {
        this.categories = await this.$store.dispatch('loadCategories')
      } catch (err) {
        toastError(err)
        this.categories = []
      } finally {
        this.loading = false
      }
    },
    openCreate () {
      this.editingId = null
      this.form = { name: '', color: this.colorOptions[0] }
      this.formError = ''
      this.panelVisible = true
    },
    openEdit (cat) {
      this.editingId = cat.id
      this.form = { name: cat.name, color: cat.color }
      this.formError = ''
      this.panelVisible = true
    },
    closePanel () {
      if (this.saving) return
      this.panelVisible = false
    },
    async submit () {
      const error = validateCategory(this.form.name)
      this.formError = error
      if (error) return
      this.saving = true
      try {
        const payload = { name: this.form.name.trim(), color: this.form.color }
        if (this.editingId) {
          await categoryApi.update(this.editingId, payload)
        } else {
          await categoryApi.create(payload)
        }
        uni.showToast({ title: this.editingId ? '已更新' : '已创建', icon: 'success' })
        this.panelVisible = false
        this.load()
      } catch (err) {
        if (err && err.fields && err.fields.name) {
          this.formError = err.fields.name
        } else {
          toastError(err)
        }
      } finally {
        this.saving = false
      }
    },
    remove (cat) {
      uni.showModal({
        title: '删除分类',
        content: `确定删除「${cat.name}」吗？分类下若还有笔记将无法删除。`,
        confirmColor: '#E5484D',
        success: async (res) => {
          if (!res.confirm) return
          try {
            await categoryApi.remove(cat.id)
            uni.showToast({ title: '已删除', icon: 'none' })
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
.category {
  min-height: 100vh;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx;
  margin-bottom: 24rpx;
}

.head__title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: #1d2333;
}

.head__desc {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #8b93a7;
}

.head__add {
  padding: 14rpx 28rpx;
  border-radius: 999rpx;
  background: #eef1fb;
}

.head__add-text {
  font-size: 25rpx;
  color: #4c6fff;
}

.loading {
  padding: 120rpx 0;
  text-align: center;
}

.cat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 26rpx 30rpx;
  margin-bottom: 18rpx;
}

.cat__main {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.cat__dot {
  width: 24rpx;
  height: 24rpx;
  border-radius: 8rpx;
  margin-right: 22rpx;
}

.cat__info {
  display: flex;
  flex-direction: column;
}

.cat__name {
  font-size: 29rpx;
  color: #1d2333;
  font-weight: 500;
}

.cat__count {
  margin-top: 6rpx;
  font-size: 22rpx;
  color: #8b93a7;
}

.cat__actions {
  display: flex;
  align-items: center;
}

.cat__action {
  font-size: 24rpx;
  color: #4c6fff;
  padding: 8rpx 14rpx;
}

.cat__action--danger {
  color: #e5484d;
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
  width: 600rpx;
  padding: 36rpx 34rpx 30rpx;
}

.panel__title {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: #1d2333;
  margin-bottom: 26rpx;
}

.field {
  margin-bottom: 22rpx;
}

.field__label {
  display: block;
  font-size: 23rpx;
  color: #8b93a7;
  margin-bottom: 10rpx;
}

.field__input {
  height: 84rpx;
  padding: 0 24rpx;
  background: #f7f8fc;
  border: 1rpx solid #e8ebf3;
  border-radius: 16rpx;
  font-size: 27rpx;
  box-sizing: border-box;
}

.field__ph {
  color: #b3bacb;
}

.field__error {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: #e5484d;
}

.colors {
  display: flex;
  flex-wrap: wrap;
  margin: 8rpx 0 10rpx;
}

.colors__item {
  width: 64rpx;
  height: 64rpx;
  border-radius: 20rpx;
  margin: 0 20rpx 16rpx 0;
  border: 4rpx solid transparent;
}

.colors__item--active {
  border-color: #1d2333;
}

.panel__actions {
  display: flex;
  margin-top: 14rpx;
}

.panel__btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 84rpx;
  line-height: 84rpx;
}

.panel__btn-text {
  font-size: 27rpx;
  color: #4c6fff;
}

.panel__btn--save {
  margin-left: 18rpx;
}
</style>
