const fs = require('fs');
let r = fs.readFileSync('src/reader.js', 'utf8');
const BS = String.fromCharCode(92);
const anchor = '  const skinOverrides = ';
if (!r.includes(anchor)) { console.error('anchor missing'); process.exit(1); }
if (r.includes('if (look.background)')) { console.log('already present'); process.exit(0); }
const insert = [
  '  // 用户自选背景：Guardian 系覆盖装饰层（并隐藏默认水印装饰），其余皮肤覆盖屏幕背景。',
  '  if (look.background) {',
  '    const bg = look.background.replace(/[' + BS + '"' + BS + BS + '<>' + BS + ']/g, c => ' + BS + BS + ' + c.charCodeAt(0).toString(16) + ' + BS + ' ' + ');',
  '    if (skin === ' + BS + "'guardian'" + ') {',
  '      skinBgRules.push(`.phone .phone-screen::before{background-image:url("' + BS + '${bg}"' + BS + ')!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important}`);',
  '      skinBgRules.push(`.phone .phone-screen::after{display:none!important}`);',
  '    } else {',
  '      skinBgRules.push(`.phone .phone-screen{background-image:url("' + BS + '${bg}"' + BS + ')!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important}`);',
  '    }',
  '  }',
  '',
].join('\n');
r = r.replace(anchor, insert + anchor);
fs.writeFileSync('src/reader.js', r);
console.log('background block restored');
