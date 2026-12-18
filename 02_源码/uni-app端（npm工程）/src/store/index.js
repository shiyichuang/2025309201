/**
 * 全局状态（Vuex）
 * 只放"跨页面共享"的数据：登录用户、令牌、分类字典。
 * 列表等页面级数据仍由页面自己持有，避免状态过度全局化。
 */
import Vue from 'vue'
import Vuex from 'vuex'
import { STORAGE_KEYS } from '../utils/config'
import { authApi, categoryApi } from '../api'
import { startSync, stopSync } from '../utils/sync'

Vue.use(Vuex)

const store = new Vuex.Store({
  state: {
    token: uni.getStorageSync(STORAGE_KEYS.token) || '',
    user: uni.getStorageSync(STORAGE_KEYS.user) || null,
    categories: []
  },
  getters: {
    isLogin: state => !!state.token,
    displayName: state => (state.user && (state.user.nickname || state.user.username)) || '同学'
  },
  mutations: {
    setAuth (state, { token, user }) {
      state.token = token || ''
      state.user = user || null
      if (token) uni.setStorageSync(STORAGE_KEYS.token, token)
      if (user) uni.setStorageSync(STORAGE_KEYS.user, user)
    },
    setUser (state, user) {
      state.user = user
      uni.setStorageSync(STORAGE_KEYS.user, user)
    },
    setCategories (state, list) {
      state.categories = list || []
    },
    clearAuth (state) {
      state.token = ''
      state.user = null
      state.categories = []
      uni.removeStorageSync(STORAGE_KEYS.token)
      uni.removeStorageSync(STORAGE_KEYS.user)
    }
  },
  actions: {
    async login ({ commit }, payload) {
      const res = await authApi.login(payload)
      commit('setAuth', { token: res.token, user: res.user })
      startSync(res.token)
      return res.user
    },
    async register ({ commit }, payload) {
      const res = await authApi.register(payload)
      commit('setAuth', { token: res.token, user: res.user })
      startSync(res.token)
      return res.user
    },
    async refreshProfile ({ commit }) {
      const res = await authApi.me()
      commit('setUser', res.user)
      return res.user
    },
    async loadCategories ({ commit }) {
      const res = await categoryApi.list()
      commit('setCategories', res.list)
      return res.list
    },
    logout ({ commit }) {
      stopSync()
      commit('clearAuth')
    }
  }
})

export default store
