const express = require('express')
const db = require('../db')
const auth = require('../auth')

const router = express.Router()
router.use(auth.requireAuth)

function dayKey (d) {
  const t = new Date(d)
  const m = `${t.getMonth() + 1}`.padStart(2, '0')
  const day = `${t.getDate()}`.padStart(2, '0')
  return `${m}-${day}`
}

/** 统计：全部基于当前登录用户自己的数据计算，天然隔离他人数据 */
router.get('/', (req, res) => {
  const data = db.db()
  const uid = req.user.id
  const mine = data.notes.filter(n => n.ownerId === uid)
  const alive = mine.filter(n => !n.deleted)
  const now = Date.now()
  const weekAgo = now - 7 * 24 * 3600 * 1000

  const byCategory = data.categories
    .filter(c => c.ownerId === uid)
    .map(c => ({
      id: c.id,
      name: c.name,
      color: c.color,
      count: alive.filter(n => n.categoryId === c.id).length
    }))
    .sort((a, b) => b.count - a.count)

  const weekNew = alive.filter(n => new Date(n.createdAt).getTime() >= weekAgo).length

  // 近 7 天新增趋势（含 0）
  const trend = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 24 * 3600 * 1000)
    const key = dayKey(d)
    trend.push({
      label: key,
      count: alive.filter(n => dayKey(n.createdAt) === key).length
    })
  }

  const lastActive = alive.reduce((acc, n) => Math.max(acc, new Date(n.updatedAt).getTime()), 0)

  res.json({
    total: alive.length,
    pinned: alive.filter(n => n.pinned).length,
    weekNew,
    trash: mine.filter(n => n.deleted).length,
    categoryCount: byCategory.length,
    byCategory,
    trend,
    lastActive: lastActive ? new Date(lastActive).toISOString() : null
  })
})

module.exports = router
