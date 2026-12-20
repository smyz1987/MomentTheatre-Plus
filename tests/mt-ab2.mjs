// 思考压制真载荷 A/B：用酒馆自己的 ChatCompletionService.presetToGeneratePayload + 瞬息 1.4.26 的 applyThinking
// 打一枪「不压制」和一枪「直接创作」，两边同预设、同模型、同提示，只差 thinking.js 那几行。
// 观察者照旧 clone 一份 SSE，量 首字 / 思考字数 / 正文字数 / 计费 tokens / 请求体是否真带 reasoning_effort 与【思考方式】。
// 用法：node tests/mt-ab2.mjs [--words=2500] [--mode=both|off|direct] [--out=tests/mt-ab2.json]
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const argv = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = (argv.base || 'http://127.0.0.1:8099').replace(/\/$/, '');
const outFile = resolve(argv.out || 'tests/mt-ab2.json');
const model = argv.model || 'claude-opus-4-6';
const api = argv.api || 'https://api.vsllm.cc/v1';
const preset = argv.preset || '冥王星 ✦ 1.9 Q 双模版(4.6+5.5)';
const words = argv.words || 2500;
const mode = argv.mode || 'both';
const brief = `请写一篇约 ${words} 字的中文番外正文，题目「复殉职这件事」：旧灯塔最后一次停电，守灯人把三十年前那份写着「复殉职」的事故报告读给年轻接班人听。写实、克制、不抒情，结尾停在一个动作上。只输出正文，不要解释。`;

const HOOK = `(async () => {
  if (window.__abHooked) return '已在';
  window.__abRecs = []; window.__abHooked = true; window.__abLabel = '';
  const f = window.fetch;
  window.fetch = function (...args) {
    const url = String(args[0] || ''); const p = f.apply(this, args);
    if (!url.includes('/api/backends/chat-completions/generate')) return p;
    let body = null; try { body = JSON.parse(args[1] && args[1].body || 'null'); } catch {}
    const list = body?.messages || [];
    const rec = { label: window.__abLabel, at: Date.now(), req: { model: body?.model, effort: body?.reasoning_effort ?? null,
      cib: body?.custom_include_body ?? null, max: body?.max_tokens ?? null, msgs: list.length,
      hint: JSON.stringify(list).includes('【思考方式】'), sysChars: String(list.find(m => m.role === 'system')?.content || '').length } };
    window.__abRecs.push(rec);
    return p.then(r => { try { const clone = r.clone();
      (async () => { const rd = clone.body.getReader(); const dec = new TextDecoder(); let buf = '';
        while (true) { const { done, value } = await rd.read(); if (done) break;
          if (rec.first === undefined) rec.first = Date.now() - rec.at;
          buf += dec.decode(value, { stream: true });
          let i; while ((i = buf.indexOf('\\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue; const d = line.slice(5).trim(); if (d === '[DONE]') continue;
            let j; try { j = JSON.parse(d); } catch { continue; }
            if (j.usage) { rec.usage = j.usage; rec.echo = j.model ?? rec.echo; }
            const c = (j.choices && j.choices[0] && j.choices[0].delta) || {};
            rec.reasonChars = (rec.reasonChars || 0) + String(c.reasoning_content || c.reasoning || c.thinking || '').length;
            rec.contentChars = (rec.contentChars || 0) + String(c.content || '').length; } }
        rec.doneAt = Date.now(); })().catch(e => { rec.teeErr = String(e).slice(0, 80); });
      } catch (e) { rec.teeErr = String(e).slice(0, 80); }
      return r; });
  };
  return '挂好';
})()`;

const RUN = m => `(async () => {
  const ctx = window.SillyTavern.getContext(); const Service = ctx.ChatCompletionService;
  const think = await import('/scripts/extensions/third-party/MomentTheatre-Plus/src/thinking.js');
  const messages = [
    { role: 'system', content: '你是一名中文长篇小说作者，按指令只输出正文。' },
    { role: 'user', content: ${JSON.stringify(brief)} },
  ];
  const payload = await Service.presetToGeneratePayload({}, {}, {
    messages, model: ${JSON.stringify(model)}, max_tokens: 28000, stream: true,
  });
  payload.chat_completion_source = 'custom'; payload.custom_url = ${JSON.stringify(api)}; payload.model = ${JSON.stringify(model)};
  const before = { effort: payload.reasoning_effort ?? null, cib: payload.custom_include_body ?? null,
    hint: JSON.stringify(payload.messages).includes('【思考方式】') };
  window.__abLabel = ${JSON.stringify(m)};
  const applied = think.applyThinking(payload, ${JSON.stringify(m)}, payload.messages);
  const t0 = Date.now();
  let text = '', err = null, first = null, chunks = 0;
  try {
    const response = await Service.sendRequest(payload, true, AbortSignal.timeout(600000));
    if (typeof response === 'function') { for await (const c of response()) { if (first === null) first = Date.now() - t0; chunks++; text = c.text || ''; } }
    else { const j = await response; text = j?.choices?.[0]?.message?.content || JSON.stringify(j).slice(0, 400); }
  } catch (e) { err = String(e).slice(0, 200); }
  const rec = window.__abRecs.at(-1) || {};
  return JSON.stringify({ mode: ${JSON.stringify(m)}, 改动: applied, before, err, 总秒: Math.round((Date.now() - t0) / 1000), 首字: first, 块: chunks,
    交付字数: text.length, 观察者: { first: rec.first, reasonChars: rec.reasonChars, contentChars: rec.contentChars, usage: rec.usage, req: rec.req, teeErr: rec.teeErr },
    头部: text.slice(0, 120), 尾部: text.slice(-80) });
})()`;

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 24000 + (process.pid % 20000);
const profile = await mkdtemp(join(tmpdir(), `mt-ab2-${process.pid}-`));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let edgeProc, cdp;
const out = { model, preset, words, runs: [] };

class CDP {
  constructor(target) { this.ws = new WebSocket(target); this.nextId = 1; this.pending = new Map();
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

try {
  edgeProc = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--remote-allow-origins=*', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  cdp = new CDP((await findPage()).webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 1200, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: base });
  for (let i = 0; i < 45; i++) { await sleep(2000); try { if (JSON.parse(await cdp.eval('JSON.stringify(Boolean(window.SillyTavern?.getContext()?.ChatCompletionService))')) === 'true') break; } catch {} }
  console.log('钩子 ' + await cdp.eval(HOOK));
  console.log('连接 ' + await cdp.eval(`(async () => { const ctx = window.SillyTavern.getContext(); const s = ctx.chatCompletionSettings;
    s.chat_completion_source='custom'; s.custom_url=${JSON.stringify(api)}; s.model=${JSON.stringify(model)}; s.stream_openai=true; s.openai_max_tokens=28000;
    ctx.saveSettingsDebounced && ctx.saveSettingsDebounced();
    const sel=document.querySelector('#settings_preset_openai'); const opt=Array.from(sel?.options||[]).find(o=>o.textContent.trim()===${JSON.stringify(preset)});
    if (opt) $(sel).val(opt.value).trigger('change'); await new Promise(r=>setTimeout(r,2500));
    return JSON.stringify({preset: sel?.selectedOptions[0]?.textContent?.trim(), model: s.model}); })()`));
  const modes = mode === 'both' ? ['off', 'direct'] : [mode];
  for (const m of modes) {
    console.log('发起 ' + m + ' …');
    let rec;
    try { rec = JSON.parse(await cdp.eval(RUN(m))); } catch (e) { rec = { mode: m, harness: String(e).slice(0, 200) }; }
    out.runs.push(rec);
    await writeFile(outFile, JSON.stringify(out, null, 1), 'utf8');
    const o = rec.观察者 || {};
    console.log([m, 'err=' + rec.err, '总' + rec.总秒 + 's', '首字' + (o.first ?? rec.首字) + 'ms', '思考' + (o.reasonChars || 0) + '字',
      '正文' + (o.contentChars || 0) + '字', 'pt=' + (o.usage?.prompt_tokens), 'ct=' + (o.usage?.completion_tokens),
      'effort=' + JSON.stringify(o.req?.effort), 'cib=' + JSON.stringify(o.req?.cib), 'hint=' + o.req?.hint, '改动=' + JSON.stringify(rec.改动)].join(' | '));
  }
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(300);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
