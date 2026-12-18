<template>
  <view class="login">
    <!-- 顶部渐变区域：品牌 + 一句话说明 -->
    <view class="login__hero">
      <view class="login__statusbar"></view>
      <view class="login__brand">
        <view class="login__logo"><text class="login__logo-text">拾</text></view>
        <text class="login__title">拾光笔记</text>
        <text class="login__slogan">把零散的想法，收进同一个地方</text>
      </view>
      <view class="login__glow login__glow--one"></view>
      <view class="login__glow login__glow--two"></view>
    </view>

    <!-- 表单卡片 -->
    <view class="login__panel card">
      <view class="login__tabs">
        <view
          v-for="tab in tabs"
          :key="tab.value"
          :class="['login__tab', mode === tab.value ? 'login__tab--active' : '']"
          @click="switchMode(tab.value)"
        >
          <text class="login__tab-text">{{ tab.label }}</text>
        </view>
      </view>

      <view class="field">
        <text class="field__label">用户名</text>
        <input
          class="field__input"
          v-model="form.username"
          placeholder="4-16 位，字母开头"
          placeholder-class="field__ph"
          maxlength="16"
          @confirm="submit"
        />
        <text v-if="errors.username" class="field__error">{{ errors.username }}</text>
      </view>

      <view class="field">
        <text class="field__label">密码</text>
        <input
          class="field__input"
          v-model="form.password"
          password
          placeholder="6-20 位，字母 + 数字"
          placeholder-class="field__ph"
          maxlength="20"
          @confirm="submit"
        />
        <text v-if="errors.password" class="field__error">{{ errors.password }}</text>
      </view>

      <view class="field" v-if="mode === 'register'">
        <text class="field__label">昵称（可选）</text>
        <input
          class="field__input"
          v-model="form.nickname"
          placeholder="不填则使用用户名"
          placeholder-class="field__ph"
          maxlength="12"
        />
        <text v-if="errors.nickname" class="field__error">{{ errors.nickname }}</text>
      </view>

      <view v-if="serverError" class="login__alert">
        <text class="login__alert-text">{{ serverError }}</text>
      </view>

      <button class="btn btn-primary login__submit" :loading="loading" :disabled="loading" @click="submit">
        {{ loading ? '处理中…' : (mode === 'login' ? '登 录' : '注册并登录') }}
      </button>

      <view class="login__demo" @click="fillDemo">
        <text class="login__demo-text">演示账号 demo / demo123 · 点此自动填入</text>
      </view>
    </view>

    <text class="login__footer">uni-app + Node/Express · 数据仅自己可见</text>
  </view>
</template>

<script>
import { validateAccount } from '../../utils/validate'
import { toastError } from '../../utils/request'

export default {
  data () {
    return {
      mode: 'login',
      tabs: [
        { label: '登录', value: 'login' },
        { label: '注册', value: 'register' }
      ],
      form: { username: '', password: '', nickname: '' },
      errors: {},
      serverError: '',
      loading: false
    }
  },
  onLoad () {
    // 已登录直接进入首页，避免重复登录
    if (this.$store.state.token) {
      uni.reLaunch({ url: '/pages/index/index' })
    }
  },
  methods: {
    switchMode (mode) {
      if (this.mode === mode) return
      this.mode = mode
      this.errors = {}
      this.serverError = ''
    },
    fillDemo () {
      this.mode = 'login'
      this.form.username = 'demo'
      this.form.password = 'demo123'
      this.errors = {}
    },
    async submit () {
      if (this.loading) return
      this.serverError = ''
      const errors = validateAccount(this.form, this.mode)
      this.errors = errors
      if (Object.keys(errors).length) return

      this.loading = true
      try {
        const payload = {
          username: this.form.username.trim(),
          password: this.form.password
        }
        if (this.mode === 'register' && this.form.nickname.trim()) {
          payload.nickname = this.form.nickname.trim()
        }
        if (this.mode === 'login') {
          await this.$store.dispatch('login', payload)
        } else {
          await this.$store.dispatch('register', payload)
        }
        uni.showToast({ title: this.mode === 'login' ? '登录成功' : '注册成功', icon: 'success' })
        setTimeout(() => {
          uni.reLaunch({ url: '/pages/index/index' })
        }, 350)
      } catch (err) {
        this.loading = false
        if (err && err.fields) {
          this.errors = err.fields
        }
        this.serverError = (err && err.message) || '操作失败，请重试'
        if (err && err.code === 'NETWORK_ERROR') {
          toastError(err)
        }
        return
      }
      this.loading = false
    }
  }
}
</script>

<style scoped>
.login {
  min-height: 100vh;
  background: #f4f6fb;
  padding-bottom: 60rpx;
  box-sizing: border-box;
}

.login__hero {
  position: relative;
  padding: 40rpx 48rpx 110rpx;
  background: linear-gradient(150deg, #4c6fff 0%, #6a5bff 55%, #8b5cff 100%);
  border-bottom-left-radius: 48rpx;
  border-bottom-right-radius: 48rpx;
  overflow: hidden;
}

.login__statusbar {
  height: var(--status-bar-height);
}

.login__brand {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding-top: 30rpx;
}

.login__logo {
  width: 96rpx;
  height: 96rpx;
  border-radius: 28rpx;
  background: rgba(255, 255, 255, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 26rpx;
}

.login__logo-text {
  font-size: 44rpx;
  color: #ffffff;
  font-weight: 600;
}

.login__title {
  font-size: 52rpx;
  font-weight: 700;
  color: #ffffff;
  letter-spacing: 2rpx;
}

.login__slogan {
  margin-top: 14rpx;
  font-size: 26rpx;
  color: rgba(255, 255, 255, 0.82);
}

.login__glow {
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
}

.login__glow--one {
  width: 300rpx;
  height: 300rpx;
  top: -80rpx;
  right: -60rpx;
}

.login__glow--two {
  width: 180rpx;
  height: 180rpx;
  bottom: 20rpx;
  right: 120rpx;
  background: rgba(255, 255, 255, 0.1);
}

.login__panel {
  position: relative;
  z-index: 3;
  margin: -80rpx 32rpx 0;
  padding: 32rpx 36rpx 36rpx;
}

.login__tabs {
  display: flex;
  background: #f2f4fa;
  border-radius: 20rpx;
  padding: 6rpx;
  margin-bottom: 28rpx;
}

.login__tab {
  flex: 1;
  height: 64rpx;
  border-radius: 16rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.login__tab--active {
  background: #ffffff;
  box-shadow: 0 4rpx 12rpx rgba(31, 45, 94, 0.08);
}

.login__tab-text {
  font-size: 26rpx;
  color: #6b7387;
}

.login__tab--active .login__tab-text {
  color: #4c6fff;
  font-weight: 600;
}

.field {
  margin-bottom: 24rpx;
}

.field__label {
  display: block;
  font-size: 24rpx;
  color: #8b93a7;
  margin-bottom: 10rpx;
  padding-left: 4rpx;
}

.field__input {
  height: 88rpx;
  padding: 0 26rpx;
  background: #f7f8fc;
  border: 1rpx solid #e8ebf3;
  border-radius: 18rpx;
  font-size: 28rpx;
  color: #1d2333;
  box-sizing: border-box;
}

.field__ph {
  color: #b3bacb;
}

.field__error {
  display: block;
  margin-top: 8rpx;
  padding-left: 6rpx;
  font-size: 22rpx;
  color: #e5484d;
}

.login__alert {
  margin-bottom: 20rpx;
  padding: 16rpx 22rpx;
  background: #fff3f3;
  border-radius: 14rpx;
}

.login__alert-text {
  font-size: 24rpx;
  color: #c92c31;
}

.login__submit {
  margin-top: 12rpx;
  width: 100%;
}

.login__demo {
  margin-top: 24rpx;
  display: flex;
  justify-content: center;
}

.login__demo-text {
  font-size: 22rpx;
  color: #9aa1b4;
}

.login__footer {
  display: block;
  margin-top: 40rpx;
  text-align: center;
  font-size: 22rpx;
  color: #a7aebf;
}
</style>
