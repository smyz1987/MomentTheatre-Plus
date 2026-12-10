// 有些浏览器版本对 @scope 支持不完整，整块样式会被直接忽略。
// 这里改成给每条规则手工加根选择器前缀，行为等价且兼容性更稳。
// 选择器列表按逗号拆，但括号/方括号/引号内的逗号不算分隔（:is(a, b) 是一个整体）。
export function splitSelectorList(selector) {
  const parts = [];
  let depth = 0, quote = '', buffer = '';
  for (const ch of selector) {
    if (quote) { buffer += ch; if (ch === quote) quote = ''; continue; }
    if (ch === '"' || ch === "'") { quote = ch; buffer += ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (ch === ',' && !depth) { parts.push(buffer); buffer = ''; continue; }
    buffer += ch;
  }
  parts.push(buffer);
  return parts;
}

export function scopeCss(css, root, rootClasses = []) {
  const rootPattern = rootClasses.length ? new RegExp(`^(${rootClasses.map(name => `.${name}`).join('|')})\\b`) : null;
  const mapPart = part => {
    let text = part.trim();
    if (!text) return '';
    text = text.replace(/:scope\b/g, root);
    if (text.startsWith(root)) return text;
    const lead = rootPattern ? text.match(rootPattern) : null;
    if (lead) return `${root}${text}`;
    return `${root} ${text}`;
  };
  const mapSelector = selector => splitSelectorList(selector).map(mapPart).filter(Boolean).join(',');
  let out = '';
  let buffer = '';
  const frame = [];
  for (const ch of String(css || '')) {
    if (ch === '{') {
      const prelude = buffer.trim();
      buffer = '';
      const atRule = prelude.startsWith('@');
      const keyframes = atRule && /keyframes/i.test(prelude);
      const innerKeyframes = frame.some(item => item.keyframes);
      // 嵌套在样式规则里的前缀是相对父规则写的（&::after、p、> :first-child），
      // 浏览器自己会解析。这里再插根选择器会把 & 组合符写废，还会把上一段声明
      // （如 clamp(10px,2.45cqi,20px)）当成选择器按逗号切开，整条规则直接作废。
      const nested = frame.some(item => item.style);
      frame.push({ style: !atRule, keyframes });
      const head = atRule || innerKeyframes || nested ? prelude.replace(/:scope\b/g, root) : mapSelector(prelude);
      out += head + '{';
      continue;
    }
    if (ch === '}') {
      out += buffer + '}';
      buffer = '';
      frame.pop();
      continue;
    }
    if (ch === ';' && !frame.length) {
      out += ';';
      buffer = '';
      continue;
    }
    buffer += ch;
  }
  return out + buffer;
}
