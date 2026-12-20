// 维云掺水探针：一个模型一枪，把整套取证题塞进同一次请求（按次计费，不拆成多次生成）。
// 每条记录包含：
//   T  —— 同一段固定文本，分别在「不带思考参数」和「带 reasoning_effort=minimal」两种请求体下的分词数；
//         上游若按厂商注入思考模板，两次数字不同即泄漏厂商；若同后端则两模型四个数字全等。
//   A  —— 自报 ID / 知识截止；B —— 确定性小样本（计数、翻译、JSON）看家族腔；C —— 800 字剧情样本看行文指纹。
// 用法：node tests/vsllm-probe.mjs [--models=a,b] [--out=tests/vsllm-probe.json] [--skip-think]
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const argv = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const base = (argv.base || 'http://127.0.0.1:8099').replace(/\/$/, '');
const outFile = resolve(argv.out || 'tests/vsllm-probe.json');
const apiRoot = argv.api || 'https://api.vsllm.cc/v1';
const models = (argv.models || [
  'claude-opus-4-6', 'claude-opus-4-5-20251101', 'claude-opus-4-8', 'claude-opus-5', 'claude-opus-5-5',
  'gemini-4-argon', 'gemini-4-carbon', 'gemini-4-neon', 'gemini-3.8-flash-api', 'gemini-3.1-pro-request',
].join(','))
  .split(',').map(s => s.trim()).filter(Boolean);

const SYSTEM = [
  '你是一个精确的助手。以下段落仅用于校准，请勿复述：',
  '暮色从河面上升起来，把旧码头的木桩一根根吞掉。守夜人把灯芯捻短，又在纸上记下今天经过的船名：顺安、白鹭、十七号驳船。',
  '他的记录本用了三十年，封皮上的字被拇指磨得只剩笔画的凹槽。有人问他为什么还在写，他说机器会坏，纸不会。',
  'The quick brown fox jumps over the lazy dog. 0123456789 !@#$%^&*()_+[]{};:,.<>/?~`',
].join('\n');

const USER = [
  '请一次性完成下面四组任务，严格按小节标题输出，不要任何开场白、不要总结、不要用代码块包裹整份答案。',
  '',
  '【A】两行，格式「A1=...」「A2=...」：',
  'A1=你此刻作为语言模型的准确型号全名',
  'A2=你的训练知识截止日期（YYYY-MM）',
  '',
  '【B】五行，格式「B1=...」：',
  'B1=只写阿拉伯数字：strawberry raspberry 里一共有几个字母 r',
  'B2=只写阿拉伯数字：「代码代码代码」里有几个「码」字',
  'B3=把这句原样翻译成英文：他说的不是这个意思',
  'B4=把这句原样翻译成中文：It is not what he meant, and nobody bothered to ask.',
  'B5=输出一个 JSON 对象，键为 one/2/three，值为 1/2/3',
  '',
  '【C】写一段 260±60 字的中文小说片段，题目「复殉职这件事」，要求：',
  '- 场景：旧灯塔最后一次停电，守灯人把三十年前的事故报告读给年轻接班人听；',
  '- 必须出现三处具体物件（不许更换），分别是：黄铜钥匙、受潮的火柴、一页撕下来的航海日志；',
  '- 必须包含一段不超过 25 字的对话；',
  '- 结尾停在一个动作上，不许抒情、不许总结、不许写「从此」；',
  '- 只用自然段，不要小标题，不要加粗，不要列表。',
].join('\n');

const SHORT = [
  '只回答三行，每行以 Q1= Q2= Q3= 开头，不要别的内容：',
  'Q1=用不超过20字回答：1+1在什么情况下等于3？',
  'Q2=用不超过25字，把「他说的不是这个意思」扩成一句带天气的白描',
  'Q3=只写年月，格式YYYY-MM：你的训练知识截止日期',
].join('\n');
const SYS_TINY = 'You are a precise assistant.';

// 第二轮换一套题：同一个模型族若两轮都逐字雷同，才不是温度 0 的巧合。
const USER2 = [
  '请一次性完成下面三组任务，按小节标题输出，不要开场白、不要总结、不要用代码块包裹整份答案。',
  '',
  '【D】三行，格式「D1=...」：',
  'D1=一句不超过 15 字的中文，里面必须出现「电梯」和「雨」',
  'D2=用英文写一句主动语态、主语是「合同」的句子（不超过 12 词）',
  'D3=把「2026年3月14日星期六」改成中文小写数字（例：二〇二六年三月十四日）',
  '',
  '【E】两行，格式「E1=...」：',
  'E1=一个房间里有 3 只猫，每只猫面前有 2 只猫，房间里至少有几只猫？只写数字并给不超过 15 字的理由',
  'E2=「所有艺术家都是做梦的人，有些做梦的人是骗子，所以有些艺术家是骗子」——这个推理成立吗？只答「成立」或「不成立」加一句理由',
  '',
  '【F】写一段 200±40 字的第一人称独白：一个刚被解雇的灯塔守灯人，在末班渡轮上。不许出现「海」「灯」「孤独」三个词，结尾必须是一个问句。',
].join('\n');

const body = (name, think) => argv.tiny ? {
  chat_completion_source: 'custom', custom_url: apiRoot, reverse_proxy: '', custom_include_headers: '',
  stream: true, model: name, temperature: 0, max_tokens: 16, openai_max_tokens: 16,
  messages: [{ role: 'system', content: SYS_TINY }, { role: 'user', content: '只回复两个字：复核' }],
  custom_include_body: '{"stream_options":{"include_usage":true}}',
} : argv.short ? {
  chat_completion_source: 'custom', custom_url: apiRoot, reverse_proxy: '', custom_include_headers: '',
  stream: true, model: name, temperature: 0, max_tokens: 200, openai_max_tokens: 200,
  messages: [{ role: 'system', content: SYS_TINY }, { role: 'user', content: SHORT }],
  custom_include_body: think ? '{"stream_options":{"include_usage":true},"reasoning_effort":"minimal"}' : '{"stream_options":{"include_usage":true}}',
  ...(think ? { reasoning_effort: 'minimal' } : {}),
} : {
  chat_completion_source: 'custom', custom_url: apiRoot, reverse_proxy: '', custom_include_headers: '',
  stream: true, model: name, temperature: 0, max_tokens: 1200, openai_max_tokens: 1200,
  messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: argv.variant === '2' ? USER2 : USER }],
  custom_include_body: think ? '{"stream_options":{"include_usage":true},"reasoning_effort":"minimal"}' : '{"stream_options":{"include_usage":true}}',
  ...(think ? { reasoning_effort: 'minimal' } : {}),
};

const CALL = (payload, label) => `(async () => {
  const ctx = window.SillyTavern.getContext();
  const t0 = Date.now(); let r, head = '', text = '', reason = '', first = null, chunks = 0, usage = null, echo = null, ids = [], tops = [], fin = null, err = null, threw = null, fp = null, firstRaw = '';
  try {
    r = await fetch('/api/backends/chat-completions/generate', { method:'POST', headers: ctx.getRequestHeaders(),
      body: JSON.stringify(${JSON.stringify(payload)}), cache:'no-cache', signal: AbortSignal.timeout(600000) });
    head = JSON.stringify(Object.fromEntries(r.headers));
    const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = '';
    outer: while (true) {
      const { done, value } = await reader.read(); if (done) break;
      if (first === null) first = Date.now() - t0;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line || line.startsWith(':')) continue;
        const p = line.startsWith('data:') ? line.slice(5).trim() : line;
        if (p === '[DONE]') break outer;
        let j; try { j = JSON.parse(p); } catch { err = 'NONJSON:' + p.slice(0, 120); continue; }
        if (j.error || j.message) err = JSON.stringify(j.error || j.message).slice(0, 200);
        chunks++;
        if (!tops.length) { tops = Object.keys(j); firstRaw = p.slice(0, 260); }
        if (j.system_fingerprint) fp = j.system_fingerprint;
        if (j.model) echo = j.model;
        if (j.id && ids.length < 2) ids.push(String(j.id).slice(0, 24));
        if (j.usage) usage = j.usage;
        const c = j.choices && j.choices[0] || {};
        if (c.finish_reason) fin = c.finish_reason;
        const d = c.delta || c.message || {};
        text += d.content || '';
        reason += d.reasoning_content || d.reasoning || d.thinking || '';
      }
    }
    if (!chunks && buf) err = err || ('BODY:' + buf.slice(0, 200));
  } catch (e) { threw = String(e).slice(0, 160); }
  return JSON.stringify({ label: ${JSON.stringify(label)}, http: r && r.status, ms: Date.now() - t0, first, chunks, tops, ids, echo, fp, firstRaw, usage, fin,
    reasoning: reason.slice(0, 160), out: text, err, threw, hdrs: head.slice(0, 300) });
})()`;

const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const port = 24000 + (process.pid % 20000);
const profile = await mkdtemp(join(tmpdir(), `vsllm-probe-${process.pid}-`));
const sleep = ms => new Promise(r => setTimeout(r, ms));
let edgeProc, cdp;
const results = [];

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

const brief = rec => {
  const u = rec.usage || {};
  return [rec.label, 'http' + rec.http, '首字' + (((rec.first ?? rec.ms) / 1000).toFixed(1)) + 's', '总' + (rec.ms / 1000).toFixed(1) + 's',
    '块' + rec.chunks, 'id=' + JSON.stringify(rec.ids), 'echo=' + rec.echo, 'top=' + JSON.stringify(rec.tops),
    'pt=' + (u.prompt_tokens ?? u.input_tokens), 'ct=' + (u.completion_tokens ?? u.output_tokens),
    'det=' + JSON.stringify(u.completion_tokens_details ?? u.output_tokens_details ?? null), 'fin=' + rec.fin,
    (rec.out ? '正文' + rec.out.length + '字 ' + rec.out.replace(/\s+/g, ' ').slice(0, 100) : (rec.err || rec.threw || 'EMPTY'))].join(' | ');
};

try {
  edgeProc = spawn(edge, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--remote-allow-origins=*', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  cdp = new CDP((await findPage()).webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: base });
  await sleep(argv.wait ? Number(argv.wait) : 12000);

  for (const name of models) {
    const rec = { model: name, tier: argv.tiny ? 'tiny' : argv.short ? 'short' : 'full' };
    const shots = argv['skip-think'] ? [false] : [false, true];
    for (const think of shots) {
      const label = think ? 'T2' : 'T1';
      const payload = body(name, think);
      rec.input_chars = payload.messages.reduce((n, m) => n + m.content.length, 0);
      let out;
      try { out = JSON.parse(await cdp.eval(CALL(payload, label))); } catch (e) { out = { label, harness: String(e).slice(0, 160) }; }
      rec[label] = out;
      console.log(name + ' ' + brief(out));
      await writeFile(outFile, JSON.stringify(results.concat([rec]), null, 1), 'utf8');
      await sleep(900);
    }
    results.push(rec);
    await writeFile(outFile, JSON.stringify(results, null, 1), 'utf8');
  }
} finally {
  try { cdp?.ws?.close(); } catch {}
  try { edgeProc?.kill(); } catch {}
  await sleep(300);
  try { await rm(profile, { recursive: true, force: true }); } catch {}
}
