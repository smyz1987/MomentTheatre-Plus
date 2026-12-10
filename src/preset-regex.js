import { sanitizeHtml, parse, walk, generate } from './reading-vendor.js';
import { renderProseInline } from './prose.js';
import { extractTitle } from './story-title.js';
import { cardToken, cardFrame } from './regex-card.js';
import { scopeCss } from './scope-css.js';

const str = (x, max = 100000) => typeof x === 'string' ? x.slice(0, max) : '';
export function normalizeRegexRules(rules) {
  return (Array.isArray(rules) ? rules : []).slice(0, 200).map((r, i) => ({
    id: str(r.id, 160) || `rule-${i}`, scriptName: str(r.scriptName, 120) || `正则 ${i + 1}`,
    findRegex: str(r.findRegex, 20000), replaceString: str(r.replaceString, 400000),
    trimStrings: (Array.isArray(r.trimStrings) ? r.trimStrings : []).slice(0, 100).map(x => str(x, 2000)),
    disabled: r.disabled === true, placement: (Array.isArray(r.placement) ? r.placement : [2]).map(Number).filter(Number.isFinite),
    markdownOnly: r.markdownOnly === true, promptOnly: r.promptOnly === true, runOnEdit: r.runOnEdit === true,
    substituteRegex: [1, 2].includes(Number(r.substituteRegex)) ? Number(r.substituteRegex) : 0,
    minDepth: r.minDepth == null || r.minDepth === '' ? null : Number(r.minDepth),
    maxDepth: r.maxDepth == null || r.maxDepth === '' ? null : Number(r.maxDepth),
  }));
}
export const defaultRegexSelection = rules => rules.filter(r => !r.disabled && r.placement.includes(2) && (!r.promptOnly || r.markdownOnly)).map(r => r.id);
export function selectedRegexRules(detail, settings, field = 'regexPresets') {
  const key = detail.key || detail.name;
  const selection = Object.hasOwn(settings[field] || {}, key) ? settings[field][key] : undefined;
  const selected = selection?.selected ?? defaultRegexSelection(detail.rules);
  return detail.rules.filter(r => selected.includes(r.id)).map(r => ({ ...r, ...selection?.edits?.[r.id], disabled: false }));
}
export function stripDefaultFilters(text) {
  const source = String(text ?? '');
  let out = source.replace(/<(think|thinking|cot)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(?:think|thinking|cot)\b[^>]*>[\s\S]*$/gi, '').replace(/<!--[\s\S]*?(?:-->|$)/gi, '');
  // 弱模型常把思维链开标签整个丢掉，只剩孤儿闭标签：开头到闭标签全属于思维链，一并去掉。
  // 只在原文从未出现过开标签时才这样吞前奏，避免误伤成对思维链之后的正文。
  if (/<\/(?:think|thinking|cot)\s*>/i.test(out) && !/<(?:think|thinking|cot)\b/i.test(source)) {
    const orphan = out.match(/^[\s\S]*?<\/(?:think|thinking|cot)\s*>/i);
    out = out.slice(orphan[0].length);
  }
  return out;
}
// 正文走 MarkdownIt html:false，任何标签都会被转义成尖括号文字印在屏幕上；酒馆那边
// 是 DOMPurify 真渲染。1.4.17 按酒馆的分工把正文分成三类（这一步在所选正则跑完之后，
// 预设用来匹配 <scene_title>／<Slate> 这类容器的美化不受影响）：
//   能排版的行内标签 → 还原成真标签（斜体、粗体、换行、行内样式都生效）
//   只剩个壳的块级／媒体标签 → 擦掉标记、文字留下（不发图片与外链请求）
//   脚本与样式这类“内容也是代码”的裸文本元素 → 连内容一起拿掉
export const KNOWN_TAGS = new Set([...sanitizeHtml.defaults.allowedTags,
  'html', 'head', 'body', 'main', 'br', 'wbr', 'button', 'input', 'textarea', 'select', 'option', 'optgroup', 'label',
  'fieldset', 'legend', 'progress', 'meter', 'output', 'style', 'script', 'svg', 'g', 'path', 'rect', 'circle', 'ellipse',
  'line', 'polyline', 'polygon', 'defs', 'use', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'tspan',
  'video', 'source', 'track', 'iframe', 'object', 'embed', 'noscript', 'link', 'meta', 'title', 'template', 'img']);
export function hideUnknownTags(text) {
  return String(text ?? '').replace(/<\/?\s*([a-zA-Z][a-zA-Z0-9_-]{1,24})\b[^>]*>/g, (whole, name) =>
    KNOWN_TAGS.has(name.toLowerCase()) ? whole : '');
}
const RAW_DROP = 'script|style|title|textarea|xmp|noembed|noframes|plaintext';
const INLINE_TAGS = new Set('em i b strong u s del ins mark small sub sup span font time abbr cite q big var kbd samp'.split(' '));
const VOID_TAGS = new Set(['img']);
const IMAGE_ATTRS = { img: ['src', 'alt', 'title', 'width', 'height'] };
function cleanVoidAttrs(name, raw) {
  const allowed = IMAGE_ATTRS[name] || [];
  const found = {};
  for (const pair of String(raw).matchAll(/([a-zA-Z][a-zA-Z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')|([a-zA-Z][a-zA-Z0-9_-]+)/g)) {
    const key = (pair[1] || pair[4] || '').toLowerCase();
    if (allowed.includes(key)) found[key] = (pair[2] ?? pair[3] ?? '').replace(/[<>"'`\u0000-\u0008]/g, '').trim();
  }
  // 阅读文档是独立源，相对地址在那边指不到酒馆的图片；只放行绝对 http(s) 与 data:。
  // 地址不可用就不挂 <img>（空 src 会显示破图），有 alt 就把这句文字留下。
  if (!found.src || !/^(https?:\/\/|data:image\/)/i.test(found.src)) return { tag: '', text: found.alt || '' };
  const src = found.src;
  delete found.src;
  const attrs = Object.entries(found).filter(([, value]) => value).map(([key, value]) => `${key}="${value}"`);
  attrs.unshift(`src="${src}"`, 'referrerpolicy="no-referrer"', 'loading="lazy"');
  return { tag: `<img ${attrs.join(' ')}>`, text: '' };
}
const PLACE = '\u0003';
const SAFE_ATTR_NAME = /^[a-zA-Z][a-zA-Z0-9_-]{0,32}$/;
function cleanAttrs(raw) {
  const attrs = [];
  for (const pair of String(raw).matchAll(/([a-zA-Z][a-zA-Z0-9_-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')|([a-zA-Z][a-zA-Z0-9_-]+)/g)) {
    const key = (pair[1] || pair[4] || '').toLowerCase();
    if (!SAFE_ATTR_NAME.test(key) || !['class', 'id', 'style', 'title'].includes(key)) continue;
    const value = (pair[2] ?? pair[3] ?? '').replace(/[<>"'`\u0000-\u0008]/g, '');
    if (key === 'style') { try { const css = safeCss(value, 'declarationList', false, null).replace(/"/g, ''); if (css) attrs.push(`style="${css}"`); } catch { /* 坏样式丢掉，标签本身留着 */ } continue; }
    if (/^(javascript|data|vbscript):/i.test(value.trim())) continue;
    attrs.push(`${key}="${value}"`);
  }
  return attrs.length ? ' ' + attrs.join(' ') : '';
}
// 标签要在 markdown 之前摘出来占位：prose.js 会把成对引号包成 <q class="prose-quote">，
// 渲染之后再还原就永远匹配不到带属性的标签；块级标签也避免把属性文字留在正文里。
// 只还原「这一段里配对了」的行内标签，落单的开标签会毁掉整段结构，宁可不还原。
function holdProseTags(text) {
  const held = [];
  const source = String(text ?? '').replace(/[\u0002\u0003]/g, '');
  // 反引号里写标签是「我就想显示这个标签」：整段摘出来，最后单独按原样渲染。
  const code = [];
  const shielded = source.replace(/(`{1,3})[\s\S]*?\1/g, whole => { code.push(whole); return '\u0004' + (code.length - 1) + '\u0004'; });
  const pairs = new Map();
  for (const m of shielded.matchAll(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9_-]{0,24})(\s[^<>]*)?>/g)) {
    const name = m[2].toLowerCase();
    const rec = pairs.get(name) || [0, 0];
    if (m[1]) rec[1]++; else rec[0]++;
    pairs.set(name, rec);
  }
  const keep = html => { held.push(html); return PLACE + (held.length - 1) + PLACE; };
  const out = shielded
    .replace(new RegExp('<(' + RAW_DROP + ')\\b[^>]*>[\\s\\S]*?</\\1\\s*>', 'gi'), '')
    .replace(new RegExp('<(' + RAW_DROP + ')\\b[^>]*>', 'gi'), '')
    .replace(/<\s*br\s*\/?\s*>/gi, () => keep('<br>'))
    .replace(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9_-]{0,24})(\s[^<>]*)?>/g, (whole, slash, rawName, rawAttrs) => {
      const name = rawName.toLowerCase();
      if (VOID_TAGS.has(name)) {
        if (slash) return '';
        const image = cleanVoidAttrs(name, rawAttrs);
        return image.tag ? keep(image.tag) + image.text : image.text;
      }
      const rec = pairs.get(name) || [0, 0];
      if (!INLINE_TAGS.has(name) || rec[0] !== rec[1] || rec[0] === 0) return '';
      return slash ? keep(`</${name}>`) : keep(`<${name}${cleanAttrs(rawAttrs)}>`);
    });
  return { text: out, finish: html => html
    .replace(/\u0004(\d+)\u0004/g, (_, index) => renderProseInline(code[Number(index)] ?? ''))
    .replace(new RegExp(PLACE + '(\\d+)' + PLACE, 'g'), (_, index) => held[Number(index)] ?? '') };
}
export function compileRegex(expression) {
  const source = String(expression || '');
  if (!source) throw new Error('表达式为空');
  const literal = source.match(/^\/([\s\S]*)\/([a-z]*)$/i);
  return literal ? new RegExp(literal[1], literal[2]) : new RegExp(source);
}
function macros(value, snapshot, escaped = false) {
  return value.replace(/\{\{(char|user|newline|noop)\}\}/gi, (_, key) => {
    const text = ({ char: snapshot.character?.name || '角色', user: snapshot.persona?.name || '我', newline:'\n', noop:'' })[key.toLowerCase()];
    return escaped ? text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : text;
  });
}
export function compileRuleRegex(rule, snapshot = {}) {
  return compileRegex(rule.substituteRegex ? macros(rule.findRegex, snapshot, rule.substituteRegex === 2) : rule.findRegex);
}
// 角色自带正则（状态栏、小手机、选单）常把捕获写进脚本源码里，例如 const t='$1'。
// 先扫出字符串字面量区间，注入时按所处语境转义，这样捕获内容既不会截断字面量，
// 也不会带出 </script>。字面量之外的位置一律注入整串 JSON 字面量，模型文本不当代码跑。
const TOKEN = /\{\{match\}\}|\$(\d+)|\$<([^>]+)>|\$&|\{\{(char|user|newline|noop)\}\}/gi;
function literalSpans(code) {
  const spans = [];
  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    if (ch === '/' && code[i + 1] === '/') {
      const end = code.indexOf('\n', i);
      spans.push({ comment: true, start: i, end: end < 0 ? code.length : end });
      i = end < 0 ? code.length : end; continue;
    }
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      spans.push({ comment: true, start: i, end: end < 0 ? code.length : end });
      i = end < 0 ? code.length : end + 1; continue;
    }
    if (ch !== '"' && ch !== "'" && ch !== '`') continue;
    const start = ++i;
    while (i < code.length && code[i] !== ch) i += code[i] === '\\' ? 2 : 1;
    spans.push({ quote: ch, start, end: Math.min(i, code.length) });
  }
  return spans;
}
const jsLiteral = value => JSON.stringify(String(value)).replace(/</g, '\\u003c');
function jsInside(quote, value) {
  let out = String(value).replace(/\\/g, '\\\\').replace(/\r/g, '\\r').replace(/\n/g, '\\n')
    .replace(/[\u2028\u2029]/g, mark => mark === '\u2028' ? '\\u2028' : '\\u2029').replace(/</g, '\\u003c');
  if (quote === "'") out = out.replace(/'/g, "\\'");
  else if (quote === '"') out = out.replace(/"/g, '\\"');
  else out = out.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  return out;
}
function fillScript(code, resolve) {
  const spans = literalSpans(code);
  let out = '', last = 0;
  for (const match of code.matchAll(TOKEN)) {
    const value = resolve(match[0]);
    if (value === undefined) continue;
    const span = spans.find(item => match.index >= item.start && match.index < item.end);
    if (span?.comment) continue;
    out += code.slice(last, match.index) + (span ? jsInside(span.quote, value) : jsLiteral(value));
    last = match.index + match[0].length;
  }
  return out + code.slice(last);
}
function sliceSegments(parts, start, end) {
  let offset = 0;
  return parts.flatMap(part => {
    const left = Math.max(0, start - offset), right = Math.min(part.text.length, end - offset); offset += part.text.length;
    return right > left ? [{ ...part, text: part.text.slice(left, right) }] : [];
  });
}
export function transformProse(raw, rules = [], snapshot = {}) {
  const filtered = stripDefaultFilters(raw), body = extractTitle(filtered, 'prose').content;
  const trace = { input: String(raw ?? '').length, filtered: filtered.length, body: body.length, rules: [] };
  let parts = [{ text: body, html: false }];
  // warnings = 这条正则整条没跑成；notes = 卡片照常显示，只是某一处降级（外部脚本、@import 字体表等）。
  const warnings = [], notes = [], scripts = [];
  for (const rule of normalizeRegexRules(rules)) {
    if (rule.disabled) continue;
    const step = { number: trace.rules.length + 1, before: parts.reduce((n,p) => n + p.text.length, 0), matches: 0 };
    try {
      const expression = rule.substituteRegex ? macros(rule.findRegex, snapshot, rule.substituteRegex === 2) : rule.findRegex;
      const regex = compileRegex(expression), text = parts.map(p => p.text).join(''), next = []; let last = 0;
      text.replace(regex, (...args) => {
        step.matches++;
        const groups = typeof args.at(-1) === 'object' ? args.at(-1) : null;
        const offset = args.at(groups ? -3 : -2), captures = args.slice(0, groups ? -3 : -2);
        next.push(...sliceSegments(parts, last, offset));
        const ownScripts = [];
        const trimmed = value => {
          let capture = String(value ?? '');
          for (const trim of rule.trimStrings) capture = capture.replaceAll(macros(trim, snapshot), '');
          return capture;
        };
        const resolve = token => {
          if (token === '$&' || /^\{\{match\}\}$/i.test(token)) return trimmed(args[0]);
          const numbered = token.match(/^\$(\d+)$/); if (numbered) return trimmed(captures[Number(numbered[1])]);
          const named = token.match(/^\$<([^>]+)>$/); if (named) return trimmed(groups?.[named[1]]);
          const macro = token.match(/^\{\{(char|user|newline|noop)\}\}$/i)?.[1]?.toLowerCase();
          return macro ? ({ char: snapshot.character?.name || '角色', user: snapshot.persona?.name || '我', newline: '\n', noop: '' })[macro] : undefined;
        };
        // 规则自带的脚本按字面授权；模型捕获只作为字符串值注入，不作为代码拼接。
        const template = rule.replaceString.replace(/<script\b([^>]*?)(?:\/>|>([\s\S]*?)<\/script\s*>)/gi, (_, attrs, body) => {
          const code = body || '';
          const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
          const src = (attrs.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
          if (src) {
            if (!/^https:\/\/[^\s"'<>]+$/i.test(src)) { notes.push('正则「' + rule.scriptName + '」的外部脚本不是 https 直链，已跳过这一段。'); return ''; }
            const script = {id:cardToken(), external:src, ...(type ? {type} : {})}; ownScripts.push(script); scripts.push(script);
            return '<span data-regex-script="' + script.id + '"></span>';
          }
          // text/babel 之类的非 JS 类型原样保留，交给卡片里的编译器处理。
          const script = {id:cardToken(),code:fillScript(code, resolve), ...(type ? {type} : {})}; ownScripts.push(script); scripts.push(script);
          return '<span data-regex-script="' + script.id + '"></span>';
        });
        // 样式块要像脚本一样在注入捕获前摘出来：捕获里的 </style> 会提前关掉样式，
        // 把后面的模型文字当成 HTML 渲染。摘出后按 CSS 语境注入（尖括号与 & 直接抹掉）。
        const guard = '\u0001style-';
        const styles = [];
        const shielded = template.replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, block => {
          styles.push(block); return guard + (styles.length - 1) + '\u0001';
        });
        const cssSafe = value => String(value).replace(/[<>&]/g, '');
        let replacement = shielded.replace(TOKEN, token => {
          const value = resolve(token);
          return value === undefined ? token : balanceRawText(value);
        });
        replacement = replacement.replace(new RegExp(guard.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '(\\d+)\\u0001', 'g'), (_, index) =>
          styles[Number(index)].replace(TOKEN, token => { const value = resolve(token); return value === undefined ? token : cssSafe(value); }));
        const html = /<\/?[a-z][\s\S]*?>/i.test(rule.replaceString) || sliceSegments(parts, offset, offset + args[0].length).some(p => p.html);
        const inherited = sliceSegments(parts, offset, offset + args[0].length).find(p => p.card);
        const card = inherited?.card || (ownScripts.length ? cardToken() : undefined);
        next.push({ text: macros(replacement, snapshot), html, ...(card ? {card, name:inherited?.name || rule.scriptName} : {}) }); last = offset + args[0].length;
        return args[0];
      });
      next.push(...sliceSegments(parts, last, text.length));
      if (next.reduce((n,p) => n + p.text.length, 0) > 2000000) throw new Error('替换结果过长');
      parts = next.reduce((out, part) => { if (!part.text) return out; const last = out.at(-1); if (last?.html === part.html && last?.card === part.card) last.text += part.text; else out.push(part); return out; }, []);
    } catch (error) { warnings.push(`正则「${rule.scriptName}」未应用：${error.message}`); }
    step.after = parts.reduce((n,p) => n + p.text.length, 0); trace.rules.push(step);
  }
  return { parts, warnings, notes, scripts, trace };
}
// 状态栏、小手机、选单这类自带正则的卡片靠原生控件承载交互与数据，
// 精简白名单会把按钮、输入、下拉和隐藏 textarea 整段吃掉，卡片就只剩壳。
const WIDGET_TAGS = ['br', 'wbr', 'button', 'input', 'textarea', 'select', 'option', 'optgroup', 'label', 'fieldset', 'legend', 'progress', 'meter', 'output',
  'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'use', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'text', 'tspan'];
const WIDGET_ATTRIBUTES = ['type', 'value', 'checked', 'disabled', 'readonly', 'required', 'multiple', 'selected', 'placeholder', 'name', 'min', 'max', 'step', 'rows', 'cols', 'maxlength', 'minlength', 'size', 'wrap', 'autocomplete',
  'viewBox', 'preserveAspectRatio', 'xmlns', 'version', 'd', 'points', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-opacity', 'opacity', 'transform', 'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'attributeName', 'dur', 'from', 'to', 'values', 'begin', 'repeatCount'];
// 整张样式表按顶层语句／规则块切开，逐块校验：一处写不下去的语法（@supports 嵌套、
// 自定义函数等）过去会让整个卡片失去样式，正文挤成一团；现在只丢那一块。
function cssBlocks(css) {
  const out = [];
  let depth = 0, start = 0, quote = '', line = false, block = false;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) { if (ch === '\\') i++; else if (ch === quote) quote = ''; continue; }
    if (line) { if (ch === '\n') line = false; continue; }
    if (block) { if (ch === '*' && css[i + 1] === '/') { block = false; i++; } continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '/' && css[i + 1] === '/') { line = true; i++; continue; }
    if (ch === '/' && css[i + 1] === '*') { block = true; i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth <= 0) { depth = 0; out.push(css.slice(start, i + 1)); start = i + 1; } }
    else if (ch === ';' && !depth) { out.push(css.slice(start, i + 1)); start = i + 1; }
  }
  const tail = css.slice(start);
  if (tail.trim()) out.push(tail);
  return out;
}
function renderCss(css, context, scoped) {
  const tree = parse(css, { context, parseCustomProperty: true, onParseError: error => { throw error; } });
  walk(tree, node => {
    if (scoped && node.type === 'TypeSelector' && /^(html|body)$/i.test(node.name)) { node.type = 'PseudoClassSelector'; node.name = 'scope'; node.children = null; }
    if (scoped && node.type === 'PseudoClassSelector' && node.name === 'root') node.name = 'scope';
    if (node.type === 'Raw' || node.type === 'Atrule' && node.name.toLowerCase() === 'import') throw new Error('不支持的样式语法或外部样式导入');
    if (node.type === 'Url' && !/^https?:\/\//i.test(node.value) && !/^data:(?:image|font)\/[\w.+-]+;base64,/i.test(node.value)) throw new Error('样式图片／字体需要 HTTP(S) 直链');
  });
  const result = generate(tree); if (/<\/style/i.test(result)) throw new Error('不支持的样式结束标记'); return result;
}
// 捕获内容按 ST 语义是「可以带 HTML」的，但没配对的裸文本开标签（<style>、<textarea>、
// <title>、<xmp>、<iframe>…）会让解析器把后面的正文全吞成样式文本， reader 上直接少一段。
// 所以只把「没有闭标签」的那几个开标签的 < 转成实体，配对正常的原样放行。
const RAW_TEXT = ['style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes'];
function balanceRawText(value) {
  let out = String(value);
  for (const tag of RAW_TEXT) {
    const opens = [...out.matchAll(new RegExp('<' + tag + '\\b[^>]*/?>', 'gi'))];
    const closes = (out.match(new RegExp('</' + tag + '\\s*>', 'gi')) || []).length;
    const stray = opens.slice(closes).map(match => match.index);
    if (!stray.length) continue;
    out = [...out].map((ch, i) => stray.includes(i) ? '&lt;' : ch).join('');
  }
  return out;
}
export function safeCss(css, context = 'stylesheet', scoped = true, notes = null) {
  if (css.length > 400000 || /<\/style|expression\s*\(/i.test(css)) throw new Error('美化样式包含不支持的内容');
  if (context !== 'stylesheet' || !notes) return renderCss(css, context, scoped);
  const kept = [];
  let imports = 0, dropped = 0;
  for (const chunk of cssBlocks(css)) {
    const text = chunk.trim();
    if (!text) continue;
    if (/^@import\b/i.test(text)) { imports++; continue; }
    try { kept.push(renderCss(text, context, scoped)); } catch { dropped++; }
  }
  if (imports) notes.push('样式里的 @import 外链（字体表）在沙箱内取不到，已跳过这些行；卡片其余样式保留。');
  if (dropped) notes.push('样式有 ' + dropped + ' 处语法无法解析，已只跳过这些规则。');
  return kept.join('\n');
}
// 状态栏／小剧场这类插件格式会输出自己的容器标签（<lines>、<status>、<orange>…），
// 并配套写 lines{…} 这类选择器。sanitize-html 的默认表不认它们，标签被摘掉而 CSS 留下，
// 选择器指向空气——就是"末尾说替换不受支持、显示不完全成功"的另一半。
// 只放行「KNOWN_TAGS 里完全没有的名字」：script／iframe／button 这些已知危险标签依旧由原表白名单管着。
// xmp／plaintext 这类「裸文本」元素会把后面的标记当成自己的文字，等于整段吞掉，和 script 一样必须挡住。
const NEVER_EXTRA_TAGS = new Set([...RAW_TEXT, 'plaintext', 'math', 'annotation-xml', 'annotation-svg', 'foreignobject', 'frame', 'portal', 'marquee']);
function extraTags(html) {
  const out = [];
  for (const m of String(html).matchAll(/<\s*\/?\s*([a-zA-Z][a-zA-Z0-9_-]{1,24})\b/g)) {
    const name = m[1].toLowerCase();
    if (!KNOWN_TAGS.has(name) && !NEVER_EXTRA_TAGS.has(name) && !out.includes(name)) out.push(name);
  }
  return out;
}
function cleanMarkup(joined, warnings, notes, scoped, widgets = false) {
  const styles = [];
  const input = joined.replace(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi, (_, css) => {
    try { styles.push(safeCss(css, 'stylesheet', scoped, notes)); } catch(error) { warnings.push(error.message); } return '';
  });
  const content = sanitizeHtml(input, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'details', 'summary', 'del', 'template', ...(widgets ? WIDGET_TAGS : []), ...extraTags(input)],
    allowedAttributes: { '*': ['class','id','style','title','aria-*','data-*', ...(widgets ? WIDGET_ATTRIBUTES : [])], img: ['src','alt','width','height','loading','referrerpolicy'], details:['open'], td:['colspan','rowspan'], th:['colspan','rowspan'] },
    nonTextTags: widgets ? ['script','style','title'] : ['script','style','textarea','option','title'],
    allowedSchemes: ['https','http'], allowProtocolRelative: false, parseStyleAttributes: false,
    transformTags: { '*': (tagName, attrs) => {
      if (attrs.style) { try { attrs.style = safeCss(attrs.style, 'declarationList', scoped); } catch(error) { delete attrs.style; notes.push(error.message); } }
      return { tagName, attribs: tagName === 'img' ? { ...attrs, loading:'lazy', referrerpolicy:'no-referrer' } : attrs };
    } },
  });
  return {content, css:styles.join('\n')};
}
export function renderRegexProse(raw, rules, snapshot, chapter = 1, nonce = cardToken()) {
  const { parts, warnings, notes, scripts, trace } = transformProse(raw, rules, snapshot);
  const prose = text => text.split(/\n\s*\n/).filter(p => p.trim()).map(p => {
    const lines = p.split('\n');
    // 整段每行都以 > 开头才算引用块（与酒馆 markdown 一致），主题能把引用画成卡片。
    if (lines.every(line => /^\s*>/.test(line))) {
      const inner = lines.map(line => line.replace(/^\s*>\s?/, '')).join('\n');
      return '<blockquote>' + prose(inner) + '</blockquote>';
    }
    // 顺序：未知标签剥壳 → 行内标签摘出占位（脚本样式整段拿掉、<br> 记成换行）→ markdown 渲染 → 占位放回。
    const held = holdProseTags(hideUnknownTags(p));
    return '<p class="paragraph">' + held.finish(renderProseInline(held.text)) + '</p>';
  }).join('');
  if (!parts.some(part => part.html)) return {html:parts.map(part => prose(part.text)).join(''),warnings,notes:[...new Set(notes)],cards:0,trace};
  const unfence = text => text.replace(/^\s*\x60\x60\x60(?:html)?\s*\n?|\n?\x60\x60\x60\s*$/gi, '');
  const fragments = [], cards = [];
  for (let i=0;i<parts.length;i++) {
    const part = parts[i];
    if (!part.card) { fragments.push(part.html ? unfence(part.text) : prose(part.text)); continue; }
    let text = part.text;
    while (parts[i+1]?.card === part.card) text += parts[++i].text;
    const cleaned = cleanMarkup(unfence(text), warnings, notes, false, true);
    const frameScripts = scripts.filter(script => text.includes('data-regex-script="' + script.id + '"'));
    cards.push({id:part.card, html:cardFrame(cleaned.content, cleaned.css, scripts, nonce, part.card, part.name, { external: frameScripts.some(script => script.external) })});
    fragments.push('<span data-regex-frame="' + part.card + '"></span>');
  }
  // Parse static header/footer markup together, preserving containers across prose.
  const key = 'regex-' + chapter + '-1';
  const cleaned = cleanMarkup(fragments.join(''), warnings, notes, true, true);
  let content = cleaned.content;
  for (const card of cards) content = content.replace('<span data-regex-frame="' + card.id + '"></span>', () => card.html);
  const html = '<div class="preset-markup" data-regex-block="' + key + '">' + (cleaned.css ? '<style>' + scopeCss(cleaned.css, '[data-regex-block="' + key + '"]', ['preset-markup']) + '</style>' : '') + content + '</div>';
  return {html, warnings:[...new Set(warnings)], notes:[...new Set(notes)], cards:cards.length,trace};
}
