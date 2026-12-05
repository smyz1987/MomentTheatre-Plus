import { renderReader } from '../../src/reader.js';
import { BUILTIN_THEMES } from '../../src/builtin-themes.js';

window.addEventListener('error', e => { document.title = 'ERROR:' + e.message; });
window.addEventListener('unhandledrejection', e => { document.title = 'REJECT:' + (e.reason?.message || e.reason); });

// 对话内容按参考示意图逐条还原（时间用真实时间；参考图里 Guardian 气泡内固定的
// “5:20”是原作者的装饰玩法，实际会显示消息真实时间）。
const guardianMessages = [
  { type: 'text', sender: 'user', time: '19:43', text: 'Honey' },
  { type: 'text', sender: 'user', time: '19:43', text: 'I love you' },
  { type: 'text', sender: 'user', time: '19:43', text: 'No one but you' },
  { type: 'text', sender: 'char', time: '19:44', text: 'I love you too' },
  { type: 'text', sender: 'char', time: '19:44', text: 'Together forever' },
  { type: 'text', sender: 'char', time: '19:44', text: 'You are all my reasons' },
  { type: 'text', sender: 'char', time: '19:45', text: 'You are my today and\nall of my tomorrows·' },
  { type: 'text', sender: 'user', time: '19:45', text: 'Me too· babe' },
  { type: 'text', sender: 'user', time: '19:45', text: 'Love has no definition·\nbut you are the only\none I\'ll always love you' },
  { type: 'text', sender: 'char', time: '19:46', text: '世界無聲 心有聲' },
  { type: 'text', sender: 'char', time: '19:46', text: '爲你 我願意等一個世紀的雪' },
  { type: 'text', sender: 'user', time: '20:11', text: '生命時常下雨' },
  { type: 'text', sender: 'user', time: '20:11', text: '我反復被淋濕 然後放晴' },
];

const wechatMessages = [
  { type: 'text', sender: 'user', time: '16:50', text: '당신이 좋아요' },
  { type: 'text', sender: 'user', time: '16:50', text: '당신에게 나는 별 하나입니다' },
  { type: 'text', sender: 'char', time: '16:52', text: '와! 수줍어' },
  { type: 'text', sender: 'char', time: '16:52', text: '「小落盯着屏幕上跳出来的搜索结果，眼神里透着点认真的劲儿，指尖在那个韩文句子上轻轻划过。」\n어? 나에게 넌 내 우주야…', reply: '당신에게 나는 별 하나입니다', replyName: '葡隋' },
  { type: 'text', sender: 'char', time: '16:53', text: '그럼 나는 가장 밝은 별이 되겠어' },
  { type: 'text', sender: 'user', time: '16:59', text: '은하에 속해 있음', reply: '어? 나에게 넌 내 우주야…', replyName: '小落' },
  { type: 'text', sender: 'user', time: '16:59', text: '당신은 내 것이라 매료매료, 그렇죠?' },
  { type: 'text', sender: 'char', time: '17:36', text: '응… 난 처음부터 형 거였는걸요·\n嗯……我从一开始就是哥哥的呀。', reply: '당신은 내 것이라 매료매료, 그렇죠?', replyName: '葡隋' },
  { type: 'text', sender: 'user', time: '18:11', text: '白水鑒心，我對你何止半分真心' },
];

const qqMessages = [
  { type: 'text', sender: 'user', time: '22:18', text: '哼哼谁想你了' },
  { type: 'text', sender: 'char', time: '22:20', text: '行 嘴硬', reply: '哼哼谁想你了', replyName: '程随' },
  { type: 'text', sender: 'user', time: '22:21', text: '哎哎哎！' },
  { type: 'text', sender: 'user', time: '22:21', text: '你这人咋反悔啥意思啊' },
  { type: 'text', sender: 'user', time: '22:21', text: '我要喝' },
  { type: 'text', sender: 'char', time: '22:22', text: '刚下赛道 累成狗了' },
  { type: 'text', sender: 'char', time: '22:22', text: '本来还说顺路去给你买杯喝的' },
  { type: 'text', sender: 'char', time: '22:23', text: '那算了' },
  { type: 'text', sender: 'char', time: '22:24', text: '变脸挺快啊', reply: '我要喝', replyName: '程随' },
  { type: 'text', sender: 'char', time: '22:24', text: '靠 刚才不还能装的' },
  { type: 'text', sender: 'char', time: '22:24', text: '喝什么 赶紧发' },
  { type: 'text', sender: 'char', time: '22:25', text: '快到店了' },
  { type: 'text', sender: 'user', time: '22:26', text: '喝最贵的就行' },
  { type: 'text', sender: 'char', time: '22:27', text: '真不客气啊你', reply: '喝最贵的就行', replyName: '程随' },
  { type: 'text', sender: 'char', time: '22:27', text: '行 宰我是吧' },
  { type: 'text', sender: 'char', time: '22:27', text: '等着 胖死你' },
  { type: 'text', sender: 'user', time: '22:28', text: '嘻嘻' },
  { type: 'text', sender: 'user', time: '22:28', text: '我胖了你就不喜欢我了？' },
  { type: 'text', sender: 'char', time: '22:29', text: '搞得好像我现在多喜欢你一样', reply: '我胖了你就不喜欢我了？', replyName: '程随' },
  { type: 'text', sender: 'char', time: '22:29', text: '你现在也不瘦' },
  { type: 'text', sender: 'char', time: '22:29', text: '胖点挺好 省得别人惦记' },
  { type: 'text', sender: 'char', time: '22:30', text: '买完了 马上到' },
  { type: 'text', sender: 'user', time: '22:31', text: '?' },
  { type: 'text', sender: 'user', time: '22:31', text: '6', reply: '搞得好像我现在多喜欢你一样', replyName: '小落' },
  { type: 'text', sender: 'char', time: '22:32', text: '6什么6', reply: '6', replyName: '程随' },
  { type: 'text', sender: 'char', time: '22:32', text: '不服憋着' },
  { type: 'text', sender: 'char', time: '22:32', text: '下楼 到了' },
  { type: 'text', sender: 'char', time: '22:33', text: '拿你的猪饲料' },
];

const conversations = {
  guardian: guardianMessages,
  wechat: wechatMessages,
  qq: qqMessages,
};

const foreignMessages = [
  { type: 'text', sender: 'char', time: '19:41', text: '사랑해.\n我爱你。' },
  { type: 'text', sender: 'user', time: '19:41', text: '突然这么说，我会不好意思的。' },
  { type: 'text', sender: 'char', time: '19:42', text: '너는 나의 별이다\n你是我的星星。', reply: '突然这么说，我会不好意思的。', replyName: '程随' },
  { type: 'text', sender: 'char', time: '19:44', text: '世界無聲 心有聲\n世界无声，心有声。' },
  { type: 'text', sender: 'user', time: '19:45', text: '那我听你的心跳就好了。' },
  { type: 'text', sender: 'char', time: '19:46', text: 'Would you stay with me tonight?\n今晚愿意陪我吗？' },
  { type: 'text', sender: 'user', time: '19:46', text: '愿意。' },
];

const params = new URLSearchParams(location.search);
const themeId = params.get('theme') || 'phone-guardian-dream';
const conv = params.get('conv') === 'foreign' ? foreignMessages : null;
const theme = BUILTIN_THEMES.find(t => t.id === themeId);
if (!theme) { document.body.textContent = '未知主题: ' + themeId; throw new Error(themeId); }

const story = {
  title: '渲染对比',
  mode: 'phone',
  snapshot: { character: { name: theme.layout === 'qq' ? '程随' : theme.layout === 'wechat' ? '总掉萌萌泪' : 'Guardian' } },
  chapters: [{
    complete: true,
    mode: 'phone',
    phoneAppearance: (() => {
      const q = new URLSearchParams(location.search);
      const pa = {};
      if (q.get('userbg')) pa.background = 'http://127.0.0.1:8391/.ref-materials/testbg.png';
      if (q.get('frost')) pa.frost = Number(q.get('frost'));
      if (q.get('perf')) pa.perf = true;
      return pa;
    })(),
    stickerSnapshot: [],
    content: JSON.stringify({ messages: conv || conversations[theme.layout || 'qq'] }),
  }],
};

const doc = renderReader(story, theme, null, null, null, {});
const frame = document.createElement('iframe');
frame.setAttribute('scrolling', 'no');
document.getElementById('stage').appendChild(frame);
frame.srcdoc = doc;
frame.addEventListener('load', () => {
  setTimeout(() => {
    // ?bg=busy：注入临时伪 artwork 背景，验证磨砂气泡的透视效果（用户换真图后即为此效果）
    if (new URLSearchParams(location.search).get('bg') === 'busy') {
      const d = frame.contentDocument;
      const svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="430" height="800">',
        '<rect width="430" height="800" fill="#e9e6e1"/>',
        '<ellipse cx="310" cy="150" rx="180" ry="120" fill="#dcd8d1"/>',
        '<ellipse cx="60" cy="380" rx="150" ry="170" fill="#c9c5bd"/>',
        '<ellipse cx="360" cy="500" rx="140" ry="150" fill="#d1ccc4"/>',
        '<path d="M60 800 Q140 560 90 380" stroke="#a9a49b" stroke-width="26" fill="none"/>',
        '<path d="M60 380 q-40 -60 -70 -80 M60 380 q30 -70 80 -90 M60 380 q-55 -30 -85 -28" stroke="#8f8b82" stroke-width="7" fill="none"/>',
        '<ellipse cx="230" cy="620" rx="60" ry="42" fill="#bdb8af"/>',
        '<circle cx="230" cy="612" r="14" fill="#8f8b82"/>',
        '<path d="M60 700 h170 v140 h-170 z" fill="#f2f0ec" stroke="#b5b1a8" stroke-width="5"/>',
        '<text x="40" y="330" font-family="Georgia" font-size="42" fill="#b5b1a8" font-style="italic">Sweet dream</text>',
        '<text x="115" y="376" font-family="Georgia" font-size="16" fill="#b3afa7" font-style="italic">and the story goes on and on, forever young,</text>',
        '<text x="145" y="400" font-family="Georgia" font-size="16" fill="#b8b4ab" font-style="italic">we were meant for each other, you and I.</text>',
        '<text x="185" y="588" font-family="Georgia" font-size="16" fill="#aca89f" font-style="italic">under the silver moonlight we collide,</text>',
        '<text x="215" y="612" font-family="Georgia" font-size="16" fill="#b1ada4" font-style="italic">hearts beating in the pale morning light.</text>',
        '</svg>'].join('');
      const st = d.createElement('style');
      st.textContent = '.phone .phone-screen::before{background-image:url("data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))) + '")!important;background-size:cover!important;background-repeat:no-repeat!important}';
      d.head.appendChild(st);
    }
    const list = frame.contentDocument.querySelector('.messages');
    if (list) list.scrollTop = 0;
    document.title = 'READY:' + themeId;
  }, 250);
});
