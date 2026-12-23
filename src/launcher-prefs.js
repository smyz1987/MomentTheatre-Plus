// 悬浮球的开关与位置是「这台浏览器 + 这个账号」的设备状态，不是作品资料。
// 它跟着备份走就会串设备：手机上拖到左下角，恢复到电脑后小球被搬到屏幕外的坐标。
// 存档坏掉也不能挡启动，所以解析失败一律当作「本机没记过」。
export const launcherPrefsKey = scope => 'shunxi:' + String(scope || 'default') + ':launcher-v1';

const coordinate = value => Number.isFinite(value) ? Math.round(value) : null;

export function readLauncherPrefs(scope, storage) {
  let saved;
  try { saved = JSON.parse(storage?.getItem(launcherPrefsKey(scope)) ?? 'null'); } catch { return null; }
  if (typeof saved?.enabled !== 'boolean') return null;
  const x = coordinate(saved.x), y = coordinate(saved.y);
  return { enabled: saved.enabled, position: x !== null && y !== null ? { x, y } : null };
}

export function saveLauncherPrefs(scope, storage, { launcherEnabled, launcher } = {}) {
  const x = coordinate(launcher?.x), y = coordinate(launcher?.y);
  const value = { enabled: launcherEnabled !== false, ...(x !== null && y !== null ? { x, y } : {}) };
  try { storage.setItem(launcherPrefsKey(scope), JSON.stringify(value)); return true; } catch { return false; }
}
