/**
 * 多端实时同步客户端（uni.connectSocket 封装，H5 / 小程序 / App 通用）
 * - 登录后连接 /ws?token=JWT&clientId=...
 * - 收到同账号其它端的 sync 事件后通过 uni.$emit('sync', payload) 通知当前页面增量刷新
 * - 断线自动重连；重连后对比服务端修订号，发现漏事件则触发 sync:resync 全量刷新
 */
import { SYNC_URL, CLIENT_ID, STORAGE_KEYS } from './config'

let task = null
let currentToken = ''
let state = 'idle' // idle | connecting | connected | reconnecting | closed
let revision = 0
let retries = 0
let reconnectTimer = null
let heartbeatTimer = null
let stopped = true

function emitState () {
  uni.$emit('sync:state', { state, connected: state === 'connected', revision })
}

function clearHeartbeat () {
  if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null }
}

function startHeartbeat () {
  clearHeartbeat()
  heartbeatTimer = setInterval(() => {
    if (task && state === 'connected') {
      try { task.send({ data: JSON.stringify({ type: 'ping' }) }) } catch (e) {}
    }
  }, 25000)
}

function clearReconnect () {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null }
}

function scheduleReconnect () {
  if (stopped) return
  clearReconnect()
  const delay = Math.min(15000, Math.round(1000 * Math.pow(1.6, retries)))
  retries = Math.min(retries + 1, 8)
  reconnectTimer = setTimeout(() => { reconnectTimer = null; if (!stopped) openSocket() }, delay)
}

function handleMessage (msg) {
  if (!msg || !msg.type) return
  if (msg.type === 'hello') {
    const serverRev = Number(msg.revision) || 0
    if (state === 'reconnecting' && revision > 0 && serverRev > revision) {
      revision = serverRev
      uni.$emit('sync:resync', { revision: serverRev, reason: 'reconnect' })
    } else {
      revision = serverRev
    }
    state = 'connected'
    retries = 0
    emitState()
    return
  }
  if (msg.type === 'sync') {
    const serverRev = Number(msg.userRevision !== undefined ? msg.userRevision : msg.revision) || 0
    // 自己发出的写入：页面已本地刷新，只需同步修订号
    if (msg.clientId && msg.clientId === CLIENT_ID) {
      revision = Math.max(revision, serverRev)
      return
    }
    if (revision > 0 && serverRev > revision + 1) {
      revision = serverRev
      uni.$emit('sync:resync', msg)
    } else {
      revision = Math.max(revision, serverRev)
      uni.$emit('sync', msg)
    }
    emitState()
  }
}

function openSocket () {
  const token = currentToken || uni.getStorageSync(STORAGE_KEYS.token) || ''
  if (!token || stopped) { state = 'idle'; return }
  if (task) { try { task.close({ code: 1000, reason: 'reconnect' }) } catch (e) {} task = null }
  clearHeartbeat()
  state = retries > 0 ? 'reconnecting' : 'connecting'
  emitState()
  const url = SYNC_URL + '?token=' + encodeURIComponent(token) + '&clientId=' + encodeURIComponent(CLIENT_ID)
  try {
    const socket = uni.connectSocket({ url, complete: () => {} })
    task = socket
    socket.onOpen(() => {
      if (task !== socket) return
      state = 'connected'
      retries = 0
      emitState()
      startHeartbeat()
    })
    socket.onMessage((res) => {
      if (task !== socket) return
      let msg = null
      try { msg = JSON.parse(res.data) } catch (e) { return }
      handleMessage(msg)
    })
    socket.onClose(() => {
      if (task !== socket) return
      task = null
      clearHeartbeat()
      if (stopped) { state = 'closed'; emitState(); return }
      state = 'reconnecting'
      emitState()
      scheduleReconnect()
    })
    socket.onError(() => {
      if (task !== socket) return
      clearHeartbeat()
      if (stopped) { state = 'closed'; emitState(); return }
      state = 'reconnecting'
      emitState()
      // 部分端错误后不会自动触发 onClose，这里主动关闭并重连
      try { socket.close({ code: 1000 }) } catch (e) {}
      task = null
      scheduleReconnect()
    })
  } catch (e) {
    state = 'reconnecting'
    emitState()
    scheduleReconnect()
  }
}

/** 登录成功 / 应用启动检测到令牌时调用；重复调用安全 */
export function startSync (token) {
  const t = token || uni.getStorageSync(STORAGE_KEYS.token) || ''
  if (!t) return
  if (!stopped && currentToken === t && task && (state === 'connecting' || state === 'connected')) return
  currentToken = t
  stopped = false
  retries = 0
  revision = 0
  clearReconnect()
  openSocket()
}

/** 退出登录 / 令牌失效时调用 */
export function stopSync () {
  stopped = true
  currentToken = ''
  revision = 0
  retries = 0
  clearReconnect()
  clearHeartbeat()
  const old = task
  task = null
  if (old) { try { old.close({ code: 1000, reason: 'logout' }) } catch (e) {} }
  state = 'closed'
  emitState()
}

export function getSyncState () {
  return { state, connected: state === 'connected', revision }
}
