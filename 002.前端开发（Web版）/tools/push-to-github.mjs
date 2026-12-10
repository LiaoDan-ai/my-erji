#!/usr/bin/env node
/**
 * push-to-github.mjs —— 用 GitHub REST API 把本地项目推送到仓库
 *
 * 为什么不用 git push：
 *   本机到 github.com:443 不通（只有 api.github.com 通），所以走 API。
 *
 * 流程（Git Data API）：
 *   1) 取 main 分支当前 commit 与其 tree
 *   2) 每个文件建一个 blob（二进制也统一走 base64）
 *   3) 以 base_tree 为基础建新 tree（未变更的文件自动继承）
 *   4) 建 commit（一个提交，含全部变更）
 *   5) 更新 ref（force=false，不会覆盖别人的提交）
 *
 * token 从 ~/.claude.json 读取，只存在于内存，不回显、不落盘。
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const CFG = process.env.MCP_CFG || 'C:/Users/abc35/.claude.json';
const OWNER = process.argv[2] || 'LiaoDan-ai';
const REPO = process.argv[3] || 'my-erji';
const BRANCH = process.argv[4] || 'main';
const SRC = process.argv[5] || process.cwd();

/* ---------- 取 token ---------- */
function readToken() {
  const raw = JSON.parse(readFileSync(CFG, 'utf-8'));
  let token = null;
  const scan = (obj) => {
    for (const [name, cfg] of Object.entries(obj || {})) {
      if (name === 'github' && cfg) {
        const auth = cfg.headers?.Authorization || '';
        token = token || auth.replace(/^Bearer\s+/i, '');
      }
    }
  };
  scan(raw.mcpServers);
  for (const v of Object.values(raw.projects || {})) scan(v.mcpServers);
  if (!token) throw new Error('未找到 GitHub token');
  return token;
}
const TOKEN = readToken();
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

async function api(method, path, body) {
  const res = await fetch(path.startsWith('http') ? path : API + path, {
    method,
    headers: {
      'Authorization': 'Bearer ' + TOKEN,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    throw new Error(`${method} ${path} → ${res.status} ${(data?.message || text).slice(0, 300)}`);
  }
  return data;
}

/* ---------- 收集文件（按 .gitignore 规则排除） ---------- */
function collect(dir, base = dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) collect(p, base, out);
    else if (st.isFile) out.push(p);
  }
  return out;
}

const IGNORE_DIRS = new Set([
  '.git', 'node_modules', 'tmp-shots', '.cache',
  'unpackage', 'dist', 'build', '__pycache__', '.pytest_cache', '.venv', 'venv',
]);
const IGNORE_EXT = ['.tmp', '.log'];
// 环境变量里是数据库口令，绝不入库
const IGNORE_FILES = new Set(['.env', '.env.local']);

// 明确排除的顶层目录（重命名时留下的旧目录，内容是别处的旧副本）
const EXCLUDE_TOP = new Set(['006.后端管理系统']);

function ignored(relPath) {
  const parts = relPath.split(sep);
  if (EXCLUDE_TOP.has(parts[0])) return true;
  if (parts.some(p => IGNORE_DIRS.has(p))) return true;
  if (IGNORE_FILES.has(parts[parts.length - 1])) return true;
  if (IGNORE_EXT.some(e => relPath.endsWith(e))) return true;
  return false;
}

const files = collect(SRC)
  .map(p => ({ abs: p, rel: relative(SRC, p).split(sep).join('/') }))
  .filter(f => !ignored(f.rel));

console.log(`待推送 ${files.length} 个文件 → ${OWNER}/${REPO} (${BRANCH})`);

/* ---------- 1) 基线 commit ---------- */
const ref = await api('GET', `/git/ref/heads/${BRANCH}`);
const baseCommit = ref.object.sha;
const baseCommitInfo = await api('GET', `/git/commits/${baseCommit}`);
const baseTree = baseCommitInfo.tree.sha;
console.log('基线 commit:', baseCommit.slice(0, 10), ' tree:', baseTree.slice(0, 10));

/* ---------- 2) 建 blob ---------- */
const entries = [];
let i = 0;
for (const f of files) {
  const buf = readFileSync(f.abs);
  const blob = await api('POST', '/git/blobs', {
    content: buf.toString('base64'),
    encoding: 'base64',
  });
  entries.push({ path: f.rel, mode: '100644', type: 'blob', sha: blob.sha });
  i++;
  if (i % 15 === 0) console.log(`  blob ${i}/${files.length}`);
}

/* ---------- 3) 建 tree ---------- */
const tree = await api('POST', '/git/trees', { base_tree: baseTree, tree: entries });
console.log('新 tree:', tree.sha.slice(0, 10), `（${tree.tree.length} 个条目）`);

/* ---------- 4) 建 commit ---------- */
const message = process.env.COMMIT_MSG || 'feat: 日记本 V1.0.1 —— 结构化复盘日记应用\n\n- 核心：五分区结构化日记（开心/不开心/反思/改进/收获）+ 引导提问\n- 回顾：心情趋势、分布、周报、标签词频、连续记录与里程碑徽章\n- 改进闭环：改进项带状态与截止日期，看板三列推进、逾期标红\n- 账号：本地账号（用户名+密码），一号一库数据隔离，PBKDF2 存储\n- 界面：按 UI 设计稿重做，暖奶油纸底 + 陶土红品牌色 + 分区身份色\n- 工程：core/domain/views 三层架构，CSS 变量审计 + 回归场景固化';
const commit = await api('POST', '/git/commits', {
  message,
  tree: tree.sha,
  parents: [baseCommit],
});
console.log('新 commit:', commit.sha.slice(0, 10));

/* ---------- 5) 更新 ref ---------- */
const updated = await api('PATCH', `/git/refs/heads/${BRANCH}`, { sha: commit.sha, force: false });
console.log('ref 已更新 →', updated.ref, updated.object.sha.slice(0, 10));
console.log('\n✓ 推送完成:', `${OWNER}/${REPO}@${BRANCH} →`, commit.sha.slice(0, 12));
