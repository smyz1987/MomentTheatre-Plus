const fs = require('fs');
const BS = String.fromCharCode(92);
let r = fs.readFileSync('src/reader.js', 'utf8');
// 1) 补回 frost/perf 变量注入块（此前被误删）
if (!r.includes('--skin-frost:')) {
  const anchor = '  // 用户自选背景：Guardian 系覆盖装饰层（并隐藏默认水印装饰），其余皮肤覆盖屏幕背景。';
  if (!r.includes(anchor)) { console.error('bg anchor missing'); process.exit(1); }
  const insert = [
    '  // 梦境白磨砂浓度滑杆与低性能模式：通过 CSS 变量传给主题。',
    '  if (skin === ' + BS + "'guardian'" + ') {',
    '    const vars = [];',
    '    if (look.frost) vars.push(' + BS + '`--skin-frost:\\${look.frost}`' + BS + ');',
    '    if (look.perf) vars.push(' + BS + "'--skin-filter:none'" + BS + ');',
    '    if (vars.length) skinBgRules.push(' + BS + '`.phone{${vars.join(";")}}`' + BS + ');',
    '  }',
    anchor,
  ].join('\n');
  r = r.replace(anchor, insert);
  fs.writeFileSync('src/reader.js', r);
  console.log('vars block restored:', r.includes('--skin-frost:'));
} else console.log('vars block already present');
// 2) PHONE_CSS 的文字规则跟随全局字体
let c = fs.readFileSync('src/phone-style.js', 'utf8');
const FV = "var(--reader-font, system-ui)";
const swaps = [
  ['font:11px/1.5 system-ui', 'font:11px/1.5 ' + FV],
  ['font:12px/1.6 system-ui,sans-serif', 'font:12px/1.6 ' + FV + ',sans-serif'],
  ['font:10px/1.5 system-ui,sans-serif', 'font:10px/1.5 ' + FV + ',sans-serif'],
  ['font:600 11px/1.5 system-ui', 'font:600 11px/1.5 ' + FV],
];
let n = 0;
for (const [a, b] of swaps) { while (c.includes(a)) { c = c.replace(a, b); n++; } }
fs.writeFileSync('src/phone-style.js', c);
console.log('phone-style font var swaps:', n);
