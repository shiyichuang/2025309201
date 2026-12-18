const express = require('express')
const db = require('../db')
const auth = require('../auth')
const v = require('../validate')
const sync = require('../sync')

const router = express.Router()

// 本路由下所有接口都必须登录，身份来自 JWT，不接受任何客户端传入的 userId
router.use(auth.requireAuth)

const SORTS = ['updated', 'created', 'title']

function withCategory (note, categories) {
  const c = categories.find(item => item.id === note.categoryId)
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    categoryId: note.categoryId,
    categoryName: c ? c.name : '未分类',
    categoryColor: c ? c.color : '#C4C7D0',
    pinned: note.pinned,
    version: note.version || 1,
    deleted: note.deleted,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    deletedAt: note.deletedAt || null
  }
}

function clientId (req) {
  return String(req.get('x-client-id') || (req.body && req.body.clientId) || '')
}

function emit (req, action, note, extra) {
  return sync.notify(req.user.id, Object.assign({
    entity: 'notes',
    action,
    noteId: note ? note.id : (extra && extra.noteId) || null,
    note: note ? withCategory(note, db.db().categories) : null,
    clientId: clientId(req)
  }, extra || {}))
}

function findOwned (id, uid) {
  const note = db.db().notes.find(n => n.id === Number(id))
  if (!note) return { status: 404, message: '笔记不存在或已被删除' }
  if (note.ownerId !== uid) return { status: 403, message: '无权访问该笔记' }
  return { note }
}

/** 列表：支持关键字、分类、排序、分页，置顶笔记始终排在最前 */
router.get('/', (req, res) => {
  const data = db.db()
  const uid = req.user.id
  const keyword = ((req.query.keyword || '') + '').trim().toLowerCase()
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null
  const sort = SORTS.includes(req.query.sort) ? req.query.sort : 'updated'
  const page = Math.max(1, Number(req.query.page) || 1)
  const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize) || 20))

  let list = data.notes.filter(n => n.ownerId === uid && !n.deleted)
  if (keyword) {
    list = list.filter(n =>
      n.title.toLowerCase().includes(keyword) || n.content.toLowerCase().includes(keyword)
    )
  }
  if (categoryId) {
    list = list.filter(n => n.categoryId === categoryId)
  }

  list = list.slice().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    if (sort === 'title') return a.title.localeCompare(b.title, 'zh-CN')
    if (sort === 'created') return new Date(b.createdAt) - new Date(a.createdAt)
    return new Date(b.updatedAt) - new Date(a.updatedAt)
  })

  const total = list.length
  const start = (page - 1) * pageSize
  const paged = list.slice(start, start + pageSize).map(n => withCategory(n, data.categories))
  res.json({ list: paged, total, page, pageSize, hasMore: start + pageSize < total })
})

/** 回收站：只返回本人已软删除的笔记 */
router.get('/trash', (req, res) => {
  const data = db.db()
  const list = data.notes
    .filter(n => n.ownerId === req.user.id && n.deleted)
    .sort((a, b) => new Date(b.deletedAt) - new Date(a.deletedAt))
    .map(n => withCategory(n, data.categories))
  res.json({ list, total: list.length })
})

router.get('/:id', (req, res) => {
  const found = findOwned(req.params.id, req.user.id)
  if (!found.note) return res.status(found.status).json({ code: found.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: found.message })
  res.json({ note: withCategory(found.note, db.db().categories) })
})

router.post('/', (req, res) => {
  const check = v.validateNote(req.body || {})
  if (!check.ok) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '请检查笔记内容', fields: check.fields })
  }
  const data = db.db()
  if (check.value.categoryId) {
    const owned = data.categories.find(c => c.id === check.value.categoryId && c.ownerId === req.user.id)
    if (!owned) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: '分类不存在', fields: { categoryId: '分类不存在' } })
    }
  }
  const now = new Date().toISOString()
  const note = {
    id: db.nextId('note'),
    ownerId: req.user.id,
    title: check.value.title,
    content: check.value.content,
    categoryId: check.value.categoryId,
    pinned: check.value.pinned,
    version: 1,
    deleted: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null
  }
  data.notes.push(note)
  db.save()
  emit(req, 'create', note)
  res.status(201).json({ note: withCategory(note, data.categories) })
})

router.put('/:id', (req, res) => {
  const found = findOwned(req.params.id, req.user.id)
  if (!found.note) return res.status(found.status).json({ code: found.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: found.message })
  if (found.note.deleted) return res.status(409).json({ code: 'NOTE_IN_TRASH', message: '回收站中的笔记需先恢复再编辑' })
  const body = req.body || {}
  // PUT 采用"部分更新"语义：只覆盖请求中出现的字段，未传字段保持原值
  const check = v.validateNote(body, { partial: true })
  if (!check.ok) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '请检查笔记内容', fields: check.fields })
  }
  const data = db.db()
  if (check.value.categoryId) {
    const owned = data.categories.find(c => c.id === check.value.categoryId && c.ownerId === req.user.id)
    if (!owned) {
      return res.status(400).json({ code: 'VALIDATION_FAILED', message: '分类不存在', fields: { categoryId: '分类不存在' } })
    }
  }

  const note = found.note
  note.version = note.version || 1
  const clientVersion = body.baseVersion === undefined ? null : Number(body.baseVersion)
  let merged = false

  /** 多端并发：按字段做三方合并（本地修改 / 服务端修改 / 共同基线） */
  if (clientVersion !== null && clientVersion !== note.version) {
    const base = body.base
    const fields = ['title', 'content', 'categoryId', 'pinned']
    if (base && typeof base === 'object') {
      const applied = {}
      const conflictFields = []
      fields.forEach(field => {
        if (!(field in check.value)) return
        if (!(field in base)) { conflictFields.push(field); return }
        const localVal = check.value[field]
        const baseVal = base[field]
        const serverVal = note[field]
        const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)
        const localChanged = !eq(localVal, baseVal)
        const serverChanged = !eq(serverVal, baseVal)
        if (localChanged && !serverChanged) applied[field] = localVal
        else if (!localChanged && serverChanged) applied[field] = serverVal
        else if (localChanged && serverChanged && eq(localVal, serverVal)) applied[field] = localVal
        else if (localChanged && serverChanged) conflictFields.push(field)
        else applied[field] = serverVal
      })
      if (!conflictFields.length) {
        Object.keys(applied).forEach(k => { note[k] = applied[k] })
        note.version += 1
        note.updatedAt = new Date().toISOString()
        db.save()
        emit(req, 'merge', note, { mergedFields: Object.keys(applied) })
        return res.json({ note: withCategory(note, data.categories), merged: true, mergedFields: Object.keys(applied) })
      }
      const labels = { title: '标题', content: '正文', categoryId: '分类', pinned: '置顶状态' }
      return res.status(409).json({
        code: 'NOTE_CONFLICT',
        message: '这条笔记已在其他端修改了相同内容：' + conflictFields.map(f => labels[f] || f).join('、'),
        conflictFields,
        fields: { title: '其他端已修改标题' },
        serverNote: withCategory(note, data.categories),
        serverVersion: note.version
      })
    }
    return res.status(409).json({
      code: 'NOTE_CONFLICT',
      message: '这条笔记已在其他端更新，请先载入最新版本再保存',
      conflictFields: ['version'],
      serverNote: withCategory(note, data.categories),
      serverVersion: note.version
    })
  }

  Object.keys(check.value).forEach(k => { note[k] = check.value[k] })
  note.version += 1
  note.updatedAt = new Date().toISOString()
  delete note.baseVersion
  delete note.base
  db.save()
  emit(req, merged ? 'merge' : 'update', note)
  res.json({ note: withCategory(note, data.categories), merged })
})

/** 置顶开关：只改 pinned，用于列表页"长按置顶"这类轻量操作 */
router.patch('/:id/pin', (req, res) => {
  const found = findOwned(req.params.id, req.user.id)
  if (!found.note) return res.status(found.status).json({ code: found.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: found.message })
  if (typeof (req.body || {}).pinned !== 'boolean') {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: 'pinned 必须为布尔值' })
  }
  found.note.pinned = req.body.pinned
  found.note.version = (found.note.version || 1) + 1
  found.note.updatedAt = new Date().toISOString()
  db.save()
  emit(req, 'pin', found.note)
  res.json({ note: withCategory(found.note, db.db().categories) })
})

/** 删除：默认软删除（进回收站）；?hard=1 才物理删除，且必须已在回收站 */
router.delete('/:id', (req, res) => {
  const found = findOwned(req.params.id, req.user.id)
  if (!found.note) return res.status(found.status).json({ code: found.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: found.message })
  const data = db.db()
  if (req.query.hard === '1') {
    if (!found.note.deleted) {
      return res.status(409).json({ code: 'NEED_SOFT_DELETE', message: '请先删除到回收站再彻底删除' })
    }
    const purgedId = found.note.id
    data.notes = data.notes.filter(n => n.id !== purgedId)
    db.save()
    sync.notify(req.user.id, { entity: 'notes', action: 'purge', noteId: purgedId, note: null, clientId: clientId(req) })
    return res.json({ ok: true, purged: true })
  }
  if (found.note.deleted) {
    return res.status(409).json({ code: 'ALREADY_DELETED', message: '该笔记已在回收站' })
  }
  found.note.deleted = true
  found.note.deletedAt = new Date().toISOString()
  found.note.updatedAt = found.note.deletedAt
  found.note.version = (found.note.version || 1) + 1
  db.save()
  emit(req, 'delete', found.note)
  res.json({ ok: true, note: withCategory(found.note, db.db().categories) })
})

router.post('/:id/restore', (req, res) => {
  const found = findOwned(req.params.id, req.user.id)
  if (!found.note) return res.status(found.status).json({ code: found.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: found.message })
  if (!found.note.deleted) return res.status(409).json({ code: 'NOT_DELETED', message: '该笔记不在回收站' })
  found.note.deleted = false
  found.note.deletedAt = null
  found.note.version = (found.note.version || 1) + 1
  found.note.updatedAt = new Date().toISOString()
  db.save()
  emit(req, 'restore', found.note)
  res.json({ ok: true, note: withCategory(found.note, db.db().categories) })
})

module.exports = router
