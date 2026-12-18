// vue.config.js —— uni-app CLI 工程配置
const path = require('path')

process.env.UNI_CLI_CONTEXT = __dirname

/**
 * uni-app 的 vue-loader 使用内置（已打补丁）的 @vue/component-compiler-utils。
 * HBuilderX 内部会自动完成映射，纯 npm 工程需要手动指向内置副本，
 * 否则模板编译会报 "Export 'recyclableRender' is not defined"。
 */
const moduleAlias = require('module-alias')
moduleAlias.addAlias(
  '@vue/component-compiler-utils',
  path.join(__dirname, 'node_modules/@dcloudio/vue-cli-plugin-uni/packages/@vue/component-compiler-utils')
)

module.exports = {
  transpileDependencies: ['@dcloudio/uni-ui']
}
