// 把 src/styles.css + src/column.js 拼成 client.js（ModuleLoader 单文件）。
// 用法：node build.cjs   （或 ELECTRON_RUN_AS_NODE=1 <electron> build.cjs）
const fs = require('node:fs')
const path = require('node:path')

const dir = __dirname
const cssPath = path.join(dir, 'src', 'styles.css')
const colPath = path.join(dir, 'src', 'column.js')
const outPath = path.join(dir, 'client.js')

const css = fs.readFileSync(cssPath, 'utf8')
const column = fs.readFileSync(colPath, 'utf8')

if (css.includes('`')) throw new Error('styles.css 含反引号，模板串会提前闭合')
if (!column.includes('/*__CSS__*/')) throw new Error('src/column.js 缺少 /*__CSS__*/ 占位符')

const out = column.replace('/*__CSS__*/', JSON.stringify(css))
fs.writeFileSync(outPath, out, 'utf8')

console.log('built client.js', out.length, 'bytes  (css', css.length, 'bytes)')
