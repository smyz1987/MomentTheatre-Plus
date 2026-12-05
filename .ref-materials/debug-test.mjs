import { parsePhoneReport } from '../src/phone-format.js';
// 第二行的文本字段里是字面 "\n" 转义（与 AI 真实输出一致）
const src = '[私聊]\n[char|16:52|「小落盯着屏幕。」\n어? 나에게 넌 내 우주야…]';
const r = parsePhoneReport(src, {});
console.log('messages:', r.messages.length);
if (r.messages[0]) {
  console.log('text 含真实换行:', r.messages[0].text.includes('\n'), '| text:', JSON.stringify(r.messages[0].text));
}
