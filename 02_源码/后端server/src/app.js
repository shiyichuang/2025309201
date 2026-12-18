/**
 * Express 应用装配入口
 * 单独抽出 createApp 便于自动化测试直接复用（不占用固定端口）
 */
const express = require('express')
const cors = require('cors')

function createApp () {
  const app = express()

  app.disable('x-powered-by')
  app.use(cors())
  app.use(express.json({ limit: '200kb' }))

  // 极简访问日志：method path status 耗时，测试与排障都靠它
  app.use((req, res, next) => {
    const start = Date.now()
    res.on('finish', () => {
      const line = `[api] ${req.method} ${req.originalUrl} -> ${res.statusCode} ${Date.now() - start}ms`
      if (process.env.NODE_ENV !== 'test') console.log(line)
    })
    next()
  })

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, service: 'picknote-server', time: new Date().toISOString() })
  })

  app.use('/api/auth', require('./routes/auth'))
  app.use('/api/notes', require('./routes/notes'))
  app.use('/api/categories', require('./routes/categories'))
  app.use('/api/stats', require('./routes/stats'))

  app.use('/api', (req, res) => {
    res.status(404).json({ code: 'API_NOT_FOUND', message: `接口不存在: ${req.method} ${req.originalUrl}` })
  })

  // 统一错误出口：JSON 解析失败等
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ code: 'INVALID_JSON', message: '请求体不是合法 JSON' })
    }
    console.error('[error]', err)
    res.status(500).json({ code: 'SERVER_ERROR', message: '服务器内部错误' })
  })

  return app
}

module.exports = { createApp }
