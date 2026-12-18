/**
 * 运行配置
 * 说明：
 * 1) H5 与微信开发者工具调试时，后端地址默认用 localhost；
 * 2) 真机 / Android App 可在启动地址后加 ?api=http://192.168.1.8:3000，
 *    地址会写入本地存储 picknote_api_base，重启后仍然生效；
 * 3) 正式发布需在小程序后台配置 request 合法域名并使用 https（同步地址自动由 http 改为 ws/wss）。
 */
const DEFAULT_BASE_URL = 'http://localhost:3000'
const API_BASE_KEY = 'picknote_api_base'

function readStorage (key) {
  try { return uni.getStorageSync(key) || '' } catch (e) { return '' }
}

function queryBaseUrl () {
  try {
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      const m = window.location.search.match(/[?&]api=([^&#]+)/)
      if (m) return decodeURIComponent(m[1]).trim()
    }
  } catch (e) {}
  return ''
}

const queryApi = queryBaseUrl().replace(/\/+$/, '')
if (queryApi) {
  try { uni.setStorageSync(API_BASE_KEY, queryApi) } catch (e) {}
}

export const BASE_URL = (queryApi || readStorage(API_BASE_KEY) || DEFAULT_BASE_URL).replace(/\/+$/, '')

export function setBaseUrl (url) {
  const clean = String(url || '').replace(/\/+$/, '')
  if (clean) uni.setStorageSync(API_BASE_KEY, clean)
  return clean
}

/** 实时同步 WebSocket 地址：与 REST 同源（http→ws / https→wss） */
export const SYNC_URL = BASE_URL.replace(/^http/i, 'ws') + '/ws'

/** 当前客户端实例 ID：用于过滤自己发出的同步事件（每次页面加载/小程序启动唯一） */
function createClientId () {
  return 'c-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}
export const CLIENT_ID = createClientId()

export const STORAGE_KEYS = {
  token: 'picknote_token',
  user: 'picknote_user',
  draft: 'picknote_edit_draft'
}

export const PAGE_SIZE = 20
