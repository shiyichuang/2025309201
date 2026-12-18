/**
 * 兼容性补丁：微信开发者工具 2.02 + 新版基础库下，uni-app 2 产物中的
 * core-js DOMException polyfill 在 DOMException 全局未定义时会读取 undefined.prototype
 * 导致小程序白屏（app.js 报错 Cannot read properties of undefined (reading 'prototype')）。
 * 该脚本在生成的 app.js 顶层注入 DOMException 占位构造器，随后由 polyfill 正常接管。
 *
 * 用法：node tools/patch-mp-dom-exception.js [app.js 路径]
 * 默认路径：02_源码/uni-app端（npm工程）/dist/build/mp-weixin/app.js
 */
const fs = require('fs')
const path = require('path')

const target = process.argv[2] || path.join(__dirname, '..', '02_源码', 'uni-app端（npm工程）', 'dist', 'build', 'mp-weixin', 'app.js')
const SHIM = "typeof globalThis!=='undefined'&&typeof globalThis.DOMException==='undefined'&&(globalThis.DOMException=function DOMException(){});\n"

if (!fs.existsSync(target)) {
  console.error('[patch-mp-dom-exception] 找不到产物：' + target)
  process.exit(1)
}
const src = fs.readFileSync(target, 'utf8')
if (src.includes("typeof globalThis.DOMException==='undefined'")) {
  console.log('[patch-mp-dom-exception] 已存在兼容语句，跳过：' + target)
} else {
  fs.writeFileSync(target, SHIM + src, 'utf8')
  console.log('[patch-mp-dom-exception] 已注入 DOMException 兼容语句：' + target)
}
