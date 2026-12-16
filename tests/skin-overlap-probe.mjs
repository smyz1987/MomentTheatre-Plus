// 结构皮肤重叠探针：同一主题在「真酒馆」与「瞬息阅读区」里，标题/正文/装饰图的实际盒子位置。
// 用法：node tests/skin-overlap-probe.mjs <reader.html> <tavern.html> [宽度...]
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const reader = resolve(process.argv[2] || 'tests/chenji-reader.html');
const tavern = resolve(process.argv[3] || 'tests/chenji-tavern.html');
const widths = (process.argv.slice(4).length ? process.argv.slice(4) : ['420', '1264']).map(Number);
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 24000 + (process.pid % 20000);
const profile = await mkdtemp(join(tmpdir(), `skin-overlap-${process.pid}-`));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let edgeProc, cdp;

class CDP {
  constructor(url) { this.ws = new WebSocket(url); this.nextId = 1; this.pending = new Map();
    this.ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)); if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result || {}); } }); }
  open() { return new Promise((res, rej) => { this.ws.addEventListener('open', res, { once: true }); this.ws.addEventListener('error', rej, { once: true }); }); }
  send(method, params = {}) { const id = this.nextId++; return new Promise((resolve2, reject) => { this.pending.set(id, { resolve: resolve2, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr) { const out = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text); return out.result?.value; }
}

const PROBE = `(() => {
  const box = el => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
  const pseudo = (el, p) => { const s = getComputedStyle(el, p); if (s.content === 'none' || s.content === 'normal') return null;
    const host = el.getBoundingClientRect(); const h = parseFloat(s.height) || 0, w = parseFloat(s.width) || 0;
    const l = s.left === 'auto' ? host.left : host.left + parseFloat(s.left);
    const t = s.top === 'auto' ? (s.bottom !== 'auto' ? host.bottom - (parseFloat(s.bottom) || 0) - h : host.top) : host.top + parseFloat(s.top);
    return { l: Math.round(l), t: Math.round(t), w: Math.round(w), h: Math.round(h), img: (s.backgroundImage.match(/ml_df_\\d/) || [])[0] || s.content.slice(0, 18) }; };
  const grab = (sel, label) => { const el = document.querySelector(sel); if (!el) return { sel, missing: true };
    const s = getComputedStyle(el);
    return { label, sel, rect: box(el), mt: s.marginTop, pt: s.paddingTop, ct: s.containerType, before: pseudo(el, '::before'), after: pseudo(el, '::after') }; };
  const targets = [['.chapter', '章节'], ['.paper', '纸卡'], ['.tavern-chat', '聊天壳'], ['.mes', '楼层'], ['.mes_block', '消息块'], ['.mes_text', '正文容器'], ['.prose-title', '标题'], ['.paragraph', '第一段']];
  const out = { vw: innerWidth, items: targets.map(t => grab(t[0], t[1])), overflowX: document.scrollingElement.scrollWidth - document.documentElement.clientWidth };
  const titleEl = document.querySelector('.prose-title');
  if (titleEl) { const s = getComputedStyle(titleEl); out.title = { ti: s.textIndent, ls: s.letterSpacing, tf: s.transform, ws: s.whiteSpace, w: s.width, ml: s.marginLeft, pl: s.paddingLeft, ov: s.overflow, clip: s.clipPath, of: s.textOverflow }; }
  const body = document.querySelector('.mes_text');
  if (body) out.tavernItems = [['#chat', '聊天'], ['.mes', '楼层'], ['.mes_block', '消息块'], ['.mes_text', '正文容器'], ['p', '第一段']].map(t => grab(t[0], t[1]));
  const inter = (a, b) => a && b && a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h;
  const title = out.items.find(i => i.label === '标题'), first = out.items.find(i => i.label === '第一段');
  const banners = out.items.flatMap(i => [i.before && { owner: i.label + '::before', ...i.before }, i.after && { owner: i.label + '::after', ...i.after }]).filter(Boolean);
  out.hit = {
    视口: out.vw,
    标题左: title?.rect?.l ?? null, 第一段左: first?.rect?.l ?? null,
    标题被切出屏: title?.rect ? title.rect.l < 0 : null,
    压住正文的装饰: banners.filter(b => first && inter(b, first.rect)).map(b => b.owner + ' ' + b.img + ' @' + b.t + 'x' + b.h),
    压住标题的装饰: banners.filter(b => title && inter(b, title.rect)).map(b => b.owner + ' ' + b.img + ' @' + b.t + 'x' + b.h),
  };
  return JSON.stringify(out);
})()`;

async function findPage() {
  for (let i = 0; i < 200; i++) { try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = list.find(x => x.type === 'page'); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(120); }
  throw new Error('Edge CDP 目标没出现');
}

try {
  edgeProc = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--remote-allow-origins=*', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  const page = await findPage();
  cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  for (const width of widths) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: Math.round(width * 2), deviceScaleFactor: 1, mobile: width < 700 });
    for (const [name, file] of [['阅读区', reader], ['真酒馆', tavern]]) {
      await cdp.send('Page.navigate', { url: pathToFileURL(file).href });
      await sleep(2500);
      if (name === '阅读区' && process.env.SKIN_FIX) {
        await cdp.eval(`(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(process.env.SKIN_FIX)}; document.head.append(s); return true; })()`);
        await sleep(400);
      }
      const data = JSON.parse(await cdp.eval(PROBE));
      if (process.env.SKIN_SHOT) {
        const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const { writeFileSync } = await import('node:fs');
        writeFileSync(process.env.SKIN_SHOT + '-' + name + '-' + width + '.png', Buffer.from(shot.data, 'base64'));
      }
      const items = (name === '真酒馆' ? data.tavernItems : data.items) || [];
      console.log('\n### ' + name + ' @' + width + 'px' + ' 横向溢出=' + data.overflowX + 'px' + (data.title ? ' 标题样式=' + JSON.stringify(data.title) : ''));
      for (const it of items) console.log('  ' + (it.label || it.sel) + ' 盒=' + JSON.stringify(it.rect) + ' margin-top=' + it.mt + ' padding-top=' + it.pt + ' container=' + it.ct +
        (it.before ? '\n     ::before ' + it.before.img + ' ' + JSON.stringify([it.before.l, it.before.t, it.before.w, it.before.h]) : '') +
        (it.after ? '\n     ::after ' + it.after.img + ' ' + JSON.stringify([it.after.l, it.after.t, it.after.w, it.after.h]) : '') + (it.missing ? ' 缺失' : ''));
      if (name === '阅读区') console.log('  判定 ' + JSON.stringify(data.hit, null, 0));
    }
  }
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(400);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
