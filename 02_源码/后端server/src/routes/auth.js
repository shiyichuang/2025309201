const express = require('express')
const bcrypt = require('bcryptjs')
const db = require('../db')
const auth = require('../auth')
const v = require('../validate')
const sync = require('../sync')

const router = express.Router()

function publicUser (user) {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    role: user.role,
    createdAt: user.createdAt
  }
}

const DEFAULT_CATEGORIES = [
  { name: '学习', color: '#5B8FF9' },
  { name: '生活', color: '#61DDAA' },
  { name: '工作', color: '#F6BD16' }
]

/** 注册：密码只存 bcrypt 哈希，响应中不回传任何密码字段 */
router.post('/register', (req, res) => {
  const check = v.validateRegister(req.body || {})
  if (!check.ok) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '请检查填写内容', fields: check.fields })
  }
  const { username, password, nickname } = check.value
  const data = db.db()
  const exists = data.users.find(u => u.username.toLowerCase() === username.toLowerCase())
  if (exists) {
    return res.status(409).json({ code: 'USERNAME_TAKEN', message: '该用户名已被注册', fields: { username: '该用户名已被注册' } })
  }

  const now = new Date().toISOString()
  const user = {
    id: db.nextId('user'),
    username,
    passwordHash: bcrypt.hashSync(password, 10),
    nickname: nickname || username,
    role: 'user',
    createdAt: now
  }
  data.users.push(user)

  // 新用户预置 3 个分类，保证首次进入列表页不是"无处可放"
  DEFAULT_CATEGORIES.forEach(item => {
    data.categories.push({
      id: db.nextId('category'),
      ownerId: user.id,
      name: item.name,
      color: item.color,
      createdAt: now
    })
  })

  db.save()
  res.status(201).json({ token: auth.sign(user), user: publicUser(user) })
})

/** 登录：用户名不存在与密码错误返回同一提示，避免泄露账号是否存在 */
router.post('/login', (req, res) => {
  const check = v.validateLogin(req.body || {})
  if (!check.ok) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '请检查填写内容', fields: check.fields })
  }
  const { username, password } = check.value
  const data = db.db()
  const user = data.users.find(u => u.username.toLowerCase() === username.toLowerCase())
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ code: 'INVALID_CREDENTIALS', message: '用户名或密码错误' })
  }
  res.json({ token: auth.sign(user), user: publicUser(user) })
})

router.get('/me', auth.requireAuth, (req, res) => {
  const user = db.db().users.find(u => u.id === req.user.id)
  if (!user) return res.status(401).json({ code: 'UNAUTHORIZED', message: '账号不存在，请重新登录' })
  res.json({ user: publicUser(user) })
})

router.put('/me', auth.requireAuth, (req, res) => {
  const nickname = ((req.body || {}).nickname || '').toString().trim()
  if (!nickname) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '昵称不能为空', fields: { nickname: '昵称不能为空' } })
  }
  if (v.strLen(nickname) > 12) {
    return res.status(400).json({ code: 'VALIDATION_FAILED', message: '昵称最多 12 个字符', fields: { nickname: '昵称最多 12 个字符' } })
  }
  const user = db.db().users.find(u => u.id === req.user.id)
  user.nickname = nickname
  db.save()
  sync.notify(user.id, { entity: 'profile', action: 'update', clientId: String(req.get('x-client-id') || '') })
  res.json({ user: publicUser(user) })
})

module.exports = router
