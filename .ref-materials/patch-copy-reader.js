const fs = require('fs');
let s = fs.readFileSync('src/app.js', 'utf8');
// 1) copyStory 支持 kind='reader'：复制带美化的完整阅读页 HTML
const oldWrite = "      const value = kind === 'code' ? storySourceText(story, { all, chapterIndex }) : storyPlainText(story, { all, chapterIndex });";
if (!s.includes(oldWrite)) { console.error('write line missing'); process.exit(1); }
const newWrite = [
  "      let value = '';",
  "      if (kind === 'reader') {",
  "        const themeForChapter = ch => resolveChapterTheme(state, story, ch);",
  "        value = renderReader(story, themeForChapter(story.chapters[chapterIndex ?? 0] || {}), all ? null : chapterIndex, themeForChapter, null, { followFont: state.settings.followFont !== false, cardScripts: state.settings.cardScripts === true, readScale: state.settings.readScale, phoneTheme: resolveTheme(state, 'phone', state.settings.phoneTheme), ...phoneRenderOptions(story) });",
  "      }",
  "      else value = kind === 'code' ? storySourceText(story, { all, chapterIndex }) : storyPlainText(story, { all, chapterIndex });",
].join('\n');
s = s.replace(oldWrite, newWrite);
// 2) 单章弹窗加「阅读页 HTML」
s = s.replace(
  "      button('源码', () => write('code', false), { 'data-tour': 'copy-code' }))",
  "      button('源码', () => write('code', false), { 'data-tour': 'copy-code' }),\n      button('阅读页 HTML', () => write('reader', false)))"
);
// 3) 多章弹窗加「阅读页·整篇」
s = s.replace(
  "        button('源码·整篇', () => write('code', true))));",
  "        button('源码·整篇', () => write('code', true)),\n        button('阅读页·整篇', () => write('reader', true))));"
);
fs.writeFileSync('src/app.js', s);
console.log('copy popup patched:', s.includes("kind === 'reader'"), s.includes('阅读页'));
