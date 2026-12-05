import { parsePhoneReport } from '../src/phone-format.js';
const NL = String.fromCharCode(92) + 'n';
const row = '[char|16:52|「小落盯着屏幕。」' + NL + '어? 나에게 넌 내 우주야…]';
const cases = [
  ['私聊在前 + 多行行', '[私聊]\n' + row],
  ['私聊在前 + 单行',   '[私聊]\n[char|16:52|你好]'],
  ['多行行 + 私聊在后', row + '\n[私聊]'],
];
for (const [label, src] of cases) {
  const r = parsePhoneReport(src, {});
  console.log(label, '->', r.messages.length, r.warnings[0] || '');
}
