// 1.20 端到端核对：在沙箱里点真·「生成番外」，数它到底发了几枪、标题要求有没有就在正文那一枪里。
// 额度空着也没关系——403 是生成前被拒，不扣次，但请求体和次数照样能证明管道通不通。
// 用法：node tests/mt-120-check.mjs [--words=800]
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const argv = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = (argv.base || 'http://127.0.0.1:8099').replace(/\/$/, '');
const words = argv.words || 800;
const brief = `复殉职这件事：旧灯塔最后一次停电，守灯人把三十年前那份事故报告读给接班人听。写实、克制，结尾停在一个动作上。`;
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 24000 + (process.pid % 20000);
const profile = await mkdtemp(join(tmpdir(), `mt120-${process.pid}-`));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let edgeProc, cdp;

class CDP {
  constructor(t) { this.ws = new WebSocket(t); this.nextId = 1; this.pending = new Map();
    this.ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)); if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result || {}); } }); }
  open() { return new Promise((res, rej) => { this.ws.addEventListener('open', res, { once: true }); this.ws.addEventListener('error', rej, { once: true }); }); }
  send(method, params = {}) { const id = this.nextId++; return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr) { const o = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (o.exceptionDetails) throw new Error(o.exceptionDetails.exception?.description || o.exceptionDetails.text); return o.result?.value; }
}
async function findPage() {
  for (let i = 0; i < 250; i++) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find(x => x.type === 'page'); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(120); }
  throw new Error('Edge CDP 目标没出现');
}

const WATCH = `(async () => {
  if (window.__watch) return '已在';
  window.__watch = [];
  const f = window.fetch;
  window.fetch = (input, init) => {
    const url = String(input || '');
    if (url.includes('/api/backends/chat-completions/generate')) {
      let b = null; try { b = JSON.parse(init && init.body); } catch {}
      const rec = { at: Date.now(), model: b?.model, max: b?.max_tokens, msgs: (b?.messages || []).length,
        有标题要求: JSON.stringify(b?.messages || '').includes('必须同时包含作品标题和完整内容'),
        有思考参数: JSON.stringify(b || {}).includes('reasoning_effort'), 尾巴: String((b?.messages || []).at(-1)?.content || '').slice(-40) };
      window.__watch.push(rec);
      return f(input, init).then(r => { rec.http = r.status; return r; }, e => { rec.threw = String(e).slice(0, 60); throw e; });
    }
    return f(input, init);
  };
  return '挂好';
})()`;

const OPEN = `(async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  document.getElementById('shunxi-plus-launcher')?.click();
  await wait(1600);
  const sr = document.getElementById('shunxi-plus-root')?.shadowRoot;
  const dialog = sr?.querySelector('dialog');
  // 全新档案第一次打开会走九步导览，导览期间面板是 inert 的，先跳过再驱动。
  const skip = Array.from(dialog?.querySelectorAll('button') || []).find(b => b.textContent.trim() === '跳过');
  if (skip) { skip.click(); await wait(900); }
  const tabs = Array.from(dialog?.querySelectorAll('.tabs button') || []);
  tabs.find(b => b.textContent.trim() === '设置')?.click();
  await wait(1000);
  const wordsBox = Array.from(dialog.querySelectorAll('input[type="number"]')).find(i => (i.closest('label')?.textContent || '').includes('目标正文字数'));
  if (wordsBox) { wordsBox.value = '${words}'; wordsBox.dispatchEvent(new Event('input', { bubbles: true })); wordsBox.dispatchEvent(new Event('change', { bubbles: true })); }
  tabs.find(b => b.textContent.trim() === '番外')?.click();
  await wait(1000);
  const ta = dialog.querySelector('.composer textarea');
  ta?.focus();
  return JSON.stringify({ 面板: Boolean(dialog?.open), 找到字数框: Boolean(wordsBox), 找到正文框: Boolean(ta), 已聚焦: sr?.activeElement === ta });
})()`;

const FIRE = `(() => {
  const dialog = document.getElementById('shunxi-plus-root')?.shadowRoot?.querySelector('dialog');
  const btn = Array.from(dialog?.querySelectorAll('button') || []).find(b => b.textContent.trim() === '生成番外');
  if (!btn) return '没有生成按钮';
  btn.click();
  return '已点';
})()`;

const READ = `JSON.stringify({
  请求数: window.__watch.length, 明细: window.__watch,
  面板状态: (document.getElementById('shunxi-plus-root')?.shadowRoot?.querySelector('.task-bar')?.textContent || '').trim().slice(0, 40),
  流式字数: (document.getElementById('shunxi-plus-root')?.shadowRoot?.querySelector('.stream-output')?.textContent || '').length,
  悬浮球: document.getElementById('shunxi-plus-launcher')?.className || null,
})`;

try {
  edgeProc = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--remote-allow-origins=*', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  cdp = new CDP((await findPage()).webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  const console_lines = [];
  cdp.ws.addEventListener('message', e => { const m = JSON.parse(String(e.data));
    if (m.method === 'Runtime.consoleAPICalled') console_lines.push(m.params.type + ': ' + m.params.args.map(x => x.value ?? x.description ?? x.type).join(' ').slice(0, 130));
    if (m.method === 'Runtime.exceptionThrown') console_lines.push('异常: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 170)); });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 1300, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: base });
  for (let i = 0; i < 40; i++) { await sleep(2000); try { if (JSON.parse(await cdp.eval('JSON.stringify(Boolean(document.getElementById("shunxi-plus-launcher")))')) === 'true') break; } catch {} }
  console.log('观察 ' + await cdp.eval(WATCH));
  console.log('打开 ' + await cdp.eval(OPEN));
  await cdp.send('Input.insertText', { text: brief });
  const mark = console_lines.length;
  console.log('发枪 ' + await cdp.eval(FIRE));
  console.log('草稿 ' + await cdp.eval(`JSON.stringify((document.getElementById('shunxi-plus-root')?.shadowRoot?.querySelector('.composer textarea')?.value||'').length)`));
  for (let i = 0; i < 12; i++) { await sleep(5000); const r = JSON.parse(await cdp.eval(READ)); console.log('  ' + i * 5 + 's ' + JSON.stringify(r).slice(0, 260)); if (r.请求数 >= 2) break; }
  console.log('点击后日志 ' + JSON.stringify(console_lines.slice(mark).filter(l => !/Duplicate slash|RabbitMirror/.test(l)), null, 1));
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(300);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
