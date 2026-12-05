const fs = require('fs');
let r = fs.readFileSync('src/reader.js', 'utf8');
const BS = String.fromCharCode(92);
// 1) 修复 escAttr（当前文件里是 /["\<>]/g 和 '\'' + 拼接，直接按行号上下文替换）
const badLine = r.split('\n').findIndex(l => l.startsWith('  const escAttr = url => url.replace('));
if (badLine < 0) { console.error('escAttr line missing'); process.exit(1); }
const goodLine = '  const escAttr = url => url.replace(/[' + BS + '"' + BS + BS + '<>' + ']/g, c => ' + "'" + BS + BS + "' + c.charCodeAt(0).toString(16) + ' ');";
r = r.split('\n').map((l, i) => i === badLine ? goodLine : l).join('\n');
// 2) phoneHtml 签名加 options = {}（按行首匹配）
const sigLine = r.split('\n').findIndex(l => l.startsWith('function phoneHtml(messages, characterName, appearance, chapterNumber,'));
if (sigLine < 0) { console.error('signature line missing'); process.exit(1); }
r = r.split('\n').map((l, i) => i === sigLine ? l.replace("charHandle = '') {", "charHandle = '', options = {}) {") : l).join('\n');
// 3) tavern 来源改用参数 options
r = r.replace('const tavern = options?.tavernAvatars || {};', 'const tavern = options.tavernAvatars || {};');
fs.writeFileSync('src/reader.js', r);
console.log('fixed:', r.includes(BS + BS + '<>') && r.includes(', options = {}) {'));
