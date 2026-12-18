/**
 * 数据存储层（JSON 文件）
 * ------------------------------------------------------------
 * 为什么不直接用数据库：期末项目要求"解压即可复现"，SQLite/MySQL 需要
 * 安装服务或原生模块编译。这里用「内存对象 + 原子写文件」实现一个极简
 * 文档存储，接口与真实数据库的 DAO 保持一致，后续替换成 uniCloud / MySQL
 * 只需要改这一层。
 */
const fs = require('fs')
const path = require('path')

const DB_FILE = process.env.PICKNOTE_DB || path.join(__dirname, '..', 'data', 'db.json')

function emptyState () {
  return {
    meta: { revision: 0, userRevisions: {} },
    seq: { user: 0, note: 0, category: 0 },
    users: [],
    categories: [],
    notes: []
  }
}

let state = null

function load () {
  if (state) return state
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    state = Object.assign(emptyState(), parsed)
    state.seq = Object.assign(emptyState().seq, parsed.seq)
    state.meta = Object.assign({ revision: 0, userRevisions: {} }, parsed.meta)
    state.meta.userRevisions = state.meta.userRevisions || {}
    // 旧数据没有乐观锁版本号，读取时补齐为 1
    state.notes.forEach(n => { if (typeof n.version !== 'number') n.version = 1 })
  } catch (e) {
    state = emptyState()
    save()
  }
  return state
}

/** 原子写入：先写临时文件再 rename，避免进程中断导致 JSON 截断 */
function save () {
  const dir = path.dirname(DB_FILE)
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
  const tmp = DB_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8')
  fs.renameSync(tmp, DB_FILE)
}

function nextId (kind) {
  const s = load()
  s.seq[kind] = (s.seq[kind] || 0) + 1
  return s.seq[kind]
}

/**
 * 修订号：全局 revision 记录写操作总数；userRevisions[uid] 只统计该用户自己的数据，
 * 用于按用户判断断线期间是否漏掉同步事件。
 */
function revision (uid) {
  const meta = load().meta
  if (uid !== undefined && uid !== null) return (meta.userRevisions && meta.userRevisions[uid]) || 0
  return meta.revision || 0
}

function bumpRevision (uid) {
  const s = load()
  s.meta = s.meta || { revision: 0, userRevisions: {} }
  s.meta.userRevisions = s.meta.userRevisions || {}
  s.meta.revision = (s.meta.revision || 0) + 1
  if (uid !== undefined && uid !== null) {
    s.meta.userRevisions[uid] = (s.meta.userRevisions[uid] || 0) + 1
  }
  return s.meta.revision
}

/** 测试用：重置内存状态，不写盘 */
function __resetForTest () {
  state = emptyState()
  return state
}

module.exports = {
  DB_FILE,
  db () {
    return load()
  },
  save,
  nextId,
  revision,
  bumpRevision,
  __resetForTest
}
