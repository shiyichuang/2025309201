/**
 * 拾光笔记 微信小程序端到端走查（miniprogram-automator，连接已登录的微信开发者工具自动化端口）
 * 前置：后端 3000 运行；微信开发者工具自动化端口 9420 已打开本项目（测试号 AppID）。
 * 用法：OUT_DIR=<截图输出目录> node flow-mp.js
 */
const fs = require('fs')
const path = require('path')
const automator = require('miniprogram-automator')

const WS = process.env.MP_WS || 'ws://127.0.0.1:9420'
const API = process.env.API_URL || 'http://localhost:3000/api'
const OUT_DIR = path.resolve(process.env.OUT_DIR || path.join(__dirname, 'out'))
const NEW_TITLE = '小程序回归：2026-12-18 走查'
const NEW_CAT = '小程序验证'
const wait = ms => new Promise(r => setTimeout(r, ms))
const logLines = []
let shotIndex = 0

function log (m) { const l = `[${new Date().toISOString()}] ${m}`; logLines.push(l); console.log(l) }
function assert (c, m) { if (!c) throw new Error('断言失败：' + m); log('通过：' + m) }
async function shot (mini, name) {
  shotIndex += 1
  const f = path.join(OUT_DIR, `${String(shotIndex).padStart(2, '0')}-${name}.png`)
  await mini.screenshot({ path: f })
  log('截图 ' + path.basename(f))
}
async function notes (page) { const d = await page.data(); return d.notes || [] }
async function findItem (page, title) {
  const list = await page.$$('.item')
  for (const el of list) { if ((await el.text()).includes(title)) return el }
  return null
}

async function main () {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  log('连接微信开发者工具自动化端口 ' + WS)
  const mini = await automator.connect({ wsEndpoint: WS })
  mini.on('console', (...a) => {
    const s = JSON.stringify(a)
    if (s.includes('"error"')) log('CONSOLE ERROR ' + s.slice(0, 500))
  })
  // 从登录页开始（外部已清空小程序本地存储，保证首次进入登录页）
  await wait(1200)
  let page = await mini.currentPage()
  assert(page.path === 'pages/login/login', '打开登录页（本地存储为空）')
  await shot(mini, 'login')

  // 注册校验
  let tabs = await page.$$('.login__tab')
  await tabs[1].tap(); await wait(400)
  let inputs = await page.$$('input')
  await inputs[0].input('1a')
  await inputs[1].input('123456')
  await (await page.$('.login__submit')).tap(); await wait(500)
  let d = await page.data()
  assert(d.errors && d.errors.username && d.errors.password, `注册前端校验同时提示两条行内错误（${JSON.stringify(d.errors)}）`)
  await shot(mini, 'register-validation')

  // 登录
  tabs = await page.$$('.login__tab'); await tabs[0].tap(); await wait(400)
  await (await page.$('.login__demo')).tap(); await wait(300)
  d = await page.data(); assert(d.form.username === 'demo' && d.form.password === 'demo123', '点击演示账号自动填入 demo / demo123')
  await (await page.$('.login__submit')).tap(); await wait(2200)
  page = await mini.currentPage()
  assert(page.path === 'pages/index/index', '登录成功进入首页（原生 TabBar 首页）')
  let list = await notes(page)
  assert(list.length === 6, `首页初始笔记 6 条（实际 ${list.length}）`)
  await shot(mini, 'home')

  // 搜索
  let si = await page.$('.search__input')
  await si.input('布局'); await wait(1000)
  list = await notes(page)
  assert(list.length === 1, `搜索“布局”命中 1 条（实际 ${list.length}）`)
  await shot(mini, 'search')

  await si.input('不存在的关键字zzz'); await wait(1000)
  list = await notes(page)
  assert(list.length === 0, '无结果时列表为空（页面渲染空状态与清空筛选入口）')
  await shot(mini, 'empty')
  const sc = await page.$('.search__clear'); if (sc) { await sc.tap(); await wait(900) }
  assert((await notes(page)).length === 6, '清空筛选后恢复 6 条')

  // 新建（列表刷新后等待稳定，失败时重试点击 FAB）
  await wait(900)
  for (let i = 0; i < 4; i++) {
    const fab = await page.$('.fab'); await fab.tap(); await wait(1100)
    page = await mini.currentPage()
    if (page.path === 'pages/edit/edit') break
  }
  assert(page.path === 'pages/edit/edit', '进入新建笔记页')
  await shot(mini, 'editor')
  await (await page.$('.editor__title')).input(NEW_TITLE); await wait(200)
  await (await page.$('.editor__content')).input('这是 2026-12-18 在微信开发者工具模拟器中创建的回归笔记，用于验证小程序端的新建、详情、置顶、删除与回收站恢复流程。'); await wait(200)
  const cats = await page.$$('.cat')
  for (const c of cats) { if ((await c.text()).includes('学习')) { await c.tap(); break } }
  await (await page.$('.editor__save')).tap(); await wait(2200)
  page = await mini.currentPage()
  assert(page.path === 'pages/index/index', '保存后返回首页')
  list = await notes(page)
  assert(list.length === 7, `新建后首页笔记 7 条（实际 ${list.length}）`)
  await shot(mini, 'home-after-create')

  // 详情与置顶（组件节点在自动化协议中不可枚举，按卡片同一路由带 id 打开详情）
  const created = list.find(n => n.title === NEW_TITLE)
  assert(!!created, '首页列表数据包含新建笔记')
  log('打开详情路由：/pages/detail/detail?id=' + created.id + '（与卡片 select 事件一致）')
  await mini.navigateTo('/pages/detail/detail?id=' + created.id); await wait(1600)
  page = await mini.currentPage()
  assert(page.path === 'pages/detail/detail', '进入笔记详情页')
  d = await page.data(); assert(d.note && d.note.title === NEW_TITLE, '详情页数据为新建笔记')
  await shot(mini, 'detail')
  const actions = await page.$$('.detail__action')
  await actions[0].tap(); await wait(900)
  d = await page.data(); assert(d.note.pinned === true, '详情页置顶成功（note.pinned=true）')
  await shot(mini, 'detail-pinned')

  // 删除（mock uni.showModal 确认）
  await mini.mockWxMethod('showModal', { confirm: true, cancel: false })
  await (await page.$('.detail__danger')).tap(); await wait(2000)
  await mini.restoreWxMethod('showModal')
  page = await mini.currentPage()
  assert(page.path === 'pages/index/index', '删除后返回首页')
  list = await notes(page)
  assert(list.length === 6, `软删除后首页笔记 6 条（实际 ${list.length}）`)
  await shot(mini, 'home-after-delete')

  // 分类
  page = await mini.switchTab('/pages/category/category'); await wait(1500)
  page = await mini.currentPage()
  d = await page.data(); assert(page.path === 'pages/category/category' && d.categories.length === 3, '分类页显示 3 个预置分类')
  await shot(mini, 'category')
  await (await page.$('.head__add')).tap(); await wait(700)
  const pinput = await page.$('.panel input'); assert(!!pinput, '新建分类弹层打开并可输入')
  await pinput.input(NEW_CAT); await wait(200)
  await (await page.$('.panel__btn--save')).tap(); await wait(1500)
  d = await page.data(); assert(d.categories.some(c => c.name === NEW_CAT), '新建分类成功并出现在列表')
  await shot(mini, 'category-create')

  // 统计
  page = await mini.switchTab('/pages/stats/stats'); await wait(1500)
  page = await mini.currentPage()
  await shot(mini, 'stats')
  d = await page.data(); log('统计页数据: ' + JSON.stringify(d).slice(0, 180))

  // 我的
  page = await mini.switchTab('/pages/mine/mine'); await wait(1500)
  page = await mini.currentPage()
  assert(page.path === 'pages/mine/mine', '进入个人中心')
  await shot(mini, 'mine')

  // 回收站与恢复
  const menu = await page.$$('.menu__item'); await menu[0].tap(); await wait(1500)
  page = await mini.currentPage()
  assert(page.path === 'pages/trash/trash', '进入回收站')
  const items = await page.$$('.item')
  assert(items.length === 2, `回收站条目 2（实际 ${items.length}）`)
  await shot(mini, 'trash')
  const item = await findItem(page, NEW_TITLE); assert(!!item, '回收站中找到刚删除的笔记')
  const itemActions = await item.$$('.item__action'); await itemActions[0].tap(); await wait(1600)
  assert((await page.$$('.item')).length === 1, '恢复后回收站剩余 1 条（新建笔记已恢复）')

  // 返回我的并退出登录
  await mini.navigateBack(); await wait(1500)
  page = await mini.currentPage()
  await mini.mockWxMethod('showModal', { confirm: true, cancel: false })
  await (await page.$('.logout')).tap(); await wait(1800)
  await mini.restoreWxMethod('showModal')
  page = await mini.currentPage()
  assert(page.path === 'pages/login/login', '退出登录返回登录页')
  await shot(mini, 'logout')

  // 清理：再次登录后用接口删除回归数据
  const loginRes = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'demo', password: 'demo123' }) })).json()
  const h = { Authorization: 'Bearer ' + loginRes.token, 'Content-Type': 'application/json' }
  const nres = await (await fetch(API + '/notes?pageSize=50', { headers: h })).json()
  const note = (nres.list || []).find(x => x.title === NEW_TITLE)
  if (note) {
    await fetch(API + '/notes/' + note.id, { method: 'DELETE', headers: h })
    await fetch(API + '/notes/' + note.id + '?hard=1', { method: 'DELETE', headers: h })
  }
  const cres = await (await fetch(API + '/categories', { headers: h })).json()
  const cat = (cres.list || []).find(x => x.name === NEW_CAT)
  if (cat) await fetch(API + '/categories/' + cat.id, { method: 'DELETE', headers: h })
  log('清理完成：已删除回归新建的笔记与分类')

  await mini.disconnect()
}

main().then(() => {
  fs.writeFileSync(path.join(OUT_DIR, '小程序端走查日志.txt'), '拾光笔记 微信小程序端回归走查日志\n执行日期：2026-12-18\n环境：Windows 11 / 微信开发者工具 2.02.2609231 RC / 自动化端口 9420 / 模拟器 iPhone 12/13 (Pro)\n后端：http://localhost:3000\n\n' + logLines.join('\n') + '\n', 'utf8')
  console.log('全部通过，输出目录 ' + OUT_DIR)
}).catch(err => {
  try { fs.writeFileSync(path.join(OUT_DIR, '小程序端走查日志.txt'), logLines.join('\n') + '\nFAILED: ' + err.stack + '\n', 'utf8') } catch (e) {}
  console.error(err); process.exit(1)
})
