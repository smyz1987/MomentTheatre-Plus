// 分别产出「真酒馆里的晨计」和「瞬息阅读区里的晨计」两个完整页面，供浏览器逐条量计算样式。
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { renderReader } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/reader.js')).href);
const { scopeTavernCss } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/tavern-look.js')).href);

const theme = JSON.parse(readFileSync(process.argv[2] || 'D:/yiyou/酒馆/晨计(1).json', 'utf8'));
const raw = theme.custom_css;
const native = scopeTavernCss(raw);

// 用他真机那篇「复殉职这件事」的开头，排版形态越接近，重叠才量得出来。
const prose = '第七百四十二次推开那扇沉重黑铁门前，幸芳白在殿外走廊里站了足足三分钟。\n\n走廊两侧立着缺了脑袋的滴水兽石雕，空气里弥漫着陈年尸骨发酵后的酸涩腥气。\n\n“冷静，幸芳白，你是个受过严格训练的专业勇者。”\n\n那是十月中旬的一个普通夜晚，公寓里的暖气还没开始供应，室内带着一点秋末特有的凉意。\n\n> 他熟门熟路地挤上床，从背后贴过来。';
const story = {
  title: '复殉职这件事', mode: 'prose',
  snapshot: { character: { name: '谢嬴' }, persona: { name: '梨一' } },
  chapters: [{ mode: 'prose', content: prose, complete: true }],
};
const look = { id: 'tavern:晨计', name: '晨计', css: '', native, tokens: {}, layout: 'guardian' };
writeFileSync(resolve(import.meta.dirname, 'chenji-reader.html'), renderReader(story, look, 0, null, null, { bookCap: false, followFont: true }));

const html = [...prose.split(/\n\s*\n/)].map(p => p.startsWith('>') ? `<blockquote>${p.slice(1).trim()}</blockquote>` : `<p>${p}</p>`).join('');
// 真酒馆的消息 DOM 是 .mes > .mesAvatarWrapper > (.avatar + .mes_block)：晨计的头图带、卡片提升
// 全长在 mesAvatarWrapper 这个网格上，缺了它参照页自己就是错的，量出来的对比不算数。
const avatar = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#cfe0ea"/></svg>');
writeFileSync(resolve(import.meta.dirname, 'chenji-tavern.html'), `<!doctype html><html><head><meta charset="utf-8"><title>晨计·真酒馆</title>
<style>body{margin:0;font:17px/1.9 system-ui}${raw}</style></head>
<body><div id="chat"><div class="mes" is_user="false"><div class="mesAvatarWrapper"><div class="avatar"><img src="${avatar}" alt=""></div><div class="mes_block"><div class="mes_name_and_head"><span class="name_text">谢嬴</span></div><div class="mes_reasoning_details" data-state="none"></div><div class="mes_text"><h1 class="prose-title">${story.title}</h1>${html}</div></div></div></div></div></body></html>`);
console.log('已生成 chenji-reader.html / chenji-tavern.html；native', native.length);
