// 思考压制 A/B 端到端驱动：在沙箱里走真·番外生成（点瞬息悬浮球 → 设置页选档 → 点「生成番外」），
// 用只读 fetch 观察者记录请求体与流式回执，量 首字时间 / 思考字数 / 正文字数 / 计费 tokens / 是否真带 reasoning_effort 与【思考方式】。
// 分段注入是为了扛住切预设引起的页面重载：重载后钩子会丢，驱动会重挂并复核连接参数。
// 用法：node tests/mt-ab.mjs --mode=off|low|direct [--words=4000] [--out=tests/mt-ab-off.json] [--inspect=1]
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const argv = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const mode = ['direct', 'low'].includes(argv.mode) ? argv.mode : 'off';
const base = (argv.base || 'http://127.0.0.1:8099').replace(/\/$/, '');
const outFile = resolve(argv.out || `tests/mt-ab-${mode}.json`);
const model = argv.model || 'claude-opus-4-6';
const api = argv.api || 'https://api.vsllm.cc/v1';
const preset = argv.preset || '冥王星 ✦ 1.9 Q 双模版(4.6+5.5)';
const words = argv.words ? Number(argv.words) : null;
const prompt = argv.prompt || '复殉职这件事：旧灯塔最后一次停电，守灯人把三十年前那份写着「复殉职」的事故报告读给年轻接班人听。要求写实、克制、不抒情，结尾停在一个动作上。';

const HOOK = `(async () => {
  if (window.__abHooked) return '已在';
  window.__abRecs = []; window.__abHooked = true; window.__abLabel = '';
  const f = window.fetch;
  window.fetch = function (...args) {
    const url = String(args[0] || ''); const p = f.apply(this, args);
    if (!url.includes('/api/backends/chat-completions/generate')) return p;
    let body = null; try { body = JSON.parse(args[1] && args[1].body || 'null'); } catch {}
    const list = body?.messages || [];
    const sys = list.find(m => m.role === 'system') || list[0] || {};
    const rec = { label: window.__abLabel, at: Date.now(), req: { model: body?.model, effort: body?.reasoning_effort ?? null,
      cib: body?.custom_include_body ?? null, max: body?.max_tokens ?? null, msgs: list.length,
      hint: JSON.stringify(list).includes('【思考方式】'), sysChars: String(sys.content || '').length,
      userTail: String(list.at(-1)?.content || '').slice(-50) } };
    window.__abRecs.push(rec);
    return p.then(r => {
      try {
        const clone = r.clone();
        (async () => {
          const rd = clone.body.getReader(); const dec = new TextDecoder(); let buf = '';
          while (true) {
            const { done, value } = await rd.read();
            if (done) break;
            if (rec.first === undefined) rec.first = Date.now() - rec.at;
            buf += dec.decode(value, { stream: true });
            let i;
            while ((i = buf.indexOf('\\n')) >= 0) {
              const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
              if (!line.startsWith('data:')) continue;
              const d = line.slice(5).trim(); if (d === '[DONE]') continue;
              let j; try { j = JSON.parse(d); } catch { continue; }
              if (j.usage) { rec.usage = j.usage; rec.echo = j.model ?? rec.echo; }
              const c = (j.choices && j.choices[0] && j.choices[0].delta) || {};
              rec.reasonChars = (rec.reasonChars || 0) + String(c.reasoning_content || c.reasoning || c.thinking || '').length;
              rec.contentChars = (rec.contentChars || 0) + String(c.content || '').length;
            }
          }
          rec.doneAt = Date.now();
        })().catch(e => { rec.teeErr = String(e).slice(0, 90); });
      } catch (e) { rec.teeErr = String(e).slice(0, 90); }
      return r;
    });
  };
  return '挂好';
})()`;

const CONN = pick => `(async () => {
  const ctx = window.SillyTavern.getContext(); const s = ctx.chatCompletionSettings;
  s.chat_completion_source = 'custom'; s.custom_url = ${JSON.stringify(api)}; s.model = ${JSON.stringify(model)};
  s.stream_openai = true; s.openai_max_tokens = 28000;
  ctx.saveSettingsDebounced && ctx.saveSettingsDebounced();
  if (${JSON.stringify(Boolean(pick))}) {
    const sel = document.querySelector('#settings_preset_openai');
    const opt = Array.from(sel?.options || []).find(o => o.textContent.trim() === ${JSON.stringify(preset)});
    if (!opt) return JSON.stringify({ 预设找到: false, 现有: Array.from(sel?.options || []).map(o => o.textContent.trim()).slice(0, 8) });
    $(sel).val(opt.value).trigger('change');
    return JSON.stringify({ 预设找到: true, 已触发: true });
  }
  return JSON.stringify({ 仅连接: true, model: s.model, max: s.openai_max_tokens, url: s.custom_url });
})()`;

const WAIT = `JSON.stringify({ hooked: Boolean(window.__abHooked), launcher: Boolean(document.getElementById('shunxi-plus-launcher')),
  model: window.SillyTavern?.getContext()?.chatCompletionSettings?.model || null,
  url: window.SillyTavern?.getContext()?.chatCompletionSettings?.custom_url || null,
  preset: document.querySelector('#settings_preset_openai')?.selectedOptions[0]?.textContent?.trim() || null,
  ready: Boolean(window.SillyTavern?.getContext()?.chatCompletionSettings) })`;

const UI = `(async () => {
  const sr = document.getElementById('shunxi-plus-root')?.shadowRoot;
  if (!sr) return JSON.stringify({ 面板: '没有 shadow root' });
  document.getElementById('shunxi-plus-launcher').click();
  await new Promise(r => setTimeout(r, 1500));
  const dialog = sr.querySelector('dialog');
  const qa = sel => Array.from(dialog?.querySelectorAll(sel) || []);
  const tabs = qa('.tabs button');
  const find = t => tabs.find(b => b.textContent.trim() === t);
  find('设置')?.click(); await new Promise(r => setTimeout(r, 1000));
  const thinkLabels = qa('[aria-label^="思考压制"]').map(i => i.getAttribute('aria-label'));
  if (${JSON.stringify(mode)} !== 'off') {
    const hit = ${JSON.stringify(mode)} === 'direct' ? '直接创作' : '低思考';
    const target = qa('[aria-label^="思考压制"]').find(i => (i.getAttribute('aria-label') || '').includes(hit));
    target?.click(); await new Promise(r => setTimeout(r, 900));
  }
  const wordsBox = qa('input[type="number"]').find(i => (i.closest('label')?.textContent || '').includes('目标正文字数'));
  if (${JSON.stringify(words || 0)} && wordsBox) { wordsBox.value = ${JSON.stringify(String(words))}; wordsBox.dispatchEvent(new Event('input', { bubbles: true })); wordsBox.dispatchEvent(new Event('change', { bubbles: true })); }
  const caption = qa('.dropdown-caption, .field .caption, .field span').map(n => n.textContent.trim()).filter(Boolean).slice(0, 14);
  find('番外')?.click(); await new Promise(r => setTimeout(r, 1000));
  const ta = dialog.querySelector('textarea[data-tour="prompt"], .composer textarea');
  qa('input[name="story-mode"]').find(i => i.value === 'prose')?.click();
  ta?.focus();
  await new Promise(r => setTimeout(r, 400));
  return JSON.stringify({ dialog开: Boolean(dialog?.open), tabs: tabs.map(b => b.textContent.trim()), 思考压制选项: thinkLabels,
    已选思考: dialog?.querySelector('[aria-label^="思考压制"]:checked')?.getAttribute('aria-label') || null, 设置文案: caption,
    字数框值: wordsBox?.value || null, 正文框: Boolean(ta), 已聚焦: document.activeElement?.id === 'shunxi-plus-root' ? 'shadow' : String(document.activeElement?.tagName),
    按钮: qa('button').map(b => b.textContent.trim()).filter(t => t.includes('生成')).slice(0, 3) });
})()`;

const VERIFY = `(() => {
  const dialog = document.getElementById('shunxi-plus-root')?.shadowRoot?.querySelector('dialog');
  const ta = dialog?.querySelector('.composer textarea');
  return JSON.stringify({ 草稿字数: (ta?.value || '').length, 状态: (dialog?.querySelector('.status, [data-status]')?.textContent || '').slice(0, 80) });
})()`;

const START = `(() => {
  const dialog = document.getElementById('shunxi-plus-root')?.shadowRoot?.querySelector('dialog');
  window.__abLabel = 'main';
  const btn = Array.from(dialog?.querySelectorAll('button') || []).find(b => b.textContent.trim() === '生成番外');
  if (!btn) return JSON.stringify({ started: false, 按钮: Array.from(dialog?.querySelectorAll('button') || []).map(b => b.textContent.trim()).slice(0, 24) });
  if (btn.disabled) return JSON.stringify({ started: false, disabled: true });
  btn.click();
  return JSON.stringify({ started: true, at: Date.now() });
})()`;

const POLL = `(() => {
  const root = document.getElementById('shunxi-plus-root');
  const dialog = root?.shadowRoot?.querySelector('dialog');
  const bar = dialog?.querySelector('.task-bar');
  const stream = dialog?.querySelector('.stream-output');
  const slim = r => ({ label: r.label, req: r.req, first: r.first, usage: r.usage, echo: r.echo,
    reasonChars: r.reasonChars, contentChars: r.contentChars, secs: r.doneAt ? Math.round((r.doneAt - r.at) / 1000) : null, teeErr: r.teeErr });
  return JSON.stringify({ busy: Boolean(bar), stage: bar?.textContent?.trim().slice(0, 46) || null,
    streamChars: stream?.textContent?.length || 0, 草稿字数: (dialog?.querySelector('.composer textarea')?.value || '').length,
    状态: (dialog?.querySelector('.status, [data-status]')?.textContent || '').slice(0, 90),
    悬浮球类: document.getElementById('shunxi-plus-launcher')?.className || null,
    面板文字: (dialog?.innerText || '').replace(/\\s+/g, ' ').slice(0, 160),
    根文字: (root?.innerText || '').replace(/\\s+/g, ' ').slice(0, 120),
    recs: (window.__abRecs || []).map(slim) });
})()`;

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 24000 + (process.pid % 20000);
const profile = await mkdtemp(join(tmpdir(), `mt-ab-${process.pid}-`));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let edgeProc, cdp;
const nav = [];

class CDP {
  constructor(target) { this.ws = new WebSocket(target); this.nextId = 1; this.pending = new Map();
    this.ws.addEventListener('message', e => { const m = JSON.parse(String(e.data)); if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result || {}); } }); }
  open() { return new Promise((res, rej) => { this.ws.addEventListener('open', res, { once: true }); this.ws.addEventListener('error', rej, { once: true }); }); }
  send(method, params = {}) { const id = this.nextId++; return new Promise((res, rej) => { this.pending.set(id, { resolve: res, reject: rej }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  async eval(expr) { const out = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text); return out.result?.value; }
}

async function findPage() {
  for (let i = 0; i < 250; i++) { try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = list.find(x => x.type === 'page'); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(120); }
  throw new Error('Edge CDP 目标没出现');
}

try {
  edgeProc = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--remote-allow-origins=*', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  cdp = new CDP((await findPage()).webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  cdp.ws.addEventListener('message', e => { const m = JSON.parse(String(e.data));
    if (m.method === 'Page.frameNavigated' && !m.params.frame.parentId) { nav.push({ url: m.params.frame.url.slice(0, 60), at: Date.now() }); console.log('导航 → ' + m.params.frame.url.slice(0, 60)); } });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 1400, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: base });

  for (let i = 0; i < 40; i++) { await sleep(2000); try { if (JSON.parse(await cdp.eval(WAIT)).ready) break; } catch {} }
  console.log('钩子 ' + await cdp.eval(HOOK));
  console.log('连接 ' + await cdp.eval(CONN(true)));
  let state = null;
  for (let i = 0; i < 60; i++) {
    await sleep(1500);
    try { state = JSON.parse(await cdp.eval(WAIT)); } catch { state = { err: 'eval 失败' }; }
    if (state.hooked && state.launcher && state.model === model && state.preset === preset) break;
    if (!state.hooked) { try { await cdp.eval(HOOK); } catch {} }
    if (state.model !== model || state.url !== api) { try { await cdp.eval(CONN(false)); } catch {} }
  }
  console.log('就位 ' + JSON.stringify(state));
  const ui = await cdp.eval(UI);
  console.log('面板 ' + ui);
  try { await cdp.send('Input.insertText', { text: prompt }); } catch (e) { console.log('填字失败 ' + e.message); }
  const check = await cdp.eval(VERIFY);
  console.log('校验 ' + check);
  const result = { mode, state, ui: JSON.parse(ui), check: JSON.parse(check), start: null, polls: [], nav };
  await writeFile(outFile, JSON.stringify(result, null, 1), 'utf8');
  if (argv.inspect) console.log('（只检查，未点生成）');
  else {
    const start = JSON.parse(await cdp.eval(START));
    result.start = start;
    console.log('启动 ' + JSON.stringify(start));
    await writeFile(outFile, JSON.stringify(result, null, 1), 'utf8');
    let miss = 0;
    for (let i = 0; i < 200; i++) {
      await sleep(6000);
      let p; try { p = JSON.parse(await cdp.eval(POLL)); } catch (e) { p = { err: String(e).slice(0, 120) }; }
      if (p.err) { miss++; console.log('  取不到状态 ' + miss + ' 次 ' + p.err); if (miss >= 3) { console.log('浏览器掉了，停止等待'); break; } } else miss = 0;
      result.polls.push({ t: start.at ? Math.round((Date.now() - start.at) / 1000) : null, ...p });
      await writeFile(outFile, JSON.stringify(result, null, 1), 'utf8');
      if (i === 2 || i === 8) { try { const img = await cdp.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(outFile.replace(/\.json$/, '') + '-' + i + '.png', Buffer.from(img.data, 'base64')); } catch {} }
      if (!(p.recs || []).length && i < 4) console.log('  ' + JSON.stringify({ t: result.polls.at(-1).t, busy: p.busy, stage: p.stage, 草稿: p.草稿字数, 悬浮球: p.悬浮球类, 面板: p.面板文字 }));
      const main = (p.recs || []).find(r => r.label === 'main');
      if (main) { const u = main.usage || {};
        console.log(`  ${result.polls.at(-1).t}s ${p.stage || ''} 首字${main.first ?? '-'}ms 思考${main.reasonChars || 0}字 正文${main.contentChars || 0}字 pt=${u.prompt_tokens} ct=${u.completion_tokens} effort=${main.req?.effort} hint=${main.req?.hint}`); }
      const recs = p.recs || [];
      if (!p.busy && recs.length && recs.every(r => r.secs)) { await sleep(8000); result.polls.push({ t: 'final', ...(JSON.parse(await cdp.eval(POLL))) }); break; }
    }
    result.recs = result.polls.at(-1)?.recs || [];
    await writeFile(outFile, JSON.stringify(result, null, 1), 'utf8');
    console.log('写出 ' + outFile);
  }
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(300);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
