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
  const out = { vw: innerWidth, overflowX: document.scrollingElement.scrollWidth - document.documentElement.clientWidth, chapters: [] };
  const sections = Array.from(document.querySelectorAll('.chapter'));
  const list = sections.length ? sections : [null];
  for (const [index, section] of list.entries()) {
    const scope = sel => (section ? section.querySelector(sel) : document.querySelector(sel));
    const grab = (sel, label) => { const el = scope(sel); if (!el) return null;
      const s = getComputedStyle(el);
      return { label, rect: box(el), mt: s.marginTop, pt: s.paddingTop, before: pseudo(el, '::before'), after: pseudo(el, '::after') }; };
    const items = [['.paper', '纸卡'], ['.tavern-chat', '聊天壳'], ['.mes', '楼层'], ['.mes_block', '消息块'], ['.mes_text', '正文容器'], ['.prose-title', '标题'], ['.paragraph', '第一段']].map(t => grab(t[0], t[1])).filter(Boolean);
    const title = items.find(i => i.label === '标题'), first = items.find(i => i.label === '第一段');
    const banners = items.flatMap(i => [i.before && { owner: i.label + '::before', ...i.before }, i.after && { owner: i.label + '::after', ...i.after }]).filter(Boolean);
    const inter = (a, b) => a && b && a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h;
    out.chapters.push({
      节: index + 1,
      标题顶: title?.rect?.t ?? null,
      第一段顶: first?.rect?.t ?? null,
      卡片顶: items.find(i => i.label === '消息块')?.rect?.t ?? null,
      出屏: title ? title.rect.t < 0 : null,
      压标题: banners.filter(b => title && inter(b, title.rect)).map(b => b.owner + ' ' + b.img),
      压正文: banners.filter(b => first && inter(b, first.rect)).map(b => b.owner + ' ' + b.img),
    });
  }
  const titleEl = document.querySelector('.prose-title');
  if (titleEl) { const s = getComputedStyle(titleEl); out.title = { ti: s.textIndent, ls: s.letterSpacing, tf: s.transform, ws: s.whiteSpace, w: s.width }; }
  const hit = out.chapters.find(c => c.出屏 || c.压标题.length || c.压正文.length);
  out.bad = hit ? '第' + hit.节 + '节：' + JSON.stringify(hit) : '无';
  const body = document.querySelector('.mes_text');
  if (body && !sections.length) out.tavernItems = out.chapters;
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
      console.log('\n### ' + name + ' @' + width + 'px' + ' 横向溢出=' + data.overflowX + 'px' + (data.title ? ' 标题样式=' + JSON.stringify(data.title) : ''));
      for (const c of data.chapters || []) console.log('  第' + c.节 + '节 卡片顶=' + c.卡片顶 + ' 标题顶=' + c.标题顶 + ' 第一段顶=' + c.第一段顶 +
        (c.出屏 ? ' [标题出屏]' : '') + (c.压标题.length ? ' 压标题:' + c.压标题.join(',') : '') + (c.压正文.length ? ' 压正文:' + c.压正文.join(',') : ''));
      if (name === '阅读区') console.log('  判定 异常节=' + data.bad);
    }
  }
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(400);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
