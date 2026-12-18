/**
 * 接口自动化测试（Node.js 内置 test runner，无第三方测试框架）
 * 运行：npm test        —— 等价于 node --test tests/
 *
 * 每条用例的编号 TCxx 与项目报告 D1/D2 的用例表一致，
 * 控制台输出的 ok/not ok 即为验收日志（报告 D2 引用）。
 */
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const os = require('os')
const path = require('path')

// 测试使用独立数据文件，避免污染演示数据
const DB_FILE = path.join(os.tmpdir(), `picknote-test-${Date.now()}.json`)
process.env.PICKNOTE_DB = DB_FILE
process.env.PICKNOTE_SECRET = 'test-secret'
process.env.NODE_ENV = 'test'

const { createApp } = require('../src/app')

let server
let port

test.before(async () => {
  const app = createApp()
  await new Promise(resolve => {
    server = app.listen(0, '127.0.0.1', resolve)
  })
  port = server.address().port
})

test.after(() => {
  server.close()
  if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE)
})

let token = ''      // alice
let bobToken = ''
let noteId = 0
let studyCategoryId = 0
const ctx = {}

function url (p) {
  return `http://127.0.0.1:${port}${p}`
}

async function api (p, { method = 'GET', body, token: tk, raw } = {}) {
  const headers = {}
  if (tk) headers.Authorization = `Bearer ${tk}`
  if (body !== undefined || raw !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(url(p), {
    method,
    headers,
    body: raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined)
  })
  const text = await res.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch (e) { json = { _raw: text } }
  return { status: res.status, body: json }
}

test('TC01 注册成功返回令牌且不泄露密码', async () => {
  const r = await api('/api/auth/register', { method: 'POST', body: { username: 'alice', password: 'alice2026', nickname: '爱丽丝' } })
  assert.equal(r.status, 201)
  assert.ok(r.body.token)
  assert.equal(r.body.user.username, 'alice')
  assert.equal(r.body.user.passwordHash, undefined)
  token = r.body.token
})

test('TC02 注册边界：用户名 3 位应被判为非法', async () => {
  const r = await api('/api/auth/register', { method: 'POST', body: { username: 'a12', password: 'abc123' } })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'VALIDATION_FAILED')
  assert.ok(r.body.fields.username)
})

test('TC03 注册边界：用户名 16 位合法、17 位非法', async () => {
  const ok = await api('/api/auth/register', { method: 'POST', body: { username: 'a123456789012345', password: 'abc123' } })
  assert.equal(ok.status, 201)
  const bad = await api('/api/auth/register', { method: 'POST', body: { username: 'a1234567890123456', password: 'abc123' } })
  assert.equal(bad.status, 400)
})

test('TC04 异常：密码不含数字被拒绝', async () => {
  const r = await api('/api/auth/register', { method: 'POST', body: { username: 'bobby', password: 'abcdef' } })
  assert.equal(r.status, 400)
  assert.ok(r.body.fields.password)
})

test('TC05 异常：用户名重复返回 409', async () => {
  const r = await api('/api/auth/register', { method: 'POST', body: { username: 'alice', password: 'abc123' } })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'USERNAME_TAKEN')
})

test('TC06 异常：密码错误返回 401 且提示不含账号是否存在', async () => {
  const r = await api('/api/auth/login', { method: 'POST', body: { username: 'alice', password: 'wrong123' } })
  assert.equal(r.status, 401)
  assert.equal(r.body.code, 'INVALID_CREDENTIALS')
  const r2 = await api('/api/auth/login', { method: 'POST', body: { username: 'notexist', password: 'wrong123' } })
  assert.equal(r2.status, 401)
  assert.equal(r2.body.message, r.body.message)
})

test('TC07 正常：登录成功并可用令牌读取个人资料', async () => {
  const r = await api('/api/auth/login', { method: 'POST', body: { username: 'alice', password: 'alice2026' } })
  assert.equal(r.status, 200)
  token = r.body.token
  const me = await api('/api/auth/me', { token })
  assert.equal(me.status, 200)
  assert.equal(me.body.user.username, 'alice')
})

test('TC08 异常：未携带令牌访问受保护接口返回 401', async () => {
  const r = await api('/api/notes')
  assert.equal(r.status, 401)
  assert.equal(r.body.code, 'UNAUTHORIZED')
})

test('TC09 异常：伪造令牌返回 401', async () => {
  const r = await api('/api/notes', { token: 'aaa.bbb.ccc' })
  assert.equal(r.status, 401)
})

test('TC10 异常：标题为空 / 全空格不能入库', async () => {
  const a = await api('/api/notes', { method: 'POST', body: { title: '', content: 'x' }, token })
  assert.equal(a.status, 400)
  const b = await api('/api/notes', { method: 'POST', body: { title: '    ', content: 'x' }, token })
  assert.equal(b.status, 400)
  assert.ok(b.body.fields.title)
})

test('TC11 边界：标题 40 字通过、41 字被拒绝', async () => {
  const ok = await api('/api/notes', { method: 'POST', body: { title: '标'.repeat(40), content: '边界40' }, token })
  assert.equal(ok.status, 201)
  const bad = await api('/api/notes', { method: 'POST', body: { title: '标'.repeat(41) }, token })
  assert.equal(bad.status, 400)
})

test('TC12 边界：正文 2000 字通过、2001 字被拒绝', async () => {
  const ok = await api('/api/notes', { method: 'POST', body: { title: '正文2000', content: '字'.repeat(2000) }, token })
  assert.equal(ok.status, 201)
  const bad = await api('/api/notes', { method: 'POST', body: { title: '正文2001', content: '字'.repeat(2001) }, token })
  assert.equal(bad.status, 400)
  assert.ok(bad.body.fields.content)
})

test('TC13 正常：新建笔记写入成功并返回分类信息', async () => {
  const cats = await api('/api/categories', { token })
  assert.equal(cats.status, 200)
  assert.equal(cats.body.list.length, 3, '注册时应预置 3 个分类')
  studyCategoryId = cats.body.list[0].id
  ctx.studyCategoryId = studyCategoryId

  const r = await api('/api/notes', {
    method: 'POST',
    body: { title: '测试笔记A', content: '接口自动化创建', categoryId: studyCategoryId },
    token
  })
  assert.equal(r.status, 201)
  assert.equal(r.body.note.title, '测试笔记A')
  assert.equal(r.body.note.categoryName, '学习')
  noteId = r.body.note.id
})

test('TC14 正常：列表返回本人笔记并可读取单条详情', async () => {
  const list = await api('/api/notes', { token })
  assert.equal(list.status, 200)
  assert.ok(list.body.total >= 1)
  const detail = await api(`/api/notes/${noteId}`, { token })
  assert.equal(detail.status, 200)
  assert.equal(detail.body.note.id, noteId)
})

test('TC15 权限：用户 B 读取 / 修改 / 删除用户 A 的笔记均被拒绝', async () => {
  const reg = await api('/api/auth/register', { method: 'POST', body: { username: 'bobcat', password: 'bob12345' } })
  assert.equal(reg.status, 201)
  bobToken = reg.body.token
  ctx.bobToken = bobToken

  const read = await api(`/api/notes/${noteId}`, { token: bobToken })
  assert.equal(read.status, 403)
  const update = await api(`/api/notes/${noteId}`, { method: 'PUT', body: { title: '越权改名' }, token: bobToken })
  assert.equal(update.status, 403)
  const del = await api(`/api/notes/${noteId}`, { method: 'DELETE', token: bobToken })
  assert.equal(del.status, 403)
})

test('TC16 权限：用户 B 的列表看不到用户 A 的笔记', async () => {
  const list = await api('/api/notes', { token: bobToken })
  assert.equal(list.status, 200)
  assert.equal(list.body.total, 0)
})

test('TC17 异常：使用他人分类 ID 创建笔记被拒绝', async () => {
  const r = await api('/api/notes', { method: 'POST', body: { title: '蹭分类', categoryId: studyCategoryId }, token: bobToken })
  assert.equal(r.status, 400)
  assert.ok(r.body.fields.categoryId)
})

test('TC18 正常：修改笔记后 updatedAt 变化且内容生效', async () => {
  const before = await api(`/api/notes/${noteId}`, { token })
  await new Promise(r => setTimeout(r, 5))
  const r = await api(`/api/notes/${noteId}`, { method: 'PUT', body: { title: '测试笔记A（已改）', content: '第二次修改' }, token })
  assert.equal(r.status, 200)
  assert.equal(r.body.note.title, '测试笔记A（已改）')
  assert.notEqual(r.body.note.updatedAt, before.body.note.updatedAt)
})

test('TC19 正常：置顶后列表首条为置顶笔记', async () => {
  const pin = await api(`/api/notes/${noteId}/pin`, { method: 'PATCH', body: { pinned: true }, token })
  assert.equal(pin.status, 200, JSON.stringify(pin.body))
  const list = await api('/api/notes', { token })
  assert.equal(list.body.list[0].id, noteId)
  assert.equal(list.body.list[0].pinned, true)
})

test('TC20 正常：关键字搜索命中标题与正文', async () => {
  await api('/api/notes', { method: 'POST', body: { title: '搜索目标词：玉兰花', content: '正文里也有玉兰花' }, token })
  const a = await api('/api/notes?keyword=' + encodeURIComponent('玉兰'), { token })
  assert.ok(a.body.total >= 1)
  const b = await api('/api/notes?keyword=' + encodeURIComponent('不存在的词xyz'), { token })
  assert.equal(b.body.total, 0)
  assert.deepEqual(b.body.list, [])
})

test('TC21 正常：按分类筛选只返回该分类笔记', async () => {
  const r = await api(`/api/notes?categoryId=${studyCategoryId}&pageSize=50`, { token })
  assert.equal(r.status, 200)
  assert.ok(r.body.list.every(n => n.categoryId === studyCategoryId))
})

test('TC22 边界：分页 pageSize=2 时返回 2 条且 hasMore 正确', async () => {
  for (let i = 0; i < 3; i++) {
    await api('/api/notes', { method: 'POST', body: { title: `分页测试${i}` }, token })
  }
  const p1 = await api('/api/notes?page=1&pageSize=2&sort=created', { token })
  assert.equal(p1.body.list.length, 2)
  assert.equal(p1.body.hasMore, true)
  const p2 = await api('/api/notes?page=2&pageSize=2&sort=created', { token })
  assert.equal(p2.body.list.length, 2)
  const pageOneIds = p1.body.list.map(note => note.id)
  const pageTwoIds = p2.body.list.map(note => note.id)
  assert.ok(pageTwoIds.every(id => !pageOneIds.includes(id)))
})

test('TC23 异常：创建重复分类名返回 409', async () => {
  const r = await api('/api/categories', { method: 'POST', body: { name: '学习' }, token })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'CATEGORY_DUPLICATED')
})

test('TC24 异常：分类下有普通或回收站笔记时不允许删除', async () => {
  const r = await api(`/api/categories/${studyCategoryId}`, { method: 'DELETE', token })
  assert.equal(r.status, 409, JSON.stringify(r.body))
  assert.equal(r.body.code, 'CATEGORY_IN_USE')

  const created = await api('/api/categories', { method: 'POST', body: { name: '回收测试' }, token })
  const note = await api('/api/notes', {
    method: 'POST',
    body: { title: '回收站分类保护', categoryId: created.body.category.id },
    token
  })
  await api(`/api/notes/${note.body.note.id}`, { method: 'DELETE', token })

  const trashOnly = await api(`/api/categories/${created.body.category.id}`, { method: 'DELETE', token })
  assert.equal(trashOnly.status, 409, JSON.stringify(trashOnly.body))
  assert.equal(trashOnly.body.code, 'CATEGORY_IN_USE')
})

test('TC25 正常：软删除进入回收站并可恢复', async () => {
  const del = await api(`/api/notes/${noteId}`, { method: 'DELETE', token })
  assert.equal(del.status, 200)
  const list = await api('/api/notes?pageSize=50', { token })
  assert.ok(!list.body.list.some(n => n.id === noteId))
  const trash = await api('/api/notes/trash', { token })
  assert.ok(trash.body.list.some(n => n.id === noteId))
  const back = await api(`/api/notes/${noteId}/restore`, { method: 'POST', token })
  assert.equal(back.status, 200)
})

test('TC26 异常：回收站中的笔记不可直接编辑', async () => {
  await api(`/api/notes/${noteId}`, { method: 'DELETE', token })
  const r = await api(`/api/notes/${noteId}`, { method: 'PUT', body: { title: '改回收站里的' }, token })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'NOTE_IN_TRASH')
})

test('TC27 异常：未先软删除就彻底删除返回 409；软删除后可彻底删除', async () => {
  const r = await api('/api/notes?pageSize=1', { token })
  const id = r.body.list[0].id
  const bad = await api(`/api/notes/${id}?hard=1`, { method: 'DELETE', token })
  assert.equal(bad.status, 409)
  await api(`/api/notes/${id}`, { method: 'DELETE', token })
  const ok = await api(`/api/notes/${id}?hard=1`, { method: 'DELETE', token })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.purged, true)
})

test('TC28 正常：统计接口数字与数据一致', async () => {
  const list = await api('/api/notes?pageSize=50', { token })
  const trash = await api('/api/notes/trash', { token })
  const stats = await api('/api/stats', { token })
  assert.equal(stats.status, 200)
  assert.equal(stats.body.total, list.body.total)
  assert.equal(stats.body.trash, trash.body.total)
  assert.equal(stats.body.trend.length, 7)
  const sum = stats.body.byCategory.reduce((s, c) => s + c.count, 0)
  assert.ok(sum <= stats.body.total)
})

test('TC29 异常：非法 JSON 请求体返回 400 而非 500', async () => {
  const r = await api('/api/notes', { method: 'POST', raw: '{"title": ', token })
  assert.equal(r.status, 400)
  assert.equal(r.body.code, 'INVALID_JSON')
})

test('TC30 异常：令牌被篡改后访问返回 401（签名校验生效）', async () => {
  const tampered = token.slice(0, -2) + 'xx'
  const r = await api('/api/notes', { token: tampered })
  assert.equal(r.status, 401)
})
