const fs = require('fs');
const BS = String.fromCharCode(92);
let r = fs.readFileSync('src/reader.js', 'utf8');
const lines = r.split('\n');
const fixes = [
  // 修复 vars 注入块里的转义损坏（\`、\${、\'、\);）
  [l => l.trim() === "if (skin === " + BS + "'guardian') {", "  if (skin === 'guardian') {"],
  [l => l.includes('vars.push(' + BS + '`--skin-frost:'), "    if (look.frost) vars.push(`--skin-frost:${look.frost}`);"],
  [l => l.includes("vars.push(" + BS + "'--skin-filter:none'"), "    if (look.perf) vars.push('--skin-filter:none');"],
  [l => l.includes('skinBgRules.push(' + BS + '`.phone{'), "    if (vars.length) skinBgRules.push(`.phone{${vars.join(';')}}`);"],
];
let n = 0;
for (let i = 0; i < lines.length; i++) {
  for (const [test, fix] of fixes) {
    if (test(lines[i])) { lines[i] = fix; n++; break; }
  }
}
fs.writeFileSync('src/reader.js', lines.join('\n'));
console.log('vars block lines fixed:', n);
