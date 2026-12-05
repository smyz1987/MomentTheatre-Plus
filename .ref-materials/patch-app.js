const fs = require('fs');
let s = fs.readFileSync('src/app.js', 'utf8');
let n = 0;
const rep = (a, b) => { if (!s.includes(a)) { console.error('MISS:', a.slice(0, 70)); process.exit(1); } s = s.split(a).join(b); n++; };

// 1) 渲染选项助手：设置外观 + 酒馆头像地址（按快照角色名匹配，匹配不到用当前角色）
rep("  function makeReader(story, index = null, previewThemeId = null, { instant = false } = {}) {",
`  // 小手机渲染的公共外观选项：设置里的头像/背景/磨砂 + 酒馆头像直链（按快照角色名匹配）。
  function phoneRenderOptions(story) {
    return { phoneAppearance: phoneAppearance(state.settings.phoneAppearance), tavernAvatars: host.tavernAvatarUrls(story?.snapshot?.character?.name) };
  }
  function makeReader(story, index = null, previewThemeId = null, { instant = false } = {}) {`);

// 2) 主阅读渲染 + 预览渲染带上公共选项
rep("    }, { emptyNotice: false, onEmpty: (issue, number) => issues.push({ ...issue, chapter: number }), followFont: state.settings.followFont !== false, cardScripts: state.settings.cardScripts === true, readScale: state.settings.readScale, phoneTheme: resolveTheme(state, 'phone', state.settings.phoneTheme) });",
"    }, { emptyNotice: false, onEmpty: (issue, number) => issues.push({ ...issue, chapter: number }), followFont: state.settings.followFont !== false, cardScripts: state.settings.cardScripts === true, readScale: state.settings.readScale, phoneTheme: resolveTheme(state, 'phone', state.settings.phoneTheme), ...phoneRenderOptions(story) });");

// 3) 导出/归档调用点透传
rep("        const file = format === 'txt' ? await storyTextFile(state, snapshot) : storyHtmlFile(state, snapshot);",
"        const file = format === 'txt' ? await storyTextFile(state, snapshot, undefined, phoneRenderOptions(snapshot)) : storyHtmlFile(state, snapshot, phoneRenderOptions(snapshot));");
rep("download(makeZip(categoryFiles(state, [...selected])),",
"download(makeZip(categoryFiles(state, [...selected], story => phoneRenderOptions(story))),");

// 4) 弹窗：酒馆头像开关 + 背景本地上传与预览
rep("    const bgField = el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, '小手机背景'),",
`    const tavernBtn = button('酒馆头像：开', () => {
      values.useTavernAvatar = values.useTavernAvatar === false;
      tavernBtn.textContent = values.useTavernAvatar === false ? '酒馆头像：关' : '酒馆头像：开';
    }, { class: 'text-button', 'aria-label': '使用酒馆头像' });
    const bgImg = el('img', { alt: '小手机背景预览', referrerpolicy: 'no-referrer', src: values.background, style: 'width:100%;max-height:120px;object-fit:cover;border-radius:8px;display:' + (values.background ? 'block' : 'none') });
    const bgPaint = value => { bgImg.src = backgroundUrl(value) || ''; bgImg.style.display = backgroundUrl(value) ? 'block' : 'none'; };
    const bgUpload = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true, onChange: async e => {
      const file = e.target.files?.[0]; if (!file) return;
      loading++; error.hidden = true;
      try {
        const url = await backgroundFile(file);
        values.background = url; bgLink.value = ''; bgLink.placeholder = '已选择本地图片，也可改填图片直链'; bgPaint(url);
      } catch (err) { error.hidden = false; error.textContent = err.message; }
      finally { loading--; bgUpload.value = ''; }
    } });
    const bgField = el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, '小手机背景'), bgImg,`);

// 5) 背景字段补上传按钮与恢复默认联动预览
rep("      el('div', { class: 'actions' }, button('恢复默认', () => { values.background = ''; bgLink.value = ''; bgLink.placeholder = 'https://…（竖屏图效果最佳）'; })));",
"      el('div', { class: 'actions' }, button('本地上传', () => bgUpload.click(), { 'aria-label': '本地上传小手机背景' }), button('恢复默认', () => { values.background = ''; bgLink.value = ''; bgLink.placeholder = 'https://…（竖屏图效果最佳）'; bgPaint(''); })), bgUpload);");

// 6) 弹窗顶部插入酒馆头像开关
rep("    pop = popup('修改头像与背景', el('div', {}, el('div', { class: 'avatar-fields' }, fields, bgField),",
"    pop = popup('修改头像与背景', el('div', {}, el('div', { class: 'avatar-fields' }, fields, bgField), el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, '头像来源'), tavernBtn),");

// 7) 保存带上 useTavernAvatar
rep("background: values.background, frost: values.frost || '', perf: values.perf === true });",
"background: values.background, frost: values.frost || '', perf: values.perf === true, useTavernAvatar: values.useTavernAvatar !== false });");

// 8) 导入 backgroundUrl / backgroundFile
rep("import { phoneAppearance, avatarUrl, avatarFile, checkAvatarImage } from './phone-appearance.js';",
"import { phoneAppearance, avatarUrl, backgroundUrl, avatarFile, backgroundFile, checkAvatarImage } from './phone-appearance.js';");

fs.writeFileSync('src/app.js', s);
console.log('app.js patched, replacements:', n);
