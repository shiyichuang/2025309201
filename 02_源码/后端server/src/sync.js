/**
 * 多端实时同步（WebSocket）
 * ------------------------------------------------------------
 * - 客户端连接 ws://<host>:<port>/ws?token=<JWT>&clientId=<客户端实例ID>
 * - 鉴权复用 JWT，连接只订阅当前登录用户自己的变更，不能接收他人数据
 * - 任意写操作成功后调用 notify()：修订号 +1、落盘、向该用户全部在线端广播 sync 事件
 * - 客户端收到事件后增量刷新；断线重连时通过 hello.revision 与本地修订号比对触发全量补偿
 */
const { WebSocketServer } = require('ws')
const url = require('url')
const auth = require('./auth')
const db = require('./db')

let wss = null
const clients = new Map() // uid -> Set<ws>

function addClient (uid, ws) {
  if (!clients.has(uid)) clients.set(uid, new Set())
  clients.get(uid).add(ws)
}

function removeClient (uid, ws) {
  const set = clients.get(uid)
  if (!set) return
  set.delete(ws)
  if (!set.size) clients.delete(uid)
}

function send (ws, payload) {
  if (ws.readyState === 1) {
    try { ws.send(JSON.stringify(payload)) } catch (e) { /* 连接刚好断开，忽略 */ }
  }
}

function initSync (server) {
  if (wss) return wss
  wss = new WebSocketServer({ noServer: true })

  server.on('upgrade', (req, socket, head) => {
    const parsed = url.parse(req.url, true)
    if (parsed.pathname !== '/ws') {
      socket.destroy()
      return
    }
    let payload
    try {
      payload = auth.verify(parsed.query.token || '')
    } catch (e) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n')
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req, payload, parsed.query))
  })

  wss.on('connection', (ws, req, payload, query) => {
    ws.uid = payload.uid
    ws.clientId = String(query.clientId || req.headers['x-client-id'] || '')
    ws.isAlive = true
    addClient(ws.uid, ws)
    send(ws, {
      type: 'hello',
      uid: ws.uid,
      revision: db.revision(ws.uid),
      serverTime: new Date().toISOString(),
      heartbeatMs: 25000
    })
    ws.on('message', raw => {
      let msg = null
      try { msg = JSON.parse(raw.toString()) } catch (e) { return }
      if (!msg || !msg.type) return
      if (msg.type === 'ping') send(ws, { type: 'pong', serverTime: new Date().toISOString() })
      if (msg.type === 'sync:revision') send(ws, { type: 'hello', uid: ws.uid, revision: db.revision(ws.uid), serverTime: new Date().toISOString(), heartbeatMs: 25000 })
    })
    ws.on('pong', () => { ws.isAlive = true })
    ws.on('close', () => removeClient(ws.uid, ws))
    ws.on('error', () => removeClient(ws.uid, ws))
  })

  // 心跳：清理已失联的连接（小程序端切后台可能直接断网）
  const timer = setInterval(() => {
    if (!wss) return
    wss.clients.forEach(ws => {
      if (ws.isAlive === false) { try { ws.terminate() } catch (e) {} return }
      ws.isAlive = false
      try { ws.ping() } catch (e) {}
    })
  }, 30000)
  timer.unref && timer.unref()
  wss.on('close', () => clearInterval(timer))
  return wss
}

/**
 * 广播用户级变更
 * @param {number} uid 只发给该用户自己的连接（数据隔离）
 * @param {object} info { entity:'notes'|'categories'|'profile', action, noteId, categoryId, note, clientId }
 */
function notify (uid, info) {
  const revision = db.bumpRevision(uid)
  db.save()
  const event = Object.assign({
    type: 'sync',
    revision,
    userRevision: db.revision(uid),
    at: new Date().toISOString()
  }, info || {})
  const set = clients.get(uid)
  if (set) {
    set.forEach(ws => send(ws, event))
  }
  return event
}

function closeSync () {
  if (!wss) return
  try { wss.close() } catch (e) {}
  wss = null
  clients.clear()
}

function connectionCount (uid) {
  if (uid === undefined) return wss ? wss.clients.size : 0
  return clients.has(uid) ? clients.get(uid).size : 0
}

module.exports = { initSync, notify, closeSync, connectionCount }
