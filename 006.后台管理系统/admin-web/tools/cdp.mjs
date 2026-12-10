/**
 * cdp.mjs —— 用 Chrome DevTools Protocol 驱动本机 Edge/Chrome（仅开发期验证用）
 * 不依赖任何 npm 包：Node 内置 fetch + WebSocket 即可。
 *
 * 用法：
 *   node tools/cdp.mjs shot <url> <out.png> [width] [height] [waitSelector] [actions.json]
 *   node tools/cdp.mjs eval <url> <js表达式>
 */
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const EDGE_CANDIDATES = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
];
const edge = EDGE_CANDIDATES.find(p => existsSync(p));
if (!edge) { console.error('找不到浏览器'); process.exit(1); }

const PORT = 9333 + Math.floor(Math.random() * 400);

export async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'cdp-'));
  const proc = spawn(edge, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check',
    'about:blank',
  ], { stdio: 'ignore', detached: false });

  let info = null;
  for (let i = 0; i < 100; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      info = await res.json();
      break;
    } catch { await new Promise(r => setTimeout(r, 100)); }
  }
  if (!info) { proc.kill(); throw new Error('浏览器启动失败'); }
  return { proc, profile, info };
}

export class Session {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.events = []; }
  static async attach(targetUrl) {
    const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(targetUrl)}`, { method: 'PUT' });
    const target = await res.json();
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
    const s = new Session(ws);
    ws.onmessage = ev => {
      const msg = JSON.parse(ev.data);
      if (msg.id && s.pending.has(msg.id)) {
        const { ok, bad } = s.pending.get(msg.id);
        s.pending.delete(msg.id);
        msg.error ? bad(new Error(msg.error.message)) : ok(msg.result);
      } else if (msg.method) {
        s.events.push(msg);
      }
    };
    s.targetId = target.id;
    return s;
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((ok, bad) => {
      this.pending.set(id, { ok, bad });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); bad(new Error('超时: ' + method)); } }, 20000);
    });
  }
  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval 异常');
    return r.result?.value;
  }
  async waitFor(selector, timeout = 8000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const ok = await this.evaluate(`!!document.querySelector(${JSON.stringify(selector)})`);
      if (ok) return true;
      await new Promise(r => setTimeout(r, 120));
    }
    return false;
  }
  close() { try { this.ws.close(); } catch { /* ignore */ } }
}

export async function closeBrowser(proc, profile) {
  try { proc.kill(); } catch { /* ignore */ }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
}

/* —— CLI —— */
if (process.argv[1] && process.argv[1].endsWith('cdp.mjs')) {
  const [cmd, url, out, w = '390', h = '844', waitSel = '', actionsFile = ''] = process.argv.slice(2);
  const { proc, profile } = await launch();
  const errors = [];
  try {
    const s = await Session.attach(url);
    await s.send('Page.enable');
    await s.send('Runtime.enable');
    await s.send('Log.enable');
    await s.send('Emulation.setDeviceMetricsOverride', {
      width: Number(w), height: Number(h), deviceScaleFactor: 2, mobile: Number(w) < 700,
    });
    await s.send('Page.navigate', { url });
    await new Promise(r => setTimeout(r, 400));
    if (waitSel) {
      const found = await s.waitFor(waitSel, 10000);
      if (!found) errors.push('等待选择器超时: ' + waitSel);
    }
    await new Promise(r => setTimeout(r, 600));

    if (actionsFile && existsSync(actionsFile)) {
      const steps = JSON.parse(readFileSync(actionsFile, 'utf8'));
      // {RAND} 占位符：替换成随机后缀，避免重复跑同一个场景时撞「用户名已占用」
      const rand = Math.random().toString(36).slice(2, 8);
      for (const step of steps) {
        if (step.type) step.type[1] = String(step.type[1] ?? '').replace(/\{RAND\}/g, rand);
        if (step.eval) step.eval = String(step.eval).replace(/\{RAND\}/g, rand);
        try {
          if (step.goto) {
            await s.send('Page.navigate', { url: step.goto });
            await new Promise(r => setTimeout(r, step.after || 900));
          }
          else if (step.reload) {
            await s.send('Page.reload', { ignoreCache: !!step.hard });
            await new Promise(r => setTimeout(r, step.after || 1200));
          }
          else if (step.designPage) {
            await s.evaluate(`(()=>{const id=${JSON.stringify(step.designPage)};document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.getAttribute('data-id')===id));const st=document.getElementById('stage');if(st)st.style.transform='scale(1)';const a=document.querySelector('.page.active');if(a){if(st)st.style.height=a.offsetHeight+'px';const vp=document.getElementById('viewport');if(vp)vp.style.height=a.offsetHeight+'px';}})()`);
            await new Promise(r => setTimeout(r, step.after || 500));
          }
          else if (step.shot) {
            const sh = await s.send('Page.captureScreenshot', { format: 'png' });
            writeFileSync(step.shot, Buffer.from(sh.data, 'base64'));
            console.log('  → ' + step.shot);
          }
          else if (step.click) {
            const box = await s.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(step.click)}); if(!e) return null; const r = e.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`);
            if (!box) { errors.push('找不到元素: ' + step.click); continue; }
            await s.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
            await s.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 });
          } else if (step.type) {
            const [sel, text] = step.type;
            await s.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if(e){ e.focus(); if(e.select) e.select(); } })()`);
            for (const ch of String(text)) {
              await s.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ch });
              await s.send('Input.dispatchKeyEvent', { type: 'keyUp', text: ch });
            }
          } else if (step.env) {
            // 运行时注入环境变量到页面 —— 敏感值（如口令）只存在于进程环境，
            // 不写进场景文件，避免落盘
            // 注意：fromEntries 吃的是 [[k, v]] 数组，不是对象字面量
            const pairs = Object.entries(step.env)
              .map(([k, v]) => `[${JSON.stringify(k)}, ${JSON.stringify(process.env[v] ?? '')}]`)
              .join(',');
            await s.evaluate(`(() => { window.__ENV__ = Object.fromEntries([${pairs}]); })()`);
          } else if (step.eval) {
            const v = await s.evaluate(step.eval);
            console.log('EVAL →', JSON.stringify(v));
          } else if (step.scroll) {
            await s.evaluate(`window.scrollTo(0, ${Number(step.scroll)})`);
          } else if (step.media) {
            await s.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: step.media }] });
          } else if (step.hash) {
            await s.evaluate(`location.hash = ${JSON.stringify(step.hash)}`);
            await new Promise(r => setTimeout(r, step.after || 700));
          }
          else if (step.wait) await new Promise(r => setTimeout(r, step.wait));
        } catch (e) { errors.push('步骤失败: ' + JSON.stringify(step) + ' → ' + e.message); }
      }
    }

    for (const ev of s.events) {
      if (ev.method === 'Runtime.exceptionThrown') {
        errors.push('JS 异常: ' + (ev.params.exceptionDetails?.exception?.description || ev.params.exceptionDetails?.text));
      }
      if (ev.method === 'Runtime.consoleAPICalled' && ev.params.type === 'error') {
        errors.push('console.error: ' + ev.params.args.map(a => a.value || a.description).join(' '));
      }
      if (ev.method === 'Log.entryAdded' && ev.params.entry.level === 'error') {
        errors.push('log: ' + ev.params.entry.text + ' ' + (ev.params.entry.url || ''));
      }
    }

    if (out) {
      const shot = await s.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      writeFileSync(out, Buffer.from(shot.data, 'base64'));
      console.log('截图已保存: ' + out);
    }
    if (errors.length) {
      console.log('\n=== 发现 ' + errors.length + ' 个问题 ===');
      errors.forEach(e => console.log(' • ' + e));
    } else {
      console.log('\n✓ 没有控制台错误');
    }
    s.close();
  } finally {
    await closeBrowser(proc, profile);
  }
}
