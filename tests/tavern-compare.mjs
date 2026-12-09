// 分别产出「真酒馆里的晨计」和「瞬息阅读区里的晨计」两个完整页面，供浏览器逐条量计算样式。
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { renderReader } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/reader.js')).href);
const { scopeTavernCss } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/tavern-look.js')).href);

const theme = JSON.parse(readFileSync(process.argv[2] || 'D:/yiyou/酒馆/晨计(1).json', 'utf8'));
const raw = theme.custom_css;
const native = scopeTavernCss(raw);

const prose = '起初齐喻以为这只是低血糖或者贫血不足。\n\n那是十月中旬的一个普通夜晚，公寓里的暖气还没开始供应，室内带着一点秋末特有的凉意。\n\n> 他熟门熟路地挤上床，从背后贴过来。';
const story = {
  title: '突如其来的失聪与失语', mode: 'prose',
  snapshot: { character: { name: '谢嬴' }, persona: { name: '梨一' } },
  chapters: [{ mode: 'prose', content: prose, complete: true }],
};
const look = { id: 'tavern:晨计', name: '晨计', css: '', native, tokens: {}, layout: 'guardian' };
writeFileSync(resolve(import.meta.dirname, 'chenji-reader.html'), renderReader(story, look, 0, null, null, { bookCap: false, followFont: true }));

const html = [...prose.split(/\n\s*\n/)].map(p => p.startsWith('>') ? `<blockquote>${p.slice(1).trim()}</blockquote>` : `<p>${p}</p>`).join('');
writeFileSync(resolve(import.meta.dirname, 'chenji-tavern.html'), `<!doctype html><html><head><meta charset="utf-8"><title>晨计·真酒馆</title>
<style>body{margin:0;font:17px/1.9 system-ui}${raw}</style></head>
<body><div id="chat"><div class="mes" is_user="false"><div class="mes_block"><div class="mes_text">${html}</div></div></div></div></body></html>`);
console.log('已生成 chenji-reader.html / chenji-tavern.html；native', native.length);
