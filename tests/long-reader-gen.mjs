// 长篇多节 fixture：3 节 × ~4000 字，量「修前 / 修后」每一节的标题带与头图落点。
// 用法：node tests/long-reader-gen.mjs <主题json>
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { renderReader } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/reader.js')).href);
const { scopeTavernCss } = await import(pathToFileURL(resolve(import.meta.dirname, '../src/tavern-look.js')).href);

const theme = JSON.parse(readFileSync(process.argv[2] || 'D:/SillyTavern/data/default-user/themes/晨计.json', 'utf8'));
const native = scopeTavernCss(theme.custom_css);

const para = n => ['第七百四十二次推开那扇沉重黑铁门前，幸芳白在殿外走廊里站了足足三分钟。',
  '走廊两侧立着缺了脑袋的滴水兽石雕，地砖缝隙里生满紫黑色的毒菌，空气里弥漫着陈年尸骨发酵后的酸涩腥气。',
  '“冷静，幸芳白，你是个受过严格训练的专业勇者。”他压低声音对自己默念，顺手拍了拍结实坚挺的轻钢胸甲。',
  '只有他自己知道，这把圣剑已经换了七百四十一个剑鞘，而他的胸口——就在第四根肋骨往左三公分的位臵，隐隐泛着一种被扎成筛子后的幻痛。',
  '> 他熟门熟路地挤上床，从背后贴过来。'][n % 5];
const chapterText = count => Array.from({ length: count }, (unused, i) => para(i)).join('\n\n');

const story = {
  title: '复殉职这件事', mode: 'prose', snapshot: { character: { name: '沙箱测试员' }, persona: { name: '梨一' } },
  chapters: [0, 1, 2].map(index => ({ mode: 'prose', content: chapterText(80), themeId: 'tavern:晨计', complete: true })),
};
const look = { id: 'tavern:晨计', name: '晨计', css: '', native, tokens: {}, layout: 'guardian' };
const html = renderReader(story, look, null, null, null, { bookCap: false, followFont: true });
const total = story.chapters.reduce((sum, c) => sum + c.content.length, 0);
writeFileSync(resolve(import.meta.dirname, 'chenji-long.html'), html);
// 修前状态：把取消上提和装饰带两条按回去，其余一字不动，用来证明改动真的在量东西。
// 选择器要带上 [data-chapter] 前缀才和阅读区自己那条同权重（否则 !important 也比特异性输）。
const revert = '<style>[data-chapter] .mes_block{margin-top:calc(-1 * clamp(23cqi, 100px + 9cqi, 25.5vw))!important}[data-chapter] .mes{padding-top:0!important}</style>';
writeFileSync(resolve(import.meta.dirname, 'chenji-long-before.html'), html.replace('</body>', revert + '</body>'));
console.log('已生成 chenji-long.html / chenji-long-before.html · 3 节共', total, '字 · native', native.length);
