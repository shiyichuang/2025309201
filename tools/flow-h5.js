/**
 * 拾光笔记 H5 端到端走查（Playwright + 本机 Edge）
 * 运行前：后端已在 3000 端口启动，H5 构建产物已通过静态服务器托管。
 * 用法：H5_URL=http://127.0.0.1:8080 OUT_DIR=../04_测试记录/截图-回归 node flow-h5.js
 */
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')

const H5_URL = process.env.H5_URL || 'http://127.0.0.1:8080/'
const API_URL = process.env.API_URL || 'http://localhost:3000/api'
const OUT_DIR = path.resolve(process.env.OUT_DIR || path.join(__dirname, '..', '04_测试记录', '截图-回归'))
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
const NEW_TITLE = '回归验证：2026-12-18 H5 走查'
const NEW_CAT = '回归验证分类'
const logLines = []
let shotIndex = 0

function log (msg) {
  const line = `[${new Date().toISOString()}] ${msg}`
  logLines.push(line)
  console.log(line)
}

function assert (cond, msg) {
  if (!cond) throw new Error('断言失败：' + msg)
  log('通过：' + msg)
}

async function shot (page, name) {
  shotIndex += 1
  const file = path.join(OUT_DIR, `${String(shotIndex).padStart(2, '0')}-${name}.png`)
  await page.screenshot({ path: file })
  log(`截图 ${path.basename(file)}`)
}

async function cardCount (page) {
  return page.locator('.note-card').count()
}

async function confirmModal (page) {
  const btn = page.locator('.uni-modal__btn_primary')
  await btn.waitFor({ state: 'visible', timeout: 5000 })
  await btn.click()
  await page.waitForTimeout(600)
}

async function main () {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  log('启动浏览器（Edge，390×844 移动视口）')
  const browser = await chromium.launch({ headless: true, executablePath: EDGE })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  page.on('pageerror', e => log('PAGEERROR ' + e.message))

  // 1. 登录页
  await page.goto(H5_URL, { waitUntil: 'networkidle' })
  await page.waitForTimeout(900)
  assert(page.url().includes('#/') && (await page.locator('body').innerText()).includes('拾光笔记'), '登录页打开')
  await shot(page, 'login')

  // 2. 注册校验
  await page.getByText('注册', { exact: true }).click()
  await page.waitForTimeout(250)
  const inputs = page.locator('input')
  await inputs.nth(0).fill('1a')
  await inputs.nth(1).fill('123456')
  await page.locator('.login__submit').click()
  await page.waitForTimeout(500)
  const regText = await page.locator('body').innerText()
  assert(regText.includes('4-16 位，字母开头') && regText.includes('6-20 位，且同时包含字母和数字'), '注册前端校验同时提示两条行内错误')
  await shot(page, 'register-validation')

  // 3. 登录
  await page.getByText('登录', { exact: true }).click()
  await page.locator('.login__demo').click()
  await page.locator('.login__submit').click()
  await page.waitForTimeout(1500)
  assert(page.url().includes('pages/index/index'), '登录成功进入首页')
  let n = await cardCount(page)
  assert(n === 6, `首页初始笔记卡片为 6 条（实际 ${n}）`)
  await shot(page, 'home')

  // 4. 搜索命中与空状态
  const search = page.locator('.search input')
  await search.fill('布局')
  await page.waitForTimeout(900)
  n = await cardCount(page)
  assert(n === 1, `搜索“布局”命中 1 条（实际 ${n}）`)
  await shot(page, 'search')

  await search.fill('不存在的关键字zzz')
  await page.waitForTimeout(900)
  const emptyText = await page.locator('body').innerText()
  assert(emptyText.includes('没有找到') || emptyText.includes('暂无') || emptyText.includes('未找到') || emptyText.includes('清空'), '无结果时显示空状态')
  await shot(page, 'empty')
  const clearBtn = page.getByText('清空筛选', { exact: true })
  if (await clearBtn.count()) { await clearBtn.first().click() } else { await page.locator('.search__clear').click() }
  await page.waitForTimeout(700)
  assert((await cardCount(page)) === 6, '清空筛选后恢复 6 条')

  // 5. 新建笔记
  await page.locator('.fab').click()
  await page.waitForTimeout(900)
  assert((await page.locator('body').innerText()).includes('新笔记'), '进入新建笔记页')
  await shot(page, 'editor')
  await page.locator('.editor__title input').fill(NEW_TITLE)
  await page.locator('.editor__content textarea').fill('这是 2026-12-18 提交前回归走查创建的笔记，用于验证同一源码构建的 H5 产物可以完成新建流程。')
  await page.locator('.cat', { hasText: '学习' }).first().click()
  await page.locator('.editor__save').click()
  await page.waitForTimeout(1600)
  assert(page.url().includes('pages/index/index'), '保存后返回首页')
  n = await cardCount(page)
  assert(n === 7, `新建后首页卡片为 7 条（实际 ${n}）`)
  await shot(page, 'home-after-create')

  // 6. 详情
  await page.locator('.note-card', { hasText: NEW_TITLE }).first().click()
  await page.waitForTimeout(1000)
  const detailText = await page.locator('body').innerText()
  assert(detailText.includes(NEW_TITLE), '详情页显示新建笔记标题')
  await shot(page, 'detail')
  await page.locator('.detail__action', { hasText: '置顶' }).first().click()
  await page.waitForTimeout(900)
  assert((await page.locator('body').innerText()).includes('取消置顶'), '详情页置顶后按钮变为取消置顶')
  await page.goBack()
  await page.waitForTimeout(1000)

  // 7. 删除到回收站
  await page.locator('.note-card', { hasText: NEW_TITLE }).first().click()
  await page.waitForTimeout(900)
  await page.locator('.detail__danger').click()
  await page.waitForTimeout(300)
  await confirmModal(page)
  await page.waitForTimeout(1300)
  assert(page.url().includes('pages/index/index'), '删除后返回首页')
  n = await cardCount(page)
  assert(n === 6, `软删除后首页卡片为 6 条（实际 ${n}）`)
  await shot(page, 'home-after-delete')

  // 8. 分类页
  await page.locator('uni-tabbar').getByText('分类', { exact: true }).click()
  await page.waitForTimeout(1000)
  let catText = await page.locator('body').innerText()
  assert(catText.includes('分类管理'), '进入分类页')
  await shot(page, 'category')
  await page.locator('.head__add').click()
  await page.waitForTimeout(500)
  await page.locator('.panel input').fill(NEW_CAT)
  await page.locator('.panel__btn--save').click()
  await page.waitForTimeout(1300)
  catText = await page.locator('body').innerText()
  assert(catText.includes(NEW_CAT), '新建分类成功并出现在列表')
  await shot(page, 'category-create')

  // 9. 统计页
  await page.locator('uni-tabbar').getByText('统计', { exact: true }).click()
  await page.waitForTimeout(1300)
  const statsText = await page.locator('body').innerText()
  assert(statsText.includes('数据统计') || statsText.includes('笔记总数') || statsText.includes('统计'), '进入数据统计页')
  await shot(page, 'stats')

  // 10. 我的
  await page.locator('uni-tabbar').getByText('我的', { exact: true }).click()
  await page.waitForTimeout(1200)
  const mineText = await page.locator('body').innerText()
  assert(mineText.includes('回收站') && mineText.includes('退出登录'), '进入个人中心')
  await shot(page, 'mine')

  // 11. 回收站与恢复
  await page.locator('.menu__item', { hasText: '回收站' }).click()
  await page.waitForTimeout(1200)
  let trashText = await page.locator('body').innerText()
  assert(trashText.includes(NEW_TITLE), '回收站包含刚删除的笔记')
  const trashRows = await page.locator('.trash .item').count()
  assert(trashRows === 2, `回收站条目为 2（实际 ${trashRows}）`)
  await shot(page, 'trash')
  await page.locator('.trash .item', { hasText: NEW_TITLE }).locator('.item__action', { hasText: '恢复' }).click()
  await page.waitForTimeout(1400)
  trashText = await page.locator('body').innerText()
  assert(!trashText.includes(NEW_TITLE), '恢复后新建笔记离开回收站')
  assert((await page.locator('.trash .item').count()) === 1, '恢复后回收站剩余 1 条')

  // 12. 退出登录
  await page.goBack()
  await page.waitForTimeout(1000)
  await page.locator('.logout').click()
  await page.waitForTimeout(300)
  await confirmModal(page)
  await page.waitForTimeout(1000)
  assert(page.url().includes('pages/login/login') || (await page.locator('.login__submit').count()) > 0, '退出登录返回登录页')
  await shot(page, 'logout')

  // 13. 异常态与重试：拦截 /api 请求模拟后端不可用
  await page.locator('.login__demo').click()
  await page.locator('.login__submit').click()
  await page.waitForTimeout(1400)
  assert(page.url().includes('pages/index/index'), '重新登录成功')
  await page.route('**/api/**', route => route.abort())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(1500)
  let offText = await page.locator('body').innerText()
  assert(offText.includes('加载失败') || offText.includes('网络'), '接口不可用时首页显示错误态')
  await shot(page, 'offline')
  const retry = page.locator('.error__btn')
  await retry.click()
  await page.waitForTimeout(1200)
  assert((await page.locator('body').innerText()).includes('加载失败') || (await page.locator('body').innerText()).includes('网络'), '后端仍不可用时重试保持错误态')
  await shot(page, 'offline-retry')
  await page.unroute('**/api/**')
  await retry.click()
  await page.waitForTimeout(1600)
  n = await cardCount(page)
  assert(n === 7, `后端恢复后重新加载成功，卡片 7 条（实际 ${n}）`)
  log('离线恢复验证通过')

  // 14. 清理：用接口删除新建笔记/分类，恢复演示库
  const token = await page.evaluate(() => localStorage.getItem('picknote_token'))
  if (token) {
    const h = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
    const list = await (await fetch(API_URL + '/notes?pageSize=50', { headers: h })).json()
    const note = (list.list || []).find(x => x.title === NEW_TITLE)
    if (note) {
      await fetch(API_URL + '/notes/' + note.id, { method: 'DELETE', headers: h })
      await fetch(API_URL + '/notes/' + note.id + '?hard=1', { method: 'DELETE', headers: h })
    }
    const cats = await (await fetch(API_URL + '/categories', { headers: h })).json()
    const cat = (cats.list || []).find(x => x.name === NEW_CAT)
    if (cat) await fetch(API_URL + '/categories/' + cat.id, { method: 'DELETE', headers: h })
    log('清理完成：已删除回归测试新建的笔记与分类')
  }

  await browser.close()
}

main().then(() => {
  fs.writeFileSync(path.join(OUT_DIR, 'H5端回归走查日志.txt'), '拾光笔记 H5 端回归走查日志\n执行日期：' + new Date().toISOString().slice(0, 10) + '\nNode.js：' + process.version + '\n目标地址：' + H5_URL + '\n\n' + logLines.join('\n') + '\n', 'utf8')
  console.log('全部通过，日志与截图输出到 ' + OUT_DIR)
}).catch(err => {
  try { fs.writeFileSync(path.join(OUT_DIR, 'H5端回归走查日志.txt'), logLines.join('\n') + '\nFAILED: ' + err.stack + '\n', 'utf8') } catch (e) {}
  console.error(err)
  process.exit(1)
})
