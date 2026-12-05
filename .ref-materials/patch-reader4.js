const fs = require('fs');
let r = fs.readFileSync('src/reader.js', 'utf8');
const BS = String.fromCharCode(92);
const DQ = String.fromCharCode(34);
// 1) 正则字符类：/[\"\\<>\]/g（全转义，永不闭合）→ /["\\<>]/g
const s1 = 'replace(/[' + BS + DQ + BS + BS + '<>' + BS + ']/g';
const r1 = 'replace(/[' + DQ + BS + BS + '<>' + ']/g';
// 2) 替换串：c => \\ + … → c => '\\' + …
const s2 = 'c => ' + BS + BS + ' + c.charCodeAt(0).toString(16) + ' + BS + ' );';
const r2 = "c => '" + BS + BS + "' + c.charCodeAt(0).toString(16) + ' ');";
// 3) 模板插值：\${bg}"\) → ${bg}")
const s3 = 'if (skin === ' + BS + "'guardian') {";
const r3 = "if (skin === 'guardian') {";
const s4 = 'url("' + BS + '${bg}"' + BS + ')!important';
const r4 = 'url("' + '${bg}' + '")!important';
let count = 0;
for (const [search, repl] of [[s1, r1], [s2, r2], [s3, r3], [s4, r4]]) {
  while (r.includes(search)) { r = r.replace(search, repl); count++; }
}
fs.writeFileSync('src/reader.js', r);
console.log('escape fixes applied:', count);
