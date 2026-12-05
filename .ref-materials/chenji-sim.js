import { convertTavernTheme } from '../src/tavern-look.js';
import { validateTheme } from '../src/themes.js';
import { renderReader } from '../src/reader.js';
import fs from 'node:fs';

// 1) 模拟用户在美化页导入晨计（正文模式）
const raw = JSON.parse(fs.readFileSync('D:/yiyou/酒馆/晨计(1).json', 'utf8'));
const converted = convertTavernTheme(raw, 'prose', { withCss: true });

// 2) 模拟新章节保存时的主题冻结（captureReadingTheme → validateTheme）
const frozen = validateTheme({ ...converted, id: 'custom-chenji', mode: 'prose' }, { allowBuiltInId: true });
console.log('冻结主题 tokens:', JSON.stringify(frozen.tokens));
console.log('冻结主题 css 长度:', frozen.css.length);

// 3) 模拟渲染新章节（跟随酒馆字体开启）
const content = '这是晨计适配测试的正文。这一段有引号「强调色」与*斜体*。';
const story = { title: '晨计测试', mode: 'prose', snapshot: { character: { name: '谢嬴' }, persona: { name: '我' } }, chapters: [{ complete: true, mode: 'prose', phoneAppearance: {}, stickerSnapshot: [], content, readingTheme: frozen }] };
const html = renderReader(story, frozen, 0, null, null, { followFont: true });

// 4) 验证：变量块定义 + 引用 + 章节字体
console.log('变量块含 --ml-display-font 定义:', html.includes('--ml-display-font:'));
console.log('正文引用 display 字体:', html.includes('font-family:var(--ml-display-font)'));
console.log('变量块含 --ml-page 等装饰色:', html.includes('--ml-page:'));
console.log('强调色变量注入:', html.includes('--prose-quote-color'));
console.log('晨计装饰规则(data-chapter 作用域):', html.includes('--ml-card-char'));
