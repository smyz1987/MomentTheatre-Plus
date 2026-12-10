// 拿他真机上的整套主题跑一遍跟随酒馆链路，找抛错与静默降级。
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = process.argv[2] || 'D:/SillyTavern/data/default-user/themes';
const { scopeTavernCss } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/tavern-look.js')).href);
const { scopeChapterCss, renderReader } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/reader.js')).href);
const { parse, walk, generate } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/reading-vendor.js')).href);

const story = { title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。\n\n> 引用。', complete: true }] };
let total = 0, withCss = 0, threw = [], oversized = [], empty = [];
for (const file of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  total++;
  let theme;
  try { theme = JSON.parse(readFileSync(resolve(dir, file), 'utf8')); } catch { continue; }
  const css = theme.custom_css || '';
  if (!css.trim()) continue;
  withCss++;
  let native = '';
  try { native = scopeTavernCss(css); } catch (error) { threw.push([file, '皮肤生成抛错：' + error.message]); continue; }
  if (native.length > 30000) oversized.push([file, native.length]);
  if (!native.trim()) { empty.push(file); continue; }
  try {
    const html = renderReader(story, { id: 'x', css: '', native, tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false });
    // 前缀插进声明值里 = 选择器被拆坏；用 AST 判定，元素名 em 之类不再误报。
    // 先量原主题自身的坏点，只有作用域处理让坏点变多才算我们的问题。
    let baseline = 0;
    try {
      const original = parse(css, { context: 'stylesheet', parseCustomProperty: true, onParseError: () => { baseline++; } });
      walk(original, node => { if (node.type === 'Raw') baseline++; });
    } catch { baseline = 99; }
    let scoped = 0;
    for (const block of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
      const tree = parse(block[1], { context: 'stylesheet', parseCustomProperty: true, onParseError: () => { scoped++; } });
      walk(tree, node => {
        if (node.type === 'Raw') scoped++;
        if (node.type === 'Declaration' && /\[data-chapter/.test(generate(node.value))) threw.push([file, '前缀落进了声明值：' + generate(node).slice(0, 70)]);
      });
    }
    if (scoped > baseline) threw.push([file, `作用域后坏点 ${baseline} → ${scoped}`]);
    if (!html.includes('<blockquote>')) threw.push([file, '引用块没渲染']);
  } catch (error) { threw.push([file, '渲染抛错：' + error.message]); }
}
console.log(`主题文件 ${total} 个，带自定义 CSS 的 ${withCss} 个`);
console.log('\n空皮肤（等于跟随酒馆没内容可用）:', empty.length, empty.slice(0, 6));
console.log('\n超 30000 会被静默丢弃:', oversized.length, oversized.slice(0, 6));
console.log('\n抛错/异常:', threw.length);
for (const [f, m] of threw.slice(0, 12)) console.log(' -', f, '→', m);
