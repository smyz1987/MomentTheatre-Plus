// 本机 Edge 无头驱动：开页面 → 跑一段 JS（文件）→ 存图 → 打印结果。
// 用法：node tests/edge-cdp.mjs <url> [expr.js] [shot.png] [width] [waitMs] [repeat]
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const url = process.argv[2];
const exprFile = process.argv[3] || '';
const shot = process.argv[4] ? resolve(process.argv[4]) : '';
const width = Number(process.argv[5] || 420);
const waitMs = Number(process.argv[6] || 3000);
const repeat = Number(process.argv[7] || 1);
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 24000 + (process.pid % 20000);
const profile = await mkdtemp(join(tmpdir(), `edge-cdp-${process.pid}-`));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let edgeProc, cdp;

class CDP {
  constructor(target) { this.ws = new WebSocket(target); this.nextId = 1; this.pending = new Map();
    this.ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)); if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result || {}); } }); }
  open() { return new Promise((res, rej) => { this.ws.addEventListener('open', res, { once: true }); this.ws.addEventListener('error', rej, { once: true }); }); }
  send(method, params = {}) { const id = this.nextId++; return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr, awaitPromise = true) { const out = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise });
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text); return out.result?.value; }
}

async function findPage() {
  for (let i = 0; i < 250; i++) { try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = list.find(x => x.type === 'page'); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(120); }
  throw new Error('Edge CDP 目标没出现');
}

const expr = exprFile ? await readFile(resolve(exprFile), 'utf8') : '(() => JSON.stringify({ title: document.title, vw: innerWidth }))()';
try {
  edgeProc = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--remote-allow-origins=*',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  cdp = new CDP((await findPage()).webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: Math.round(width * 2.1), deviceScaleFactor: 2, mobile: width < 700 });
  await cdp.send('Page.navigate', { url });
  await sleep(waitMs);
  for (let round = 0; round < repeat; round++) {
    const value = await cdp.eval(expr);
    console.log(typeof value === 'string' ? value : JSON.stringify(value));
    if (shot) { const img = await cdp.send('Page.captureScreenshot', { format: 'png' }); const { writeFileSync } = await import('node:fs');
      writeFileSync(repeat > 1 ? shot.replace(/\.png$/, '-' + round + '.png') : shot, Buffer.from(img.data, 'base64')); }
    if (round + 1 < repeat) await sleep(waitMs);
  }
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(300);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
