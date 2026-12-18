/**
 * 鉴权：JWT（HS256）
 * 身份只从 Authorization: Bearer <token> 解析，客户端不能通过参数指定 userId，
 * 这是"数据隔离"的基础。
 */
const jwt = require('jsonwebtoken')

const SECRET = process.env.PICKNOTE_SECRET || 'picknote-dev-secret-change-in-production'
const EXPIRES_IN = '7d'

function sign (user) {
  return jwt.sign({ uid: user.id, username: user.username, role: user.role }, SECRET, { expiresIn: EXPIRES_IN })
}

function verify (token) {
  return jwt.verify(token, SECRET)
}

function parseToken (req) {
  const header = req.headers.authorization || ''
  if (!header.startsWith('Bearer ')) return null
  const token = header.slice(7).trim()
  if (!token) return null
  try {
    return verify(token)
  } catch (e) {
    return null
  }
}

/** 必须登录：未登录/令牌失效统一返回 401，客户端据此跳转登录页 */
function requireAuth (req, res, next) {
  const payload = parseToken(req)
  if (!payload) {
    return res.status(401).json({ code: 'UNAUTHORIZED', message: '登录状态已失效，请重新登录' })
  }
  req.user = { id: payload.uid, username: payload.username, role: payload.role }
  next()
}

/** 可选登录：用于公开接口做个性化（本项目未使用，保留扩展位） */
function optionalAuth (req, res, next) {
  const payload = parseToken(req)
  if (payload) req.user = { id: payload.uid, username: payload.username, role: payload.role }
  next()
}

module.exports = { SECRET, EXPIRES_IN, sign, verify, requireAuth, optionalAuth }
