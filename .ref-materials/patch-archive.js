const fs = require('fs');
let e = fs.readFileSync('src/story-export.js', 'utf8');
const s2 = 'export function storyHtmlFile(state, story) {';
if (!e.includes(s2)) { console.log('storyHtmlFile already patched'); } else {
  e = e.replace(s2, 'export function storyHtmlFile(state, story, extra = {}) {');
  const r2 = '{ bookCap: false, phoneTheme: resolveTheme(state, \'phone\', state.settings.phoneTheme) }';
  if (!e.includes(r2)) { console.error('export renderReader missing'); process.exit(1); }
  e = e.replace(r2, '{ bookCap: false, phoneTheme: resolveTheme(state, \'phone\', state.settings.phoneTheme), ...extra }');
}
const s3 = 'export async function storyTextFile(state, story, readText = visibleChapterText) {';
if (e.includes(s3)) {
  e = e.replace(s3, 'export async function storyTextFile(state, story, readText = visibleChapterText, extra = {}) {');
}
const r3 = '{ onEmpty: (_issue, chapter) => issues.push(chapter), phoneTheme: resolveTheme(state, \'phone\', state.settings.phoneTheme) }';
if (!e.includes(r3)) { console.error('text renderReader missing'); process.exit(1); }
e = e.replace(r3, '{ onEmpty: (_issue, chapter) => issues.push(chapter), phoneTheme: resolveTheme(state, \'phone\', state.settings.phoneTheme), ...extra }');
fs.writeFileSync('src/story-export.js', e);
console.log('story-export patched:', e.includes('...extra'));
