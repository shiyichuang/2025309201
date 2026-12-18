/**
 * 校验工具：服务端是唯一可信校验点，客户端校验仅为体验优化
 */
const USERNAME_RE = /^[A-Za-z][A-Za-z0-9_]{3,15}$/
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[\S]{6,20}$/

function isNonEmptyString (v) {
  return typeof v === 'string' && v.trim().length > 0
}

function strLen (v) {
  return typeof v === 'string' ? Array.from(v).length : 0
}

/** 注册参数校验：返回 { ok, fields } */
function validateRegister (body) {
  const fields = {}
  const username = (body.username || '').toString().trim()
  const password = (body.password || '').toString()
  const nickname = (body.nickname || '').toString().trim()

  if (!USERNAME_RE.test(username)) {
    fields.username = '用户名需为 4-16 位，字母开头，仅可含字母、数字、下划线'
  }
  if (!PASSWORD_RE.test(password)) {
    fields.password = '密码需为 6-20 位，且同时包含字母和数字'
  }
  if (nickname && strLen(nickname) > 12) {
    fields.nickname = '昵称不能超过 12 个字符'
  }
  return { ok: Object.keys(fields).length === 0, fields, value: { username, password, nickname } }
}

function validateLogin (body) {
  const fields = {}
  const username = (body.username || '').toString().trim()
  const password = (body.password || '').toString()
  if (!username) fields.username = '请输入用户名'
  if (!password) fields.password = '请输入密码'
  return { ok: Object.keys(fields).length === 0, fields, value: { username, password } }
}

/**
 * 笔记参数校验
 * title: 必填 1-40；content: 0-2000；categoryId: 可选，必须属于当前用户
 */
function validateNote (body, { partial = false } = {}) {
  const fields = {}
  const out = {}

  if (!partial || body.title !== undefined) {
    const title = (body.title === undefined || body.title === null) ? '' : body.title.toString().trim()
    if (!title) {
      fields.title = '标题不能为空'
    } else if (strLen(title) > 40) {
      fields.title = '标题最多 40 个字符'
    }
    out.title = title
  }

  if (!partial || body.content !== undefined) {
    const content = (body.content === undefined || body.content === null) ? '' : body.content.toString()
    if (strLen(content) > 2000) {
      fields.content = '正文最多 2000 个字符'
    }
    out.content = content
  }

  if (!partial || body.categoryId !== undefined) {
    if (body.categoryId === undefined || body.categoryId === null || body.categoryId === '') {
      out.categoryId = null
    } else {
      const id = Number(body.categoryId)
      if (!Number.isInteger(id) || id <= 0) {
        fields.categoryId = '分类不合法'
      } else {
        out.categoryId = id
      }
    }
  }

  if (!partial || body.pinned !== undefined) {
    if (body.pinned === undefined || body.pinned === null) {
      out.pinned = false
    } else if (typeof body.pinned !== 'boolean') {
      fields.pinned = '置顶状态必须为布尔值'
    } else {
      out.pinned = body.pinned
    }
  }

  return { ok: Object.keys(fields).length === 0, fields, value: out }
}

function validateCategory (body) {
  const fields = {}
  const name = (body.name || '').toString().trim()
  if (!name) {
    fields.name = '分类名称不能为空'
  } else if (strLen(name) > 12) {
    fields.name = '分类名称最多 12 个字符'
  }
  const color = body.color ? body.color.toString() : '#5B8FF9'
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) {
    fields.color = '颜色需为 #RRGGBB 格式'
  }
  return { ok: Object.keys(fields).length === 0, fields, value: { name, color } }
}

module.exports = {
  USERNAME_RE,
  PASSWORD_RE,
  isNonEmptyString,
  strLen,
  validateRegister,
  validateLogin,
  validateNote,
  validateCategory
}
