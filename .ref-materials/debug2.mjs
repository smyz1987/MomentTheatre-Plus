import { parsePhoneReport } from '../src/phone-format.js';
const NL = String.fromCharCode(92) + 'n';
const cases = [
  '[char|16:52|你好]',
  '[char|16:52|「小落盯着屏幕。」]',
  '[char|16:52|어? 나에게]',
  '[char|16:52|' + NL + '어? 나에게]',
  '[char|16:52|「小落盯着屏幕。」' + NL + '어? 나에게]',
  '[私聊]\n[char|16:52|你好]',
];
for (const src of cases) {
  try {
    const r = parsePhoneReport(src, {});
    console.log(JSON.stringify(src.slice(0, 40)), '->', r.messages.length, r.warnings[0] || '');
  } catch (e) { console.log(JSON.stringify(src.slice(0, 40)), '-> THROW:', e.message); }
}
