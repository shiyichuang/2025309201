import { request } from '../utils/request'

export const authApi = {
  login: (data) => request({ url: '/api/auth/login', method: 'POST', data, auth: false }),
  register: (data) => request({ url: '/api/auth/register', method: 'POST', data, auth: false }),
  me: () => request({ url: '/api/auth/me' }),
  updateNickname: (nickname) => request({ url: '/api/auth/me', method: 'PUT', data: { nickname } })
}

export const noteApi = {
  list: (params) => request({ url: '/api/notes', data: params }),
  detail: (id) => request({ url: `/api/notes/${id}` }),
  create: (data) => request({ url: '/api/notes', method: 'POST', data }),
  update: (id, data) => request({ url: `/api/notes/${id}`, method: 'PUT', data }),
  setPinned: (id, pinned) => request({ url: `/api/notes/${id}/pin`, method: 'PATCH', data: { pinned } }),
  remove: (id) => request({ url: `/api/notes/${id}`, method: 'DELETE' }),
  purge: (id) => request({ url: `/api/notes/${id}?hard=1`, method: 'DELETE' }),
  restore: (id) => request({ url: `/api/notes/${id}/restore`, method: 'POST' }),
  trash: () => request({ url: '/api/notes/trash' })
}

export const categoryApi = {
  list: () => request({ url: '/api/categories' }),
  create: (data) => request({ url: '/api/categories', method: 'POST', data }),
  update: (id, data) => request({ url: `/api/categories/${id}`, method: 'PUT', data }),
  remove: (id) => request({ url: `/api/categories/${id}`, method: 'DELETE' })
}

export const statsApi = {
  summary: () => request({ url: '/api/stats' })
}
