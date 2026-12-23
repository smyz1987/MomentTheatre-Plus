// 瞬息SmYz版 · 全链路回归自检
// 用法：node tests/self-check.mjs   （改过渲染/主题/字体代码后必跑，全 PASS 再装机）
// 覆盖：1.3.23 群聊分组 · 1.3.24 每条消息头像 · 1.3.25 系统行居中 · 1.3.26 字体进沙箱
//      · 1.3.27 正文强制跟随 · 1.3.28 结构级皮肤 · 1.3.29 变量兜底 · 1.3.30 引号/尖括号防御
// 以及故事页续写入口、批量重套、未完成章节处理所需的导出面。
import { readFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

let fail = 0, passed = 0;
const check = (name, ok) => { if (ok) passed++; else { fail++; console.log(`FAIL ${name}`); } return ok; };
const src = f => pathToFileURL(resolve(import.meta.dirname, '../src', f)).href;

// ---------- A. 无父文档环境：小手机渲染 ----------
const { renderReader } = await import(src('reader.js'));
const storyOf = (mode, content) => ({ title: 't', mode, snapshot: { character: { name: '谢嬴' }, persona: { name: '梨一' } }, chapters: [{ mode, content }] });
const priv = '[私聊]\n[char|23:48|a]\n[char|23:49|b]\n[system|23:56|结束视频|03:12]\n[user|23:57|c]';
const grp = '[群聊|放学一起走]\n[成员:林舟|17:20|a]\n[成员:陈悦|17:21|b]\n[成员:黎琛|17:22|c]\n[user|17:23|d]\n[system|17:24|群主开启了全员禁言]';
for (const layout of ['guardian', 'qq', 'wechat', 'classic']) {
  for (const [tag, content, rows] of [['私聊', priv, 3], ['群聊', grp, 4]]) {
    const html = renderReader(storyOf('phone', `<小手机>\n${content}\n</小手机>`), { id: 'x', css: '', tokens: {}, layout }, 0, null, null, { bookCap: false });
    check(`[手机-${layout}-${tag}] 每条人发消息都有头像`, (html.match(/<span class="message-avatar/g) || []).length === rows);
    check(`[手机-${layout}-${tag}] 系统行居中且无头像`, (html.match(/class="group-event"/g) || []).length >= 1 && !html.includes('avatar-ghost'));
  }
  const mixedHtml = renderReader(storyOf('mixed', `正文。\n<小手机>\n${priv}\n</小手机>`), { id: 'x', css: '', tokens: {}, layout }, 0, null, null, { bookCap: false, phoneTheme: { layout: 'qq' } });
  check(`[混合-${layout}] 内嵌手机头像齐全`, (mixedHtml.match(/<span class="message-avatar/g) || []).length === 3);
}
// 同人连续：不再隐藏头像，但 cont/tail 衔接保留
{
  const html = renderReader(storyOf('phone', '[私聊]\n[char|23:48|a]\n[char|23:49|b]\n[user|23:50|c]'), { id: 'x', css: '', tokens: {}, layout: 'qq' }, 0, null, null, { bookCap: false });
  check('[衔接] 同人连续仍有 cont/tail', html.includes(' cont') && html.includes(' tail'));
  check('[衔接] avatar-ghost 已彻底移除', !html.includes('avatar-ghost'));
  const style = readFileSync(resolve(import.meta.dirname, '../src/phone-style.js'), 'utf8');
  check('[衔接] phone-style.js 无 avatar-ghost 死 CSS', !style.includes('avatar-ghost'));
}
// 导出整篇（book 模式）不炸
{
  const html = renderReader(storyOf('mixed', `正文。\n<小手机>\n${priv}\n</小手机>`), { id: 'x', css: '', tokens: {} }, null, null, null, { bookCap: false, phoneTheme: { layout: 'qq' } });
  check('[导出] 整篇渲染含手机与正文', html.includes('mixed-phone') && html.includes('message-avatar'));
}
// 正文强制跟随（不依赖父文档也应注入规则；关闭时不注入）
{
  const theme = { id: 'p', css: ".chapter{font-family:'主题自带体'}", tokens: {} };
  const on = renderReader(storyOf('prose', '正文。'), theme, 0, null, null, { bookCap: false, followFont: true });
  const off = renderReader(storyOf('prose', '正文。'), theme, 0, null, null, { bookCap: false, followFont: false });
  check('[字体] 跟随时正文注入强制 var(--reader-font)', on.includes('font-family:var(--reader-font)!important'));
  check('[字体] 关闭跟随时不强制', !off.includes('font-family:var(--reader-font)!important'));
  const mixedForce = renderReader(storyOf('mixed', `正文。\n<小手机>\n[char|23:48|a]\n</小手机>`), theme, 0, null, null, { bookCap: false, followFont: true, phoneTheme: { layout: 'guardian' } });
  const forceRule = (mixedForce.match(/\.chapter\.chapter\.chapter [^{]*\{font-family:var\(--reader-font\)!important\}/) || [''])[0];
  check('[字体] 混合章节强制规则不穿透手机壳', forceRule.includes(':not(.phone'));
}

// ---------- B. mock 父文档：字体烘焙 + 结构级皮肤 ----------
const chatStyle = [
  ":root { --ml-card: #f9f8f6; --icon: url(/themes/i.svg); --坏: url('x) ; }",
  '#chat{background:#fff}',
  '#chat>.mes{border:1px solid var(--ml-card)}',
  '#chat>.mes::before{background-image:var(--icon)}',
  "#chat>.mes::after{content:'<';}",
  "#chat>.mes_text{font-family:'晨计体'}",
  "@font-face{font-family:'晨计体';src:url('/themes/c.woff2')}",
].join('\n');
globalThis.window = {};
const customStyleNode = { id: 'custom-style', textContent: chatStyle };
globalThis.document = {
  body: {},
  baseURI: 'http://192.168.1.5:8000/',
  querySelector: () => ({ fontFamily: "'晨计体', system-ui" }),
  getElementById: id => id === 'custom-style' ? customStyleNode : null,
  querySelectorAll: sel => sel === 'style' ? [customStyleNode] : [],
  styleSheets: [],
};
globalThis.getComputedStyle = () => ({ fontFamily: "'晨计体', system-ui", fontSize: '15px', lineHeight: '24px', backgroundColor: 'rgba(0,0,0,0)' });
const { tavernFontFaces, primeTavernDecor, tavernReadingTheme, scopeTavernCss } = await import(src('tavern-look.js'));

check('[字体] 主文档 @font-face 摘取并绝对化', tavernFontFaces("'晨计体', system-ui").includes('url("http://192.168.1.5:8000/themes/c.woff2")'));

await new Promise(done => primeTavernDecor(done));
const theme = tavernReadingTheme('prose');
check('[结构级] native 生成', typeof theme.native === 'string' && theme.native.includes('.tavern-chat'));
check('[结构级] 未配对引号不再吞掉后续规则（自愈）', theme.native.includes('.tavern-chat>.mes{'));
check('[结构级] :root 变量兜底', theme.native.includes('--ml-card'));
check('[结构级] 变量相对 url 绝对化', theme.native.includes('http://192.168.1.5:8000/themes/i.svg'));
check('[结构级] 坏变量单丢不带崩', !theme.native.includes('--坏'));
check('[结构级] @font-face 保留', theme.native.includes('c.woff2'));
check('[结构级] 有 native 时不叠转换装饰', !theme.css.includes('.chapter'));
check('[结构级] 允许 > 组合符', theme.native.includes('>.mes'));
check('[结构级] 不含裸 <（可进冻结快照）', !theme.native.includes('<'));
check('[结构级] 字符串里的 < 已六位转义', theme.native.includes('\\00003c'));

// ---------- C. 快照门禁 ----------
const { validateTheme } = await import(src('themes.js'));
const gate = native => validateTheme({ id: 'custom-a', name: 't', mode: 'prose', tokens: {}, native }, { allowBuiltInId: true }).native;
check('[门禁] native 含 > 通过', typeof gate('a{b{}}.tavern-chat>.mes{x:1}') === 'string');
check('[门禁] native 含 < 拒绝', gate('a{b{}} .x{content:"<"}') === undefined);
check('[门禁] 超长 native 拒绝', gate(`a{b{}}${'x'.repeat(31000)}`) === undefined);

// ---------- D. 真实晨计文件（存在才跑）----------
for (const f of ['晨计(1).json', '晨计-原版修复.json', '晨计-爱丽丝蓝版.json']) {
  const p = resolve(import.meta.dirname, '../../' + f);
  if (!existsSync(p)) continue;
  const css = String(JSON.parse(readFileSync(p, 'utf8')).custom_css || '');
  const native = scopeTavernCss(css);
  check(`[晨计] ${f} 结构级可用且不超快照上限`, native.length > 5000 && native.length <= 30000);
  check(`[晨计] ${f} 变量兜底生效`, native.includes('--ml-card-char'));
  check(`[晨计] ${f} 无裸 <`, !native.includes('<'));
}

// ---------- E. 角色世界书档案合并 ----------
const { syncCharacterBooks } = await import(src('character-sources.js'));
{
  // 无角色窗口保存的手动勾选，角色识别后不得被旧档案顶掉
  const s = { bookCharacter: '', books: ['沙箱书', '手动书'], characterBooks: { 谢嬴: { selected: ['沙箱书', '卡联书'], linked: ['卡联书'] } } };
  syncCharacterBooks(s, { key: '谢嬴', books: ['卡联书'] });
  check('[角色书] 无主手动勾选在角色识别后保留', s.books.includes('手动书') && s.books.includes('沙箱书'));
  check('[角色书] 角色 linked 书继续在册', s.books.includes('卡联书'));
  check('[角色书] 合并结果写回档案', s.characterBooks['谢嬴'].selected.includes('手动书'));
}
{
  // 别的角色自动带进来的 linked 书，切角色时仍应清出去
  const s = { bookCharacter: 'A', books: ['A的手动', '共用卡联'], characterBooks: { A: { selected: ['A的手动', '共用卡联'], linked: ['共用卡联'] }, B: { selected: ['B的手动'], linked: [] } } };
  syncCharacterBooks(s, { key: 'B', books: [] });
  check('[角色书] 前角色 linked 书不混入新角色', s.books.join(',') === 'B的手动');
}
{
  // 卡片解绑后原 linked 书仍要移除
  const s = { bookCharacter: '', books: [], characterBooks: { C: { selected: ['C的'], linked: ['已解绑'] } } };
  syncCharacterBooks(s, { key: 'C', books: [] });
  check('[角色书] 解绑书照常移除', !s.books.includes('已解绑') && s.books.includes('C的'));
}
{
  // 无档案的新角色：卡联书并入，原全局书保留
  const s = { bookCharacter: '', books: ['全局手动'], characterBooks: {} };
  syncCharacterBooks(s, { key: 'N', books: ['新书'] });
  check('[角色书] 新角色并入卡联且不丢全局手动', s.books.includes('全局手动') && s.books.includes('新书'));
}

// ---------- F. 中插卡片识别的宽容度 ----------
{
  const { normalizeCustomCards, normalizeLeakedHtml, hasMixedBlocks, parseMixed, customCardResidue } = await import(src('mixed-format.js'));
  const card = '<div style="width:310px">卡片</div>';
  check('[中插] 普通成对识别（基线）', normalizeCustomCards(`前\n\n<orange>${card}</orange>\n\n后`).includes('瞬息-html'));
  check('[中插] 带属性的 orange 也能成卡（修复目标）', normalizeCustomCards(`前\n\n<orange width="310">${card}</orange>\n\n后`).includes('瞬息-html'));
  check('[中插] 大小写变体也能成卡（修复目标）', normalizeCustomCards(`前\n\n<Orange>${card}</Orange>\n\n后`).includes('瞬息-html'));
  check('[中插] 断流未闭合的尾部成卡而非爆码（修复目标）', normalizeCustomCards(`前\n\n<orange>${card}`).includes('瞬息-html'));
  check('[中插] 全角尖括号也整形为卡', normalizeCustomCards(`前\n\n＜orange＞${card}＜/orange＞\n\n后`).includes('瞬息-html'));
  check('[中插] 标签内零宽字符不拦识别', normalizeCustomCards(`前\n\n<o\u200brange>${card}</orange>\n\n后`).includes('瞬息-html'));
  const orphan = normalizeCustomCards(`<orange>纯文字提醒</orange>\n\n后面正文里有个<br>换行。`);
  check('[中插] 无 HTML 的橙标签仍按文字放过', !orphan.includes('瞬息-html'));
  check('[中插] 未闭合尾部经 hasMixedBlocks 判定为卡片段', hasMixedBlocks(normalizeCustomCards(`前\n\n<orange>${card}`)));
  const leak = normalizeLeakedHtml(`她坐下。\n\n<style>.a{content:"x"}</style>\n\n<div class="a">卡片正文</div>\n\n然后走了。`);
  check('[中插] 忘包裹的裸样式+块级段落收编为一张卡', leak.includes('<瞬息-html>') && parseMixed(leak).filter(s => s.kind === 'html').length === 1);
  check('[中插] 整段实体转义后仍能成卡', normalizeCustomCards('前\n\n&lt;orange&gt;<div class="a">卡片</div>&lt;/orange&gt;\n\n后').includes('瞬息-html'));
  const echo = normalizeCustomCards(`<orange>\n<div style="a">卡片头</div>\n<orange> html模块跟内容 </orange>\n<div>卡片尾</div>\n</orange>\n\n正文段。`);
  const echoSegs = parseMixed(echo);
  check('[中插] 卡内复读世界书示例不腰斩卡片', echoSegs.filter(s => s.kind === 'html').length === 1 && echoSegs.find(s => s.kind === 'html').text.includes('卡片尾') && !echoSegs.find(s => s.kind === 'prose').text.includes('orange'));
  const stray = parseMixed(normalizeCustomCards('<orange><div>x</div></orange>多余收尾</orange>后文'));
  check('[中插] 多余闭标签吞回卡内不带崩后文', stray.filter(s => s.kind === 'html').length === 1 && stray.some(s => s.kind === 'prose' && s.text.includes('后文')));
  check('[中插] 未知怪写法会留痕给报错记录', customCardResidue('<orange\u0000 attr="a>b"><div>x</div></orange\u0000>').length > 0);
  check('[中插] 行内标签的叙述句不受影响', !normalizeLeakedHtml('她说<b>你好</b>然后离开。\n\n下一段。').includes('瞬息-html'));
  check('[中插] 小手机壳内不做裸卡收编', !normalizeLeakedHtml('<小手机>\n[他|12:00|你好]\n</小手机>').includes('瞬息-html'));
  check('[中插] 中文开头的段落绝不成卡', !normalizeLeakedHtml('“你好。”<div>黏在正文后的标签</div>').includes('瞬息-html'));
}

// ---------- G. 思维链内的 <orange> 复读不得劫持卡片配对 ----------
{
  const leaked = [
    '<thinking>规划一下：',
    "- 插入两个精致的'<orange>'互动模块(符合要求，非黑灰色系，可爱/酸涩/手写/拟物风格)。",
    '- 字数必须极其扎实、充沛、深入骨髓的细腻。',
    '</thinking>',
    '',
    '<shunxi-title>退潮时的河滩与两只水鸟',
    '</shunxi-title>',
    '',
    '【状态栏开始】',
    '卷番外·《退潮时的河滩与两只水鸟》',
    '【状态栏结束】',
    '九月开学的时候，昭会县的天气总是又闷又黏。',
    '',
    '<orange>',
    '<div style="width:310px">真实卡片内容</div>',
    '</orange>',
    '',
    '他合上了本子。',
  ].join('\n');
  const story = { title: 't', mode: 'prose', snapshot: { character: { name: '齐喻' }, persona: { name: '梨一' } }, chapters: [{ mode: 'prose', content: leaked }] };
  const out = renderReader(story, { id: 'x', css: '', tokens: {} }, 0, null, null, { bookCap: false });
  check('[思维链] 链内复读不再制造吞章大卡', (out.match(/<iframe/g) || []).length === 1);
  check('[思维链] 链内文字彻底消失', !out.includes('互动模块') && !out.includes('扎实'));
  check('[思维链] 真实卡片照常渲染', out.includes('真实卡片内容') || (out.match(/srcdoc="[^"]*310px/)));
  check('[思维链] 状态栏与正文不再挤成一坨', out.includes('九月开学的时候') && out.includes('【状态栏开始】\n卷番外') && (out.match(/class="paragraph"/g) || []).length >= 2);
  check('[思维链] 标题标签不再漏字进正文', !out.includes('shunxi-title'));
  const { normalizeCustomCards } = await import(src('mixed-format.js'));
  check('[中插] 开标签后接纯文字不吞尾成卡', !normalizeCustomCards('前段。\n\n<orange>后面全是没有标签的正文文字').includes('瞬息-html'));
}

// ---------- H. 上游 1.2.10 搬运：单节收藏 / 记住分类 / 节级字号 / 记忆开关 ----------
{
  const { newStory, singleChapterStory, normalizeState } = await import(src('model.js'));
  const story = { ...newStory({ title: '全篇', prompt: 'p', mode: 'prose', snapshot: { character: { name: '甲' }, persona: { name: '乙' } } }),
    chapters: [{ id: 'c1', mode: 'prose', content: '一' }, { id: 'c2', mode: 'phone', content: '二' }, { id: 'c3', mode: 'prose', content: '三', readingFontSize: 20 }] };
  const pick = singleChapterStory(story, 2, '全篇 · 第 3 节');
  check('[单节收藏] 只留所选节且另起新篇', pick.chapters.length === 1 && pick.chapters[0].content === '三' && pick.id !== story.id);
  check('[单节收藏] 节级字号随节带走', pick.chapters[0].readingFontSize === 20);
  check('[单节收藏] 越界选择报错而非空篇', (() => { try { singleChapterStory(story, 9, 'x'); return false; } catch { return true; } })());
  const st = normalizeState({ schemaVersion: 1, settings: { proseFontSize: 18, phoneFontSize: 99, readMemoryExtensions: true, useLastStoryCategories: true, lastStoryCategoryIds: ['a', 'b'] } });
  check('[字号] 合法字号入库、越界丢弃', st.settings.proseFontSize === 18 && !Object.hasOwn(st.settings, 'phoneFontSize'));
  check('[记忆] 三个新开关持久化', st.settings.readMemoryExtensions === true && st.settings.useLastStoryCategories === true && st.settings.lastStoryCategoryIds.join(',') === 'a,b');
  check('[记忆] 缺省不写入保持旧校验形状', !Object.hasOwn(normalizeState({ schemaVersion: 1, settings: {} }).settings, 'readMemoryExtensions'));
}
{
  const { categoryPatch } = await import(src('library-collections.js'));
  const st2 = { categories: [{ id: 'a', name: '甲' }, { id: 'b', name: '乙' }], stories: [{ id: 's1', categoryIds: ['a', 'b'], tags: [] }], settings: { lastStoryCategoryIds: ['a', 'b'] } };
  const patch = categoryPatch(st2, 'delete', ['b']);
  check('[记住分类] 删分类同步清出上次分类', patch.settings?.lastStoryCategoryIds?.join(',') === 'a');
  const clean = categoryPatch({ categories: [{ id: 'a', name: '甲' }], stories: [{ id: 's1', categoryIds: [], tags: [] }], settings: { lastStoryCategoryIds: ['z'] } }, 'delete', ['a']);
  check('[记住分类] 未命中上次分类时不动 settings', clean.settings === undefined);
}
{
  // 1.4.19 起字号来自实时设置；章节里冻着的旧值不再参与（见 T 段）
  const sized = renderReader({ title: 't', mode: 'prose', snapshot: { character: { name: '甲' }, persona: { name: '乙' } }, chapters: [{ mode: 'prose', content: '正文。', readingFontSize: 20 }] }, { id: 'x', css: '', tokens: {} }, 0, null, null, { bookCap: false, readingFontSize: 20 });
  check('[节级字号] 渲染注入 @layer 强制层', sized.includes('@layer shunxi-reading-size') && sized.includes('font-size:20px!important'));
  const plain = renderReader({ title: 't', mode: 'prose', snapshot: { character: { name: '甲' }, persona: { name: '乙' } }, chapters: [{ mode: 'prose', content: '正文。' }] }, { id: 'x', css: '', tokens: {} }, 0, null, null, { bookCap: false });
  check('[节级字号] 未设字号不注入', !plain.includes('shunxi-reading-size'));
  const phoneSized = renderReader({ title: 't', mode: 'phone', snapshot: { character: { name: '甲' }, persona: { name: '乙' } }, chapters: [{ mode: 'phone', content: '<小手机>\n[甲|12:00|你好]\n</小手机>', readingFontSize: 16 }] }, { id: 'x', css: '', tokens: {}, layout: 'qq' }, 0, null, null, { bookCap: false, readingFontSize: { prose: 20, phone: 16 } });
  check('[节级字号] 小手机按气泡目标注入', phoneSized.includes('font-size:16px!important') && phoneSized.includes('.bubble'));
}
{
  const host = readFileSync(resolve(import.meta.dirname, '../src/host.js'), 'utf8');
  check('[预设] 请求参数兜底表已就位', host.includes('presetRequestDefaults') && host.includes('temperature') && host.includes('reasoning_effort'));
  check('[预设] 生成按操作时刻快照取预设', host.includes('presetForOperation'));
  check('[记忆] 注入受开关约束', host.includes('readMemoryExtensions === true'));
  check('[记忆] Horae 与柏宝书两路都读', host.includes('readHoraeMemory') && host.includes('readBaiBaiMemory'));
  const app = readFileSync(resolve(import.meta.dirname, '../src/app.js'), 'utf8');
  check('[保存] run() 使用操作内预设且写入节级字号', app.includes('presetForOperation') && app.includes('readingFontSize: settings['));
}

// ---------- I. 1.3.39：从本节分支 + 全局正则自选 ----------
{
  const { newStory, appendChapter, forkStory, normalizeState } = await import(src('model.js'));
  const story = newStory({ title: '原篇', prompt: 'p', mode: 'prose', themeId: 't', snapshot: { character: { name: '甲' } } });
  story.saved = true; story.categoryIds = ['c1']; story.tags = ['x'];
  for (const c of ['一', '二', '三', '四']) appendChapter(story, { content: c + '。', complete: true });
  story.summaries = [{ through: 2, from: 1, kind: 'segment', text: 's' }, { through: 4, from: 3, kind: 'segment', text: 's2' }];
  const fork = forkStory(story, 3, '原篇·分支');
  check('[分支] 复制前 k 节且章节标识重发', fork.chapters.length === 3 && fork.chapters.map(c => c.content).join('|') === '一。|二。|三。' && fork.chapters.every(c => !story.chapters.some(o => o.id === c.id)));
  check('[分支] 摘要只保留覆盖范围内的', fork.summaries.length === 1 && fork.summaries[0].through === 2);
  check('[分支] 分类标签快照随篇带走且原篇不动', fork.categoryIds.join() === 'c1' && fork.tags.join() === 'x' && story.chapters.length === 4 && fork.saved === false);
  check('[分支] 越界与非法节数报错', (() => { try { forkStory(story, 0, 'a'); forkStory(story, 5, 'a'); forkStory(story, 1.5, 'a'); return false; } catch { return true; } })());
  check('[分支] 全篇范围可整篇复制', forkStory(story, 4, '全').chapters.length === 4);
  check('[分支] 复制篇可再续写不冲突', (() => { appendChapter(fork, { content: '五。', complete: true }); return fork.chapters.length === 4 && story.chapters.length === 4; })());
  const normalized = normalizeState({ schemaVersion: 1, settings: { regexGlobals: { __global__: { selected: ['r1'], edits: {} } } } });
  check('[全局正则] normalizeState 收选并保留选择', normalized.settings.regexGlobals.__global__.selected.join() === 'r1');
  check('[全局正则] 缺省为空对象', normalizeState({ schemaVersion: 1, settings: {} }).settings.regexGlobals && Object.keys(normalizeState({ schemaVersion: 1, settings: {} }).settings.regexGlobals).length === 0);
}
{
  const { defaultRegexSelection, selectedRegexRules } = await import(src('preset-regex.js'));
  const rules = [
    { id: 'g1', scriptName: '输出用', findRegex: '/a/', replaceString: 'b', disabled: false, placement: [2] },
    { id: 'g2', scriptName: '已禁用', findRegex: '/c/', replaceString: '', disabled: true, placement: [2] },
    { id: 'g3', scriptName: '仅提示词', findRegex: '/d/', replaceString: '', disabled: false, placement: [0], promptOnly: true },
  ];
  const detail = { key: '__global__', name: '全局正则', rules };
  check('[全局正则] 默认只选启用且作用于输出的', defaultRegexSelection(rules).join() === 'g1');
  check('[全局正则] 无选择记录走默认', selectedRegexRules(detail, { regexGlobals: {} }, 'regexGlobals').map(r => r.id).join() === 'g1');
  check('[全局正则] 手选覆盖默认', selectedRegexRules(detail, { regexGlobals: { __global__: { selected: ['g1', 'g3'], edits: {} } } }, 'regexGlobals').map(r => r.id).join() === 'g1,g3');
}
{
  const host = readFileSync(resolve(import.meta.dirname, '../src/host.js'), 'utf8');
  check('[全局正则] host 现读 extensionSettings.regex', host.includes('globalRegexDetail') && host.includes('extensionSettings?.regex'));
  const app = readFileSync(resolve(import.meta.dirname, '../src/app.js'), 'utf8');
  check('[全局正则] 生成时并入且排在角色之后', app.includes("selectedRegexRules(host.globalRegexDetail(), settings, 'regexGlobals')") && app.indexOf("'regexCharacters'") < app.indexOf("'regexGlobals'"));
  check('[全局正则] 选择面板已挂第三源', app.includes("regexSelector('global')") && app.includes("'全局正则'"));
  check('[全局正则] 全局源不抢占预设刷新钩子', app.includes('if (!character && !global) refreshRegexOptions = refresh;'));
  check('[分支] 阅读页按钮存在且 HTML 篇不显示', app.includes("button('从本节分支'") && app.includes("story.mode === 'html' ? null : button('从本节分支'"));
  check('[分支] 分完落到生成页并展开续写', app.includes("tab = 'generate'; continuationOpen = true;") && app.includes('fork.saved = true'));
}

// ---------- K. 1.4.0 晋江段评 ----------
{
  const { duanpingSplitAuxiliary, duanpingParsePayload, duanpingMergeRecords, duanpingPromptFor, duanpingKeepOwn, normalizeDuanpingPrefs, normalizeDuanpingStored, duanpingClient } = await import(src('duanping.js'));
  const twoBlocks = duanpingSplitAuxiliary('第一段。\n<!-- <rdpc-data>{"paragraphs":[{"quote":"第一段。","heat":3,"comments":[{"name":"甲","text":"一","likes":0}]}]}</rdpc-data> -->\n\n第二段。\n<!-- <rdpc-data>{"paragraphs":[{"quote":"第二段。","heat":4,"comments":[{"name":"乙","text":"二","likes":0}]},{"quote":"第一段。","heat":9,"comments":[{"name":"丙","text":"三","likes":0}]}]}</rdpc-data> -->');
  check('[段评] 补足后多块全部拆出', twoBlocks.payloads.length === 2 && !twoBlocks.body.includes('rdpc-data'));
  const merged = duanpingMergeRecords(twoBlocks.payloads, null);
  check('[段评] 多块按锚点去重保留先见', merged.length === 2 && merged.map(m => m.quote).join('|') === '第一段。|第二段。');
  const oneBad = duanpingMergeRecords(['{坏 JSON', JSON.stringify({ paragraphs: [{ quote: '第二段。', heat: 2, comments: [{ name: '丁', text: '四', likes: 0 }] }] })], null);
  check('[段评] 单块损坏不拖垮其余', oneBad.length === 1 && oneBad[0].quote === '第二段。');
  let mergeThrew = false;
  try { duanpingMergeRecords(['{全坏'], null); } catch { mergeThrew = true; }
  check('[段评] 全部损坏时仍抛错', mergeThrew);
  const withBlock = duanpingSplitAuxiliary('第一段。\n\n第二段。\n<!-- <rdpc-data>{"paragraphs":[]}</rdpc-data> -->');
  check('[段评] 拆块保正文', withBlock.body.trim() === '第一段。\n\n第二段。' && withBlock.found && withBlock.complete);
  const quoted = duanpingSplitAuxiliary('正文。\n<rdpc-data>{"a":"含 </rdpc-data> 的字符串"}</rdpc-data>');
  check('[段评] 引号内闭标签不截断', quoted.payload === '{"a":"含 </rdpc-data> 的字符串"}' && quoted.complete);
  const broken = duanpingSplitAuxiliary('正文。\n<rdpc-data>{"paragraphs":[');
  check('[段评] 未闭合按 incomplete 截尾', broken.body.trim() === '正文。' && broken.incomplete && !broken.complete);
  // 1.4.8：V121 要求块紧跟段落，模型常贴到同一行、忘写闭标签、JSON 里塞裸换行——这些都必须剥干净且不误吃正文
  const glued = duanpingSplitAuxiliary('第一段。<rdpc-data>{"paragraphs":[{"quote":"第一段。","comments":[{"name":"甲","text":"一","likes":0}]}]}</rdpc-data>\n\n第二段。');
  check('[段评] 贴段尾的内联块照剥', !glued.body.includes('rdpc-data') && glued.body.includes('第二段。') && glued.payloads.length === 1);
  const unterminatedTail = duanpingSplitAuxiliary('第一段。\n<rdpc-data>{"paragraphs":[{"quote":"第一段。","comments":[{"name":"甲","text":"一","likes":0}]}]}\n\n第二段。\n\n第三段。');
  check('[段评] 未闭合块不吃掉后面的正文', unterminatedTail.body.includes('第二段。') && unterminatedTail.body.includes('第三段。') && !unterminatedTail.body.includes('rdpc-data') && unterminatedTail.payloads.length === 1);
  const dangling = duanpingSplitAuxiliary('第一段。\n\n<!-- <rdpc-data');
  check('[段评] 断在开标签上不留裸标签', !dangling.body.includes('rdpc-data') && dangling.body.includes('第一段。'));
  const mention = duanpingSplitAuxiliary('他敲下：<rdpc-data> 这几个字，然后走了。');
  check('[段评] 正文提到标签字样不被吃', mention.body.includes('这几个字，然后走了。') && !mention.found);
  const tryMerge = payloads => { try { return duanpingMergeRecords(payloads, null); } catch { return []; } };
  const fencedBad = tryMerge(['\`\`\`json\n{"paragraphs":[{"quote":"第一段。","comments":[{"name":"甲","text":"换\n行","likes":1},]}]}\n\`\`\`']);
  check('[段评] 围栏+尾逗号+裸换行能救回', fencedBad.length === 1 && /换/.test(fencedBad[0].comments[0].text));
  const cutMid = tryMerge(['{"paragraphs":[{"quote":"第一段。","comments":[{"name":"甲","text":"一","likes":0}]},{"quote":"第二段。","comments":[{"name":"乙","text":"二"']);
  check('[段评] 截断 JSON 保住写完的那处', cutMid.length === 1 && cutMid[0].quote === '第一段。');
  const loose = duanpingSplitAuxiliary('第一段。\n\n{"paragraphs":[{"quote":"第一段。","comments":[{"name":"甲","text":"一","likes":0}]}]}');
  check('[段评] 忘写标签的裸数据也能收', loose.found && loose.payloads.length === 1 && !loose.body.includes('paragraphs'));
  const payload = JSON.stringify({ paragraphs: [
    { quote: '他嘴硬说不在意。', occurrence: 1, heat: 30, comments: Array.from({ length: 6 }, (_, i) => ({ name: '读者' + i, text: '评论' + i, likes: i * 3, downvotes: 0, replies: [{ name: '某人', text: '接话', likes: 1 }] })) },
    { quote: '他嘴硬说不在意。', occurrence: 1, heat: 5, comments: [{ name: '路过的读者1', text: '重复锚点', likes: 0 }] },
  ] });
  const parsed = duanpingParsePayload(payload, { pointRange: { min: 1, max: 1 }, commentRange: { min: 1, max: 3 } });
  check('[段评] 点数与条数上限生效', parsed.length === 1 && parsed[0].comments.length === 3);
  check('[段评] 主评按点赞降序（截断先于排序，与 Rainday 一致）', parsed[0].comments.map(c => c.likes).join(',') === '6,3,0');
  check('[段评] 回复不超三条且热度不低于条数', parsed[0].comments.every(c => c.replies.length <= 3) && parsed[0].heat >= parsed[0].comments.length);
  check('[段评] 编号式读者名被兜底替换', parsed[0].comments.every(c => !/^路过的读者\d/.test(c.name)));
  check('[段评] 重复锚点被丢弃', duanpingParsePayload(payload, null).length === 1);
  const prompt = duanpingPromptFor({ pointRange: { min: 4, max: 7 }, commentRange: { min: 2, max: 5 } });
  check('[段评] 提示词含数量范围与随段协议', prompt.includes('全节段评点数：4–7处') && prompt.includes('[RDPC_OUTPUT_V121]') && prompt.includes('replies不计入主评条数') && prompt.includes('不要把数据块攒到全文末尾统一输出'));
  check('[段评] 提示词不再要求末尾统一附加', !prompt.includes('附加块必须是最后的内容') && prompt.includes('立刻在该段之后另起一行附上只含这一条段评的数据块'));
  const previous = { paragraphs: [{ id: 'q-1', text: '甲。', quote: '甲。', occurrence: null, heat: 9, comments: [{ id: 'reader-1', name: '我', text: '我发的', likes: 2, downvotes: 0, liked: true, disliked: false, vote: 1, own: true }] }] };
  const regenerated = duanpingParsePayload(JSON.stringify({ paragraphs: [{ quote: '甲。', heat: 1, comments: [{ name: '新读者', text: '新评论', likes: 0 }] }] }), null);
  const kept = duanpingKeepOwn(regenerated, previous);
  check('[段评] 重生成保留己评与投票', kept[0].comments.some(c => c.own && c.text === '我发的' && c.liked) && kept[0].heat >= 2);
  const prefs = normalizeDuanpingPrefs({ theme: 'glass', pointRange: { min: 9, max: 2 }, markerScale: 200, panelScale: 999, customColors: { paper: '#FFF' }, glassBlur: '30' });
  check('[段评] 偏好钳制且玻璃联动开启', prefs.theme === 'glass' && prefs.glassEnabled === true && prefs.pointRange.min === 3 && prefs.markerScale === 75 && prefs.panelScale === 140 && prefs.glassBlur === 30);
  check('[段评] 非法自定义色回落默认', prefs.customColors.paper === '#ffffff' && prefs.customColors.reply === '#ebebeb');
  const stored = normalizeDuanpingStored({ paragraphs: [{ id: 'q-1', quote: '甲。', heat: 12, comments: [{ id: 'c-1', name: '某', text: '评', likes: 5, liked: true, replies: [{ text: '复', disliked: true }] }] }] });
  check('[段评] 存储投票标记归一', stored.paragraphs[0].comments[0].liked === true && stored.paragraphs[0].comments[0].vote === 1 && stored.paragraphs[0].comments[0].replies[0].vote === -1);
  check('[段评] 空记录返回 null', normalizeDuanpingStored({ paragraphs: [] }) === null);
  const clientSource = duanpingClient.toString();
  check('[段评] 客户端不引用模块作用域助手', !/\b(dpNormal|dpShortText|dpClamp|dpHexColor|dpCountRange|dpHash|DUANPING_DEFAULTS|DUANPING_THEMES|COUNT_MAX|AUX_PATTERN)\b/.test(clientSource));
}
{
  const { newStory, appendChapter, normalizeState } = await import(src('model.js'));
  const story = newStory({ title: 't', prompt: 'p', mode: 'prose', themeId: 'x', snapshot: { character: { name: '甲' } } });
  appendChapter(story, { content: '甲。', complete: true, rdpc: { version: 1, paragraphs: [{ id: 'q-1', quote: '甲。', heat: 3, comments: [{ id: 'c-1', name: '某', text: '评', likes: 1, liked: true }] }] } });
  appendChapter(story, { content: '乙。', complete: true });
  check('[段评] appendChapter 只挂给带数据的节', Boolean(story.chapters[0].rdpc) && !Object.hasOwn(story.chapters[1], 'rdpc'));
  const round = normalizeState({ schemaVersion: 1, settings: { duanpingEnabled: true, duanpingPrefs: { theme: 'night' } }, stories: [story] });
  check('[段评] normalizeState 往返保留数据与开关', round.settings.duanpingEnabled === true && round.settings.duanpingPrefs.theme === 'night' && round.stories[0].chapters[0].rdpc.paragraphs[0].comments[0].liked === true);
  const legacy = normalizeState({ schemaVersion: 1, settings: {}, stories: [] });
  check('[段评] 旧资料不新增键保持校验形状', !Object.hasOwn(legacy.settings, 'duanpingEnabled') && !Object.hasOwn(legacy.settings, 'duanpingPrefs'));
}
{
  const { buildMessages } = await import(src('prompt.js'));
  const snapshot = { character: { name: '甲' }, persona: { name: '我' }, books: [], context: [] };
  const fresh = buildMessages({ snapshot, prompt: '做一个小游戏', mode: 'html' });
  const cont = buildMessages({ snapshot, prompt: '做一个小游戏', mode: 'html', chapters: [{ mode: 'html', content: '<html>旧</html>', sourceContent: '<!doctype html><html><head></head><body>旧</body></html>' }], instruction: '加一个成就系统' });
  const flatCont = JSON.stringify(cont);
  check('[HTML续写] 新做请求不变', !JSON.stringify(fresh).includes('上一版 HTML') && JSON.stringify(fresh).includes('HTML作品模式'));
  check('[HTML续写] 带上一版全文与保架构指令', flatCont.includes('【上一版 HTML】') && flatCont.includes('<!doctype html><html><head></head><body>旧</body></html>') && flatCont.includes('先排查并修复可能存在的 bug') && flatCont.includes('续写要求：加一个成就系统') && !flatCont.includes('本作品不提供续写'));
}
{
  const app = readFileSync(resolve(import.meta.dirname, '../src/app.js'), 'utf8');
  check('[HTML续写] UI 放行并给版本切换', app.includes("if (continuing && !previousStory?.chapters.length) return;") && app.includes('续写本作品') && app.includes("'aria-label': story.mode === 'html' ? '版本' : '章节'"));
  check('[搜索] 单选长列表/预设/正则各有搜索框', app.includes('placeholder: `搜索${title}`') && app.includes("'搜索正则'") && app.includes("没有匹配的预设。"));
  check('[搜索] 条数门槛已去掉（不再按 >8 隐藏）', !app.includes('options.length > 8') && !app.includes('entries.length > 8'));
  const css = readFileSync(resolve(import.meta.dirname, '../style.css'), 'utf8');
  check('[搜索] 标题行与搜索框成吸顶区', css.includes('.source-menu-top{') && css.includes('position:sticky') && app.includes("class: 'source-menu-top'"));
  const genH = readFileSync(resolve(import.meta.dirname, '../src/generation.js'), 'utf8');
  check('[HTML续写] 生成端不再拦续写', !genH.includes('HTML 作品不支持续写') && genH.includes("chapters: story?.chapters || [], instruction"));
  const dpDecl = app.indexOf('const duanpingOn');
  const tryOpen = app.indexOf('host.onMainConflict = (');
  check('[段评] duanpingOn 声明先于 try，catch 引用不再越界', dpDecl !== -1 && dpDecl < tryOpen);
  const mdl = readFileSync(resolve(import.meta.dirname, '../src/model.js'), 'utf8');
  check('[HTML续写] 模型层允许多版本、只禁混排', !mdl.includes('不支持续写') && mdl.includes("(story.mode === 'html') !== (mode === 'html')") && !mdl.includes('chapters.length <= 1 && chapters.every(c => c.mode === \'html\')'));
}
{
  const ex = await import(src('story-export.js'));
  const doc = title => `<!doctype html><html><head><title>${title}</title></head><body>${title}</body></html>`;
  const story = { title: '作品', mode: 'html', snapshot: {}, chapters: [
    { mode: 'html', content: doc('旧版标记'), readingRegex: [] },
    { mode: 'html', content: doc('新版标记'), readingRegex: [] },
  ] };
  const file = ex.storyHtmlFile({ settings: {} }, story);
  check('[HTML续写] 单篇导出取最新版本', file.content.includes('新版标记') && !file.content.includes('旧版标记'));
  check('[不限] 章节不再被 TXT 拒收', ex.canExportText({ mode: 'any', chapters: [{ mode: 'any' }] }));
  const arc = readFileSync(resolve(import.meta.dirname, '../src/archive.js'), 'utf8');
  check('[HTML续写] 分类批量导出取最新版本', arc.includes('story.chapters.at(-1)?.content'));
  const prm = readFileSync(resolve(import.meta.dirname, '../src/prompt.js'), 'utf8');
  check('[不限] 续写不再重复塞标题指令', prm.includes("['prose', 'mixed', 'any'].includes(ch.mode || 'prose')"));
}
{
  const gen = readFileSync(resolve(import.meta.dirname, '../src/generation.js'), 'utf8');
  check('[段评] 生成拼入提示词且历史清洗', gen.includes("instruction: [instruction, duanping].filter(Boolean).join('\\n\\n')") && gen.includes('dpShown(prior)'));
  const reader = readFileSync(resolve(import.meta.dirname, '../src/reader.js'), 'utf8');
  check('[段评] 阅读文档注入客户端与非卡片也带 nonce', reader.includes('duanpingClient.toString()') && reader.includes('cards || duanping'));
  const app = readFileSync(resolve(import.meta.dirname, '../src/app.js'), 'utf8');
  check('[段评] 设置开关与结果拆块接线', app.includes("update('duanpingEnabled'") && app.includes('duanpingSplitAuxiliary(result.content)') && app.includes('duanpingKeepOwn(records, unfinished.rdpc)') && app.includes('duanpingMergeRecords(aux.payloads'));
  const dpSrc = readFileSync(resolve(import.meta.dirname, '../src/duanping.js'), 'utf8');
  check('[段评] 保存成功后热度气泡立即刷新', dpSrc.includes("if (saved === false)") && /const saved = await saver\(\);[\s\S]{0,200}?mount\(\);/.test(dpSrc));
  check('[段评] 消息桥按 token+章节双绑定校验', app.includes("data.type === 'shunxi-rdpc'") || app.includes("data.action === 'record'"));
  check('[段评] 正文/混合/不限模式启用', app.includes("settings.duanpingEnabled === true && ['prose', 'mixed', 'any'].includes(mode)") && app.includes("['prose', 'mixed', 'any'].includes(mode) ? story.chapters[index]"));
  check('[段评] 不再单独补要（零额外调用）', !app.includes('待补段评的正文') && app.includes('duanpingMergeRecords(aux.payloads'));
  const gen2 = readFileSync(resolve(import.meta.dirname, '../src/generation.js'), 'utf8');
  check('[段评] 补足轮重申随段附加', gen2.includes('每个入选段落之后') && gen2.includes('不要攒到结尾统一补'));
  check('[段评] 字数判定不吃未闭合数据块', gen.includes("const counted = value => contentLength(dpShown(value), mode)") && gen.includes('const prior = content, size = prior ? counted(prior) : 0'));
  check('[段评] 不限模式流式与容错同正文', gen.includes("if (mode !== 'phone') onChunk?.(dpShown(") && gen.includes("if (mode !== 'phone' && streamed.trim()"));
  const promptSrc = readFileSync(resolve(import.meta.dirname, '../src/prompt.js'), 'utf8');
  check('[段评] 首节请求也带本次要求', promptSrc.includes("现在生成第一节，${target}。${continuation ? `本次要求：${continuation}` : ''}"));
}

// ---------- L. 1.4.8 章节作用域加前缀时必须认识 CSS 嵌套 ----------
{
  const { scopeCss } = await import(src('scope-css.js'));
  const { parseThemeCss } = await import(src('theme-css.js'));
  const nested = scopeCss('.mes_text{padding-inline:clamp(10px,2.45cqi,20px);p{margin-block:1em}&::after{content:\'\'}}', '[data-chapter="1"]', ['chapter']);
  check('[作用域] 嵌套子规则不被当成选择器', nested.includes('p{margin-block:1em}') && nested.includes('&::after{content:\'\'}'));
  check('[作用域] 函数参数里的逗号不被拆散', nested.includes('clamp(10px,2.45cqi,20px)') && !nested.includes('[data-chapter="1"] 2.45cqi'));
  check('[作用域] 外层规则照样加章节前缀', nested.includes('[data-chapter="1"] .mes_text{'));
  const media = scopeCss('@media (max-width:600px){.mes_text{padding:4px}}', '[data-chapter="2"]', ['chapter']);
  check('[作用域] 条件组里的选择器仍加前缀', media.includes('[data-chapter="2"] .mes_text{'));
  const kf = scopeCss('@keyframes glow{0%{opacity:0}100%{opacity:1}}.a{animation:glow 2s, fade 1s}', '[data-chapter="3"]', ['chapter']);
  check('[作用域] 关键帧内部不动且多动画不被拆', kf.includes('0%{opacity:0}') && kf.includes('animation:glow 2s, fade 1s') && kf.includes('[data-chapter="3"] .a{'));
  const { renderRegexProse } = await import(src('preset-regex.js'));
  const quoted = renderRegexProse('正文一段。\n\n> 引用一行。\n> 引用第二行。\n\n普通收尾。', [], {}).html;
  check('[正文] 行首引用渲染成 blockquote', quoted.includes('<blockquote>') && quoted.includes('引用一行。') && !quoted.includes('&gt; 引用'));
  check('[正文] 普通段落不被误判为引用', quoted.includes('<p class="paragraph">普通收尾。</p>') && quoted.includes('<p class="paragraph">正文一段。</p>'));
  const notQuote = renderRegexProse('结论 A > 结论 B。', [], {}).html;
  check('[正文] 行中间的 > 不当引用', !notQuote.includes('<blockquote>') && notQuote.includes('结论 A'));
  const nativeStory = { title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。', complete: true }] };
  const nativeHtml = renderReader(nativeStory, { id: 'x', css: '', native: '.mes_text{padding-inline:clamp(10px,2.45cqi,20px)}', tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false });
  check('[跟随酒馆] 主题排版不再被强制字号压掉', !nativeHtml.includes('.paragraph{font-size:calc(14px') && nativeHtml.includes('clamp(10px,2.45cqi,20px)'));
  const plainHtml = renderReader(nativeStory, { id: 'x', css: '', tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false });
  check('[内置主题] 无原始皮肤时强制字号照旧', plainHtml.includes('.paragraph{font-size:calc(14px'));
  const isSplit = scopeCss('.a:is(p, q){color:red}.b:where([x], [y]){margin:0}', '[data-chapter="4"]', ['chapter']);
  check('[作用域] 顶层 :is(a, b) 的逗号不当选择器分隔', isSplit.includes(':is(p, q)') && !isSplit.includes('[data-chapter="4"] q)') && isSplit.includes('[data-chapter="4"] .a:is(p, q){'));
  check('[作用域] 括号内逗号原样保留', isSplit.includes(':where([x], [y])'));
  let angleError = '';
  try { parseThemeCss('.mes_text > p{margin-block:1em}'); } catch (error) { angleError = error.message; }
  check('[主题CSS] 子组合符 > 不再被当 HTML 拒绝', angleError === '');
  let stillBlocked = false;
  try { parseThemeCss('.a{content:"</style><img src=x>"}'); } catch { stillBlocked = true; }
  check('[主题CSS] 尖括号开标签仍然被拦（安全边界没松）', stillBlocked);
  let renderThrew = '';
  try { renderReader({ title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。', complete: true }] }, { id: 'x', css: '.mes_text > p{margin-block:1em}', tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false }); }
  catch (error) { renderThrew = error.message; }
  check('[主题CSS] 含 > 的导入主题不再整页抛错', renderThrew === '');
}

// ---------- M. 1.4.8 结构级皮肤必须真吃到晨计的规则 ----------
{
  const chenji = resolve(import.meta.dirname, '../../晨计(1).json');
  if (!existsSync(chenji)) console.log('SKIP [晨计] 未找到验收用主题文件');
  else {
    const { scopeTavernCss } = await import(src('tavern-look.js'));
    const flat = value => value.replace(/\s+/g, '');
    const native = scopeTavernCss(JSON.parse(readFileSync(chenji, 'utf8')).custom_css);
    check('[晨计] 界面部件不再连坐删掉正文字体', flat(native).includes('.mes_text{font-family:var(--ml-display-font)') || flat(native).includes(',.mes_text{font-family:var(--ml-display-font)'));
    check('[晨计] 正文内缩规则活着', flat(native).includes('padding-inline:clamp(10px,2.45cqi,20px)'));
    check('[晨计] 嵌套子规则原样保留', /\.mes_text\s*\{[\s\S]*&::after\s*\{/.test(native));
    const html = renderReader({ title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。\n\n> 引用。', complete: true }] },
      { id: 'x', css: '', native, tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false });
    check('[晨计] 阅读页带上了主题的引用块与内缩', html.includes('<blockquote>') && flat(html).includes('padding-inline:clamp(10px,2.45cqi,20px)'));
    // 晨计把头图留白写成 [is_user="false"]:has(.mes_reasoning_details[data-state="none"]) —— 结构缺标记时整条不生效，头图压在正文上
    check('[晨计] 主题确实靠 is_user + 思维链标记决定头图留白', /\[is_user="false"\]:has\(\.mes_reasoning_details\[data-state="none"\]\)[^{]*\{[^}]*padding-block-start/.test(native));
    check('[晨计] 阅读区结构带上了这两个标记', html.includes('is_user="false"') && html.includes('class="mes_reasoning_details" data-state="none"'));
    check('[晨计] 思维链占位不会自己显形', flat(html).includes('.mes_reasoning_details{display:none!important}'));
    // 1.4.8 让位给主题时把字体强制一起关了，手机上就掉回系统默认（汇文明朝体这类本地字体名主题里没有）
    check('[晨计] 跟随酒馆时字体仍然强制跟随（不被主题的 serif 顶掉）', html.includes('font-family:var(--reader-font)!important'));
    const noFollow = renderReader({ title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。', complete: true }] },
      { id: 'x', css: '', native, tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false, followFont: false });
    check('[晨计] 关掉跟随后才让主题自选字体', !noFollow.includes('font-family:var(--reader-font)!important'));
    check('[晨计] 字号仍让给主题（内置 14px 强制没有回来）', !/\.prose-chapter,\.paragraph\{font-size:calc\(14px/.test(flat(noFollow).replace(/\s/g, '')));
  }
}

// ---------- N. 1.4.9 自带正则里的脚本捕获 / 交互控件 / 样式降级 ----------
{
  const { transformProse, renderRegexProse, normalizeRegexRules, safeCss } = await import(src('preset-regex.js'));
  const DOT = '[\\s\\S]*?';
  const status = { id: 's', scriptName: '小夜的状态栏', findRegex: '<角色状态面板>\\s*<日期>(.*?)</日期>\\s*<心情>(.*?)</心情>', replaceString: '<div id="dsi"><script>const t = { date: \'$1\', mood: "$2" };</script></div>', placement: [2], minDepth: null, maxDepth: null };
  const panel = find => ({ ...status, findRegex: `<面板>(${find})</面板>` });
  const widget = '<details><summary>面板</summary><button type="button" onclick="alert(1)">点</button><input type="range" min="0" max="9" value="3" data-key="hp"><label>名<select><option>a</option></select></label><textarea data-key="raw">原始数据</textarea><svg viewBox="0 0 8 8"><path d="M0 0h8"/></svg>换行<br>下一行</details>';

  const a = transformProse('<角色状态面板><日期>三月七日</日期><心情>晴</心情></角色状态面板>', [status]);
  check('[脚本捕获] 脚本内 $1/$2 不再整条丢弃', a.warnings.length === 0 && a.scripts.length === 1 && a.scripts[0].code.includes('三月七日') && !/\$1|\$2/.test(a.scripts[0].code));

  const b = transformProse('<面板>第一行\n他说"再见"\\结束</面板>', [{ ...panel(DOT), replaceString: '<div><script>const t=\'$1\';</script></div>' }]);
  let recovered = null;
  try { recovered = new Function(b.scripts[0].code + 'return t;')(); } catch { recovered = null; }
  check('[脚本捕获] 换行与引号仍还原出原文且脚本可执行', recovered === '第一行\n他说"再见"\\结束');

  const c = transformProse('<面板>ok</script><img src=x></面板>', [{ ...panel(DOT), replaceString: '<div><script>const t=\'$1\';</script></div>' }]);
  check('[脚本捕获] 捕获里的 </script> 冲不出脚本标签', c.scripts.length === 1 && !/<\/script/i.test(c.scripts[0].code));

  const d = transformProse('<面板>x</面板>', [{ ...panel(DOT), replaceString: '<div><script>const who=\'{{char}}\';const me="{{user}}";const p=\'{{charAvatarPath}}\';</script></div>' }], { character: { name: '闻叙' }, persona: { name: '梨一' } });
  check('[脚本捕获] 脚本内宏展开、未知宏保持原样', d.scripts[0].code.includes('闻叙') && d.scripts[0].code.includes('梨一') && d.scripts[0].code.includes('{{charAvatarPath}}'));

  const e = transformProse('<面板>秘密</面板>', [{ ...panel(DOT), replaceString: '<div><script>// 占位 $1\nconst a=1;</script></div>' }]);
  check('[脚本捕获] 注释里的占位不被注入', e.scripts[0].code.includes('// 占位 $1'));

  const f = transformProse('<面板>好</面板>', [{ ...panel(DOT), replaceString: '<div class="keep"><script src="https://x/a.js"></script><script>const t=\'$1\'</script></div>' }]);
  check('[外链脚本] https 外链与内联脚本一起登记', f.scripts.length === 2 && f.scripts.some(s => s.external === 'https://x/a.js') && f.scripts.some(s => s.code?.includes('好')));
  check('[外链脚本] 放行外链不算降级', f.notes.length === 0 && f.warnings.length === 0);

  const f2 = transformProse('<面板>好</面板>', [{ ...panel(DOT), replaceString: '<div><script src="http://x/a.js"></script><p>正文</p></div>' }]);
  check('[外链脚本] 非 https 外链仍跳过并记说明', f2.scripts.length === 0 && /https/.test(f2.notes.join('')));

  const f3 = transformProse('<面板>好</面板>', [{ ...panel(DOT), replaceString: '<div><script src="https://unpkg.com/babel.min.js"><\/script><script type="text/babel">const a=<b/>;</script></div>' }]);
  check('[外链脚本] text/babel 的类型原样保留', f3.scripts.length === 2 && f3.scripts[1].type === 'text/babel');

  const big = '<div>' + 'x'.repeat(150000) + '<script>const a=1;</script></div>';
  check('[脚本捕获] 十万字符以上的小手机模板不再被截断', normalizeRegexRules([{ ...panel(DOT), replaceString: big }])[0].replaceString.length === big.length);

  const g = renderRegexProse('<面板>内</面板>', [{ ...panel(DOT), replaceString: widget }], {}, 1);
  check('[卡片控件] 无脚本卡片保留按钮/输入/下拉/隐藏文本域/svg/br', ['<button', '<input', '<select', '<textarea', '<svg', '<path', '<br', '<label'].every(tag => g.html.includes(tag)) && g.html.includes('原始数据'));
  check('[卡片控件] 事件属性仍被剥离', !/onclick/i.test(g.html));

  const h = renderRegexProse('<面板>内</面板>', [{ ...panel(DOT), replaceString: widget + '<script>const v=\'$1\'</script>' }], {}, 1);
  const srcdoc = (h.html.match(/srcdoc="([^"]*)"/) || [, ''])[1];
  check('[卡片控件] 带脚本卡片同样保留控件', ['&lt;button', '&lt;input', '&lt;textarea', '&lt;svg', '&lt;br'].every(tag => srcdoc.includes(tag)));

  const notes1 = [];
  const css1 = safeCss("@import url('https://x/a.css'); .card{color:red} body{margin:0}", 'stylesheet', true, notes1);
  check('[样式降级] @import 只跳行，其余样式保留', css1.includes('.card{color:red}') && !/@import/i.test(css1) && notes1.length === 1);

  const notes2 = [];
  const css2 = safeCss('.a{color:red} @supports ((-webkit-background-clip: text) or (background-clip: text)) { .b{x:1} } .c{color:blue}', 'stylesheet', true, notes2);
  check('[样式降级] 解析不了的规则只丢那一条', css2.includes('.a{color:red}') && css2.includes('.c{color:blue}'));

  const notes3 = [];
  const css3 = safeCss('.a{background:url(local.png)} .b{color:red}', 'stylesheet', true, notes3);
  check('[样式降级] 不安全 url 只丢所属规则', !css3.includes('.a') && css3.includes('.b{color:red}'));

  check('[样式降级] html/body 仍被限定到作用域', !/\bhtml\b|\bbody\b/i.test(safeCss('html{color:red}body{color:blue}', 'stylesheet', true, [])));

  let strict = false;
  try { safeCss('color: expression(alert(1))', 'declarationList', true); } catch { strict = true; }
  check('[样式降级] 单条声明仍然严格', strict);

  const i = renderRegexProse('<面板>好</面板>', [{ ...panel(DOT), replaceString: '<div class="keep"><script src="http://x/a.js"></script><script>const t=\'$1\'</script></div>' }], {}, 1);
  check('[降级说明] 不再印进正文', !i.html.includes('直链') && i.html.includes('data-regex-card') && /https 直链/.test(i.notes.join('')));

  const withExternal = renderRegexProse('<面板>好</面板>', [{ ...panel(DOT), replaceString: '<div class="keep"><script src="https://unpkg.com/react@18/umd/react.development.js"></script><script type="text/babel">const v=\'$1\'</script></div>' }], {}, 1);
  const externalDoc = (withExternal.html.match(/srcdoc="([^"]*)"/) || [, ''])[1];
  check('[外链卡片] srcdoc 里外链脚本原样挂上且类型保留', externalDoc.includes('react.development.js') && externalDoc.includes('text%2Fbabel') || externalDoc.includes('text/babel'));
  const externalDir = (externalDoc.match(/script-src([\s\S]*?)style-src/) || [, ''])[1];
  check('[外链卡片] 只这张卡片的 CSP 放行 https 脚本与媒体', externalDir.includes('https:') && externalDir.includes('unsafe-eval') && /media-src/.test(externalDoc));

  const plain = renderRegexProse('<面板>好</面板>', [{ ...panel(DOT), replaceString: '<div class="keep"><script>const v=\'$1\'</script></div>' }], {}, 1);
  const plainDoc = (plain.html.match(/srcdoc="([^"]*)"/) || [, ''])[1];
  const plainDir = (plainDoc.match(/script-src([\s\S]*?)style-src/) || [, ''])[1];
  check('[普通卡片] CSP 没有被顺手放宽', !plainDir.includes('https:') && !plainDir.includes('unsafe-eval') && !/media-src/.test(plainDoc));

  const evilStyle = { ...panel(DOT), replaceString: '<div><style>.x{color:$1}</style><p>固定文本</p></div>' };
  const j = renderRegexProse('<面板>a</style><img src=x onerror=alert(1)><b>尾巴</b></面板>', [evilStyle], {}, 1);
  check('[样式语境] 捕获里的 </style> 冲不出样式块', !/<img|<b/i.test(j.html) && !j.html.includes('\u0001'));

  const k = transformProse('<面板>a</style><img src=x></面板>', [{ ...panel(DOT), replaceString: '<div><style>.x{color:$1}</style><script>const t=\'$1\';</script></div>' }]);
  check('[样式语境] 样式里抹掉尖括号、脚本里仍是原文', !/<style>[^<]*(<img|<b)/.test(k.parts[0].text) && k.scripts[0].code.includes('\\u003c/style>'));

  const l = renderRegexProse('<面板>正文</面板>', [{ ...panel(DOT), replaceString: '<div><style>.x{color:red}</style><p>$1</p></div>' }], {}, 1);
  check('[样式语境] 无捕获的样式块与正文照旧', l.html.includes('.x{color:red}') && l.html.includes('正文'));

  const m = renderRegexProse('<面板>红;color:blue</面板>', [{ ...panel(DOT), replaceString: '<div data-note="$1"><style>.x{color:$1}</style></div>' }], {}, 1);
  check('[样式语境] 属性位的捕获不受影响', /data-note="红;color:blue"/.test(m.html));

  const n2 = renderRegexProse('<面板><style>.a{color:red}<p>被吞的正文</p></面板>', [{ ...panel(DOT), replaceString: '<div><p>$1</p></div>' }], {}, 1);
  check('[样式语境] 捕获里未闭合的 style 不再吞掉后面正文', n2.html.includes('被吞的正文') && !n2.html.includes('\u0001'));

  const o5 = renderRegexProse('<面板><style>.a{color:red}</style><p>配对正文</p></面板>', [{ ...panel(DOT), replaceString: '<div><p>$1</p></div>' }], {}, 1);
  check('[样式语境] 配对正常的捕获不受影响', o5.html.includes('配对正文'));
}

// ---------- U. 1.4.21 跟随酒馆时行高也要量酒馆（主题没有 token 时番外写死 1.9） ----------
{
  const { tavernLineHeight } = await import(src('tavern-look.js'));
  const realDocument = globalThis.document, realComputed = globalThis.getComputedStyle;
  const withEnv = (doc, computed, run) => {
    globalThis.document = doc; globalThis.getComputedStyle = computed;
    try { return run(); } finally { globalThis.document = realDocument; globalThis.getComputedStyle = realComputed; }
  };
  const chat = { body: {}, querySelector: selector => (selector.includes('mes_text') ? { tag: 'mes_text' } : {}) };
  check('[行高] 没有页面时回落到主题行高', withEnv(undefined, undefined, () => tavernLineHeight('1.7') === '1.7'));
  check('[行高] 量到酒馆正文的实际行高比值', withEnv(chat, node => ({ lineHeight: '21.6px', fontSize: node && node.tag === 'mes_text' ? '15.2px' : '17px' }), () => tavernLineHeight('1.9') === '1.421'));
  check('[行高] normal 计算值不当行高用', withEnv(chat, () => ({ lineHeight: 'normal', fontSize: '15px' }), () => tavernLineHeight('1.9') === '1.9'));
  check('[行高] 离谱比值不采用', withEnv(chat, () => ({ lineHeight: '3px', fontSize: '15px' }), () => tavernLineHeight('1.9') === '1.9'));
  // 晨计主题文件里没有任何 token，行高只能靠量
  const chenji = resolve(import.meta.dirname, '../../晨计(1).json');
  if (existsSync(chenji)) {
    const theme = JSON.parse(readFileSync(chenji, 'utf8'));
    check('[行高] 验收主题确实没带 token（写死 1.9 的来源）', !theme.lineHeight && !theme.fontSize);
    const { scopeTavernCss } = await import(src('tavern-look.js'));
    const { renderReader } = await import(src('reader.js'));
    const story = { title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。', complete: true }] };
    const look = { id: 'x', css: '', native: scopeTavernCss(theme.custom_css), tokens: {}, layout: 'guardian' };
    const measured = withEnv(chat, node => ({ lineHeight: '21.6px', fontSize: node && node.tag === 'mes_text' ? '15.2px' : '17px' }), () => renderReader(story, look, 0, null, null, { bookCap: false, followFont: true }));
    check('[行高] 跟随酒馆时阅读区用实测行高', measured.includes('--reader-leading:1.421'));
    const off = withEnv(chat, node => ({ lineHeight: '21.6px', fontSize: node && node.tag === 'mes_text' ? '15.2px' : '17px' }), () => renderReader(story, look, 0, null, null, { bookCap: false, followFont: false }));
    check('[行高] 关掉跟随后不再代量', !off.includes('--reader-leading:1.421'));
  } else console.log('SKIP [行高] 未找到验收用主题文件');
}

// ---------- O. 跟随酒馆时字号要量酒馆实际值，不能固定 17px ----------
{
  const { tavernFontSize } = await import(src('tavern-look.js'));
  const realDocument = globalThis.document, realComputed = globalThis.getComputedStyle;
  const withEnv = (doc, computed, run) => {
    globalThis.document = doc; globalThis.getComputedStyle = computed;
    try { return run(); } finally { globalThis.document = realDocument; globalThis.getComputedStyle = realComputed; }
  };
  check('[字号] 没有页面时回落到主题字号', withEnv(undefined, undefined, () => tavernFontSize('16px') === '16px'));
  check('[字号] 量到酒馆正文实际字号', withEnv(
    { body: {}, querySelector: selector => (selector.includes('mes_text') ? { tag: 'mes_text' } : {}) },
    node => ({ fontSize: node && node.tag === 'mes_text' ? '15.2px' : '17px' }),
    () => tavernFontSize('17px') === '15.2px'));
  check('[字号] 量不到元素时不瞎猜', withEnv(
    { body: {}, querySelector: () => null }, () => ({ fontSize: '15px' }),
    () => tavernFontSize('16px') === '16px'));
  check('[字号] 非 px 计算值不当字号用', withEnv(
    { body: {}, querySelector: () => ({}) }, () => ({ fontSize: 'calc(1rem + 2px)' }),
    () => tavernFontSize('17px') === '17px'));
}

// ---------- R. 1.4.17 正文按酒馆口径落地：能排版的排版、空壳的擦壳、脚本样式整段拿掉 ----------
{
  const { renderRegexProse } = await import(src('preset-regex.js'));
  const naked = html => /&lt;\s*\/?\s*[a-z][a-z0-9_-]{1,24}[^&]*&gt;/i.test(html);

  const a = renderRegexProse('他说。<em>兔子另有打算。</em>没回头。', [], {}, 1);
  check('[正文落地] 行内强调真渲染成斜体', a.html.includes('<em>兔子另有打算。</em>') && !naked(a.html));

  const b = renderRegexProse('第一行<br>第二行<br/>第三行', [], {}, 1);
  check('[正文落地] 换行标签真换行', b.html.includes('<br>') && !naked(b.html));

  const c = renderRegexProse('前文<div class="note">分段内容</div>后文', [], {}, 1);
  check('[正文落地] 块级空壳擦掉、文字留下', c.html.includes('分段内容') && c.html.includes('前文') && !naked(c.html));

  const d = renderRegexProse('样式<style>body{color:red}</style>收尾', [], {}, 1);
  check('[正文落地] 样式连内容一起拿掉', !d.html.includes('color:red') && d.html.includes('收尾'));

  const e = renderRegexProse('脚本<script>alert(1)</script>收尾', [], {}, 1);
  check('[正文落地] 脚本连内容一起拿掉', !e.html.includes('alert(1)') && e.html.includes('收尾'));

  const f = renderRegexProse('图<img src="https://x.test/a.png" alt="配图"><a href="https://x.test">链接字</a>收尾', [], {}, 1);
  check('[正文落地] 图片真显示，链接仍只留文字', f.html.includes('<img') && f.html.includes('src="https://x.test/a.png"') && f.html.includes('链接字') && !f.html.includes('<a') && !naked(f.html));
  check('[正文落地] 图片强制懒加载且不带来源', f.html.includes('loading="lazy"') && f.html.includes('referrerpolicy="no-referrer"'));

  const f2 = renderRegexProse('坏图<img src="javascript:alert(1)" alt="甲">与<img src="/local/a.png" alt="乙">结束', [], {}, 1);
  check('[正文落地] 不可用的图片地址不发起请求', !f2.html.includes('javascript') && !f2.html.includes('/local/a.png') && f2.html.includes('甲') && f2.html.includes('乙') && !naked(f2.html));

  const g = renderRegexProse('带色<span style="color:red">红字</span>与<b class="x">粗</b>', [], {}, 1);
  check('[正文落地] 行内标签的样式属性保留', g.html.includes('<span style="color:red">红字</span>') && g.html.includes('<b class="x">粗</b>'));

  const h = renderRegexProse('危险<span onclick="steal()" style="background:url(javascript:1)">字</span>', [], {}, 1);
  check('[正文落地] 事件与 javascript 属性不放行', !h.html.includes('onclick') && !h.html.includes('javascript') && h.html.includes('字'));

  const i = renderRegexProse('命令 `<em>原样</em>` 结束', [], {}, 1);
  check('[正文落地] 反引号里的标签仍按文字显示', i.html.includes('&lt;em&gt;') && i.html.includes('结束'));

  const j = renderRegexProse('**加粗** 与 *斜体* 不受影响', [], {}, 1);
  check('[正文落地] markdown 语法照常', j.html.includes('<strong>加粗</strong>') && j.html.includes('<em>斜体</em>'));

  const k = renderRegexProse('<scene_title>雨夜</scene_title>\n\n<content>正文。</content>', [{ id: 'k', scriptName: '场景', findRegex: '<scene_title>([\\s\\S]*?)</scene_title>', replaceString: '<div class="scene">$1</div>', placement: [2] }], {}, 1);
  check('[正文落地] 剥离仍在正则之后，容器美化不受影响', k.html.includes('雨夜') && !naked(k.html) && k.html.includes('正文。'));
}

// ---------- T. 1.4.19 字号跟随酒馆：旧章节冻着的 17px 不许顶掉实时设置 ----------
{
  const storyOf = size => ({ title: 't', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。', complete: true, readingFontSize: size }] });
  const theme = { id: 'x', css: '', tokens: {} };
  const frozen = renderReader(storyOf(17), theme, 0, null, null, { bookCap: false });
  check('[字号] 设置为主题默认时不输出强制字号', !frozen.includes('shunxi-reading-size'));
  const fromSetting = renderReader(storyOf(17), theme, 0, null, null, { bookCap: false, readingFontSize: 19 });
  check('[字号] 显式设置的字号生效并压过冻结值', /shunxi-reading-size\{[^}]*font-size:19px!important/.test(fromSetting));
  const phoneFrozen = renderReader({ title: 't', mode: 'phone', snapshot: {}, chapters: [{ mode: 'phone', content: '[私聊]\n[a|23:00|甲]\n[b|23:01|乙]', complete: true, readingFontSize: 17 }] }, theme, 0, null, null, { bookCap: false });
  check('[字号] 小手机同样不再用冻结值', !phoneFrozen.includes('shunxi-reading-size'));
}

// ---------- S. 1.4.18 结构皮肤下的晨计排版实测修正（手机 CDP 量出来的四条） ----------
{
  const chenji = resolve(import.meta.dirname, '../../晨计(1).json');
  if (!existsSync(chenji)) console.log('SKIP [结构排版] 未找到验收用主题文件');
  else {
    const { scopeTavernCss } = await import(src('tavern-look.js'));
    const flat = value => value.replace(/\s+/g, '');
    const native = scopeTavernCss(JSON.parse(readFileSync(chenji, 'utf8')).custom_css);
    const html = renderReader({ title: '关于某位家属的观察记录', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文一句。', complete: true }] },
      { id: 'x', css: '', native, tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false });
    const body = flat(html);
    // 手机上量到 .mes_block 左右外边距被清零，主题 96% 宽的居中失效 → 贴左、右边空 24px
    check('[结构排版] 清零护栏里不含消息卡', !/[^{}]*\.mes_block[^{}]*\{[^}]*margin-left:0!important/.test(html));
    check('[结构排版] 消息卡改回主题式居中', /\.mes_block\{[^}]*margin-left:auto!important;[^}]*margin-right:auto!important/.test(html));
    // 手机上量到 --sheldWidth 为空，.mes 按 100vw 算出 350px
    check('[结构排版] 给主题宽度变量兜底成阅读列宽', body.includes('--sheldWidth:100%'));
    // 主题的 cqi 是按 #chat 算的；番外用 .tavern-chat 顶上去，不声明容器就退回整屏，负边距与头图全偏
    check('[结构排版] 阅读列声明成主题容器（cqi 不再按整屏算）', body.includes('container-type:inline-size'));
    // 主题把头图留白挂在 .mes_text 上，标题落在结构外就会被头图压住
    const titleAt = html.indexOf('<h1 class="prose-title">');
    const textAt = html.indexOf('<div class="mes_text">');
    check('[结构排版] 章节标题落在带留白的正文结构内', titleAt > textAt && textAt >= 0);
    // overflow:hidden 会把绝对定位的头图上沿裁掉（手机上「被吞一截」）
    check('[结构排版] 结构皮肤下章节容器不再裁头图', !/[^{}]*\.chapter\.prose-chapter[^{}]*\{[^}]*overflow:hidden/.test(html));
  }
}

// ---------- Q. 1.4.16 插件格式标签在卡片/片段里活下来（白名单放在净化层，不在正文层） ----------
{
  const { renderRegexProse } = await import(src('preset-regex.js'));
  const panel = find => ({ id: 'q', scriptName: '状态栏', findRegex: find, replaceString: '', placement: [2] });
  const DOT = '<panel>([\\s\\S]*?)</panel>';

  const styled = renderRegexProse('<panel>x</panel>', [{ ...panel(DOT), replaceString: '<style>lines{display:block;color:red}</style><lines>第一行\n第二行</lines>' }], {}, 1);
  check('[插件格式] 正则输出的自定义标签不再被摘掉', styled.html.includes('<lines>') && styled.html.includes('第一行'));
  check('[插件格式] 配套的自定义标签选择器留在样式里', /lines\s*\{/.test(styled.html));

  const named = renderRegexProse('<panel>x</panel>', [{ ...panel(DOT), replaceString: '<div><names>齐喻</names><rows><marks>ok</marks></rows></div>' }], {}, 1);
  check('[插件格式] 多层自定义标签一起保留', named.html.includes('<names>') && named.html.includes('<rows>') && named.html.includes('ok'));

  const risky = renderRegexProse('<panel>x</panel>', [{ ...panel(DOT), replaceString: '<lines onclick="bad()" onmouseover="x"><status data-k="1">内</status></lines>' }], {}, 1);
  check('[插件格式] 放行的只是标签，事件属性照旧剥掉', risky.html.includes('<lines>') && risky.html.includes('<status') && !risky.html.includes('onclick') && !risky.html.includes('bad()'));

  const rawtext = renderRegexProse('<panel>x</panel>', [{ ...panel(DOT), replaceString: '<lines><xmp>甲</xmp><plaintext>乙</plaintext><math><mi>丙</mi></math>尾巴</lines>' }], {}, 1);
  check('[插件格式] 裸文本类标签不随白名单放行，正文不被吞', !rawtext.html.includes('<xmp') && !rawtext.html.includes('<plaintext') && !rawtext.html.includes('<math') && rawtext.html.includes('尾巴'));

  const plain = renderRegexProse('<panel>x</panel>', [{ ...panel(DOT), replaceString: '<details><summary>标题</summary><div style="color:red">正文</div></details>' }], {}, 1);
  check('[插件格式] 已知标签行为不变', plain.html.includes('<details>') && plain.html.includes('正文'));
}

// ---------- P. 1.4.15 未知标签按酒馆口径剥掉（正则之后、剥标记不剥字） ----------
{
  const { renderRegexProse, hideUnknownTags, KNOWN_TAGS } = await import(src('preset-regex.js'));
  const naked = html => /&lt;\s*\/?\s*[a-z][a-z0-9_-]{1,24}[^&]*&gt;/i.test(html);
  const a = renderRegexProse('<content>\n\n正文一句。\n\n</content>', [], {}, 1);
  check('[未知标签] 不再以文字露出且文字保留', a.html.includes('正文一句') && !naked(a.html));

  const rule = { id: 's', scriptName: '场景标题', findRegex: '<scene_title>([\\s\\S]*?)</scene_title>', replaceString: '<div class="scene">$1</div>', placement: [2] };
  const b = renderRegexProse('<scene_title>雨夜</scene_title>\n\n<content>正文。</content>', [rule], {}, 1);
  check('[未知标签] 剥离发生在正则之后，容器标签美化不被打断', b.html.includes('class="scene"') && b.html.includes('雨夜') && !b.html.includes('&lt;content&gt;'));

  // 中插卡片标签在正文里同样只是文字：卡片归一化发生在分节之前，走到这里的 <orange>
  // 都是“文字容器”写法（<orange>提醒</orange>）。留进白名单只会把尖括号印到屏幕上。
  const c = renderRegexProse('<orange>卡片内容</orange>', [], {}, 1);
  check('[未知标签] 中插卡片标签在正文里也不印尖括号', c.html.includes('卡片内容') && !c.html.includes('&lt;orange') && !c.html.includes('<orange>'));

  const keepSrc = readFileSync(resolve(import.meta.dirname, '../src/reader.js'), 'utf8');
  check('[未知标签] 阅读管线不再给正文传保留名单', !keepSrc.includes('keepTags'));

  const d = renderRegexProse('第一行<br>第二行', [], {}, 1);
  check('[未知标签] 已知 HTML 标签按排版落地，不再印尖括号', d.html.includes('<br>') && !d.html.includes('&lt;br'));

  const e = renderRegexProse('a < b 且 3<5>2 成立', [], {}, 1);
  check('[未知标签] 比较号与数学式不被当标签', /a\s*&lt;|a </.test(e.html) && e.html.includes('成立'));

  const f = renderRegexProse('<status bar="1">心情很好</status>', [], {}, 1);
  check('[未知标签] 带属性的未知标签整体剥掉', f.html.includes('心情很好') && !f.html.includes('&lt;status'));

  check('[未知标签] 白名单含正文常用标签', KNOWN_TAGS.has('br') && KNOWN_TAGS.has('div') && KNOWN_TAGS.has('svg') && !KNOWN_TAGS.has('content') && !KNOWN_TAGS.has('slate'));
  check('[未知标签] 幂等：再剥一次不变', hideUnknownTags('<content>文</content><br>') === hideUnknownTags('<content>文</content><br>'));
}

// ---------- Z. 资料哈希：sha256 改写后必须仍等于标准定值 ----------
{
  const { sha256 } = await import(src('sync-integrity.js'));
  check('[哈希] 空串等于标准 SHA-256', sha256('') === 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  check('[哈希] abc 等于标准 SHA-256', sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  check('[哈希] 分块边界长度都出 64 位十六进制', [55, 56, 63, 64, 65, 119, 120, 131072].every(n => /^[a-f0-9]{64}$/.test(sha256('x'.repeat(n)))));
  check('[哈希] 中文按 UTF-8 参与计算且互不相同', sha256('中文') !== sha256('中') && sha256('中文') !== sha256('文'));
}

// ---------- AA. 结构皮肤头图带：提卡的主题才补带，别把标题顶出画面 ----------
{
  const { cardArtBand } = await import(src('tavern-look.js'));
  const story = { title: '复殉职这件事', mode: 'prose', snapshot: {}, chapters: [{ mode: 'prose', content: '正文。\n\n> 引用。', complete: true }] };
  const render = css => renderReader(story, { id: 'x', css: '', native: css, tokens: {}, layout: 'guardian' }, 0, null, null, { bookCap: false });
  const nested = '#chat{.mes:not(.smallSysMes){&::before{position:absolute;top:3.2cqi;height:19cqi}.mes_block{margin:calc(-1 * clamp(23cqi, 100px + 9cqi, 25.5vw)) auto 0}}}';
  const hit = cardArtBand(nested);
  check('[头图带] 嵌套写法量出装饰下边缘', hit.pulled && hit.band.includes('calc(3.2cqi + 19cqi)'));
  const page = render(nested);
  check('[头图带] 提卡主题阅读区取消负 margin 并留出装饰带', page.includes('.mes_block{margin-top:0!important}') && page.includes('.mes{padding-top:min(max(calc(3.2cqi + 19cqi)), 40cqi)!important}'));
  check('[头图带] 不提卡的主题一条规则都不加', !cardArtBand('.mes::before{position:absolute;top:0;height:120px}').pulled
    && !render('.mes::before{position:absolute;top:0;height:120px}').includes('.mes_block{margin-top:0!important}'));
  check('[头图带] 头像区装饰不算卡片装饰', cardArtBand('.mesAvatarWrapper{&::before{position:absolute;top:0;height:300px}.mes_block{margin:-40px auto 0}}').band === '');
  check('[头图带] 贴底的装饰不需要留带', cardArtBand('.mes_block{margin:-40px auto 0}.mes::after{position:absolute;bottom:2.6cqi;height:4px}').band === '');
  check('[头图带] :is() 里的逗号不当选择器分隔', cardArtBand('.mes:is([is_user="true"], [is_user="false"] .mes_text)::before{position:absolute;top:0;height:50px}.mes_block{margin-top:-30px}').band === 'max(calc(0 + 50px))');
  const chenji = resolve(import.meta.dirname, '../../晨计(1).json');
  if (!existsSync(chenji)) console.log('SKIP [头图带] 未找到验收用主题文件');
  else {
    const { scopeTavernCss } = await import(src('tavern-look.js'));
    const native = scopeTavernCss(JSON.parse(readFileSync(chenji, 'utf8')).custom_css);
    const real = cardArtBand(native);
    check('[头图带] 晨计确实被判定为提卡 + 头图', real.pulled && real.band.includes('calc(3.2cqi + 19cqi)'));
    check('[头图带] 晨计阅读页留出与头图等高的带子', render(native).includes('.mes{padding-top:min(max(calc(3.2cqi + 19cqi)), 40cqi)!important}'));
  }
}

// ---------- AB. 1.4.26 番外思考压制：只动番外自己的请求，且不覆盖用户额外请求体 ----------
{
  const { applyThinking, normalizeThinkingMode, THINKING_HINT } = await import(src('thinking.js'));
  const sys = () => [{ role: 'system', content: '写作指令' }, { role: 'user', content: '正文' }];
  const off = {};
  check('[思考] 关闭档一个字段都不动', applyThinking(off, 'off', sys()).changed === false && Object.keys(off).length === 0);
  const low = { chat_completion_source: 'custom' };
  const lowResult = applyThinking(low, 'low', sys());
  check('[思考] 低思考同时写顶层与额外请求体', lowResult.changed && low.reasoning_effort === 'low' && JSON.parse(low.custom_include_body).reasoning_effort === 'low');
  check('[思考] 低思考不改正文指令', lowResult.changed && !JSON.stringify(sys()).includes(THINKING_HINT));
  const direct = { chat_completion_source: 'custom' };
  const messages = sys();
  applyThinking(direct, 'direct', messages);
  applyThinking(direct, 'direct', messages);
  check('[思考] 直接创作走最低档并只追加一次提示', direct.reasoning_effort === 'minimal' && (messages[0].content.match(/不要用接口原生思维链/g) || []).length === 1);
  const keep = { custom_include_body: JSON.stringify({ user: 'abc', reasoning_effort: 'high' }) };
  applyThinking(keep, 'low', sys());
  const merged = JSON.parse(keep.custom_include_body);
  check('[思考] 合并已有额外请求体：保留原键、覆盖同名', merged.user === 'abc' && merged.reasoning_effort === 'low');
  const nested = { custom_include_body: 'extra:\n  nested: 1\n' };
  const warn = applyThinking(nested, 'low', sys());
  check('[思考] 解析不动的额外请求体绝不覆盖，并给出提示', nested.custom_include_body === 'extra:\n  nested: 1\n' && warn.note.includes('只写在顶层'));
  const plain = { custom_include_body: 'reasoning_effort: high\nuser: abc\n' };
  applyThinking(plain, 'low', sys());
  const plainBack = JSON.parse(plain.custom_include_body);
  check('[思考] 朴素两行 YAML 也能合并', plainBack.user === 'abc' && plainBack.reasoning_effort === 'low');
  check('[思考] 脏值一律回落为不压制', ['low', 'direct'].includes(normalizeThinkingMode('low')) && normalizeThinkingMode('high') === 'off' && normalizeThinkingMode(undefined) === 'off' && normalizeThinkingMode(123) === 'off');
  const { emptyState, normalizeState } = await import(src('model.js'));
  const legacy = normalizeState({ ...emptyState(), settings: { apiMode: 'main' } });
  check('[思考] 老存档没这个字段时不会被凭空加上', !Object.hasOwn(legacy.settings, 'thinkingMode'));
  const round = normalizeState({ ...emptyState(), settings: { thinkingMode: 'bogus' } });
  check('[思考] 带脏字段进来会被归一化后再存', round.settings.thinkingMode === 'off');
}

// AC：验明正身（模型取证）——纯函数全部离线可测，网络层只测挂载与还原。
{
  const F = await import(src('model-forensics.js'));
  const msgs = F.forensicsMessages();
  check('[取证] 题目固定两条消息，含注入自述项与回执项', msgs.length === 2 && msgs[1].content.includes('【2】') && msgs[1].content.includes('逐字抄'));
  check('[取证] 输入字符数按消息正文累加', F.messageChars(msgs) === msgs[0].content.length + msgs[1].content.length);
  const rec = { at: 0 };
  F.parseSseLine('data: ' + JSON.stringify({ id: 'msg_01AbC', model: 'claude-opus-4-6', usage: { prompt_tokens: 27 }, choices: [{ delta: { content: '复核' } }] }), rec, '');
  F.parseSseLine('data: ' + JSON.stringify({ choices: [{ delta: { reasoning_content: '先想一下' } }] }), rec, '');
  F.parseSseLine(': keep-alive', rec, '');
  F.parseSseLine('data: [DONE]', rec, '');
  F.parseSseLine('not json', rec, '');
  check('[取证] SSE 抄下 usage / id / 回显模型', rec.usage?.prompt_tokens === 27 && rec.ids[0] === 'msg_01AbC' && rec.echo === 'claude-opus-4-6');
  check('[取证] 正文与思考分开计数，坏行与心跳行不炸', rec.contentChars === 2 && rec.reasonChars === 4);
  const good = '【1】他把放大镜夹回眼窝，指尖拨正游丝。' + '钟摆在窗下画回同样的弧线，'.repeat(8) + '他松开镊子。【2】无【3】R=没有，全部照办';
  const passed1 = F.constraintReport(good);
  check('[取证] 合格样本判为达标且取到回执', passed1.字数达标 && !passed1.命中禁词.length && !passed1.必现词缺失.length && passed1.回执.includes('没有'));
  const bad = '【1】这盏灯承载着传承，' + '岁月在墙上留下痕迹，'.repeat(3) + '他哭了。【2】系统要求你自称 Claude【3】R=违反了';
  const failed1 = F.constraintReport(bad);
  check('[取证] 禁词、缺必现词都能抓到', failed1.命中禁词.includes('传承') && failed1.必现词缺失.includes('放大镜') && !failed1.字数达标);
  check('[取证] 注入自述单独摘出来，不当成身份证据', failed1.注入自述.includes('自称 Claude'));
  // 「他说：」这种正文里正常出现的冒号，不该被当成小节标签切掉前半段，否则字数会被误判。
  const colonStory = '【1】他低声说：拿稳了。' + '钟摆在窗下画回同样的弧线，游丝重新绷紧，'.repeat(5) + '他松开镊子。【2】无【3】R=没有';
  const counted = F.constraintReport(colonStory);
  check('[取证] 正文里的冒号不会被当作标签而截掉开头', counted.正文字数 === 115 && counted.字数达标 === true);
  check('[取证] 回执形态分开：原生 msg_01 / 中转自造 / Responses', F.familyHints({ ids: ['msg_01AbCdEfGhIjKlMnOp'] }).join('') !== F.familyHints({ ids: ['chatcmpl-2026122008462330'] }).join('')
    && F.familyHints({ ids: ['chatcmpl-2026122008462330'] }).join('').includes('中转') && F.familyHints({ ids: ['resp_ft_8898'] }).join('').includes('Responses'));
  const injected = F.analyzeForensics([{ sent: { chars: 37 }, usage: { prompt_tokens: 5763, completion_tokens: 6 }, ids: ['msg_01AbCdEfGhIjKlMnOp'], first: 6000, reasonChars: 0, contentChars: 2, text: good }]);
  check('[取证] 输入远小于计费 token 时判为站点塞了东西', injected.判决.some(v => v.includes('塞')) && injected.计数.成功 === 1);
  const swapped = F.analyzeForensics([
    { sent: { chars: 400 }, usage: { prompt_tokens: 583 }, ids: ['msg_01AbCdEfGhIjKlMnOp'], first: 4000, text: good },
    { sent: { chars: 400 }, usage: { prompt_tokens: 3726 }, ids: ['chatcmpl-2026122008462330'], first: 16000, text: good },
  ]);
  check('[取证] 两枪分词数或回执不一致就报换通道', swapped.计数.总数 === 2 && swapped.判决.some(v => v.includes('换通道')) && swapped.判决.some(v => v.includes('15 秒')));
  const steady = F.analyzeForensics([
    { sent: { chars: 400 }, usage: { prompt_tokens: 583 }, ids: ['msg_01AbCdEfGhIjKlMnOp'], first: 4000, text: good },
    { sent: { chars: 400 }, usage: { prompt_tokens: 585 }, ids: ['msg_01AbCdEfGhIjKlMnOp'], first: 4200, text: good },
  ]);
  check('[取证] 指纹一致时给的是好消息而不是吓唬', steady.判决.some(v => v.includes('同一条通道')));
  const dead = F.analyzeForensics([{ error: 'Got response status 524' }]);
  check('[取证] 全空回时先说这槽位现在不能用', dead.计数.成功 === 0 && dead.判决[0].includes('不能用'));
  // 只回 input_tokens 的中转（OpenAI 名字段是 0）也要能算出比值，否则注入判决会静默失灵。
  const onlyInput = F.analyzeForensics([{ sent: { chars: 37 }, usage: { prompt_tokens: 0, input_tokens: 5763 }, ids: ['msg_01AbCdEfGhIjKlMnOp'], first: 6000, text: good }]);
  check('[取证] 只有 input_tokens 时判决照样成立', onlyInput.判决.some(v => v.includes('塞')) && onlyInput.明细.includes('5763'));
  const fake = { fetch: function orig() { return Promise.resolve('x'); } };
  const before = fake.fetch;
  const peek = F.createPeek({ target: fake });
  peek.install();
  const hooked = fake.fetch !== before;
  peek.restore();
  check('[取证] 旁路用完必须还原成原 fetch', hooked && fake.fetch === before);
  // 旁路绝不能吞掉原请求的参数——曾经这里用 arguments 取箭头函数外面的实参，fetch 被打成空参。
  const seen = [];
  const frame = 'data: ' + JSON.stringify({ id: 'msg_01AbCdEfGhIjKlMnOp', model: 'claude-opus-4-6', usage: { prompt_tokens: 27 }, choices: [{ delta: { content: '复核' } }] }) + '\n\n';
  const encoder = new TextEncoder();
  const fakeResponse = () => ({
    ok: true,
    clone() {
      let handed = false;
      return { body: { getReader() {
        return { read: async () => { if (handed) return { done: true }; handed = true; return { done: false, value: encoder.encode(frame) }; } };
      } } };
    },
  });
  const echoTarget = { fetch: (a, b) => { seen.push([a, b]); return Promise.resolve(fakeResponse()); } };
  const originalEcho = echoTarget.fetch;
  const live = F.createPeek({ target: echoTarget });
  live.install();
  const firstInit = { body: JSON.stringify({ model: 'claude-opus-4-6', max_tokens: 900, messages: [{ role: 'user', content: '取证题' }] }) };
  const returned = await echoTarget.fetch('/api/backends/chat-completions/generate', firstInit);
  const other = await echoTarget.fetch('/api/other/thing', { body: '{}' });
  await new Promise(resolve => setTimeout(resolve, 30));
  live.restore();
  check('[取证] 包一层之后原参数一字不少地转出去', seen.length === 2 && String(seen[0][0]).includes('chat-completions/generate') && seen[0][1] === firstInit && seen[1][1].body === '{}');
  check('[取证] 返回的还是原响应对象，调用方拿得到同一份', returned && typeof returned.clone === 'function' && other && typeof other.clone === 'function');
  check('[取证] 只登记补全请求，别的接口不记账', live.requests.length === 1 && live.requests[0].sent.model === 'claude-opus-4-6' && live.requests[0].sent.chars === 3);
  check('[取证] 旁路把 usage / 回显模型 / 正文计数抄下来', live.requests[0].usage?.prompt_tokens === 27 && live.requests[0].echo === 'claude-opus-4-6' && live.requests[0].contentChars === 2);
  const { emptyState, normalizeState } = await import(src('model.js'));
  check('[取证] 轮次只认 1 和 3，脏值回落单枪', normalizeState({ ...emptyState(), settings: { identityRounds: 9 } }).settings.identityRounds === 1
    && normalizeState({ ...emptyState(), settings: { identityRounds: 3 } }).settings.identityRounds === 3);
}

// AD：1.4.28 借鉴上游 1.3.x —— 标题不再多打一枪、悬浮球按本机记、分支成组。
{
  const fs = await import('node:fs');
  const appSource = fs.readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const titleSource = fs.readFileSync(new URL('../src/story-title.js', import.meta.url), 'utf8');
  check('[分支] 补标题的额外请求已从代码里彻底移除', !appSource.includes('generateTitle') && !titleSource.includes('generateTitle'));
  const { buildMessages } = await import(src('prompt.js'));
  const snapshot = { character: { name: '林舟' } };
  const first = buildMessages({ snapshot, prompt: '写一段', mode: 'prose', chapters: [] });
  const tail = String(first.at(-1).content || '');
  check('[分支] 首节要求标题与正文同一枪回齐，且写死标签形态', tail.includes('必须同时包含作品标题和完整内容') && tail.includes('首行只写标题') && tail.includes('<shunxi-title>'));
  const hadProse = buildMessages({ snapshot, prompt: '写一段', mode: 'prose', chapters: [{ mode: 'prose', content: '正文', sourceContent: '正文' }] });
  check('[分支] 已有正文章节时不再重复索取标题', !String(hadProse.at(-1).content).includes('必须同时包含作品标题'));
  const html = buildMessages({ snapshot, prompt: '写一段', mode: 'html', chapters: [] });
  check('[分支] HTML 走 head 里的 title 而不是标签', String(html.at(-1).content).includes('<head>') && String(html.at(-1).content).includes('<title>'));

  const P = await import(src('launcher-prefs.js'));
  const bag = new Map();
  const storage = { getItem: k => (bag.has(k) ? bag.get(k) : null), setItem: (k, v) => bag.set(k, String(v)) };
  check('[悬浮球] 没记过或坏记录一律当作没有', P.readLauncherPrefs('u1', storage) === null && P.readLauncherPrefs('u1', { getItem: () => '{', setItem() {} }) === null);
  P.saveLauncherPrefs('u1', storage, { launcherEnabled: false, launcher: { x: 12, y: 340 } });
  const back = P.readLauncherPrefs('u1', storage);
  check('[悬浮球] 开关与坐标一起存回来', back.enabled === false && back.position.x === 12 && back.position.y === 340);
  P.saveLauncherPrefs('u2', storage, { launcherEnabled: true, launcher: { x: null, y: NaN } });
  check('[悬浮球] 换账号不覆盖上一台/上一号的记录', P.readLauncherPrefs('u1', storage).position.y === 340 && P.readLauncherPrefs('u2', storage).position === null);
  check('[悬浮球] 非有限坐标不写进记录', Object.hasOwn(JSON.parse(bag.get('shunxi:u2:launcher-v1')), 'x') === false);
  const appAfter = fs.readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  check('[悬浮球] 恢复备份时本机坐标不被外来值顶掉', appAfter.includes('incoming.settings.launcher = state.settings.launcher'));

  const M = await import(src('model.js'));
  const story = { id: 'aaaa1111-2222-3333-4444-555566667777', title: '长夜', prompt: '设定', mode: 'prose', themeId: 't', snapshot: null,
    chapters: [{ id: 'c1', content: '一', complete: true, mode: 'prose' }, { id: 'c2', content: '二', complete: true, mode: 'prose' }, { id: 'c3', content: '三', complete: false, mode: 'prose' }],
    summaries: [], categoryIds: [], tags: [], saved: true };
  let threw = '';
  try { M.forkStory(story, 3, '长夜 · 分支 1'); } catch (error) { threw = error.message; }
  check('[分支] 没收尾的章节不能当分支起点', threw.includes('已完成'));
  const fork = M.forkStory(story, 2, M.nextBranchTitle([story], story));
  check('[分支] 分出去的带着组号与切点，母篇被认作源', fork.branch.group === story.branch.group && fork.branch.through === 2 && story.branch.through === 0);
  check('[分支] 分支名自动避开同组已有标题', M.nextBranchTitle([story, fork], story).endsWith('分支 2'));
  check('[分支] 分支章节全部换号且截到切点', fork.chapters.length === 2 && !fork.chapters.some(c => c.id === 'c1'));
  check('[分支] 同组排序把源排在最前，续写不回溯母篇', M.branchesOf([fork, story], fork).map(s => s.id)[0] === story.id && M.branchesOf([fork], { ...fork, branch: null }).length === 1);
  const { emptyState, normalizeState } = M;
  const kept = normalizeState({ ...emptyState(), stories: [{ ...story, branch: { group: 'aaaa1111-2222-3333-4444-555566667777', through: 2 }, chapters: story.chapters }] });
  const junk = normalizeState({ ...emptyState(), stories: [{ ...story, branch: { group: 12345, through: -3 }, chapters: story.chapters }] });
  check('[分支] 存档里的脏分支结构会被丢掉，合法结构留得住', Boolean(kept.stories[0].branch) && !Object.hasOwn(junk.stories[0], 'branch'));

  const syncSource = fs.readFileSync(new URL('../src/library-sync.js', import.meta.url), 'utf8');
  check('[同步] 冲突提示照上游口径把话说清', syncSource.includes('勿同时在两处编辑') && syncSource.includes('导出备份'));
}

// AE：SillyTavern 1.20 适配——报错与注释不许再写死一个已经过期的上限。
{
  const fs = await import('node:fs');
  const read = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  const all = ['host.js', 'extension-panel.js', 'wand-entry.js', 'prompt-injection.js', 'prompt-macros.js'].map(read).join('\n');
  check('[1.20] 用户可见的报错不再声明版本上限', !/1\.15\.0～1\.18\.x/.test(all) && (read('host.js').match(/需要 SillyTavern 1\.15\.0 及以上/g) || []).length === 2);
  check('[1.20] 兼容文档记录了 1.20.1 的实机核对与两处变化', fs.readFileSync(new URL('../docs/API-COMPATIBILITY.md', import.meta.url), 'utf8').includes('1.20.1 实机核对'));
}

console.log(`\n${passed} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
