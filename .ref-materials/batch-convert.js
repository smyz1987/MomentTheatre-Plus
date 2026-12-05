import { convertTavernTheme, isTavernThemeJson } from '../src/tavern-look.js';
import fs from 'node:fs';
import path from 'node:path';

const DIR = 'D:/yiyou/酒馆';
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.json'));
let ok = 0, notTheme = 0, parseFail = 0;
const warnings = new Map();
const emptyCss = [], smallCss = [], stMissing = [], ownMissing = [];
let total = 0;

for (const f of files) {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); }
  catch { continue; }
  if (!isTavernThemeJson(raw)) { notTheme++; continue; }
  total++;
  try {
    const t = convertTavernTheme(raw, 'prose', { withCss: true });
    if (t.warnings.length) for (const w of t.warnings) warnings.set(w, (warnings.get(w) || 0) + 1);
    if (!t.css) emptyCss.push(f);
    else if (t.css.length < 400) smallCss.push([f, t.css.length]);
    // 断链检查：扫描所有 .(?:chapter|prose-chapter|phone-chapter){([^}]*)} 块里定义的变量，分类悬空引用
    const defined = new Set([...t.css.matchAll(/\.(?:chapter|prose-chapter|phone-chapter)\{([^}]*)\}/g)].flatMap(m => m[1].split(';').map(x => x.split(':')[0].trim())).filter(x => x.startsWith('--')));
    const used = [...t.css.matchAll(/var\((--[A-Za-z0-9_-]+)/g)].map(x => x[1]);
    const missing = [...new Set(used.filter(v => !defined.has(v)))];
    const stVars = missing.filter(v => v.startsWith('--SmartTheme') || ['--fontScale', '--mainFontSize', '--mainFontFamily'].includes(v));
    const ownVars = missing.filter(v => !stVars.includes(v));
    if (stVars.length) stMissing.push([f, stVars.length, stVars.slice(0, 3).join(', ')]);
    if (ownVars.length) ownMissing.push([f, ownVars.length, ownVars.slice(0, 4).join(', ')]);
    ok++;
  } catch (e) { parseFail++; console.log('转换异常:', f.slice(0, 40), e.message.slice(0, 80)); }
}

console.log('=== 酒馆主题库批量转换报告 ===');
console.log('JSON 文件: ' + files.length + ' | 酒馆主题: ' + total + ' | 非主题: ' + notTheme + ' | 转换异常: ' + parseFail + ' | 成功: ' + ok);
console.log('');
console.log('--- 警告分布 ---');
for (const [w, n2] of [...warnings].sort((a, b) => b[1] - a[1])) console.log('  ' + n2 + ' 个: ' + w);
console.log('');
console.log('--- 纯配色无装饰: ' + emptyCss.length + ' | 装饰残缺(<400字符): ' + smallCss.length + ' ---');
console.log('');
console.log('--- 酒馆内置变量悬空 (--SmartTheme* 等，可用主题 JSON 补齐): ' + stMissing.length + ' 个主题 ---');
stMissing.slice(0, 5).forEach(([f, n2, m2]) => console.log('  ' + f.slice(0, 42) + ' | 缺 ' + n2 + ': ' + m2));
console.log('');
console.log('--- 主题内部变量悬空 (--paper 等，定义丢失或本来就没定义): ' + ownMissing.length + ' 个主题 ---');
ownMissing.slice(0, 10).forEach(([f, n2, m2]) => console.log('  ' + f.slice(0, 42) + ' | 缺 ' + n2 + ': ' + m2));
