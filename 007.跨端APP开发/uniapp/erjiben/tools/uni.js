#!/usr/bin/env node
/**
 * uni CLI 启动包装器。
 *
 * 为什么需要它
 *   uni CLI 在加载 vite.config.js **之前**就会设好 process.env.UNI_INPUT_DIR
 *   （默认指向 ./src），所以在 vite.config.js 里改这个变量是无效的。
 *   必须在 CLI 进程启动**之前**设好环境变量 —— 也就是在这里。
 *
 * 同时把产物目录对齐 HBuilderX（unpackage/dist/<mode>/<platform>），
 * 这样微信开发者工具导入哪个目录都一样。
 *
 * 用法：node tools/uni.js build -p mp-weixin
 */
const { spawn } = require('node:child_process')
const path = require('node:path')

const args = process.argv.slice(2)
const platform = (() => {
  const i = args.indexOf('-p')
  if (i >= 0 && args[i + 1]) return args[i + 1]
  return 'mp-weixin'
})()
const mode = args.includes('build') ? 'build' : 'dev'

// 源码目录：uni CLI 默认就是 ./src，与 HBuilderX 的布局一致，
// 这里不要覆盖 —— 覆盖成 '.' 会让 CLI 和 HBuilderX 读两份不同的源码。
process.env.UNI_INPUT_DIR = process.env.UNI_INPUT_DIR || 'src'
// 产物目录与 HBuilderX 一致
process.env.UNI_OUTPUT_DIR =
  process.env.UNI_OUTPUT_DIR || `unpackage/dist/${mode}/${platform}`

const root = path.resolve(__dirname, '..')
const cli = path.join(root, 'node_modules', '@dcloudio', 'vite-plugin-uni', 'dist', 'cli', 'index.js')

console.log(`[uni] 源码目录：${process.env.UNI_INPUT_DIR}`)
console.log(`[uni] 产物目录：${process.env.UNI_OUTPUT_DIR}`)

const child = spawn(process.execPath, [cli, ...args], {
  stdio: 'inherit',
  cwd: root,
  env: process.env,
})
child.on('exit', (code) => process.exit(code ?? 0))
