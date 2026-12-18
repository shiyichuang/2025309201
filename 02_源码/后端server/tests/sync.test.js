/**
 * 多端实时同步与并发冲突测试（WebSocket + 修订号 + 字段级三方合并）
 * 与 api.test.js 使用各自独立的临时数据文件，互不影响。
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const WebSocket = require('ws')

const DB_FILE = path.join(os.tmpdir(), `picknote-sync-${Date.now()}-${Math.random().toString(16).slice(2)}.json`)
process.env.PICKNOTE_DB = DB_FILE
process.env.PICKNOTE_SECRET = 'sync-test-secret'
process.env.NODE_ENV = 'test'

const { createApp } = require('../src/app')
const { initSync, closeSync } = require('../src/sync')
const db = require('../src/db')

let server
let port
let base
const sockets = []

test.before(async () => {
  const app = createApp()
  server = http.createServer(app)
  initSync(server)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  port = server.address().port
  base = `http://127.0.0.1:${port}`
})

test.after(() => {
  sockets.forEach(ws => { try { ws.close() } catch (e) {} })
  closeSync()
  server.close()
  if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE)
})

async function api (p, { method = 'GET', body, token, clientId } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (clientId) headers['X-Client-Id'] = clientId
  const res = await fetch(base + p, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await res.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch (e) { json = { _raw: text } }
  return { status: res.status, body: json }
}

async function register (username) {
  const r = await api('/api/auth/register', { method: 'POST', body: { username, password: 'abc12345', nickname: username } })
  assert.equal(r.status, 201)
  return r.body.token
}

/** 打开 WebSocket 并缓存所有消息，便于断言 hello 与 sync 事件 */
function openSocket (token, clientId) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${encodeURIComponent(token)}&clientId=${encodeURIComponent(clientId || '')}`)
    const messages = []
    ws.on('message', raw => {
      try { messages.push(JSON.parse(raw.toString())) } catch (e) {}
    })
    ws.on('open', () => {
      sockets.push(ws)
      resolve({ ws, messages })
    })
    ws.on('error', reject)
  })
}

async function waitFor (messages, predicate, timeout = 2500) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    const found = messages.find(predicate)
    if (found) return found
    await new Promise(r => setTimeout(r, 20))
  }
  throw new Error('等待 WebSocket 消息超时：' + JSON.stringify(messages))
}

test('TC31 实时同步：A 端新建笔记实时推送到同账号 B 端，修订号递增', async () => {
  const token = await register('synca')
  const a = await openSocket(token, 'client-A')
  const b = await openSocket(token, 'client-B')
  const helloA = await waitFor(a.messages, m => m.type === 'hello')
  const helloB = await waitFor(b.messages, m => m.type === 'hello')
  assert.equal(helloA.revision, helloB.revision)

  const created = await api('/api/notes', { method: 'POST', token, clientId: 'client-A', body: { title: '同步测试笔记', content: '来自 A 端' } })
  assert.equal(created.status, 201)
  const evA = await waitFor(a.messages, m => m.type === 'sync' && m.action === 'create')
  const evB = await waitFor(b.messages, m => m.type === 'sync' && m.action === 'create')
  assert.equal(evA.note.title, '同步测试笔记')
  assert.equal(evB.note.title, '同步测试笔记')
  assert.equal(evB.entity, 'notes')
  assert.equal(evB.clientId, 'client-A')
  assert.equal(evB.note.version, 1)
  assert.equal(evB.revision, helloA.revision + 1)
})

test('TC32 数据隔离：其它账号的 WebSocket 连接收不到本账号的同步事件', async () => {
  const tokenA = await register('syncd')
  const tokenB = await register('synce')
  const a = await openSocket(tokenA, 'client-A')
  const other = await openSocket(tokenB, 'client-other')
  await waitFor(a.messages, m => m.type === 'hello')
  await waitFor(other.messages, m => m.type === 'hello')

  await api('/api/notes', { method: 'POST', token: tokenA, body: { title: '仅 syncd 可见', content: '' } })
  await waitFor(a.messages, m => m.type === 'sync' && m.entity === 'notes')
  await new Promise(r => setTimeout(r, 250))
  const leaked = other.messages.filter(m => m.type === 'sync')
  assert.equal(leaked.length, 0)
})

test('TC33 并发合并：两端同时修改不同字段，服务端按基线自动合并', async () => {
  const token = await register('syncm')
  const created = await api('/api/notes', { method: 'POST', token, body: { title: '原标题', content: '原正文' } })
  const note = created.body.note
  const baseSnapshot = { title: '原标题', content: '原正文', categoryId: null, pinned: false }

  const r1 = await api(`/api/notes/${note.id}`, { method: 'PUT', token, body: { title: 'A 端修改标题', baseVersion: 1, base: baseSnapshot } })
  assert.equal(r1.status, 200)
  assert.equal(r1.body.note.version, 2)
  assert.equal(r1.body.note.title, 'A 端修改标题')

  // B 端仍基于 version=1 与旧基线提交：只改了正文，标题保持旧值
  const r2 = await api(`/api/notes/${note.id}`, {
    method: 'PUT',
    token,
    body: { title: '原标题', content: 'B 端修改正文', categoryId: null, pinned: false, baseVersion: 1, base: baseSnapshot }
  })
  assert.equal(r2.status, 200)
  assert.equal(r2.body.merged, true)
  assert.equal(r2.body.note.version, 3)
  assert.equal(r2.body.note.title, 'A 端修改标题')
  assert.equal(r2.body.note.content, 'B 端修改正文')
})

test('TC34 并发冲突：两端修改同一字段返回 409 NOTE_CONFLICT，携带服务端版本；确认覆盖后成功', async () => {
  const token = await register('syncc')
  const created = await api('/api/notes', { method: 'POST', token, body: { title: '原标题', content: '正文' } })
  const note = created.body.note
  const baseSnapshot = { title: '原标题', content: '正文' }

  const r1 = await api(`/api/notes/${note.id}`, { method: 'PUT', token, body: { title: 'A 端标题', baseVersion: 1, base: baseSnapshot } })
  assert.equal(r1.status, 200)

  const conflict = await api(`/api/notes/${note.id}`, { method: 'PUT', token, body: { title: 'B 端标题', baseVersion: 1, base: baseSnapshot } })
  assert.equal(conflict.status, 409)
  assert.equal(conflict.body.code, 'NOTE_CONFLICT')
  assert.deepEqual(conflict.body.conflictFields, ['title'])
  assert.equal(conflict.body.serverNote.title, 'A 端标题')
  assert.equal(conflict.body.serverVersion, 2)

  // 用户确认“覆盖保存”：不带 baseVersion，按最后写入生效
  const forced = await api(`/api/notes/${note.id}`, { method: 'PUT', token, body: { title: 'B 端标题' } })
  assert.equal(forced.status, 200)
  assert.equal(forced.body.note.title, 'B 端标题')
  assert.equal(forced.body.note.version, 3)
})

test('TC35 同步事件覆盖：修改/置顶/删除/恢复/彻底删除均广播对应 action', async () => {
  const token = await register('syncacts')
  const s = await openSocket(token, 'client-A')
  await waitFor(s.messages, m => m.type === 'hello')
  const created = await api('/api/notes', { method: 'POST', token, clientId: 'client-A', body: { title: '动作覆盖', content: '' } })
  const id = created.body.note.id
  await api(`/api/notes/${id}`, { method: 'PUT', token, body: { content: '改正文' } })
  await api(`/api/notes/${id}/pin`, { method: 'PATCH', token, body: { pinned: true } })
  await api(`/api/notes/${id}`, { method: 'DELETE', token })
  await api(`/api/notes/${id}/restore`, { method: 'POST', token })
  await api(`/api/notes/${id}`, { method: 'DELETE', token })
  await api(`/api/notes/${id}?hard=1`, { method: 'DELETE', token })

  await waitFor(s.messages, m => m.type === 'sync' && m.action === 'purge')
  const actions = s.messages.filter(m => m.type === 'sync').map(m => m.action)
  assert.deepEqual(actions, ['create', 'update', 'pin', 'delete', 'restore', 'delete', 'purge'])
  const revisions = s.messages.filter(m => m.type === 'sync').map(m => m.revision)
  for (let i = 1; i < revisions.length; i++) assert.ok(revisions[i] > revisions[i - 1])
})

test('TC36 WebSocket 鉴权：伪造令牌握手被拒绝（401）', async () => {
  await new Promise(resolve => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?token=bad-token`)
    let done = false
    ws.on('unexpected-response', (req, res) => {
      if (done) return
      done = true
      assert.equal(res.statusCode, 401)
      resolve()
    })
    ws.on('open', () => { if (!done) { done = true; throw new Error('伪造令牌不应握手成功') } })
    ws.on('error', () => { if (!done) { done = true; resolve() } })
  })
})
