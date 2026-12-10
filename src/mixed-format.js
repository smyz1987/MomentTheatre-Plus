// 混合番外：正文、小手机与网页卡片在同一节内任意穿插。
// 这一段只做纯文本分节，不接触 DOM，渲染仍交给原有的正文／小手机／卡片流程。
import { countReadableWords } from './word-count.js';

// 三个正则都用「从上次位置继续扫」的写法，整段只前后各扫一遍；
// 早期版本每次切片再扫，遇到大量标签时会变成平方级耗时（几百 KB 就能卡住主线程一秒以上）。
const PHONE_OPEN_SRC = '<\\s*(小手机)\\s*>';
const HTML_OPEN_SRC = '<\\s*(?:瞬息[-_]?html|shunxi[-_]?html|网页卡片|html卡片)\\s*>';
const OPEN_ANY_SRC = '<\\s*(小手机|瞬息[-_]?html|shunxi[-_]?html|网页卡片|html卡片)\\s*>';
const PHONE_CLOSE_SRC = '<\\s*\\/\\s*小手机\\s*>';
// 网页卡片使用 <瞬息-html>，同时兼容模型常见的几种写法。
const HTML_CLOSE_SRC = '<\\s*\\/\\s*(?:瞬息[-_]?html|shunxi[-_]?html|网页卡片|html卡片)\\s*>';

export const MIXED_MARKERS = { phone: '<小手机>', html: '<瞬息-html>' };
export const MIXED_HTML_PLACEHOLDER = '（此处是一张已渲染的网页卡片，内容从略）';

// 目前确认会产出 HTML 板块的只有「中插随机html」那本世界书，它统一用 <orange> 包裹。
// 这里只认这一个自定义标签，避免把别的世界书里的 <ch1>、<bqb>、<status> 之类文字容器误当卡片。
export const CUSTOM_CARD_TAGS = new Set(['orange']);
const CUSTOM_TAG_SRC = [...CUSTOM_CARD_TAGS].map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
const HTML_TAG_RE = /<(div|span|table|style|section|p|ul|ol|img|br|a|h1|h2|h3|strong|em|center|svg)\b/i;
export function normalizeCustomCards(content, passes = 2) {
  let text = String(content ?? '');
  // 模型有时整段转义（&lt;orange&gt;），肉眼和粘贴都看不出，成对匹配却全盘落空 → 正文爆码。
  // 只在存在转义形态、且没有未转义开标签竞争时，就地把转义块解回来。
  if (!new RegExp(`<\\s*(?:${CUSTOM_TAG_SRC})\\b`, 'i').test(text) && new RegExp(`&lt;\\s*(?:${CUSTOM_TAG_SRC})\\b`, 'i').test(text)) {
    text = text.replace(new RegExp(`&lt;\\s*(?:${CUSTOM_TAG_SRC})\\b[\\s\\S]*?&lt;\\s*\\/\\s*(?:${CUSTOM_TAG_SRC})\\s*&gt;`, 'gi'),
      m => m.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/gi, "'"));
  }
  // 全角尖括号与零宽字符肉眼看不出，却会让成对匹配整段失败、原文爆码，先整形再匹配。
  text = text.replace(/＜\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9_-]{1,24})\s*([^＜＞]*)?＞/gi, (whole, slash, tag, rest) =>
    CUSTOM_CARD_TAGS.has(tag.toLowerCase()) ? `<${slash}${tag}${rest ?? ''}>` : whole);
  text = text.replace(/<[a-zA-Z\/][^>\n]*[\u200b\u200c\u200d\ufeff][^>\n]*>/g, m => m.replace(/[\u200b\u200c\u200d\ufeff]/g, ''));
  for (let i = 0; i < passes; i++) {
    const next = pairCustomBlocks(text);
    if (next === text) break;
    text = next;
  }
  return text;
}
// 按“深度计数”配对：开标签叠加、闭标签回退，深度回到零才算这张卡结束。
// 世界书指令自带 <orange>…</orange> 示例，模型常原样复读进卡片；
// 若按“第一个闭标签”配对会腰斩，若按“最后一个”会误吞后卡，深度计数两头都对。
function pairCustomBlocks(text) {
  const tokenRe = new RegExp(`<\\s*(\\/?)(?:${CUSTOM_TAG_SRC})(?:\\s[^<>]*)?>`, 'gi');
  let out = '', cursor = 0, depth = 0, cardStart = -1, innerFrom = 0, changed = false;
  let m;
  while ((m = tokenRe.exec(text))) {
    if (m[1] !== '/') {
      if (depth === 0) { cardStart = m.index; innerFrom = m.index + m[0].length; }
      depth++;
      continue;
    }
    if (depth === 0) { out += text.slice(cursor, m.index); cursor = m.index + m[0].length; continue; }
    depth--;
    if (depth > 0) continue;
    const inner = text.slice(innerFrom, m.index);
    if (!HTML_TAG_RE.test(inner)) continue; // 文字容器式的 <orange>提醒</orange> 仍按正文
    out += text.slice(cursor, cardStart) + `<瞬息-html>${inner}</瞬息-html>`;
    cursor = m.index + m[0].length;
    changed = true;
  }
  // 断流停在最后一张卡中途：闭标签缺失也收成“卡片直到结尾”，不再爆码。
  // 但只有开标签后面紧跟真卡片标记才触发——指令复读式的 <orange> 后面接的是文字，
  // 若无条件吞尾会把整章正文卷进一张卡。
  if (depth > 0 && /^\s*<(?:div|style|section|table|svg|p|ul|ol|img|center|h[1-3])\b/i.test(text.slice(innerFrom))) {
    out += text.slice(cursor, cardStart) + '<瞬息-html>';
    cursor = innerFrom;
    changed = true;
  }
  return changed ? out + text.slice(cursor) : text;
}
// 世界书要求模型“HTML 模块”，模型偶尔忘记包裹标签直接写裸卡片；
// 正文里以块级标签整段开头、又以块级标签收尾的段落按卡片收编，纯叙述句（含中文开头）不受影响。
const LEAK_START_RE = /^<(style|div|section|table|svg|ul|ol|p|img|center|h[1-3])\b/i;
const LEAK_BLOCK_CLOSE = /<\/(?:style|div|section|table|svg|ul|ol|p|center|h[1-3])\s*>/i;
export function normalizeLeakedHtml(content) {
  const src = String(content ?? '');
  const zones = [];
  const zoneRe = /<\s*(?:小手机|瞬息-html)\s*>[\s\S]*?(?:<\s*\/\s*(?:小手机|瞬息-html)\s*>|$)/gi;
  let match;
  while ((match = zoneRe.exec(src))) zones.push([match.index, match.index + match[0].length]);
  const wrap = gap => {
    const parts = gap.split(/\n[ \t]*\n/);
    const out = [];
    let run = [];
    const flush = () => { if (run.length) { out.push(`<瞬息-html>\n${run.join('\n\n')}\n</瞬息-html>`); run = []; } };
    for (const para of parts) {
      const trimmed = para.trim();
      if (trimmed && LEAK_START_RE.test(trimmed) && LEAK_BLOCK_CLOSE.test(trimmed)) run.push(para);
      else { flush(); out.push(para); }
    }
    flush();
    return out.join('\n\n');
  };
  let cursor = 0;
  const pieces = [];
  for (const [start, end] of zones) {
    pieces.push(wrap(src.slice(cursor, start)), src.slice(start, end));
    cursor = end;
  }
  pieces.push(wrap(src.slice(cursor)));
  return pieces.join('');
}
// 保护上限：一节里最多渲染这么多张卡片，避免长番外把阅读区拖慢。
// blocks 是单节上限；bookBlocks 是整篇一起渲染时的总量上限，防止几十节各自满额堆出上百个 iframe。
export const MIXED_CAPS = { blocks: 12, blockChars: 60000, totalHtmlChars: 240000, bookBlocks: 60 };

const trimBlock = text => String(text || '').replace(/^\s*\n/, '').replace(/\n\s*$/, '');

// 返回按出现顺序排列的分段：[{ kind: 'prose' | 'phone' | 'html', text, closed }]
export function parseMixed(content) {
  const source = String(content ?? '');
  const segments = [];
  const push = (kind, text, closed = true) => {
    if (!text) return;
    const last = segments.at(-1);
    if (last && last.kind === 'prose' && kind === 'prose') { last.text += text; return; }
    segments.push({ kind, text, closed });
  };
  let cursor = 0;
  // 每次调用新建正则，避免模块级 lastIndex 在并发或嵌套调用里互相污染。
  const openAny = new RegExp(OPEN_ANY_SRC, 'gi');
  const closePhone = new RegExp(PHONE_CLOSE_SRC, 'gi');
  const closeHtml = new RegExp(HTML_CLOSE_SRC, 'gi');
  while (cursor < source.length) {
    openAny.lastIndex = cursor;
    const open = openAny.exec(source);
    if (!open) { push('prose', source.slice(cursor)); break; }
    const kind = open[1] === '小手机' ? 'phone' : 'html';
    push('prose', source.slice(cursor, open.index));
    const start = open.index + open[0].length;
    const closeRe = kind === 'phone' ? closePhone : closeHtml;
    closeRe.lastIndex = start;
    const close = closeRe.exec(source);
    const end = close ? close.index : source.length;
    push(kind, trimBlock(source.slice(start, end)), Boolean(close));
    if (!close) break;
    cursor = close.index + close[0].length;
  }
  return mergeProse(segments.flatMap(segment => segment.kind === 'prose' ? splitCardPhone(segment.text) : [segment]));
}
function mergeProse(segments) {
  const out = [];
  for (const segment of segments) {
    const last = out.at(-1);
    if (last && last.kind === 'prose' && segment.kind === 'prose') last.text += segment.text;
    else out.push({ ...segment });
  }
  return out;
}
// 角色卡经常不带 <小手机> 包裹，直接用 [和XX的聊天] + [对方消息|…] 写聊天。
// 混合模式里把这种连续块认成小手机，避免它被当正文显示成一串方括号。
const CARD_MESSAGE_RE = /^[\[［]\s*(?:对方消息|角色消息|我方消息|用户消息|系统消息)\s*[|｜]/;
const CARD_TITLE_RE = /^[\[［]\s*和[^\]｜|]{1,40}的聊天\s*[\]］]$/;
function splitCardPhone(text) {
  const lines = String(text ?? '').split(/(?<=\n)/);
  const out = []; let block = [], blockHasMessage = false;
  const flush = () => {
    if (block.length) out.push({ kind: blockHasMessage ? 'phone' : 'prose', text: block.join('') });
    block = []; blockHasMessage = false;
  };
  for (const line of lines) {
    const bare = line.trim();
    if (CARD_MESSAGE_RE.test(bare) || CARD_TITLE_RE.test(bare)) {
      block.push(line);
      if (CARD_MESSAGE_RE.test(bare)) blockHasMessage = true;
      continue;
    }
    // 手机上消息之间偶尔空一行，空行留在块里；遇到正文就收束。
    if (block.length && !bare) { block.push(line); continue; }
    flush();
    out.push({ kind: 'prose', text: line });
  }
  flush();
  return out.length ? out : [{ kind: 'prose', text }];
}
export const hasMixedBlocks = content => parseMixed(content).some(segment => segment.kind !== 'prose');

// 混合番外的字数按“可读文字”估算：网页卡片里的样式与标签不算，小手机里的对话文字算。
export function mixedWordCount(content) {
  return parseMixed(content).reduce((total, segment) => {
    if (segment.kind === 'html') return total;
    return total + countReadableWords(segment.kind === 'phone' ? segment.text.replace(/^\s*\[[^\]]*\]\s*/gm, '') : segment.text);
  }, 0);
}

// 续写与摘要请求只需要知道“这一节发生过什么”，不需要整段卡片 HTML。
export function stripMixedForHistory(content, max = 200000) {
  const parts = parseMixed(content).map(segment => {
    if (segment.kind === 'html') return MIXED_HTML_PLACEHOLDER;
    if (segment.kind === 'phone') return `${MIXED_MARKERS.phone}\n${segment.text.slice(0, 8000)}\n</小手机>`;
    return segment.text;
  });
  const joined = parts.join('\n\n');
  return joined.length > max ? joined.slice(0, max) + '\n…（后文已省略）' : joined;
}

export function mixedStats(content) {
  const segments = parseMixed(content);
  return {
    prose: segments.filter(s => s.kind === 'prose').length,
    phones: segments.filter(s => s.kind === 'phone').length,
    cards: segments.filter(s => s.kind === 'html').length,
  };
}

// 渲染前先按上限裁剪卡片，避免异常回复堆积成大量 iframe。
export function readableMixedSegments(content) {
  const segments = parseMixed(content);
  let blocks = 0, htmlChars = 0;
  return segments.flatMap(segment => {
    if (segment.kind !== 'html') return [segment];
    if (blocks >= MIXED_CAPS.blocks || htmlChars >= MIXED_CAPS.totalHtmlChars) return [{ kind: 'overflow', text: '' }];
    const text = segment.text.slice(0, MIXED_CAPS.blockChars);
    blocks++, htmlChars += text.length;
    return [{ ...segment, text }];
  });
}

// 兜底自检：归一化之后仍残留、且后面跟着真 HTML 的自定义开标签 = 没见过的模型写法。
// 渲染层据此往报错记录里贴上下文，用户一句截图就能定位漏法，不用再猜。
export function customCardResidue(content) {
  const probe = String(content ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  const m = probe.match(new RegExp(`<\\s*(?:${CUSTOM_TAG_SRC})\\b[^>]*>([\\s\\S]*?)(?:<\\s*\\/\\s*(?:${CUSTOM_TAG_SRC})\\s*>|$)`, 'i'));
  return m && HTML_TAG_RE.test(m[1]) ? m[0].slice(0, 160) : '';
}

// 默认按静态装饰处理：剥离脚本、内嵌框架、表单与事件属性，卡片本身仍跑在单独的沙箱 iframe 里。
// options.scripts 为 true 时（设置里的「卡片脚本」，默认关）保留 <script> 与事件属性，
// 其余危险元素照旧拦掉；脚本依然在不透明源的沙箱里，没有 allow-same-origin。
const BLOCKED_TAGS = 'script|iframe|object|embed|applet|frame|frameset|form|input|button|textarea|select|link|meta|base|noscript';
const SCRIPTS_OPTIONAL_TAGS = 'iframe|object|embed|applet|frame|frameset|form|input|button|textarea|select|link|meta|base|noscript';
export function sanitizeCardHtml(html, options = {}) {
  const allowScripts = options.scripts === true;
  const blocked = allowScripts ? SCRIPTS_OPTIONAL_TAGS : BLOCKED_TAGS;
  let out = String(html ?? '');
  out = out.replace(/<!doctype[^>]*>/gi, '').replace(/<\/?(?:html|head|body|main)[^>]*>/gi, '');
  out = out.replace(new RegExp(`<(${blocked})\\b[\\s\\S]*?<\\/\\1>`, 'gi'), '');
  out = out.replace(new RegExp(`<\\/?(${blocked})\\b[^>]*>`, 'gi'), '');
  if (!allowScripts) out = out.replace(/\son[a-z-]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/\b(href|src|action|formaction)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, (match) => /javascript\s*:/i.test(match) ? '' : match);
  out = out.replace(/@import[^;]*;/gi, '');
  return out.trim();
}
