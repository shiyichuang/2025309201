/**
 * 网络请求封装
 * - 统一注入 Authorization 令牌
 * - 统一错误结构：{ code, message, fields }
 * - 401 自动清理登录态并回到登录页（避免"幽灵登录"）
 */
import { BASE_URL, STORAGE_KEYS, CLIENT_ID } from './config'
import { stopSync } from './sync'

const CODE = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED'
}

let redirecting = false

function toLogin () {
  if (redirecting) return
  redirecting = true
  stopSync()
  uni.removeStorageSync(STORAGE_KEYS.token)
  uni.removeStorageSync(STORAGE_KEYS.user)
  setTimeout(() => {
    redirecting = false
  }, 800)
  const pages = getCurrentPages()
  const current = pages.length ? pages[pages.length - 1].route : ''
  if (current === 'pages/login/login') return
  uni.reLaunch({ url: '/pages/login/login' })
}

export function request (options) {
  const {
    url,
    method = 'GET',
    data = {},
    auth = true,
    loading = false
  } = options

  const header = { 'Content-Type': 'application/json', 'X-Client-Id': CLIENT_ID }
  if (auth) {
    const token = uni.getStorageSync(STORAGE_KEYS.token)
    if (token) header.Authorization = `Bearer ${token}`
  }
  if (loading) uni.showLoading({ title: '加载中', mask: true })

  return new Promise((resolve, reject) => {
    uni.request({
      url: BASE_URL + url,
      method,
      data,
      header,
      timeout: 8000,
      success (res) {
        if (loading) uni.hideLoading()
        const status = res.statusCode
        const body = res.data || {}
        if (status >= 200 && status < 300) {
          resolve(body)
          return
        }
        if (status === 401) {
          toLogin()
          reject({ code: body.code || CODE.UNAUTHORIZED, message: body.message || '登录状态已失效' })
          return
        }
        reject({
          code: body.code || 'HTTP_' + status,
          message: body.message || '请求失败，请稍后重试',
          fields: body.fields || null,
          status,
          payload: body,
          conflictFields: body.conflictFields || null,
          serverNote: body.serverNote || null,
          serverVersion: body.serverVersion || null
        })
      },
      fail (err) {
        if (loading) uni.hideLoading()
        reject({
          code: CODE.NETWORK_ERROR,
          message: '网络异常，请确认后端服务已启动（' + BASE_URL + '）',
          raw: err && err.errMsg
        })
      }
    })
  })
}

/** 统一的错误提示；fields 存在时交给页面做行内提示 */
export function toastError (err) {
  if (!err) return
  if (err.code === CODE.NETWORK_ERROR) {
    uni.showToast({ title: '网络异常，请检查后端服务', icon: 'none', duration: 2500 })
    return
  }
  uni.showToast({ title: err.message || '操作失败', icon: 'none', duration: 2200 })
}

export { CODE }
