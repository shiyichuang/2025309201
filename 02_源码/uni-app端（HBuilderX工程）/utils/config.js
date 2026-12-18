/**
 * 运行配置
 * 说明：
 * 1) H5 与微信开发者工具调试时，后端地址用 localhost 即可；
 * 2) 真机预览时需把 BASE_URL 改成电脑的局域网 IP（如 http://192.168.1.8:3000），
 *    并在微信开发者工具中勾选"不校验合法域名"；
 * 3) 正式发布需在小程序后台配置 request 合法域名并使用 https。
 */
export const BASE_URL = 'http://localhost:3000'

export const STORAGE_KEYS = {
  token: 'picknote_token',
  user: 'picknote_user',
  draft: 'picknote_edit_draft'
}

export const PAGE_SIZE = 20
