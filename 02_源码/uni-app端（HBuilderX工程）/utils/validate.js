/**
 * 前端校验规则：与后端 validate.js 保持一致
 * 前端校验只负责即时反馈，服务端仍然会再校验一次
 */
export const USERNAME_RE = /^[A-Za-z][A-Za-z0-9_]{3,15}$/
export const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)[\S]{6,20}$/

export function validateAccount (form, mode) {
  const errors = {}
  const username = (form.username || '').trim()
  const password = form.password || ''

  if (!username) {
    errors.username = '请输入用户名'
  } else if (mode === 'register' && !USERNAME_RE.test(username)) {
    errors.username = '4-16 位，字母开头，仅可含字母/数字/下划线'
  }
  if (!password) {
    errors.password = '请输入密码'
  } else if (mode === 'register' && !PASSWORD_RE.test(password)) {
    errors.password = '6-20 位，且同时包含字母和数字'
  }
  if (mode === 'register' && (form.nickname || '').trim().length > 12) {
    errors.nickname = '昵称最多 12 个字符'
  }
  return errors
}

export function validateNote (form) {
  const errors = {}
  const title = (form.title || '').trim()
  if (!title) errors.title = '标题不能为空'
  else if (Array.from(title).length > 40) errors.title = '标题最多 40 个字符'
  if (Array.from(form.content || '').length > 2000) errors.content = '正文最多 2000 个字符'
  return errors
}

export function validateCategory (name) {
  const value = (name || '').trim()
  if (!value) return '分类名称不能为空'
  if (Array.from(value).length > 12) return '分类名称最多 12 个字符'
  return ''
}
