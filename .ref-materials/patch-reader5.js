const fs = require('fs');
let r = fs.readFileSync('src/reader.js', 'utf8');
const old = 'skinBgRules.push(`.phone .phone-screen{background-image:url("${bg}")!important;background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important}`);';
if (!r.includes(old)) { console.error('screen rule missing'); process.exit(1); }
r = r.replace(old, old + '\n      skinBgRules.push(`.phone .messages{background:transparent!important}`);');
fs.writeFileSync('src/reader.js', r);
console.log('messages transparent rule added');
