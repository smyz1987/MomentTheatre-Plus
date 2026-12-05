const fs = require('fs');
const t = JSON.parse(fs.readFileSync('D:/yiyou/酒馆/晨计(1).json', 'utf8'));
const css = t.custom_css;
// 与 tavern-look.js collectCustomProps 相同的正则
const rule = /--([A-Za-z0-9_-]+)\s*:\s*((?:url\(\s*[^)]*\)|\\.|[^;{}<>\\])+)/gi;
let match, names = [];
while ((match = rule.exec(css))) names.push(match[1]);
console.log('采集到的变量数:', names.length);
console.log('含 ml-display-font:', names.includes('ml-display-font'));
console.log('前 12 个:', names.slice(0, 12).join(', '));
// 晨计里所有 --xxx 定义行
const lines = css.split('\n');
const defs = lines.filter(l => l.trim().startsWith('--'));
console.log('主题里顶层 --xxx 定义行数:', defs.length);
defs.slice(0, 8).forEach(l => console.log('  ', JSON.stringify(l.trim().slice(0, 100))));
