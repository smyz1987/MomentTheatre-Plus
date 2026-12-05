import { renderReader } from '../../src/reader.js';
const params = new URLSearchParams(location.search);
const mode = params.get('mode') === 'mixed' ? 'mixed' : 'prose';
const data = await fetch('../chenji-theme.json').then(r => r.json());
const theme = { ...data[mode], mode, id: 'chenji-test', name: '晨计' };
const content = mode === 'mixed'
  ? '这是混合章节的正文段落，用来验证酒馆美化在正文区域的适配效果。\n\n这一段有引号「晨计的强调色应该出现在这里」和*斜体文字*。\n\n<小手机>\n[私聊]\n[char|12:00|混合章节里的小手机消息。]\n[user|12:01|收到了，排版看看。]\n</小手机>\n\n第二段正文在手机卡片之后，继续检查纸卡与段落的样式延续。'
  : '这是纯正文模式的第一个段落，用来验证酒馆美化「晨计」转换后的阅读效果。\n\n这一段包含引号「晨计的强调色应该出现在这里」、*斜体强调*和**加粗文字**。\n\n第二段检查纸卡背景、行高与字体是否与酒馆一致。第三段继续填充内容以观察段落间距。\n\n最后一段检查底部留白与整体观感。';
const story = {
  title: '晨计 · 酒馆美化适配测试',
  mode, snapshot: { character: { name: '谢嬴' }, persona: { name: '我' } },
  chapters: [{ complete: true, mode, phoneAppearance: {}, stickerSnapshot: [], content, readingTheme: theme }],
};
const html = renderReader(story, theme, mode === 'mixed' ? null : 0, mode === 'mixed' ? ch => ch.readingTheme || theme : null, null, { followFont: false });
document.title = 'READY:晨计' + mode;
document.body.innerHTML = '';
const frame = document.createElement('iframe');
frame.style.cssText = 'border:0;width:100vw;height:100vh;display:block';
frame.srcdoc = html;
document.body.appendChild(frame);
