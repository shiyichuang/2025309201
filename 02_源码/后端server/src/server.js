const path = require('path')
const http = require('http')
const { createApp } = require('./app')
const db = require('./db')
const { initSync } = require('./sync')

const PORT = Number(process.env.PORT) || 3000
const app = createApp()

if (db.db().users.length === 0) {
  require('./seed')
}

const server = http.createServer(app)
initSync(server)

server.listen(PORT, () => {
  console.log('==============================================')
  console.log(' 拾光笔记 PickNote 后端服务已启动')
  console.log(` 监听地址: http://localhost:${PORT}`)
  console.log(` 健康检查: http://localhost:${PORT}/api/health`)
  console.log(` 实时同步: ws://localhost:${PORT}/ws`)
  console.log(` 数据文件: ${path.resolve(db.DB_FILE)}`)
  console.log(' 演示账号: demo / demo123')
  console.log('==============================================')
})
