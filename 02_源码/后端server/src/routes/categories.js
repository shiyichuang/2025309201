const express = require('express')
const db = require('../db')
const auth = require('../auth')
const sync = require('../sync')

const router = express.Router()

router.use(auth.requireAuth)

function clientId (req) {
  return String(req.get('x-client-id') || (req.body && req.body.clientId) || '')
}

function ownedCategory (id, uid) {
  return db.db().categories.find(c => c.id === Number(id) && c.ownerId === uid)
}

router.get('/', (req, res) => {
  const data = db.db()
  const list = data.categories
    .filter(c => c.ownerId === req.user.id)
    .map(c => ({
      id: c.id,
      name: c.name,
      color: c.color,
      count: data.notes.filter(n => n.ownerId === req.user.id && !n.deleted && n.categoryId === c.id).length
    }))
    .sort((a, b) => a.id - b.id)
  res.json({ list })
})

router.post('/', (req, res) => {
  const v = require('../validate')
  const check = v.validateCategory(req.body || {})
  if (!check.ok) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '请检查分类信息', fields: check.fields })
  }
  const data = db.db()
  const dup = data.categories.find(c => c.ownerId === req.user.id && c.name === check.value.name)
  if (dup) {
    return res.status(409).json({ code: 'CATEGORY_DUPLICATED', message: '已存在同名分类', fields: { name: '已存在同名分类' } })
  }
  const category = {
    id: db.nextId('category'),
    ownerId: req.user.id,
    name: check.value.name,
    color: check.value.color,
    createdAt: new Date().toISOString()
  }
  data.categories.push(category)
  db.save()
  sync.notify(req.user.id, { entity: 'categories', action: 'create', categoryId: category.id, clientId: clientId(req) })
  res.status(201).json({ category: { id: category.id, name: category.name, color: category.color, count: 0 } })
})

router.put('/:id', (req, res) => {
  const category = ownedCategory(req.params.id, req.user.id)
  if (!category) return res.status(404).json({ code: 'NOT_FOUND', message: '分类不存在' })
  const v = require('../validate')
  const check = v.validateCategory(req.body || {})
  if (!check.ok) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '请检查分类信息', fields: check.fields })
  }
  const dup = db.db().categories.find(c => c.ownerId === req.user.id && c.id !== category.id && c.name === check.value.name)
  if (dup) return res.status(409).json({ code: 'CATEGORY_DUPLICATED', message: '已存在同名分类', fields: { name: '已存在同名分类' } })
  category.name = check.value.name
  category.color = check.value.color
  db.save()
  sync.notify(req.user.id, { entity: 'categories', action: 'update', categoryId: category.id, clientId: clientId(req) })
  res.json({ category: { id: category.id, name: category.name, color: category.color } })
})

/** 删除分类：仍有笔记引用时拒绝，避免产生"孤儿笔记" */
router.delete('/:id', (req, res) => {
  const data = db.db()
  const category = ownedCategory(req.params.id, req.user.id)
  if (!category) return res.status(404).json({ code: 'NOT_FOUND', message: '分类不存在' })
  const used = data.notes.filter(n => n.ownerId === req.user.id && n.categoryId === category.id).length
  if (used > 0) {
    return res.status(409).json({ code: 'CATEGORY_IN_USE', message: `该分类下还有 ${used} 条笔记，请先移动或删除` })
  }
  data.categories = data.categories.filter(c => c.id !== category.id)
  db.save()
  sync.notify(req.user.id, { entity: 'categories', action: 'delete', categoryId: category.id, clientId: clientId(req) })
  res.json({ ok: true })
})

module.exports = router
