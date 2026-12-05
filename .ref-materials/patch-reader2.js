const fs = require('fs');
let r = fs.readFileSync('src/reader.js', 'utf8');
const BS = String.fromCharCode(92);
// 1) 混合章节调用点：合并外观 + 透传 options
const old1 = "phoneHtml(rows, names.character || '角色', chapter.phoneAppearance, n, layout, options.charHandle || '')";
if (!r.includes(old1)) { console.error('mixed call missing'); process.exit(1); }
r = r.replace(old1, "phoneHtml(rows, names.character || '角色', mergePhoneAppearance(options?.phoneAppearance, chapter.phoneAppearance), n, layout, options.charHandle || '', options)");
// 2) 手机章节调用点：同上
const old2 = "phoneHtml(rows, story.snapshot?.character?.name || '角色', chapter.phoneAppearance, n, phoneLayout, options.charHandle || '')";
if (!r.includes(old2)) { console.error('phone call missing'); process.exit(1); }
r = r.replace(old2, "phoneHtml(rows, story.snapshot?.character?.name || '角色', mergePhoneAppearance(options?.phoneAppearance, chapter.phoneAppearance), n, phoneLayout, options.charHandle || '', options)");
// 3) CSP 加 'self'：酒馆头像走相对路径 /thumbnail
const cspOld = "img-src https: http: data:";
if (!r.includes(cspOld)) { console.error('csp missing'); process.exit(1); }
r = r.replace(cspOld, "img-src 'self' https: http: data:");
fs.writeFileSync('src/reader.js', r);
console.log('call sites + csp patched:', r.includes('mergePhoneAppearance(options?.phoneAppearance'), r.includes("img-src 'self'"));
