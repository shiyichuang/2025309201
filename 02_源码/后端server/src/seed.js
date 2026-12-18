/**
 * 初始化演示数据：node src/seed.js [--force]
 * --force 会清空已有数据后重建（演示前重置状态用）
 */
const fs = require('fs')
const path = require('path')
const bcrypt = require('bcryptjs')

const DEFAULT_CATEGORIES = [
  { name: '学习', color: '#5B8FF9' },
  { name: '生活', color: '#61DDAA' },
  { name: '工作', color: '#F6BD16' }
]

const force = process.argv.includes('--force')
const DB_FILE = process.env.PICKNOTE_DB || path.join(__dirname, '..', 'data', 'db.json')

if (force && fs.existsSync(DB_FILE)) {
  fs.unlinkSync(DB_FILE)
  console.log('已清空旧数据:', DB_FILE)
}

const db = require('./db')
const data = db.db()

if (data.users.length > 0 && !force) {
  console.log('数据库已有用户，跳过初始化。如需重置请执行: npm run reset')
  process.exit(0)
}

const now = Date.now()
const day = 24 * 3600 * 1000
const iso = offset => new Date(now - offset).toISOString()

const user = {
  id: db.nextId('user'),
  username: 'demo',
  passwordHash: bcrypt.hashSync('demo123', 10),
  nickname: '郭宏昊',
  role: 'user',
  createdAt: iso(30 * day)
}
data.users.push(user)

const categories = DEFAULT_CATEGORIES.map(item => {
  const c = Object.assign({ id: db.nextId('category'), ownerId: user.id, createdAt: iso(30 * day) }, item)
  data.categories.push(c)
  return c
})

const notes = [
  {
    title: 'uni-app 页面生命周期与 onLoad 传参',
    content: 'onLoad(options) 接收路由参数，onShow 每次显示都会触发。\n列表页跳详情用 uni.navigateTo 并在 url 上带 ?id=，详情页 onLoad 里取 options.id 再请求接口。\n注意：switchTab 不能带参数。',
    categoryId: categories[0].id,
    pinned: true,
    createdAt: iso(6 * day),
    updatedAt: iso(2 * 3600 * 1000)
  },
  {
    title: '期末项目验收用例清单（初稿）',
    content: '1. 注册：用户名 4-16 位、密码字母+数字\n2. 登录失败提示统一\n3. 笔记增删改查、置顶排序\n4. 关键字搜索 + 分类筛选\n5. 越权访问他人笔记应被拒绝\n6. H5 与微信小程序两端跑通同一流程',
    categoryId: categories[2].id,
    pinned: true,
    createdAt: iso(4 * day),
    updatedAt: iso(5 * 3600 * 1000)
  },
  {
    title: '今天的三件小事',
    content: '早上去图书馆占座，中午吃了食堂二楼的酸菜鱼，晚上把接口文档补完。\n\n心情：稳。',
    categoryId: categories[1].id,
    pinned: false,
    createdAt: iso(3 * day),
    updatedAt: iso(3 * day)
  },
  {
    title: 'Flex 布局在 rpx 下的适配笔记',
    content: '父容器 display:flex 后子项默认不换行，需要 flex-wrap: wrap。\nrpx 以 750 设计稿为基准，1rpx = 屏幕宽度/750，所以在不同机型上等比缩放。\n列表卡片用 flex-direction: column + min-width: 0 解决文字溢出。',
    categoryId: categories[0].id,
    pinned: false,
    createdAt: iso(2 * day),
    updatedAt: iso(2 * day - 3600 * 1000)
  },
  {
    title: '后端接口约定（Node/Express）',
    content: '统一返回 { code, message, data } 结构；401 表示登录态失效，403 表示越权，409 表示状态冲突（重名、分类被占用）。\n请求头 Authorization: Bearer <token>。',
    categoryId: categories[2].id,
    pinned: false,
    createdAt: iso(1 * day),
    updatedAt: iso(1 * day)
  },
  {
    title: '周末计划',
    content: '把小程序端在真机上再跑一遍，重点看 tabBar 图标和安全区。',
    categoryId: categories[1].id,
    pinned: false,
    createdAt: iso(6 * 3600 * 1000),
    updatedAt: iso(6 * 3600 * 1000)
  }
]

notes.forEach(item => {
  data.notes.push(Object.assign({
    id: db.nextId('note'),
    ownerId: user.id,
    version: 1,
    deleted: false,
    deletedAt: null
  }, item))
})

// 回收站演示数据
data.notes.push({
  id: db.nextId('note'),
  ownerId: user.id,
  title: '（已删除）旧的课程表截图说明',
  content: '这周换教室了，原来的记录作废。',
  categoryId: null,
  pinned: false,
  version: 1,
  deleted: true,
  createdAt: iso(9 * day),
  updatedAt: iso(1 * day),
  deletedAt: iso(1 * day)
})

const secondUser = {
  id: db.nextId('user'),
  username: 'bobcat',
  passwordHash: bcrypt.hashSync('bob12345', 10),
  nickname: 'bobcat',
  role: 'user',
  createdAt: iso(30 * day)
}
data.users.push(secondUser)

DEFAULT_CATEGORIES.forEach(item => {
  data.categories.push({
    id: db.nextId('category'),
    ownerId: secondUser.id,
    name: item.name,
    color: item.color,
    createdAt: secondUser.createdAt
  })
})

db.save()
console.log(`初始化完成：用户 ${data.users.length}，分类 ${data.categories.length}，笔记 ${data.notes.length}`)
console.log('演示账号: demo / demo123')
