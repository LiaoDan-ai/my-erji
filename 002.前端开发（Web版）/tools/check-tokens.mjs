#!/usr/bin/env node
/**
 * check-tokens.mjs —— CSS 变量审计
 *
 * 背景：未定义的 CSS 变量不会报错，只会让那条声明失效
 * （例如 border-color 退回 currentColor → 边框变黑；
 *   background 退回 transparent → 图表整条看不见）。
 * 本项目已经因此出过两次可见 bug，所以固化成检查脚本。
 *
 * 用法：node tools/check-tokens.mjs
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.(css|js)$/.test(name)) out.push(p);
  }
  return out;
}

const tokens = readFileSync(join(ROOT, 'css/tokens.css'), 'utf8');
const defined = new Set([...tokens.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map(m => m[1]));

/* 局部作用域变量：在某条规则内部定义，不是全局令牌 */
const SCOPED = new Set(['--bc', '--col-bg', '--col-c', '--mood-color', '--field-bg']);

const used = new Map();
for (const file of walk(ROOT)) {
  const src = readFileSync(file, 'utf8');
  for (const m of src.matchAll(/var\(\s*(--[a-zA-Z0-9-]+)/g)) {
    if (!used.has(m[1])) used.set(m[1], new Set());
    used.get(m[1]).add(file.replace(ROOT + '\\', '').replace(ROOT + '/', ''));
  }
}

const missing = [...used.entries()]
  .filter(([name]) => !defined.has(name) && !SCOPED.has(name))
  .sort();

const unused = [...defined].filter(n => !used.has(n)).sort();

console.log(`令牌定义 ${defined.size} 个 · 被引用 ${used.size} 个`);
if (missing.length) {
  console.log(`\n✗ 引用了但未定义（会导致样式静默失效）：`);
  for (const [name, files] of missing) {
    console.log(`   ${name}  →  ${[...files].join(', ')}`);
  }
  process.exit(1);
}
if (unused.length) {
  console.log(`\n· 定义了但没用到：${unused.join(', ')}`);
}
console.log('\n✓ 全部变量引用都有定义');
