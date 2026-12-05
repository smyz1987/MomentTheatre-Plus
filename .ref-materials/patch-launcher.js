const fs = require('fs');
let s = fs.readFileSync('src/app.js', 'utf8');
// 1) setLauncherEnabled：未就绪分支也立即生效并写缓存
const old1 = "  function setLauncherEnabled(value) { if (!ready) { nativePanel?.sync(!launcher.hidden, true); return; } state.settings.launcherEnabled = value; launcher.hidden = !value; nativePanel?.sync(value); scheduleSave(); }";
if (!s.includes(old1)) { console.error('setLauncherEnabled missing'); process.exit(1); }
s = s.replace(old1, "  function setLauncherEnabled(value) { try { localStorage.setItem('shunxi-launcher-enabled', value === false ? '0' : '1'); } catch { } if (!ready) { launcher.hidden = value === false; nativePanel?.sync(!launcher.hidden, true); return; } state.settings.launcherEnabled = value; launcher.hidden = !value; nativePanel?.sync(value); scheduleSave(); }");
// 2) ready 应用后写缓存
const old2 = "        launcher.hidden = state.settings.launcherEnabled === false;\n        nativePanel?.sync(!launcher.hidden);";
if (!s.includes(old2)) { console.error('ready block missing'); process.exit(1); }
s = s.replace(old2, "        launcher.hidden = state.settings.launcherEnabled === false;\n        try { localStorage.setItem('shunxi-launcher-enabled', state.settings.launcherEnabled === false ? '0' : '1'); } catch { }\n        nativePanel?.sync(!launcher.hidden);");
// 3) 恢复备份路径写缓存（该行还同时设置主题）
const old3 = "root.dataset.theme = launcher.dataset.theme = state.settings.theme; launcher.hidden = !state.settings.launcherEnabled; nativePanel?.sync(state.settings.launcherEnabled); render(); notify('备份已恢复并确认保存。');";
if (!s.includes(old3)) { console.error('restore line missing'); process.exit(1); }
s = s.replace(old3, "root.dataset.theme = launcher.dataset.theme = state.settings.theme; launcher.hidden = !state.settings.launcherEnabled;\n        try { localStorage.setItem('shunxi-launcher-enabled', state.settings.launcherEnabled === false ? '0' : '1'); } catch { }\n        nativePanel?.sync(state.settings.launcherEnabled); render(); notify('备份已恢复并确认保存。');");
// 4) 失败路径：悬浮球强制可见（面板必须可达）
const old4 = "        ready = false; state = null; editing = false; editText = ''; storyId = null; chapterIndex = 0; panes.clear();\n        nativePanel?.sync(!launcher.hidden, true);";
if (!s.includes(old4)) { console.error('failure anchor missing'); process.exit(1); }
s = s.replace(old4, "        ready = false; state = null; editing = false; editText = ''; storyId = null; chapterIndex = 0; panes.clear();\n        launcher.hidden = false; try { localStorage.setItem('shunxi-launcher-enabled', '1'); } catch { }\n        nativePanel?.sync(!launcher.hidden, true);");
fs.writeFileSync('src/app.js', s);
console.log('launcher cache wired into all four paths');
