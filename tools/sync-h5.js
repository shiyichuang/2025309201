/**
 * 拾光笔记 多端实时同步与并发合并验证（两个独立浏览器上下文模拟两台设备）
 * 前置：后端 3000 运行、H5 构建产物托管在 8080。
 */
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const URL = process.env.H5_URL || 'http://127.0.0.1:8080/'
const API = process.env.API_URL || 'http://localhost:3000/api'
const OUT_DIR = path.resolve(process.env.OUT_DIR || 'C:/Users/ASUS/AppData/Local/Temp/sync_out')
const wait = ms => new Promise(r => setTimeout(r, ms))
const logs = []
let shotNo = 0
function log (m) { const l = `[${new Date().toISOString()}] ${m}`; logs.push(l); console.log(l) }
function assert (c, m) { if (!c) throw new Error('断言失败：' + m); log('通过：' + m) }
async function shot (page, name) {
  shotNo += 1
  const f = path.join(OUT_DIR, `${String(shotNo).padStart(2, '0')}-${name}.png`)
  await page.screenshot({ path: f }); log('截图 ' + path.basename(f))
}
async function login (page, label) {
  await page.goto(URL, { waitUntil: 'networkidle' })
  await page.waitForTimeout(700)
  await page.locator('.login__demo').click()
  await page.locator('.login__submit').click()
  await page.waitForTimeout(1600)
  assert(page.url().includes('pages/index/index'), `${label} 登录成功进入首页`)
  assert((await page.locator('.note-card').count()) === 6, `${label} 首页初始 6 条`)
}
async function createNote (page, title, content) {
  await page.locator('.fab').click(); await page.waitForTimeout(900)
  await page.locator('.editor__title input').fill(title)
  await page.locator('.editor__content textarea').fill(content)
  await page.locator('.editor__save').click(); await page.waitForTimeout(1600)
  assert(page.url().includes('pages/index/index'), '保存后回到首页')
}
async function openEdit (page) {
  await page.locator('.detail__action', { hasText: '编辑' }).click()
  await page.waitForTimeout(1100)
  assert(page.url().includes('pages/edit/edit'), '进入编辑页')
}
async function confirmModal (page) {
  const btn = page.locator('.uni-modal__btn_primary')
  await btn.waitFor({ state: 'visible', timeout: 5000 }); await btn.click(); await page.waitForTimeout(700)
}

async function main () {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  const T1 = '多端实时同步验证 2026-12-18'
  const T2 = '并发合并验证 2026-12-18'
  const browser = await chromium.launch({ headless: true, executablePath: EDGE })
  const mk = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const ctxA = await mk(); const ctxB = await mk()
  const A = await ctxA.newPage(); const B = await ctxB.newPage()
  A.on('pageerror', e => log('A PAGEERROR ' + e.message))
  B.on('pageerror', e => log('B PAGEERROR ' + e.message))
  log('启动两个独立浏览器上下文：客户端 A 与客户端 B（模拟两台设备）')
  await login(A, '客户端 A'); await login(B, '客户端 B')

  // 1) 实时推送：A 新建 -> B 无需刷新自动出现
  log('场景 1：A 新建笔记，观察 B 列表是否实时出现')
  await createNote(A, T1, '由 A 端创建，观察 B 端是否无需刷新自动出现。')
  assert((await A.locator('.note-card').count()) === 7, 'A 新建后 7 条')
  const t0 = Date.now()
  await B.waitForFunction(t => document.body.innerText.includes(t), T1, { timeout: 5000 })
  const latency = Date.now() - t0
  assert((await B.locator('.note-card').count()) === 7, `B 未刷新自动出现新笔记（推送约 ${latency}ms，7 条）`)
  await shot(B, 'sync-B-auto-created')

  // 2) 实时删除：B 在详情页，A 删除 -> B 详情页实时提示
  log('场景 2：B 打开详情页，A 删除该笔记，观察 B 详情页实时变化')
  await B.locator('.note-card', { hasText: T1 }).first().click(); await B.waitForTimeout(1000)
  await A.locator('.note-card', { hasText: T1 }).first().click(); await A.waitForTimeout(1000)
  await A.locator('.detail__danger').click(); await A.waitForTimeout(300); await confirmModal(A)
  await A.waitForTimeout(1200)
  assert((await A.locator('.note-card').count()) === 6, 'A 删除后回到首页 6 条')
  await B.waitForFunction(() => document.body.innerText.includes('已在其他端删除'), null, { timeout: 5000 })
  assert((await B.locator('body').innerText()).includes('这条笔记已在其他端删除到回收站'), 'B 详情页无需刷新自动变为“已在其他端删除到回收站”提示')
  await shot(B, 'sync-B-remote-deleted')
  await B.goBack(); await B.waitForTimeout(1100)
  assert((await B.locator('.note-card').count()) === 6, 'B 返回首页后列表已为 6 条')

  // 3) 并发合并：A 改标题 + B 改正文（B 仍基于旧版本）自动合并
  log('场景 3：两端同时编辑同一笔记的不同字段，保存时自动合并')
  await createNote(A, T2, '基线正文')
  await B.waitForFunction(t => document.body.innerText.includes(t), T2, { timeout: 5000 })
  await A.locator('.note-card', { hasText: T2 }).first().click(); await A.waitForTimeout(900)
  await B.locator('.note-card', { hasText: T2 }).first().click(); await B.waitForTimeout(900)
  await openEdit(A); await openEdit(B)
  await B.locator('.editor__content textarea').fill('基线正文；B 端补充正文')
  await A.locator('.editor__title input').fill(T2 + '（A端改标题）')
  await A.locator('.editor__save').click(); await A.waitForTimeout(1600)
  assert((await A.locator('body').innerText()).includes('A端改标题'), 'A 保存标题成功并返回详情')
  await B.waitForTimeout(700)
  await B.locator('.editor__save').click(); await B.waitForTimeout(1800)
  const bDetail = await B.locator('body').innerText()
  assert(bDetail.includes('A端改标题') && bDetail.includes('B 端补充正文'), 'B 基于旧版本保存后服务端已合并：标题来自 A、正文来自 B')
  await shot(B, 'sync-merged-detail')

  // 4) 同字段冲突：弹窗提示；选择“载入最新”后表单刷新，再次保存成功
  log('场景 4：两端修改同一字段（标题）触发冲突弹窗，验证处理流程')
  await openEdit(A); await openEdit(B)
  await B.locator('.editor__title input').fill('冲突B端标题')
  await A.locator('.editor__title input').fill('冲突A端标题')
  await A.locator('.editor__save').click(); await A.waitForTimeout(1600)
  await B.waitForTimeout(600)
  await B.locator('.editor__save').click(); await B.waitForTimeout(900)
  const modal = B.locator('.uni-modal')
  await modal.waitFor({ state: 'visible', timeout: 5000 })
  assert((await B.locator('body').innerText()).includes('笔记已在其他端更新'), '同一字段并发修改弹出“笔记已在其他端更新”冲突弹窗')
  await shot(B, 'sync-conflict-modal')
  await B.locator('.uni-modal__btn_default').click(); await B.waitForTimeout(700)
  assert((await B.locator('.editor__title input').inputValue()) === '冲突A端标题', '选择“载入最新”后表单标题刷新为对方版本')
  await B.locator('.editor__title input').fill('确认覆盖后的标题')
  await B.locator('.editor__save').click(); await B.waitForTimeout(1800)
  assert((await B.locator('body').innerText()).includes('确认覆盖后的标题'), '用户修改后重新保存成功（基于最新版本）')
  log('多端实时同步与并发冲突处理全部验证通过')

  // 清理回归数据
  const loginRes = await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'demo', password: 'demo123' }) })).json()
  const h = { Authorization: 'Bearer ' + loginRes.token, 'Content-Type': 'application/json' }
  const all = await (await fetch(API + '/notes?pageSize=50', { headers: h })).json()
  const trash = await (await fetch(API + '/notes/trash', { headers: h })).json()
  const targets = (all.list || []).concat(trash.list || []).filter(n => n.title.includes('多端实时同步验证') || n.title.includes('并发合并验证') || n.title.includes('确认覆盖后的标题') || (n.content || '').includes('基线正文'))
  for (const n of targets) {
    let cur = n
    if (!cur.deleted) {
      const del = await fetch(API + '/notes/' + cur.id, { method: 'DELETE', headers: h })
      cur = (await del.json()).note || cur
      cur.deleted = true
    }
    await fetch(API + '/notes/' + cur.id + '?hard=1', { method: 'DELETE', headers: h })
  }
  log('清理完成：已删除验证使用的笔记')
  await browser.close()
}

main().then(() => {
  fs.writeFileSync(path.join(OUT_DIR, '多端实时同步验证日志.txt'), '拾光笔记 多端实时同步与并发合并验证日志\n执行日期：2026-12-18\n环境：Windows 11 / Edge 158 / 后端 http://localhost:3000（WebSocket /ws）\n\n' + logs.join('\n') + '\n', 'utf8')
  console.log('全部通过，输出 ' + OUT_DIR)
}).catch(err => {
  try { fs.writeFileSync(path.join(OUT_DIR, '多端实时同步验证日志.txt'), logs.join('\n') + '\nFAILED: ' + err.stack + '\n', 'utf8') } catch (e) {}
  console.error(err); process.exit(1)
})
