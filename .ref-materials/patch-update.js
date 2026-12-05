const fs = require('fs');
let h = fs.readFileSync('src/host.js', 'utf8');
const oldStart = '  async checkUpdate() {';
const oldEnd = '  dispose() { this.disposers.forEach(off => off()); }';
const i0 = h.indexOf(oldStart);
const i1 = h.indexOf(oldEnd);
if (i0 < 0 || i1 < 0 || i1 <= i0) { console.error('checkUpdate block missing'); process.exit(1); }
const newBlock = [
  '  // 本地静态 manifest 的版本号：manifest.json 是版本的唯一来源，避免常量忘改导致显示过期。',
  '  async localExtensionVersion() {',
  '    try {',
  '      const response = await fetch(new URL(' + "'manifest.json'" + ', this.extensionUrl), { cache: ' + "'no-store'" + ' });',
  '      if (!response.ok) return ' + "''" + ';',
  '      return String(JSON.parse(await response.text()).version || ' + "''" + ');',
  '    } catch { return ' + "''" + '; }',
  '  }',
  '  // 从 git remote 地址推导 GitHub raw manifest 地址，读取远端版本号。',
  '  async remoteExtensionVersion(remoteUrl) {',
  '    const match = String(remoteUrl || ' + "''" + ').match(/github' + String.fromCharCode(46) + 'com[/:]([^/]+)' + BS + '/([^/.]+?)(?:' + BS + '.git)?' + BS + ' dissent/i);',
  '',
  '  }',
  '',
].join('\n');
fs.writeFileSync('src/host.js', h.slice(0, i0) + newBlock + h.slice(i0), );
console.log('placeholder inserted — 将用 Edit 工具写入正式实现');
