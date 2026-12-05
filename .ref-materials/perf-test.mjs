import { renderReader } from '../src/reader.js';
import { parsePhoneReport } from '../src/phone-format.js';
import { BUILTIN_THEMES } from '../src/builtin-themes.js';
// 生成 200 条混合消息（含外语翻译行、引用行、语音/转账/表情，模拟最重场景）
const msgs = [];
let t = 19 * 60;
for (let i = 0; i < 200; i++) {
  t += 1 + (i % 3);
  const hh = String(Math.floor(t / 60) % 24).padStart(2, '0'), mm = String(t % 60).padStart(2, '0');
  const kind = i % 10;
  if (kind === 0) msgs.push({ type: 'voice', sender: 'char', time: hh + ':' + mm, duration: '12″', text: '只写实际说出口的话。' });
  else if (kind === 4) msgs.push({ type: 'transfer', sender: 'char', time: hh + ':' + mm, amount: '52.00', text: '明天的咖啡。' });
  else if (kind === 7) msgs.push({ type: 'text', sender: i % 2 ? 'user' : 'char', time: hh + ':' + mm, text: '사랑해.\n我爱你。', reply: '上一条消息的内容', replyName: '对方' });
  else msgs.push({ type: 'text', sender: i % 2 ? 'user' : 'char', time: hh + ':' + mm, text: '这是第 ' + i + ' 条消息，用来测试渲染规模与滚动流畅度。' });
}
const theme = BUILTIN_THEMES.find(x => x.id === 'phone-guardian-dream'); // 最重皮肤：磨砂+水印装饰
const story = { title: '性能测试', mode: 'phone', snapshot: { character: { name: '角色' } }, chapters: [{ complete: true, mode: 'phone', phoneAppearance: { background: 'https://picsum.photos/430/800' }, stickerSnapshot: [], content: JSON.stringify({ messages: msgs }) }] };
const t0 = performance.now();
const parsed = parsePhoneReport(story.chapters[0].content, {});
const t1 = performance.now();
const html = renderReader(story, theme, null, null, null, {});
const t2 = performance.now();
const domCount = (html.match(/class="message /g) || []).length;
console.log('消息数:', parsed.messages.length, '| 渲染 DOM 消息:', domCount);
console.log('解析耗时:', (t1 - t0).toFixed(1), 'ms | 渲染耗时:', (t2 - t1).toFixed(1), 'ms | HTML 大小:', (html.length / 1024).toFixed(0), 'KB');
// 最重的 wechat 翻译格式皮肤也测一遍
const wx = BUILTIN_THEMES.find(x => x.id === 'phone-wechat-mono');
const t3 = performance.now();
renderReader(story, wx, null, null, null, {});
console.log('微信皮肤渲染耗时:', (performance.now() - t3).toFixed(1), 'ms');
