// 生成报告插图：页面结构图 / 核心流程图 / 数据模型图
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const OUT = 'C:/Users/ASUS/WorkBuddy/2026-12-11-20-27-49/build/shots'
const FONT = "'Microsoft YaHei','PingFang SC',sans-serif"

let uid = 0
const defs = []

function rect (x, y, w, h, { fill = '#ffffff', stroke = '#ccd5ea', r = 12, dashed = false, shadow = false } = {}) {
  const id = 's' + (++uid)
  if (shadow) defs.push(`<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#3355cc" flood-opacity="0.10"/></filter>`)
  const dash = dashed ? ' stroke-dasharray="6 5"' : ''
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.6"${dash}${shadow ? ` filter="url(#${id})"` : ''}/>`
}

function text (x, y, str, { size = 15, color = '#1d2333', weight = 500, anchor = 'start', opacity = 1 } = {}) {
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}" opacity="${opacity}">${escapeXml(str)}</text>`
}

function escapeXml (s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function arrow (x1, y1, x2, y2, { dashed = false, color = '#7d8bc4', label = '', labelPos = 'mid', curve = 0 } = {}) {
  const markerId = 'a' + (++uid)
  defs.push(`<marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${color}"/></marker>`)
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const d = curve ? `M${x1} ${y1} Q${mx + curve} ${my} ${x2} ${y2}` : `M${x1} ${y1} L${x2} ${y2}`
  const dash = dashed ? ' stroke-dasharray="5 5"' : ''
  let out = `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8"${dash} marker-end="url(#${markerId})"/>`
  if (label) {
    const lx = labelPos === 'mid' ? (curve ? mx + curve * 0.55 : mx) : labelPos === 'start' ? x1 + 8 : x2 - 8
    const ly = labelPos === 'mid' ? (curve ? my - 8 : my - 8) : (y1 + 22)
    out += `<rect x="${lx - label.length * 6 - 6}" y="${ly - 14}" width="${label.length * 12 + 12}" height="20" rx="6" fill="#f4f6fb" opacity="0.95"/>` +
      text(lx, ly, label, { size: 12, color: '#6b7387', anchor: 'middle', weight: 400 })
  }
  return out
}

function chip (x, y, w, str, { fill = '#eef1fb', color = '#4c6fff', size = 13 } = {}) {
  return rect(x, y, w, 28, { fill, stroke: 'none', r: 14 }) + text(x + w / 2, y + 19, str, { size, color, anchor: 'middle', weight: 500 })
}

function svgDoc (w, h, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs.join('')}</defs>
  <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>
  ${body}
</svg>`
}

/* ---------------- 图 1 页面结构 ---------------- */
function pagesFigure () {
  defs.length = 0
  const b = []
  b.push(text(48, 52, '拾光笔记 · 页面结构与导航层级', { size: 24, weight: 700 }))
  b.push(text(48, 82, '8 个页面：1 个免登录页 + 4 个 TabBar 主页面 + 3 个业务子页面；核心列表卡片与空状态抽为公共组件', { size: 14, color: '#7a8194', weight: 400 }))

  // 登录
  b.push(rect(300, 112, 260, 74, { shadow: true }))
  b.push(text(430, 142, '登录 / 注册页', { size: 17, weight: 600, anchor: 'middle' }))
  b.push(text(430, 168, 'pages/login/login', { size: 12.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
  b.push(chip(360, 194, 140, '免登录入口 · 设为首屏', { fill: '#fff4e2', color: '#b8730a' }))

  // TabBar 容器
  b.push(rect(60, 258, 1080, 226, { fill: '#f8faff', stroke: '#dbe3f7', r: 18 }))
  b.push(text(84, 288, 'TabBar 导航（4 个主页面，switchTab 切换，保留页面栈）', { size: 14, color: '#4c6fff', weight: 600 }))
  b.push(arrow(430, 226, 430, 256, { label: '' }))

  const tabs = [
    { x: 84, name: '首页', path: 'pages/index/index', desc: '列表 / 搜索 / 筛选', extra: '新建、详情入口' },
    { x: 352, name: '分类', path: 'pages/category/category', desc: '分类增删改', extra: '按分类归档' },
    { x: 620, name: '统计', path: 'pages/stats/stats', desc: '总览 / 分布 / 趋势', extra: '只统计本人数据' },
    { x: 888, name: '我的', path: 'pages/mine/mine', desc: '资料 / 入口 / 退出', extra: '昵称修改' }
  ]
  tabs.forEach(t => {
    b.push(rect(t.x, 306, 236, 152, { shadow: true }))
    b.push(text(t.x + 118, 338, t.name, { size: 18, weight: 700, anchor: 'middle' }))
    b.push(text(t.x + 118, 362, t.path, { size: 11.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
    b.push(text(t.x + 118, 394, t.desc, { size: 13, color: '#3a4257', anchor: 'middle', weight: 500 }))
    b.push(text(t.x + 118, 420, t.extra, { size: 12, color: '#8b93a7', anchor: 'middle', weight: 400 }))
  })

  // 子页面
  b.push(rect(84, 530, 236, 66, { fill: '#ffffff', dashed: true }))
  b.push(text(202, 558, '笔记详情页', { size: 15, weight: 600, anchor: 'middle' }))
  b.push(text(202, 580, 'pages/detail/detail?id=', { size: 11.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
  b.push(arrow(202, 486, 202, 526))
  b.push(text(214, 512, 'navigateTo 传 id', { size: 11, color: '#7a8194', weight: 400 }))

  b.push(rect(352, 530, 236, 66, { fill: '#ffffff', dashed: true }))
  b.push(text(470, 558, '新建 / 编辑页', { size: 15, weight: 600, anchor: 'middle' }))
  b.push(text(470, 580, 'pages/edit/edit?id= …', { size: 11.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
  b.push(arrow(470, 486, 470, 526))
  b.push(text(482, 512, 'FAB / 详情页编辑按钮', { size: 11, color: '#7a8194', weight: 400 }))

  b.push(rect(888, 530, 236, 66, { fill: '#ffffff', dashed: true }))
  b.push(text(1006, 558, '回收站页', { size: 15, weight: 600, anchor: 'middle' }))
  b.push(text(1006, 580, 'pages/trash/trash', { size: 11.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
  b.push(arrow(1006, 486, 1006, 526))
  b.push(text(1018, 512, '「我的」→ 回收站入口', { size: 11, color: '#7a8194', weight: 400 }))

  // 公共层
  b.push(rect(60, 636, 1080, 108, { fill: '#f8faff', stroke: '#dbe3f7', r: 18 }))
  b.push(text(84, 666, '公共层（页面共用，避免重复代码）', { size: 14, color: '#4c6fff', weight: 600 }))
  const commons = [
    ['components/', 'note-card / empty-state'],
    ['api/index.js', '接口分组：auth / note / category / stats'],
    ['utils/request.js', '注入令牌、统一错误、401 回登录'],
    ['store/index.js', 'Vuex：令牌、用户、分类字典']
  ]
  commons.forEach((c, i) => {
    const x = 84 + i * 262
    b.push(text(x, 700, c[0], { size: 13, weight: 600 }))
    b.push(text(x, 722, c[1], { size: 11.5, color: '#7a8194', weight: 400 }))
  })

  return svgDoc(1200, 780, b.join('\n'))
}

/* ---------------- 图 2 核心流程 ---------------- */
function flowFigure () {
  defs.length = 0
  const b = []
  b.push(text(48, 50, '核心业务流程与异常分支', { size: 24, weight: 700 }))
  b.push(text(48, 80, '上：登录与鉴权链路；下：笔记主流程（蛇形，先左→右，再右→左）；虚线为异常/恢复路径', { size: 14, color: '#7a8194', weight: 400 }))

  // ===== 上：鉴权链路 =====
  b.push(rect(60, 150, 130, 56, { fill: '#eef1fb', stroke: '#b9c6f0' }))
  b.push(text(125, 184, '启动应用', { size: 14.5, weight: 600, anchor: 'middle' }))
  b.push(arrow(190, 178, 206, 178))

  b.push(`<path d="M300 130 L395 178 L300 226 L205 178 Z" fill="#fff8ea" stroke="#e5b95a" stroke-width="1.6"/>`)
  b.push(text(300, 175, '本地有令牌?', { size: 13, weight: 600, anchor: 'middle' }))
  b.push(text(300, 193, 'onLaunch 校验', { size: 10.5, color: '#a97e17', anchor: 'middle', weight: 400 }))

  b.push(text(404, 158, '是', { size: 12.5, color: '#22a06b', weight: 600 }))
  b.push(arrow(395, 178, 456, 178))
  b.push(rect(460, 150, 170, 56, { shadow: true }))
  b.push(text(545, 177, '首页 · 笔记列表', { size: 14, weight: 600, anchor: 'middle' }))
  b.push(text(545, 196, 'GET /api/notes', { size: 10.5, color: '#7a8194', anchor: 'middle', weight: 400 }))

  b.push(text(300, 248, '否', { size: 12.5, color: '#c92c31', weight: 600 }))
  b.push(arrow(300, 226, 300, 272))
  b.push(rect(215, 272, 170, 56, { fill: '#fff3f3', stroke: '#f0b6b6' }))
  b.push(text(300, 305, '登录 / 注册页', { size: 14, weight: 600, anchor: 'middle' }))
  b.push(arrow(300, 328, 300, 366))
  b.push(text(310, 350, '前端校验 → POST /api/auth/login', { size: 10.5, color: '#7a8194', weight: 400 }))

  b.push(rect(215, 366, 170, 56, { fill: '#f6fbf8', stroke: '#9dd8bd' }))
  b.push(text(300, 399, '登录成功 · 存令牌', { size: 13.5, weight: 600, anchor: 'middle' }))
  b.push(arrow(385, 394, 545, 394, { curve: 0 }))
  b.push(arrow(545, 394, 545, 210))
  b.push(text(556, 330, 'reLaunch 首页，onLaunch 不再拦截', { size: 10.5, color: '#7a8194', weight: 400 }))

  // ===== 下：业务主流程（蛇形） =====
  const A = [
    { x: 60, t: '搜索 / 筛选 / 排序', s: 'keyword · categoryId · sort' },
    { x: 300, t: '新建 / 编辑页', s: '标题 ≤40 · 正文 ≤2000' },
    { x: 540, t: '保存笔记', s: 'POST / PUT /api/notes' },
    { x: 780, t: '列表刷新', s: 'onShow 重新拉取 + 置顶排序' }
  ]
  A.forEach(n => {
    b.push(rect(n.x, 500, 200, 58, { shadow: true }))
    b.push(text(n.x + 100, 526, n.t, { size: 13.5, weight: 600, anchor: 'middle' }))
    b.push(text(n.x + 100, 546, n.s, { size: 10.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
  })
  b.push(arrow(260, 529, 296, 529))
  b.push(arrow(500, 529, 536, 529))
  b.push(arrow(740, 529, 776, 529))
  b.push(arrow(880, 558, 880, 596))

  const B = [
    { x: 780, t: '笔记详情页', s: 'GET /api/notes/:id' },
    { x: 540, t: '删除（软删除）', s: 'DELETE /api/notes/:id' },
    { x: 300, t: '回收站', s: 'GET /api/notes/trash' },
    { x: 60, t: '恢复 / 彻底删除', s: 'restore · ?hard=1' }
  ]
  B.forEach(n => {
    b.push(rect(n.x, 596, 200, 58, { shadow: true }))
    b.push(text(n.x + 100, 622, n.t, { size: 13.5, weight: 600, anchor: 'middle' }))
    b.push(text(n.x + 100, 642, n.s, { size: 10.5, color: '#7a8194', anchor: 'middle', weight: 400 }))
  })
  b.push(arrow(780, 625, 744, 625))
  b.push(arrow(540, 625, 504, 625))
  b.push(arrow(300, 625, 264, 625))

  // 虚线：详情 → 返回列表
  b.push(arrow(780, 625, 780, 662, { dashed: true, color: '#c0c7d8' }))
  b.push(text(790, 690, '返回后列表已同步删除结果', { size: 10.5, color: '#8b93a7', weight: 400 }))

  // 校验失败分支
  b.push(arrow(640, 500, 640, 468, { dashed: true, color: '#d8b96a' }))
  b.push(rect(520, 408, 240, 60, { fill: '#fff8ea', stroke: '#e5b95a' }))
  b.push(text(640, 432, '校验失败', { size: 13, weight: 600, anchor: 'middle', color: '#a97e17' }))
  b.push(text(640, 451, '行内字段提示 + toast，不落库', { size: 10, color: '#a97e17', anchor: 'middle', weight: 400 }))

  // 异常处理面板
  b.push(rect(60, 706, 640, 152, { fill: '#fffdf7', stroke: '#e8d9ae', r: 16, dashed: true }))
  b.push(text(84, 736, '统一异常处理（utils/request.js 集中拦截）', { size: 13, weight: 600, color: '#a97e17' }))
  b.push(text(84, 764, '· 401 / 令牌失效：清本地令牌 → reLaunch 登录页，避免幽灵登录', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(text(84, 788, '· 400 字段错误：err.fields 回填到对应输入框行内提示', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(text(84, 812, '· 403 越权 / 404 不存在 / 409 状态冲突：toast 给出可执行说明', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(text(84, 836, '· 网络失败：页面错误态卡片 + 「重新加载」重试入口（见错误页截图）', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(arrow(300, 706, 300, 658, { dashed: true, color: '#d8b96a' }))

  b.push(rect(760, 706, 380, 152, { fill: '#f8faff', stroke: '#dbe3f7', r: 16 }))
  b.push(text(784, 736, '页面栈与返回规则', { size: 13, weight: 600, color: '#4c6fff' }))
  b.push(text(784, 764, 'navigateTo 打开子页面，最多 10 层；', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(text(784, 788, 'switchTab 切换 TabBar 页面不可带参；', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(text(784, 812, '参数统一走 url query，详情页 onLoad 解析；', { size: 11.5, color: '#6b7387', weight: 400 }))
  b.push(text(784, 836, '子页面返回依赖 onShow 重新拉取保证一致。', { size: 11.5, color: '#6b7387', weight: 400 }))

  return svgDoc(1200, 900, b.join('\n'))
}

/* ---------------- 图 3 数据模型 ---------------- */
function dataFigure () {
  defs.length = 0
  const b = []
  b.push(text(48, 50, '数据模型与接口映射', { size: 24, weight: 700 }))
  b.push(text(48, 80, '存储层为 JSON 文档库（server/data/db.json），三张"表"通过 ownerId 归属到账号，服务端强制过滤', { size: 14, color: '#7a8194', weight: 400 }))

  const box = (x, y, w, h, title, rows, color) => {
    const out = []
    out.push(rect(x, y, w, h, { shadow: true }))
    out.push(`<path d="M${x} ${y + 44} v${-44 + 12} a12 12 0 0 1 12 -12 h${w - 24} a12 12 0 0 1 12 12 v44 z" fill="${color}" opacity="0.12"/>`)
    out.push(text(x + 20, y + 30, title, { size: 16, weight: 700, color }))
    rows.forEach((r, i) => {
      const cy = y + 70 + i * 30
      out.push(text(x + 20, cy, r[0], { size: 13, weight: 600, color: '#3a4257' }))
      out.push(text(x + 150, cy, r[1], { size: 12, color: '#7a8194', weight: 400 }))
    })
    return out.join('\n')
  }

  b.push(box(60, 120, 330, 330, 'users 用户', [
    ['id', '自增主键'],
    ['username', '4-16 位，唯一（忽略大小写）'],
    ['passwordHash', 'bcrypt(10)，不落明文'],
    ['nickname', '≤12 字，可改'],
    ['role', 'user / admin'],
    ['createdAt', 'ISO 时间字符串']
  ], '#4c6fff'))

  b.push(box(455, 120, 320, 330, 'categories 分类', [
    ['id', '自增主键'],
    ['ownerId', '→ users.id（必填）'],
    ['name', '≤12 字，同一用户内唯一'],
    ['color', '#RRGGBB'],
    ['createdAt', 'ISO 时间字符串']
  ], '#22a06b'))

  b.push(box(840, 120, 300, 400, 'notes 笔记', [
    ['id', '自增主键'],
    ['ownerId', '→ users.id（必填）'],
    ['title', '1-40 字，必填'],
    ['content', '0-2000 字'],
    ['categoryId', '→ categories.id，可空'],
    ['pinned', 'boolean，置顶排序'],
    ['deleted', 'boolean，软删除'],
    ['deletedAt', '进入回收站时间'],
    ['createdAt', '创建时间'],
    ['updatedAt', '更新时间 · 排序依据']
  ], '#ff9f1c'))

  // 关系线
  b.push(arrow(390, 200, 451, 200, { label: '1 : N' }))
  b.push(text(392, 188, '拥有', { size: 12, color: '#6b7387', weight: 400 }))
  b.push(arrow(775, 230, 836, 230, { label: '1 : N' }))
  b.push(text(777, 218, '归类', { size: 12, color: '#6b7387', weight: 400 }))
  b.push(arrow(250, 478, 836, 478, { dashed: true, color: '#c0c7d8' }))
  b.push(text(400, 502, 'users 1 : N notes（ownerId 为数据隔离依据）', { size: 11.5, color: '#8b93a7', weight: 400 }))

  // 接口映射
  b.push(rect(60, 520, 1080, 200, { fill: '#f8faff', stroke: '#dbe3f7', r: 16 }))
  b.push(text(84, 552, '接口与权限映射', { size: 15, weight: 700, color: '#4c6fff' }))
  const rows = [
    ['POST /api/auth/register · /login', '公开', 'bcrypt 校验 · 返回 JWT（7 天）'],
    ['GET /api/notes · /notes/:id', '需登录', '按 ownerId 过滤，他人记录返回 403'],
    ['POST / PUT /api/notes', '需登录', '标题/正文长度、分类归属服务端二次校验'],
    ['DELETE /api/notes/:id', '需登录', '默认软删除；?hard=1 仅回收站内可彻底删除'],
    ['GET /api/categories · POST / PUT / DELETE', '需登录', '同名 409；被笔记引用时禁止删除（409）'],
    ['GET /api/stats', '需登录', '只统计当前账号，含分类分布与 7 日趋势']
  ]
  rows.forEach((r, i) => {
    const y = 586 + i * 26
    b.push(text(84, y, r[0], { size: 12.5, weight: 500 }))
    b.push(text(468, y, r[1], { size: 12, color: r[1] === '公开' ? '#b8730a' : '#22a06b', weight: 500 }))
    b.push(text(560, y, r[2], { size: 12, color: '#7a8194', weight: 400 }))
  })

  return svgDoc(1200, 760, b.join('\n'))
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch({ channel: 'msedge' })
  const page = await browser.newPage({ deviceScaleFactor: 2 })

  const figures = [
    ['fig-pages', pagesFigure()],
    ['fig-flow', flowFigure()],
    ['fig-data', dataFigure()]
  ]

  for (const [name, svg] of figures) {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:0;background:#fff}</style></head><body><div id="fig">${svg}</div></body></html>`
    await page.setContent(html, { waitUntil: 'load' })
    await page.waitForTimeout(300)
    const el = await page.$('#fig')
    await el.screenshot({ path: path.join(OUT, name + '.png') })
    fs.writeFileSync(path.join(OUT, name + '.svg'), svg, 'utf8')
    console.log('generated', name)
  }
  await browser.close()
})()
