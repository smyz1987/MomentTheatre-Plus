const fs = require('fs');
let r = fs.readFileSync('src/reader.js', 'utf8');
const BS = String.fromCharCode(92);
const DQ = String.fromCharCode(34);
const old = "    const quoteWechat = skin === 'wechat' && m.reply ? ";
if (!r.includes(old)) { console.error('anchor missing'); process.exit(1); }
// 经典皮肤（无 skin）也渲染一条朴素「名字：内容」灰字引用，避免引用信息丢失。
const insert = [
  '    // 经典皮肤（无皮肤）的引用行：朴素「名字：内容」灰字。',
  '    const quoteClassic = !skin && m.reply ? ' + BS + '`<span class=' + DQ + 'quote-line' + DQ + '>' + BS + '${escapeHtml(m.replyName || (m.sender === ' + BS + "'user'" + BS + ' ? characterName : ' + DQ + '你' + DQ + '))}：' + BS + '${replyText}</span>`' + BS + ' : ' + BS + "''" + BS + ';',
  '    const quoteWechat = skin === ' + BS + "'wechat'" + BS + ' && m.reply ? ',
].join('\n');
r = r.replace(old, insert);
r = r.replace('const quoteBelow = quoteWechat || quoteQq;', 'const quoteBelow = quoteClassic || quoteWechat || quoteQq;');
fs.writeFileSync('src/reader.js', r);
console.log('classic quote added:', r.includes('quoteClassic'));
