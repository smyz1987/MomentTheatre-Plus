import { readStickerFiles, localStickerUrl } from './sticker-files.js';
import { readStickerLinks } from './sticker-links.js';
import { tagNames, catalogSettings } from './tag-catalog.js';
import { tagPatch, categoryPatch, deleteCollectionPatch } from './library-collections.js';
import { phoneAppearance, avatarUrl, backgroundUrl, avatarFile, backgroundFile, checkAvatarImage } from './phone-appearance.js';
import { libraryBackup, restoreLibraryBackup } from './library-backup.js';
import { limitDraftStories } from './draft-retention.js';
import { readerFullscreen, readingIcon } from './reader-fullscreen.js';
import { USER_AVATAR, CHAR_AVATAR } from './avatar-data.js';
import { installLauncherStyle } from './launcher.js';
import { completionSound } from './completion-sound.js';
import { filterScripts, newScriptDraft, saveScriptDraft, scriptModeLabel, scriptToPrompt, parseTags, parseScriptImport, prepareScriptImport } from './scripts.js';
import { migrateStickerCatalogue } from './default-stickers.js';
import { htmlFilterRules } from './html-filters.js';
import { probeConnection } from './connection-test.js';
import { createPeek, forensicsMessages, FORENSICS_MAX_TOKENS, analyzeForensics, verdictText } from './model-forensics.js';
import { readLauncherPrefs, saveLauncherPrefs } from './launcher-prefs.js';
import { LibrarySync, sharedState, applyShared, equalSync } from './library-sync.js';
import { AutoSync } from './auto-sync.js';
import { readerToken } from './regex-card.js';
import { syncCharacterBooks } from './character-sources.js';
import { ReaderAssets } from './reader-assets.js';
import { defaultRegexSelection, selectedRegexRules, transformProse } from './preset-regex.js';
import { duanpingPromptFor, duanpingSplitAuxiliary, duanpingParsePayload, duanpingMergeRecords, duanpingKeepOwn, normalizeDuanpingPrefs, normalizeDuanpingStored } from './duanping.js';
import { parsePhoneReport, serializePhone, safeStickerUrl, editablePhoneText, savePhoneEdit, phoneSourceBlock, captureStickerSnapshot } from './phone-format.js';
import { PROSE_PREVIEW_TITLE, PROSE_PREVIEW_CONTENT } from './theme-preview.js';
import { VERSION, modeLabel, clone, id, newStory, singleChapterStory, forkStory, branchesOf, nextBranchTitle, appendChapter, invalidateSummaries, filterStories, normalizeState } from './model.js';
import { THINKING_OPTIONS, normalizeThinkingMode } from './thinking.js';
import { LibraryStore } from './storage.js';
import { LibraryLocation } from './library-location.js';
import { BUILTIN_THEMES, validateTheme, resolveTheme, captureReadingTheme, resolveChapterTheme, removeImportedTheme, themeChoices, isTavernThemeId, tavernThemeId, TAVERN_THEME_IDS, tavernReadingTheme } from './themes.js';
import { convertTavernTheme, isTavernThemeJson, tavernFontFamily, tavernChatBackground, primeTavernDecor } from './tavern-look.js';
import { storyPlainText, storySourceText } from './story-copy.js';
import { stripMixedForHistory, mixedStats } from './mixed-format.js';
import { startTour } from './tour.js';
import { renderReader } from './reader.js';
import { proseDiagnosticText, originalProse } from './prose-diagnostics.js';
import { cleanHtml, htmlIssue, htmlDocument, HTML_SANDBOX } from './html-work.js';
import { PHONE_EXAMPLES } from './phone-examples.js';
import { phoneIcon } from './phone-assets.js';
import { generateChapter, contentLength } from './generation.js';
import { splitSummaryReply } from './summary-protocol.js';
import { errorRecord } from './errors.js';
import { categoryFiles, makeZip, download } from './archive.js';
import { canExportText, storyHtmlFile, storyTextFile } from './story-export.js';

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false && !key.startsWith('aria-')) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'class') node.className = value;
    else if (key === 'value' || key === 'checked' || key === 'disabled') node[key] = value;
    else node.setAttribute(key, value === true && !key.startsWith('aria-') ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) if (child != null && child !== false) node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  return node;
}
// The button that started the current click is remembered so a slow action can
// show progress on it; icon-only buttons are never rewritten.
let clickTarget = null;
const button = (label, action, attrs = {}) => el('button', { type: 'button', onClick: event => { clickTarget = event.currentTarget; try { action(event); } finally { clickTarget = null; } }, ...attrs }, label);
const label = (title, control, hint) => {
  control.setAttribute('aria-label', title);
  return el('label', { class: 'field' }, el('span', { class: 'field-label' }, title), control, hint ? el('small', {}, hint) : null);
};
function chevron(kind = 'down') {
  const node = el('span', { class: 'chevron', 'aria-hidden': true });
  node.innerHTML = phoneIcon(kind); return node;
}
function sourceRow(title, control) { return el('div', { class: 'source-row' }, el('span', { class: 'source-label' }, title), control); }
function choiceRow(input, text, trailing = null) {
  const activate = () => { input.focus({ preventScroll: true }); input.click(); };
  // Explicit forwarding works throughout a shadow root, including padded label space.
  // Cancel the label's default forwarding so a checkbox only toggles once.
  const choice = el('label', { class: 'source-option-choice', onPointerdown: e => {
    if (e.target !== input) e.preventDefault();
  }, onClick: e => {
    if (e.target === input) return;
    e.preventDefault(); activate();
  } }, input, el('span', {}, text));
  const row = el('div', { class: 'source-option', onClick: e => { if (e.target === row) activate(); } }, choice, trailing);
  return row;
}
function mobius() {
  const wrapper = el('span', { class: 'mark', 'aria-hidden': 'true' });
  // Authored vector icon; a single twisted ribbon, no external font/icon dependency.
  const ribbon = 'M13 5C3 5-2 16 3 25c5 9 15 7 25-2l9-8c5-4 10-3 12 1 2 4 0 8-4 8-3 0-6-2-9-5l-6 6c6 6 12 8 18 5 9-4 10-17 3-23-8-6-17-2-26 6l-9 8c-4 4-8 4-10 0-2-4 0-8 4-8 3 0 6 2 9 5l6-6C21 7 17 5 13 5Z';
  const track = 'M28 18C20 11 17 8 12 9C1 9 1 27 12 27C19 27 24 21 28 18C34 12 39 7 45 9C55 12 52 27 44 27C38 27 32 22 28 18Z';
  const clipId = `shunxi-ring-${id()}`;
  wrapper.innerHTML = `<svg viewBox="0 0 56 36" fill="none" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${clipId}"><path d="${ribbon}"/></clipPath></defs><path fill="currentColor" d="${ribbon}"/><g clip-path="url(#${clipId})"><path class="mobius-trail" pathLength="100" d="${track}"/><path class="mobius-spark" pathLength="100" d="${track}"/></g></svg>`;
  return wrapper;
}
function windowIcon(kind) {
  const node = el('span', { class: 'window-icon', 'aria-hidden': 'true' });
  const paths = kind === 'night'
    ? '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>'
    : kind === 'minimize'
      ? '<path d="M5 12h14"/>'
      : '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>';
  node.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">${paths}</svg>`;
  return node;
}
export async function mount(host, { preview = false, stylesheet = null } = {}) {
  const previous = document.getElementById('shunxi-plus-root');
  if (previous) return;
  let store = null, state = null, ready = false, loading = null, startupError = null, startupDiagnostic = null;
  let libraryAttempted = false;
  let tavernLibrary = null;
  const libraryLocation = new LibraryLocation(host.scope);
  let catalog = { characters: [], personas: [], books: [], presets: [] };
  let tab = 'generate', storyId = null, chapterIndex = 0, continuationOpen = false;
  let category = 'all', tag = '', query = '', libraryQuery = '', skinPreview = 'prose', task = null, editing = false, editText = '';
  let scriptTag = '', scriptQuery = '';
  const selections = { stories: { active: false, ids: new Set() }, scripts: { active: false, ids: new Set() } };
  const filterExpanded = { 分类: false, 标签: false }, filterLayouts = new Map();
  const filterObserver = new ResizeObserver(entries => {
    for (const entry of entries) filterLayouts.get(entry.target)?.(entry.contentRect.width);
  });
  let sync = null, autoSync = null;
  let saveTimer, noticeTimer, imageCommit = null, unread = false, disposed = false, busyAction = false;
  let backgroundSave = null, saveAgain = false;
  let inputDirty = false, inputVersion = 0, restoringBackup = false;
  let generationError = null, nativePanel = null, wandEntry = null, refreshRegexOptions = () => {}, catalogRequest = 0;
  // 美化页预览在面板关闭时释放（清掉 srcdoc），下次打开再重建，避免预览 iframe 常驻占内存。
  let restorePreviews = null;
  const finishedSound = completionSound();
  const readingWarnings = new Set(), readerTokens = new WeakMap(), readerStories = new WeakMap();
  const onReaderMessage = async event => {
    const data = event.data;
    if (data?.type === 'shunxi-rdpc') {
      const frame = [...shadow.querySelectorAll('iframe.prose-frame')].find(f => f.contentWindow === event.source);
      if (!frame || readerTokens.get(frame) !== data.token) return;
      const reply = ok => { try { frame.contentWindow.postMessage({ type: 'shunxi-rdpc-ack', token: data.token, id: String(data.id || ''), ok: Boolean(ok) }, '*'); } catch { /* 阅读页已关闭 */ } };
      try {
        const bound = readerStories.get(frame);
        if (!bound || bound.storyId !== data.storyId || bound.chapterId !== data.chapterId) throw new Error('阅读页与段评记录已不同步。');
        const story = state.stories.find(s => s.id === data.storyId);
        const chapter = story?.chapters.find(c => c.id === data.chapterId);
        if (!chapter) throw new Error('番外章节已不存在。');
        if (data.action === 'record') {
          const clean = normalizeDuanpingStored({ paragraphs: [data.paragraph] })?.paragraphs?.[0];
          const list = Array.isArray(chapter.rdpc?.paragraphs) ? chapter.rdpc.paragraphs : [];
          const index = list.findIndex(item => item.id === clean?.id);
          if (!clean || index < 0) throw new Error('段评记录已变化。');
          list[index] = clean;
          story.updatedAt = Date.now();
          await persist();
        } else if (data.action === 'prefs') {
          const merged = clone(state.settings.duanpingPrefs || {});
          for (const [key, value] of Object.entries(data.patch && typeof data.patch === 'object' ? data.patch : {})) {
            merged[key] = value && typeof value === 'object' && !Array.isArray(value) && merged[key] && typeof merged[key] === 'object' ? { ...merged[key], ...value } : value;
          }
          state.settings.duanpingPrefs = normalizeDuanpingPrefs(merged);
          scheduleSave();
        } else throw new Error('未知的段评请求。');
        reply(true);
      } catch (error) { report(error, '段评保存'); reply(false); }
      return;
    }
    if (!data || data.type !== 'shunxi-reader-error' || typeof data.error !== 'string') return;
    const frame = [...shadow.querySelectorAll('iframe.prose-frame')].find(frame => frame.contentWindow === event.source);
    if (!frame || !readerTokens.get(frame) || readerTokens.get(frame) !== data.token) return;
    const warning = data.error.slice(0, 1000);
    if (!readingWarnings.has(warning)) { readingWarnings.add(warning); report(new Error(warning), '正文正则'); }
  };
  const readerAssets = new ReaderAssets(), panes = new Map();
  const root = el('div', { id: 'shunxi-plus-root', 'data-theme': 'day' });
  const shadow = root.attachShadow({ mode: 'open' });
  // This small shell must work even when the main stylesheet or library cannot load.
  const startupStyle = el('style', {}, ':host{font:14px/1.7 system-ui;color:#282724}.shell{box-sizing:border-box;position:fixed;inset:0;width:min(960px,96vw);height:min(820px,94dvh);margin:auto;padding:calc(18px + env(safe-area-inset-top,0px)) 20px calc(18px + env(safe-area-inset-bottom,0px));border:0;background:#faf9f6;color:#282724;overflow:auto}.shell::backdrop{background:#0005}.topbar,.window-actions{display:flex;align-items:center;justify-content:space-between;gap:12px}.brand{display:flex;align-items:center;gap:8px}.mark,.window-icon{display:inline-block;width:24px}.workspace{padding-top:24px}.startup-message{white-space:pre-wrap;overflow-wrap:anywhere}.startup-page button{padding:8px 20px}button{cursor:pointer}.tabs:empty{display:none}');
  shadow.append(startupStyle);
  window.addEventListener('message', onReaderMessage);
  const launcher = button('', () => open(), { id: 'shunxi-plus-launcher', class: 'launcher shunxi-floating-ball', slot: 'launcher', 'data-theme': 'day', 'aria-label': '打开瞬息SmYz版', title: '瞬息SmYz版 · 拖动可移动，点击打开' });
  // 资料库异步加载期间（可能十几秒）悬浮球先按缓存的开/关状态隐藏，加载完成后再用真实设置校正，
  // 避免「关闭了悬浮入口却在进入酒馆时闪现十几秒」。
  const LAUNCHER_CACHE_KEY = 'shunxi-launcher-enabled';
  try { if (localStorage.getItem(LAUNCHER_CACHE_KEY) === '0') launcher.hidden = true; } catch { /* 无痕模式等 localStorage 不可用时保持默认 */ }
  launcher.append(mobius(), el('span', { class: 'unread', hidden: true }));
  const dialog = el('dialog', { class: 'shell', 'aria-label': '瞬息SmYz版' });
  const content = el('div', { class: 'workspace' });
  const fullscreen = readerFullscreen(dialog, content);
  const status = el('div', { class: 'status', role: 'status', 'aria-live': 'polite' });
  const protection = el('p', { class:'status library-protection', role:'status', hidden:true });
  const nav = el('nav', { class: 'tabs', 'aria-label': '页面', 'data-tour': 'nav' });
  const themeButton = button(windowIcon('day'), toggleTheme, { disabled: true, class: 'icon-button', 'aria-label': '切换日夜模式' });
  const tourButton = button('?', () => startTourGuide(), { class: 'icon-button tour-help', 'aria-label': '功能介绍', title: '功能介绍' });
  const header = el('header', { class: 'topbar' }, el('div', { class: 'brand' }, mobius(), el('span', {}, '瞬息SmYz版')), nav,
    el('div', { class: 'window-actions' }, tourButton, themeButton, button(windowIcon('minimize'), () => dialog.close(), { class: 'icon-button', 'aria-label': '收起瞬息SmYz版，生成继续' })));
  dialog.append(header);
  dialog.append(status, protection, content);
  // A slotted light-DOM button is discoverable by document selectors/hit testing.
  // Collectors may move this one node; they never move the actual dialog or its styles.
  const removeLauncherStyle = installLauncherStyle(document);
  shadow.append(el('slot', { name: 'launcher' }), dialog); root.append(launcher); document.body.append(root);
  const openDropdowns = new Set();
  function setDropdownOpen(menu, open, force = false) {
    if (!open && menu.sourceSaving) return false;
    // 草稿制面板（世界书/预设/正则）未保存就关闭时先挽留一次，避免勾选静默丢失。
    // force：程序性拆场（切页重渲染、Tab 移焦、弹层销毁），挽留无处安放，维持原静默行为。
    if (!open && !force && menu.dataset.open === 'true' && menu.guardUnsaved?.()) {
      const title = menu.querySelector('.dropdown-trigger')?.getAttribute('aria-label') || '这一项';
      if (!globalThis.confirm(`「${title}」里还有没保存的修改，关闭后这次改动会丢失。仍要放弃吗？`)) return false;
    }
    menu.dataset.open = String(open);
    menu.querySelector('.dropdown-trigger').setAttribute('aria-expanded', String(open));
    menu.querySelector('.dropdown-panel').hidden = !open;
    if (open) openDropdowns.add(menu); else { openDropdowns.delete(menu); menu.onSourceClose?.(); }
    return true;
  }
  // Close on an actual outside interaction, never during a label's focus transfer.
  // Hiding a native details/label while its click is being forwarded can hang Chromium.
  const closeOutsideDropdowns = e => {
    for (const menu of [...openDropdowns]) if (!e.composedPath().includes(menu)) setDropdownOpen(menu, false);
  };
  shadow.addEventListener('pointerdown', closeOutsideDropdowns);
  const syncActivity = () => autoSync?.activity();
  for (const type of ['pointerdown', 'keydown', 'input']) shadow.addEventListener(type, syncActivity);
  shadow.addEventListener('focusin', e => {
    // A real outside control can close menus; transient label/body blur cannot.
    if (e.composedPath()[0]?.matches?.('input,button,textarea,select,a[href],[tabindex]')) closeOutsideDropdowns(e);
  });
  function dropdown(title, initial, className = '') {
    const caption = el('span', { class: 'source-selection' }, initial);
    const panel = el('div', { class: 'dropdown-panel source-menu', hidden: true, role: 'group', 'aria-label': `${title}选项` });
    let menu;
    const trigger = button('', () => {
      const next = menu.dataset.open !== 'true';
      for (const other of [...openDropdowns]) if (other !== menu && !setDropdownOpen(other, false)) return;
      setDropdownOpen(menu, next);
    }, { class: 'dropdown-trigger', 'aria-label': title, 'aria-expanded': false });
    trigger.append(caption, chevron());
    menu = el('div', { class: `source-dropdown ${className}`, 'data-open': 'false', onKeydown: e => {
      if (e.key === 'Escape' && menu.dataset.open === 'true') { e.preventDefault(); e.stopPropagation(); setDropdownOpen(menu, false); trigger.focus(); }
      if (e.key === 'Tab') setTimeout(() => { if (!menu.contains(shadow.activeElement)) setDropdownOpen(menu, false, true); }, 0);
    } }, trigger, panel);
    return { menu, caption, panel };
  }
  function singleChoice(title, options, value, onChange) {
    const choice = dropdown(title, options.find(o => o.value === value)?.label || value);
    const groupName = id();
    choice.panel.setAttribute('role', 'radiogroup');
    const rows = options.map(option => {
      const input = el('input', { type: 'radio', name: groupName, value: option.value, checked: option.value === value, 'aria-label': `${title}：${option.label}`, onChange: () => {
        choice.caption.textContent = option.label; choice.caption.title = option.label;
        onChange(option.value);
      } });
      return choiceRow(input, option.label);
    });
    // 长列表（模型、主题）给个搜索框，只按名称过滤，不改选中状态。条数少也留着：
    // 手机端面板窄，靠翻找更费劲，常驻比按门槛隐藏更好用。
    const search = el('input', { type: 'search', placeholder: `搜索${title}`, 'aria-label': `搜索${title}`, onInput: e => {
      const q = e.target.value.trim().toLowerCase();
      rows.forEach((row, index) => { row.hidden = Boolean(q) && !String(options[index].label).toLowerCase().includes(q); });
    } });
    choice.panel.append(search, ...rows);
    return choice.menu;
  }
  const dropdownField = (title, menu) => el('div', { class: 'field' }, el('span', { class: 'field-label' }, title), menu);
  // Inputs are journalled on change; the existing autosave continues while closed.
  // Merely collapsing must not enqueue another full-library integrity commit.
  dialog.addEventListener('close', () => { autoSync?.pause(); if (!launcher.hidden) launcher.focus({ preventScroll: true }); });
  dialog.addEventListener('cancel', () => { if (task) notify('已收起，番外仍在生成。'); });
  const current = () => state.stories.find(s => s.id === storyId);
  function notify(message, error = false) {
    if (disposed) return;
    if (error) { report(new Error(message)); return; }
    clearTimeout(noticeTimer); status.textContent = message; status.dataset.error = error ? 'true' : 'false';
    if (!error) noticeTimer = setTimeout(() => { if (!task) status.textContent = ''; }, 8000);
  }
  function report(error, stage = task?.stage || '操作') {
    if (!ready) { startupError = error; renderStartup(); return; }
    const entry = errorRecord(error, stage, host.getKey());
    state.errors.unshift(entry); state.errors = state.errors.slice(0, 50);
    if (task) generationError = entry;
    clearTimeout(noticeTimer); status.textContent = ''; status.dataset.error = 'false';
    if(store.health.writable)Promise.resolve(imageCommit).catch(() => {}).then(() => store.save(state)).catch(() => {});
    const list = shadow.querySelector('.error-list'); if (list) list.replaceChildren(...errorRows());
  }
  async function persist(overrides = null) {
    if (!ready) return;
    if(restoringBackup)return;
    if(!store.health.writable)throw new Error('资料正在保护性只读，未保存或同步。');
    while (imageCommit) await imageCommit;
    clearTimeout(saveTimer); saveTimer = null; saveAgain = false;
    inputDirty=true;const savingVersion=inputVersion;store.checkpoint(state);
    const retained = limitDraftStories(overrides ? { ...state, ...overrides } : state);
    const keep = new Set(retained.stories.map(story => story.id));
    const removed = new Set(state.stories.filter(story => !keep.has(story.id)).map(story => story.id));
    const saving = store.save(retained);
    if (overrides) {
      imageCommit = saving.then(() => { Object.assign(state, overrides); });
      try { await imageCommit; } finally { imageCommit = null; }
    } else await saving;
    // Pruning becomes visible only once the replacement is committed.
    if (retained !== state) {
      state.stories = state.stories.filter(story => !removed.has(story.id));
    }
    if(inputVersion===savingVersion)inputDirty=false;
  }
  function scheduleSave() {
    if (!ready || disposed || restoringBackup || !store.health.writable) return;
    inputDirty=true;inputVersion++;
    autoSync?.changed();
    try { if (!imageCommit) store.checkpoint(state); } catch (error) { report(error, '保存'); }
    clearTimeout(saveTimer); saveTimer = setTimeout(() => saveWhenIdle().catch(report), 1000);
  }
  async function saveWhenIdle() {
    if (backgroundSave) { saveAgain = true; return; }
    backgroundSave = (async () => {
      do { saveAgain = false; await persist(); }
      while (saveAgain && !disposed && store.health.writable);
    })();
    try { await backgroundSave; } finally { backgroundSave = null; }
  }
  function rememberLauncherPrefs() { saveLauncherPrefs(store?.scope, localStorage, { launcherEnabled: state?.settings.launcherEnabled, launcher: state?.settings.launcher }); }
  function setLauncherEnabled(value) { try { localStorage.setItem('shunxi-launcher-enabled', value === false ? '0' : '1'); } catch { } if (!ready) { launcher.hidden = value === false; nativePanel?.sync(!launcher.hidden, true); return; } state.settings.launcherEnabled = value; launcher.hidden = !value; nativePanel?.sync(value); scheduleSave(); rememberLauncherPrefs(); }
  async function action(fn) {
    if (store?.health.writable === false) return;
    if (busyAction) { notify('上一项还在处理…'); return; }
    const target = clickTarget, original = target && !target.children.length ? target.textContent : null;
    busyAction = true;
    if (original !== null) target.textContent = '处理中…';
    try { await fn(); } catch (e) { report(e); }
    finally { busyAction = false; if (original !== null && target.isConnected) target.textContent = original; }
  }
  // 美化页的两张预览 iframe 在面板关闭时卸掉内容，打开时按需重建（约 45ms 量级）。
  function parkPreviewFrames() {
    let parked = 0;
    for (const frame of shadow.querySelectorAll('.skin-preview iframe.reader-frame')) {
      if (!frame.hasAttribute('srcdoc')) continue;
      frame.removeAttribute('srcdoc'); frame.dataset.parked = '1'; parked++;
    }
    return parked;
  }
  function unparkPreviewFrames() {
    if (!shadow.querySelector('.skin-preview iframe[data-parked="1"]')) return;
    if (shadow.querySelector('.skin-preview') && restorePreviews) { restorePreviews(); return; }
    if (ready) render();
  }
  function open() { unread = false; launcher.querySelector('.unread').hidden = true; launcher.classList.remove('complete'); if (!dialog.open) dialog.showModal(); unparkPreviewFrames(); autoSync?.wake(); if (ready) refreshCatalog(false); primeLiveDecor(); startTourGuide(true); }
  // 只有真的在用「跟随酒馆」时才去读酒馆当前主题样式；读完补一次重绘，预览与阅读区就带上装饰。
  function primeLiveDecor() {
    if (!ready) return;
    if (![state.settings.proseTheme, state.settings.phoneTheme].some(value => isTavernThemeId(value))) return;
    primeTavernDecor(() => { if (ready && !task && !editing) render(); });
  }
  function toggleTheme() { if (!ready) return; state.settings.theme = state.settings.theme === 'night' ? 'day' : 'night'; root.dataset.theme = launcher.dataset.theme = state.settings.theme; themeButton.replaceChildren(windowIcon(state.settings.theme)); scheduleSave(); }
  function changeTab(value) { if (editing) { notify('请先保存或取消章节编辑。'); return; } for (const menu of [...openDropdowns]) { if (menu.sourceSaving) { notify('有修改正在保存，稍候即可切换。'); return; } if (!setDropdownOpen(menu, false)) return; } tab = value; render(true); content.scrollTop = 0; }
  // 新手引导：第一次打开自动弹一次，之后点右上角「?」随时重看。
  let tour = null;
  function startTourGuide(auto = false) {
    if (tour || !ready) return;
    if (auto) {
      if (state.settings.tourDone === true) return;
      if (!dialog.open || task || editing || shadow.querySelector('.popup[open]') || shadow.querySelector('.tour-layer')) return;
    }
    if (shadow.querySelector('.tour-layer')) return;
    tour = startTour({ shadow: dialog,
      goto: value => { if (value && value !== tab) changeTab(value); },
      onFinish: () => { tour = null; if (auto) { state.settings.tourDone = true; scheduleSave(); } } });
  }
  dialog.addEventListener('close', () => { tour?.close(); parkPreviewFrames(); });
  function renderNav() { nav.replaceChildren(...[['generate', '番外'], ['scripts', '剧本'], ['library', '故事'], ['themes', '美化'], ['settings', '设置']].map(([value, title]) => button(title, () => changeTab(value), { 'aria-current': value === tab ? 'page' : null, class: value === tab ? 'active' : '' }))); }
  function render(switching = false) {
    if (!ready) { renderStartup(); return; }
    ensureLibraryNative();
    // 面板字体跟随酒馆全局字体：每次渲染读一次计算样式，不挂监听。
    if (state.settings.followFont === false) { root.style.removeProperty('--shunxi-tavern-font'); root.style.removeProperty('--shunxi-head-font'); }
    else { const tavernFont = tavernFontFamily(); root.style.setProperty('--shunxi-tavern-font', tavernFont); root.style.setProperty('--shunxi-head-font', tavernFont); }
    fullscreen.exit(false);
    filterObserver.disconnect(); filterLayouts.clear();
    // 界面重建会连带关掉面板；有未保存草稿时至少说明一句，不再静默吞掉。
    const lostDraft = [...openDropdowns].some(menu => menu.dataset.open === 'true' && menu.guardUnsaved?.());
    for (const menu of [...openDropdowns]) setDropdownOpen(menu, false, true);
    if (lostDraft && ready) notify('刚才有面板存在未保存的修改，界面刷新后被丢弃，请重新勾选并点「保存」。');
    renderNav();
    const story = current();
    const signature = tab === 'generate' ? JSON.stringify([storyId, story?.updatedAt, story?.title, story?.chapters.length, chapterIndex, editing, Boolean(task), generationError, state.draft.mode]) : tab === 'themes' ? JSON.stringify([state.settings.proseTheme, state.settings.phoneTheme, state.settings.proseFontSize, state.settings.phoneFontSize, state.themes, state.settings.phoneAppearance, catalog.currentCharacter]) : '';
    let entry = panes.get(tab);
    if (!switching || !entry || entry.signature !== signature || !['generate','themes'].includes(tab)) {
      const page = tab === 'generate' ? generationPage() : tab === 'scripts' ? scriptsPage() : tab === 'library' ? libraryPage() : tab === 'themes' ? themesPage() : settingsPage();
      if (entry) entry.page.replaceWith(page); else content.append(page);
      entry = { page, signature }; panes.set(tab, entry);
    } else if (tab === 'generate') {
      const mode = state.draft.mode;
      entry.page.querySelector('.composer .properties')?.replaceWith(summary(mode, state.settings.words, state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme']));
    }
    for (const [name, item] of panes) item.page.hidden = name !== tab;
    applyReadOnly();
  }
  function applyReadOnly(){
    const locked=ready&&store.health.writable===false;
    protection.hidden=!locked;
    if(locked&&!protection.children.length)protection.append(el('span',{},'资料完整性检查未通过，当前仅供阅读；保存、同步和完整备份已暂停。'),
      button('复制诊断',()=>copyLibraryDiagnostic(store.diagnostic()),{class:'text-button'}),
      button('重新检查',()=>initialize(),{class:'text-button'}),
      store.health.kind==='pending'||store.diagnostic?.().stages?.pending?button('恢复已保存资料',requestInterruptedRecovery,{class:'text-button'}):null,
      button('继续使用瞬息',()=>initialize(true),{class:'text-button'}));
    if(!locked)protection.replaceChildren();
    if(!locked)return;
    for(const control of shadow.querySelectorAll('input,textarea,select,button')){
      if(control.matches('.tabs button,.story-title,.chapter-buttons button,.reading-toggle,.library-protection button,.storage-diagnostic,textarea[readonly]')||['收起瞬息，生成继续','关闭'].includes(control.getAttribute('aria-label'))||['关闭','取消','复制'].includes(control.textContent.trim()))continue;
      control.disabled=true;
    }
  }
  function requestInterruptedRecovery(){
    let pop;
    const proceed=button('已关闭其他页面，恢复资料',async()=>{pop.close();await initialize(false,true);},{class:'primary'});
    pop=popup('恢复已保存资料',el('p',{},'请先关闭其他酒馆页面，再继续。将使用最近确认保存的资料，上次未完成的内容会另行保留；它可能尚未保存成功。'),[button('取消',()=>pop.close()),proceed]);
    // This action changes protection metadata, never edits a readonly story.
    proceed.disabled=false;
  }
  async function copyLibraryDiagnostic(diagnostic){
    const value=JSON.stringify({appVersion:VERSION,...diagnostic},null,2);
    try{await navigator.clipboard.writeText(value);notify('诊断信息已复制。');}
    catch{popup('手动复制诊断信息',el('textarea',{rows:10,value,readonly:true}));}
  }
  async function captureLegacyHtmlFilters(story) {
    if (story.snapshot?.htmlFiltersCaptured) return;
    // Old HTML did not save regex snapshots. An explicit edit/save captures only
    // its original named preset, never a different currently selected preset.
    const name = story.snapshot?.presetName;
    if (!name) return;
    const detail = await host.presetRegexDetail(name);
    const rules = htmlFilterRules(selectedRegexRules(detail, state.settings));
    for (const chapter of story.chapters) chapter.readingRegex = clone(rules);
    story.snapshot.htmlFiltersCaptured = true;
  }
  // 小手机渲染的公共外观选项：设置里的头像/背景/磨砂 + 酒馆头像直链（按快照角色名匹配）。
  function phoneRenderOptions(story) {
    return { phoneAppearance: phoneAppearance(state.settings.phoneAppearance), tavernAvatars: host.tavernAvatarUrls(story?.snapshot?.character?.name) };
  }
  function makeReader(story, index = null, previewThemeId = null, { instant = false } = {}) {
    const mode = story.chapters[index]?.mode || story.mode;
    if (mode === 'html') {
      const chapter = story.chapters[index ?? 0], issue = htmlIssue(chapter?.content);
      if ((!chapter?.complete && cleanHtml(chapter?.content) === chapter?.content?.trim()) || issue) return el('div', { class: 'html-diagnostic' }, el('p', {}, issue || 'HTML 代码尚未标记完成，请编辑后保存。'), el('pre', { class: 'stream-output' }, chapter?.content || ''));
      return el('iframe', { class: 'reader-frame html-frame', title: `${story.title} HTML 作品`, sandbox: HTML_SANDBOX, referrerpolicy: 'no-referrer', allow: 'fullscreen', srcdoc: htmlDocument(chapter.content, chapter.readingRegex, story.snapshot, warnings => { for(const warning of warnings) if(!readingWarnings.has(warning)) { readingWarnings.add(warning); report(new Error(warning), 'HTML 过滤'); } }) });
    }
    const themeForChapter = ch => previewThemeId ? resolveTheme(state, ch.mode || story.mode, previewThemeId) : resolveChapterTheme(state, story, ch);
    const issues = [];
    const dpChapter = index !== null && state.settings.duanpingEnabled === true && ['prose', 'mixed', 'any'].includes(mode) ? story.chapters[index] : null;
    const duanpingData = dpChapter?.rdpc?.paragraphs?.length ? { paragraphs: dpChapter.rdpc.paragraphs, prefs: normalizeDuanpingPrefs(state.settings.duanpingPrefs), storyId: story.id, chapterId: dpChapter.id } : null;
    const html = renderReader(story, themeForChapter(story.chapters[index ?? 0] || {}), index, themeForChapter, warnings => {
      for (const warning of warnings) if (!readingWarnings.has(warning)) { readingWarnings.add(warning); report(new Error(warning), '正文正则'); }
    }, { emptyNotice: false, onEmpty: (issue, number) => issues.push({ ...issue, chapter: number }), followFont: state.settings.followFont !== false, cardScripts: state.settings.cardScripts === true, readScale: state.settings.readScale, readingFontSize: { prose: state.settings.proseFontSize, phone: state.settings.phoneFontSize }, phoneTheme: resolveTheme(state, 'phone', state.settings.phoneTheme), duanping: duanpingData, ...phoneRenderOptions(story) });
    const token = readerToken(html);
    const frame = el('iframe', { class: `reader-frame ${mode === 'phone' ? 'phone-frame' : 'prose-frame'}${mode === 'mixed' ? ' mixed-frame' : ''}`, title: story.title + '阅读区', sandbox: token ? 'allow-scripts allow-same-origin' : '', referrerpolicy: 'no-referrer' });
    if (token) readerTokens.set(frame, token);
    if (duanpingData) readerStories.set(frame, { storyId: story.id, chapterId: dpChapter.id });
    // This outer document contains only sanitized markup and our nonce-protected
    // bridge. Keeping its origin avoids Chromium nested opaque-frame blanking.
    // Every rule script remains in a separate allow-scripts-only opaque card.
    if (host.prepareReaderHtml) frame.srcdoc = host.prepareReaderHtml(html);
    // 美化页预览要即时出效果：直接挂上已生成的安全 HTML，图片与字体交给 iframe 自己按
    // CSP（img-src / font-src 已放开 https）加载，不再等逐张抓取内联，避免换主题时空白几秒。
    else if (instant) frame.srcdoc = html;
    else readerAssets.prepare(html).then(doc => { if (!disposed && !frame.dataset.parked) frame.srcdoc = doc; });
    if (issues.length) {
      let raw = false;
      const rawText = issues.map(issue => originalProse(story.chapters[issue.chapter - 1])).join('\n\n');
      const rawView = el('pre', { class: 'raw-prose-view', hidden: true, tabindex: 0, role: 'region', 'aria-label': '原文阅读' }, rawText);
      const message = el('p', { role: 'status' }, issues[0].message);
      const toggle = button('直接阅读原文', () => {
        raw = !raw;
        rawView.hidden = !raw; frame.hidden = raw;
        message.textContent = raw ? '正在临时阅读原文，可能包含思考或标签；作品和规则未修改。' : issues[0].message;
        toggle.textContent = raw ? '返回原显示' : '直接阅读原文';
      }, { class: 'text-button' });
      const diagnostic = button('复制诊断信息', async () => {
        const value = proseDiagnosticText(issues, VERSION);
        try { await navigator.clipboard.writeText(value); notify('诊断信息已复制，不含故事正文和 API 密钥。'); }
        catch { popup('手动复制诊断信息', el('textarea', { rows: 12, value, readonly: true })); }
      }, { class: 'text-button' });
      return el('div', { class: 'reader-recovery' }, el('div', { class: 'prose-recovery' }, message, el('div', { class: 'actions' }, toggle, diagnostic)), frame, rawView);
    }
    return frame;
  }
  function summary(mode, words, themeId) {
    const s = state.settings;
    if (mode === 'html') return el('div', { class: 'properties html-properties' }, `最大回复 ${s.maxTokens} token`, el('span', {}, s.apiMode === 'main' ? '跟随主 API' : `独立 API${s.model ? ` · ${s.model}` : ''}`), el('span', {}, '作品自带样式'));
    return el('div', { class: 'properties' }, mode === 'phone' ? `目标 ${s.targetMessages} 条消息` : `目标 ${words} 字（中文按字·英文按词）`, el('span', {}, s.apiMode === 'main' ? '跟随主 API' : `独立 API${s.model ? ` · ${s.model}` : ''}`), el('span', {}, `${modeLabel(mode)} · ${resolveTheme(state, mode, themeId).name}`));
  }
  function chapterCount(story, chapter) {
    const mode = chapter.mode || story.mode;
    if (mode === 'html') return !htmlIssue(chapter.content) && (chapter.complete || cleanHtml(chapter.content)!==chapter.content.trim()) ? 'HTML · 代码已保存' : 'HTML · 代码未完整';
    let actual = '—'; try { actual = contentLength(chapter.content, mode, { character: story.snapshot?.character?.name, persona: story.snapshot?.persona?.name }); } catch { /* Keep malformed partial JSON editable. */ }
    const target = mode === 'phone' ? chapter.targetMessages : chapter.targetWords;
    const unit = mode === 'phone' ? '条' : '字';
    return Number.isFinite(Number(target)) && Number(target) > 0 ? `${actual}/${target}${unit}` : `${actual}${unit}`;
  }
  function generationPage() {
    const story = current(), page = el('section', { class: 'page generation-page' });
    const hasChapters = Boolean(story?.chapters.length), mode = state.draft.mode;
    if (preview && host.proseCases) page.append(el('details', { class: 'prose-recovery', open: true },
      el('summary', {}, '仅预览 · 空白正文模拟'), el('div', { class: 'actions' }, host.proseCases.map(item => button(item.label, () => {
        if (task || editing) return notify('请先结束生成或保存编辑。');
        const sample = item.create();
        state.stories = [sample, ...state.stories.filter(s => s.id !== sample.id)];
        storyId = sample.id; chapterIndex = 0; generationError = null; continuationOpen = false;
        scheduleSave(); render();
      }, { class: 'text-button' })))));
    const drafts = state.stories.filter(item => !item.saved && item.chapters.length && item.id !== story?.id);
    const resume = item => { storyId=item.id;chapterIndex=Math.max(0,item.chapters.length-1);continuationOpen=false;render(); };
    page.append(el('div', { class: 'page-heading' }, el('h1', {}, '番外'), el('div', { class: 'heading-actions' }, drafts.length ? button('返回草稿', () => {
      if(drafts.length===1)return resume(drafts[0]);
      let pop;pop=popup('返回草稿',el('div',{class:'choice-list'},drafts.map(item=>button(item.title,()=>{pop.close();resume(item);}))));
    }, {class:'text-button',disabled:Boolean(task)||editing}) : null, button('导入', importExternal, { class: 'text-button', 'data-tour': 'import', disabled: Boolean(task) || editing }), button('保存剧本', saveComposerScript, { class: 'text-button', disabled: editing }))));
    const promptInput = el('textarea', { rows: 3, value: state.draft.prompt, 'data-tour': 'prompt', 'aria-label': '番外设定', placeholder: '想看看另一个世界的你们？写下这篇番外的设定与要求。', disabled: Boolean(task) || editing, onInput: e => { state.draft.prompt = e.target.value; scheduleSave(); } });
    const modes = el('fieldset', { class: 'mode-choice', 'data-tour': 'modes', disabled: Boolean(task) || editing }, el('legend', {}, '生成模式'), ['prose', 'mixed', 'phone', 'html'].map(value => el('label', {}, el('input', { type: 'radio', name: 'story-mode', value, checked: mode === value, onChange: () => { state.draft.mode = value; scheduleSave(); render(); } }), modeLabel(value))));
    const themeId = state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme'];
    page.append(el('div', { class: 'composer' }, promptInput, el('div', { class: 'composer-options' }, modes, summary(mode, state.settings.words, themeId), button(task ? '生成中…' : '生成番外', () => run(false), { class: 'primary', disabled: Boolean(task) || editing }))));
    page.append(el('div', { class: 'generation-feedback', 'aria-live': 'polite' }, generationError ? el('div', { class: 'generation-error', role: 'alert' }, el('strong', {}, `${generationError.stage} · ${generationError.code}`), el('p', {}, generationError.message), button('查看报错记录', () => changeTab('settings'), { class: 'text-button' })) : null));
    if (task) {
      page.append(el('div', { class: 'task-bar', role: 'status' }, task.stopping ? '正在停止并保存已收到的内容…' : '生成中 · 收起后继续', button(task.stopping ? '正在停止…' : '停止', stop, { class: 'outline', disabled: Boolean(task.stopping) })), el('pre', { class: 'stream-output', 'data-stream': true }, task.stream ? task.visiblePartial || '正在准备资料…' : '正在等待完整回复…'));
    }
    if (hasChapters) {
      chapterIndex = Math.min(chapterIndex, story.chapters.length - 1);
      let readingSurface;
      const expand = button('', () => fullscreen.enter(readingSurface, expand, story.chapters[chapterIndex].mode || story.mode), { class: 'reading-toggle reader-expand', 'aria-label': '全屏阅读', 'aria-expanded': 'false', title: '全屏阅读', disabled: Boolean(task) || editing, hidden: editing });
      expand.innerHTML = readingIcon();
      const chapter = story.chapters[chapterIndex], chapterMode = chapter.mode || story.mode;
      const chapterTarget = chapterMode === 'phone' ? chapter.targetMessages || state.settings.targetMessages : chapter.targetWords || state.settings.words;
      let canTopUp = false;
      if (chapterMode !== 'html' && chapterIndex === story.chapters.length - 1) {
        try { canTopUp = contentLength(chapter.content, chapterMode) < chapterTarget; } catch { /* Keep malformed partial content editable. */ }
      }
      page.append(el('div', { class: 'chapter-bar' }, el('div', { class: 'chapter-progress' }, el('span', { class: 'chapter-count muted', 'aria-live': 'polite', title: chapterMode === 'phone' ? '按有效消息条数统计' : '中文逐字、英文按单词，代码和标签不计' }, chapterCount(story, chapter)), chapterMode === 'mixed' ? (() => { const stats = mixedStats(chapter.content); return el('span', { class: 'chapter-mixed-scale muted' }, `正文 ${stats.prose} · 手机 ${stats.phones} · 卡片 ${stats.cards}`); })() : null, canTopUp && !editing ? button('继续补足', () => run(false, true), { class: 'text-button', disabled: Boolean(task) }) : null), el('div', { class: 'chapter-tools' }, el('div', { class: 'chapter-buttons', 'aria-label': story.mode === 'html' ? '版本' : '章节' }, story.chapters.map((ch, i) => button(String(i + 1), () => { if (editing) return notify('请先保存编辑。'); chapterIndex = i; render(); }, { 'aria-pressed': chapterIndex === i, class: chapterIndex === i ? 'selected' : '' }))), expand)));
      if (editing) {
        const phoneChapter = (story.chapters[chapterIndex].mode || story.mode) === 'phone';
        const titleInput = el('input', { value: state.editorDraft?.title ?? story.title, maxlength: 120, onInput: e => { state.editorDraft.title = e.target.value; scheduleSave(); } });
        const editor = el('textarea', { rows: 14, value: editText, onInput: e => { editText = e.target.value; state.editorDraft.content = editText; scheduleSave(); } });
        const complete = el('input', { type: 'checkbox', checked: state.editorDraft?.complete ?? story.chapters[chapterIndex].complete, onChange: e => { state.editorDraft.complete = e.target.checked; scheduleSave(); } });
        const cancelEdit = button('取消', () => { editing = false; state.editorDraft = null; scheduleSave(); render(); });
        const saveEdit = button('保存编辑', () => action(async () => {
          for (const control of [titleInput, editor, complete, saveEdit, cancelEdit]) control.disabled = true;
          saveEdit.textContent = '保存中…';
          try {
          if (!editText.trim()) throw new Error('章节内容不能为空。');
          let editedBody = story.mode === 'html' ? editText : splitSummaryReply(editText).body;
          // 编辑器里粘入的内容可能自带 <rdpc-data> 块：开段评时同样剥离入库，并保留“我”的旧评论。
          let editedRdpc = null;
          if (!phoneChapter && story.mode !== 'html' && state.settings.duanpingEnabled === true) {
            const dpAux = duanpingSplitAuxiliary(editedBody);
            if (dpAux.payloads.length) {
              let recs = [];
              try { recs = duanpingMergeRecords(dpAux.payloads, normalizeDuanpingPrefs(state.settings.duanpingPrefs)); } catch (error) { report(error, '段评解析'); }
              if (recs.length) { recs = duanpingKeepOwn(recs, story.chapters[chapterIndex].rdpc); editedRdpc = { version: 1, paragraphs: recs }; editedBody = dpAux.body; }
            }
          }
          if (!editedBody.trim()) throw new Error('章节正文不能为空；摘要不能代替正文。');
          if (story.mode === 'html') { await captureLegacyHtmlFilters(story); if (complete.checked && htmlIssue(editText)) throw new Error(htmlIssue(editText)); story.chapters[chapterIndex].sourceContent=editText; }
          const phoneEdit = phoneChapter ? savePhoneEdit(story.chapters[chapterIndex], editText, state.settings.stickers, { character: story.snapshot?.character?.name, persona: story.snapshot?.persona?.name }) : null;
          if (!phoneChapter && story.mode !== 'html') story.chapters[chapterIndex].sourceContent = editedBody !== editText ? editText : '';
          const size = complete.checked ? phoneEdit ? phoneEdit.messages.length : contentLength(editedBody, story.chapters[chapterIndex].mode || story.mode) : 0;
          if (!phoneChapter) story.title = titleInput.value.trim() || story.title; story.chapters[chapterIndex].content = story.mode==='html' ? cleanHtml(editText)||editText : editedBody; if (editedRdpc) story.chapters[chapterIndex].rdpc = editedRdpc; story.chapters[chapterIndex].complete = complete.checked;
          story.chapters[chapterIndex][(story.chapters[chapterIndex].mode || story.mode) === 'phone' ? 'messageCount' : 'wordCount'] = size;
          invalidateSummaries(story, chapterIndex);
          story.updatedAt = Date.now(); await persist({ editorDraft: null }); editing = false; render(); notify(story.mode === 'html' ? 'HTML 编辑已保存。' : '编辑已保存，后续续写会使用修改后的内容。');
          } finally {
            for (const control of [titleInput, editor, complete, saveEdit, cancelEdit]) control.disabled = false;
            saveEdit.textContent = '保存编辑'; if (!store.health.writable) applyReadOnly();
          }
        }), { class: 'primary' });
        const chapterMode = story.chapters[chapterIndex].mode || story.mode;
        const hint = phoneChapter ? '每行一条，如 [char|23:48|你好]；特殊消息保留类型与对应字段。'
          : chapterMode === 'mixed' ? '正文照常写；小手机用 <小手机> 开头、</小手机> 收尾；网页卡片用 <瞬息-html> 开头、</瞬息-html> 收尾。' : '';
        page.append(phoneChapter ? null : label('标题', titleInput), label(story.mode === 'html' ? 'HTML 源代码' : chapterMode === 'phone' ? '小手机消息' : '章节内容', editor, hint), el('label', { class: 'check-row' }, complete, story.mode === 'html' ? '页面代码完整' : '这一节已完成'), el('div', { class: 'actions' }, saveEdit, cancelEdit));
      } else {
        const collapse = button('', () => fullscreen.exit(), { class: 'reading-toggle reader-collapse', 'aria-label': '退出全屏阅读', title: '退出全屏阅读' });
        collapse.innerHTML = readingIcon(true);
        readingSurface = el('div', { class: 'reading-surface' }, makeReader(story, chapterIndex), collapse);
        page.append(readingSurface, el('div', { class: 'actions reader-actions' },
          button('编辑', () => { editing = true; const chapter = story.chapters[chapterIndex]; editText = editablePhoneText(chapter); state.editorDraft = { storyId: story.id, chapterId: chapter.id, content: editText, title: story.title, complete: chapter.complete }; scheduleSave(); render(); }, { disabled: Boolean(task) }),
          button('复制', () => copyStory(story)), button('存为剧本', () => saveStoryAsScript(story), { disabled: Boolean(task) }),
          story.mode === 'html' ? null : button('从本节分支', () => action(async () => {
            const count = chapterIndex + 1;
            const forkTitle = nextBranchTitle(state.stories, story);
            const fork = forkStory(story, count, forkTitle);
            fork.saved = true;
            state.stories.unshift(fork);
            storyId = fork.id; chapterIndex = fork.chapters.length - 1; tab = 'generate'; continuationOpen = true;
            await persist(); render(); notify(`已复制前 ${count} 节为「${forkTitle}」，可直接续写分支。`);
          }), { disabled: Boolean(task) }),
          button('保存', () => organize(story), { disabled: Boolean(task) }),
          button('重套美化', () => restyleStory(story), { disabled: Boolean(task), title: '按当前美化刷新所有章节的阅读样式' }),
          button('删除', () => deleteStory(story), { disabled: Boolean(task) })));
      }
      if (!editing && story.mode !== 'html') {
        let continuation;
        const toggle = button('续写本篇', () => {
          continuationOpen = !continuationOpen;
          toggle.setAttribute('aria-expanded', String(continuationOpen)); continuation.hidden = !continuationOpen;
        }, { class: 'section-toggle', 'aria-expanded': continuationOpen });
        toggle.append(chevron()); page.append(toggle);
        {
          const input = el('textarea', { rows: 3, value: story.continuationDraft || '', placeholder: '想让接下来发生什么？也可以填写台词、动作或文风要求。', disabled: Boolean(task), onInput: e => { story.continuationDraft = e.target.value; scheduleSave(); } });
          continuation = el('div', { class: 'continuation', hidden: !continuationOpen }, el('p', { class: 'muted' }, `接续第 ${story.chapters.length} 节，生成第 ${story.chapters.length + 1} 节`),
            label('续写要求（选填）', input, '留空则根据上文自然续写'),
            el('div', { class: 'submit-row' }, el('fieldset', { class: 'mode-choice', disabled: Boolean(task) }, el('legend', {}, '续写模式'), ['prose','mixed','phone'].map(value => el('label', {}, el('input', { type: 'radio', name: 'continuation-mode', value, checked: (story.continuationMode || story.mode) === value, onChange: () => { story.continuationMode = value; scheduleSave(); } }), modeLabel(value)))), button(task ? '生成中…' : '开始续写', () => run(true), { class: 'primary', disabled: Boolean(task) })));
          page.append(continuation);
        }
      } else if (!editing && story.mode === 'html' && story.chapters.length) {
        const input = el('textarea', { rows: 3, value: story.continuationDraft || '', placeholder: '想给这份作品加什么、改什么？也可以只写剧情或氛围推进。', disabled: Boolean(task), onInput: e => { story.continuationDraft = e.target.value; scheduleSave(); } });
        page.append(el('div', { class: 'continuation' }, el('p', { class: 'muted' }, `基于第 ${story.chapters.length} 版继续完善：保持原架构、先修稳可运行，再按你的要求扩展。`),
          label('续写要求（选填）', input, '留空则自然增补新内容'),
          el('div', { class: 'submit-row' }, button(task ? '生成中…' : '续写本作品', () => run(true), { class: 'primary', disabled: Boolean(task) }))));
      }
    } else if (!task && story) page.append(el('div', { class: 'empty-state' }, el('h2', {}, story.title || '番外'), el('p', {}, '这篇番外暂无章节。'), button('删除整篇', () => deleteStory(story))));
    else if (!task) page.append(el('div', { class: 'empty-state' }, el('h2', {}, '故事从这里开始'), el('p', {}, '写下另一种相遇。正文、小手机与 HTML，由你选择。')));
    return page;
  }
  async function run(continuing, toppingUp = false) {
    if (!ready || disposed || !store.health.writable || task || editing) return;
    const settings = clone(state.settings), previousStory = continuing || toppingUp ? current() : null;
    const unfinished = toppingUp ? previousStory?.chapters.at(-1) : null;
    if (toppingUp && !unfinished) return;
    if (unfinished) { settings.stickers = [...new Map([...settings.stickers, ...(unfinished.stickerSnapshot || [])].map(item => [item.name, item])).values()]; settings.words = unfinished.targetWords || settings.words; settings.targetMessages = unfinished.targetMessages || settings.targetMessages; }
    const mode = unfinished ? unfinished.mode || previousStory.mode : continuing ? previousStory?.continuationMode || previousStory?.mode : state.draft.mode;
    const prompt = previousStory ? previousStory.prompt : state.draft.prompt;
    if (!prompt.trim()) return notify('请先填写番外内容。', true);
    if (continuing && !previousStory?.chapters.length) return;
    if (continuing && previousStory.chapters.at(-1).complete === false) return incompleteLastChapter(previousStory);
    const controller = new AbortController();
    finishedSound.prepare();
    let readingTheme = null;
    generationError = null;
    const appearance = mode === 'phone' || mode === 'mixed' ? phoneAppearance(unfinished ? unfinished.phoneAppearance : settings.phoneAppearance) : undefined;
    const generation = { controller, partial: unfinished?.content || '', stream: settings.stream !== false, story: previousStory, instruction: unfinished?.instruction || (continuing ? previousStory.continuationDraft || '' : ''), conflict: false, appended: false, stage: '读取资料' };
    const duanpingOn = settings.duanpingEnabled === true && ['prose', 'mixed', 'any'].includes(mode) && !preview;
    const duanpingPrefs = normalizeDuanpingPrefs(settings.duanpingPrefs);
    task = generation; launcher.classList.remove('complete'); launcher.classList.add('busy'); render();
    host.onMainConflict = () => { generation.conflict = true; controller.abort(); };
    host.onThinkingNote = note => notify(note, true);
    try {
      // 一次操作（含自动补足与重试）固定沿用同一份预设快照，中途换预设不会让半篇番外两种风格。
      const operationPreset = host.presetForOperation(settings, previousStory?.snapshot?.characterIndex);
      if (!previousStory && host.characterSources) {
        const detail = await host.characterSources(); syncCharacterBooks(state.settings, detail);
        settings.books = [...state.settings.books]; settings.bookCharacter = detail.key;
      }
      await persist();
      readingTheme = mode === 'html' ? null : captureReadingTheme(resolveTheme(state, mode, settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme']), mode);
      if (readingTheme && !preview) readerAssets.prepare(renderReader(sampleStory(mode), readingTheme, 0)).catch(() => {});
      const snapshot = previousStory?.snapshot ? { ...previousStory.snapshot, ...operationPreset } : await host.snapshot(settings, operationPreset);
      generation.readingRegex = unfinished?.readingRegex || [];
      if ((mode === 'prose' || mode === 'html' || mode === 'mixed' || mode === 'any') && !unfinished) {
        try { generation.readingRegex = selectedRegexRules(await host.presetRegexDetail(operationPreset.presetName || '__none__'), settings); if (mode === 'html') snapshot.htmlFiltersCaptured = true; }
        catch (error) { report(error, '读取预设正则'); }
        if ((mode !== 'phone' && mode !== 'html') && snapshot.characterKey) generation.readingRegex.push(...selectedRegexRules({ key:snapshot.characterKey, rules:snapshot.characterRegex || [] }, settings, 'regexCharacters')); 
        // 全局正则排在预设、角色之后：与阅读页里“先专属后通用”的直觉一致。
        try { generation.readingRegex.push(...selectedRegexRules(host.globalRegexDetail(), settings, 'regexGlobals')); }
        catch (error) { report(error, '读取全局正则'); }
      }
      if (mode === 'html') { generation.readingRegex = htmlFilterRules(generation.readingRegex); }
      const needsTitle = mode !== 'phone' && (previousStory?.title === '未命名番外' || !(previousStory?.chapters || []).some(ch => ['prose', 'mixed', 'any'].includes(ch.mode || previousStory.mode))); 
      if (unfinished?.readingTheme) settings.phoneTheme = unfinished.readingTheme.id;
      if (controller.signal.aborted) throw new DOMException('已停止', 'AbortError');
      const onPhase = message => { generation.stage = message.includes('总结') ? '剧情总结' : message.includes('补') ? '自动补写' : '生成'; status.textContent = message; };
      const referenceStory = unfinished ? { ...previousStory, chapters: previousStory.chapters.slice(0, -1) } : previousStory;
      if (!generation.story) {
        generation.story = newStory({ title: mode === 'phone' ? '小手机 · ' + (snapshot.character?.name || '角色') + ' · ' + new Date().toLocaleString('zh-CN') : '未命名番外', prompt, mode, themeId: mode === 'html' ? '' : settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme'], snapshot });
        state.stories.unshift(generation.story); storyId = generation.story.id;
      }
      await persist();
      render();
      generation.stage = '生成';
      const result = await generateChapter({ host, settings, snapshot, story: referenceStory, initialContent: unfinished?.content || '', manualTopUp: toppingUp, prompt, mode, instruction: generation.instruction, duanping: duanpingOn ? duanpingPromptFor(duanpingPrefs) : '', signal: controller.signal, onPhase, onSource: source => { const initial = unfinished?.sourceContent || unfinished?.content; generation.sourceContent = [initial ? mode === 'phone' ? phoneSourceBlock(initial) : initial : '', source].filter(Boolean).join('\n\n'); }, onWarnings: warnings => { for (const warning of warnings) if (mode === 'phone' && /^(本次有|本次回复)/.test(warning) && !generation.warnings?.has(warning)) { (generation.warnings ||= new Set()).add(warning); report(new Error(warning), '消息整理'); } }, onTitle: title => { if (needsTitle) { generation.story.title = title; scheduleSave(); } }, onChunk: content => {
        generation.partial = content;
        if (generation.stream) {
          generation.visiblePartial = mode === 'prose' ? transformProse(content, generation.readingRegex, snapshot).parts.map(p => p.html ? p.text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, '') : p.text).join('') : mode === 'phone' ? serializePhone(parsePhoneReport(content, { character: snapshot.character?.name, persona: snapshot.persona?.name }).messages) : mode === 'mixed' ? transformProse(stripMixedForHistory(content), generation.readingRegex, snapshot).parts.map(p => p.html ? p.text.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, '') : p.text).join('') : cleanHtml(content, generation.readingRegex, snapshot);
          const output = shadow.querySelector('[data-stream]'); if (output) output.textContent = generation.visiblePartial;
        }
        status.textContent = mode === 'phone' ? `${generation.stage}中 · 正在接收手机消息 · 可以收起窗口` : `${generation.stage}中 · 已收到 ${content.length} 字符 · 可以收起窗口`;
      } });
      if (controller.signal.aborted) throw new DOMException('已停止', 'AbortError');
      if (duanpingOn) {
        const aux = duanpingSplitAuxiliary(result.content);
        result.content = aux.body;
        if (result.sourceContent) result.sourceContent = duanpingSplitAuxiliary(result.sourceContent).body;
        let records = [];
        if (aux.payloads.length) {
          try { records = duanpingMergeRecords(aux.payloads, duanpingPrefs); } catch (error) { report(error, '段评解析'); }
        }
        if (records.length && unfinished) records = duanpingKeepOwn(records, unfinished.rdpc);
        if (records.length) result.rdpc = { version: 1, paragraphs: records };
        else if (aux.incomplete) notify('段评数据在正文结束前没有写完；正文已保留，可再续写一次补上。');
        else if (!aux.found) notify('这次正文没有收到段评数据；正文已保留，下次生成会再次要求附带。');
      }
      if (unfinished) { Object.assign(unfinished, result, { sourceContent: generation.sourceContent ? (duanpingOn ? duanpingSplitAuxiliary(generation.sourceContent).body : generation.sourceContent) : unfinished.sourceContent }); invalidateSummaries(generation.story, generation.story.chapters.length - 1); generation.story.updatedAt = Date.now(); }
      else appendChapter(generation.story, { ...result, readingRegex: generation.readingRegex, instruction: generation.instruction, mode, phoneAppearance: appearance, themeId: readingTheme?.id || '', readingTheme, readingFontSize: settings[((mode === 'mixed' || mode === 'any') ? 'prose' : mode) + 'FontSize'] });
      if (result.content.trim()) generation.story.summaries.push(...(result.summaries || []));
      generation.appended = true;
      if (result.title && needsTitle) generation.story.title = result.title;
      chapterIndex = generation.story.chapters.length - 1; generation.stage = '保存资料'; await persist();
      generation.stage = '生成';
      if (mode !== 'html' && !result.content.trim()) report(Object.assign(new Error('本次未收到正文，原始回复已保存；没有追加摘要请求。'), { code: 'EMPTY_BODY' }), '正文生成');
      for (const warning of result.summaryWarnings || []) report(Object.assign(new Error('本节正文已保存；' + warning + '。后续可继续续写，不会单独重试摘要。'), { code: 'SUMMARY_MISSING' }), '剧情摘要');
      if (mode !== 'html' && result.complete === false) {
        clearTimeout(noticeTimer); status.textContent = '';
        return;
      }
      // 标题只认正文里带回来的那一对标签：没给就留「未命名番外」，绝不为补标题再打一枪（按次计费白烧）。
      if (controller.signal.aborted || disposed) throw new DOMException('已停止', 'AbortError');
      if (result.complete !== false) void finishedSound.play();
      unread = !dialog.open; launcher.querySelector('.unread').hidden = !unread;
      launcher.classList.add('complete'); setTimeout(() => launcher.classList.remove('complete'), 3000);
      if (mode === 'html') { clearTimeout(noticeTimer); status.textContent = ''; }
      else notify(`本节已生成 · ${result.actual}${result.unit}${result.rounds ? ` · 自动补写 ${result.rounds} 轮` : ''}`);
    } catch (error) {
      if (controller.signal.aborted) await new Promise(resolve=>setTimeout(resolve,0));
      if (generation.stage !== '读取资料' && !generation.appended && generation.story && (generation.partial.trim() || generation.sourceContent?.trim())) {
        const rawRetained = generation.partial || (mode === 'html' ? generation.sourceContent : splitSummaryReply(generation.sourceContent).body);
        const retainedContent = duanpingOn && mode !== 'phone' ? duanpingSplitAuxiliary(rawRetained).body : rawRetained;
        let retainedRdpc = null;
        if (duanpingOn && mode !== 'phone' && mode !== 'html') {
          const aux = duanpingSplitAuxiliary(generation.sourceContent || rawRetained);
          let recs = [];
          try { recs = duanpingMergeRecords(aux.payloads, duanpingPrefs); } catch (error) { report(error, '段评解析'); }
          if (recs.length) retainedRdpc = { version: 1, paragraphs: recs };
        }
        try { if (unfinished) { unfinished.content = retainedContent; if (retainedRdpc) unfinished.rdpc = retainedRdpc; unfinished.sourceContent = generation.sourceContent || unfinished.sourceContent; if (mode === 'phone' || mode === 'mixed') unfinished.stickerSnapshot = captureStickerSnapshot(unfinished.content, settings.stickers, { character: generation.story.snapshot?.character?.name, persona: generation.story.snapshot?.persona?.name }); unfinished.complete = false; invalidateSummaries(generation.story, generation.story.chapters.length - 1); generation.story.updatedAt = Date.now(); } else appendChapter(generation.story, { content: retainedContent, rdpc: retainedRdpc, sourceContent: generation.sourceContent, stickerSnapshot: mode === 'phone' || mode === 'mixed' ? captureStickerSnapshot(retainedContent, settings.stickers, { character: generation.story.snapshot?.character?.name, persona: generation.story.snapshot?.persona?.name }) : [], readingRegex: generation.readingRegex, instruction: generation.instruction, complete: false, mode, phoneAppearance: appearance, targetWords: !['phone', 'html'].includes(mode) ? settings.words : 0, targetMessages: mode === 'phone' ? settings.targetMessages : 0, themeId: readingTheme?.id || '', readingTheme, readingFontSize: settings[((mode === 'mixed' || mode === 'any') ? 'prose' : mode) + 'FontSize'] }); chapterIndex = generation.story.chapters.length - 1; await persist(); }
        catch (saveError) { report(saveError, '保存资料'); }
      }
      if (!continuing && generation.story && generation.story.chapters.length === 0) {
        state.stories = state.stories.filter(s => s.id !== generation.story.id);
        storyId = null;
        await persist().catch(error => report(error, '保存'));
      }
      if (controller.signal.aborted) notify(mode === 'html' ? 'HTML 生成已停止。已收到的代码已保留，可编辑补全或重新生成。' : generation.appended ? '已停止，本节已保存。' : generation.conflict ? '正文开始生成，已停止跟随模式的番外；已收到的内容保留为草稿。' : '已停止。收到的内容已保留；请编辑并标记本节完成后再续写。');
      else report(error, generation.stage);
    } finally { task = null; host.onMainConflict = null; launcher.classList.remove('busy'); render(); }
  }
  function stop() {
    if(!task||task.stopping)return;
    task.stopping=true;
    const bar=shadow.querySelector('.task-bar');
    if(bar){bar.firstChild.textContent='正在停止并保存已收到的内容…';const control=bar.querySelector('button');control.disabled=true;control.textContent='正在停止…';}
    task.controller.abort();
  }
  function popup(title, body, footer = [], className = '') {
    const pop = el('dialog', { class: `popup ${className}`, 'aria-label': title });
    pop.append(el('div', { class: 'popup-heading' }, el('h2', {}, title), button('×', () => pop.close(), { class: 'icon-button', 'aria-label': '关闭' })), body, el('div', { class: 'actions' }, footer));
    shadow.append(pop); pop.addEventListener('close', () => { for (const menu of [...openDropdowns]) if (pop.contains(menu)) setDropdownOpen(menu, false, true); pop.remove(); }, { once: true }); pop.showModal(); applyReadOnly(); return pop;
  }
  function ask(title, initial, submit) {
    const input = el('input', { value: initial, maxlength: 120 });
    const error = el('p', {class:'form-error',role:'alert',hidden:true});
    let pop; pop = popup(title, el('div',{},label(title,input),error), [button('取消', () => pop.close()), button('保存', () => action(async () => { try { await submit(input.value.trim()); pop.close(); render(); } catch (e) { error.hidden=false; error.textContent=e.message; report(e,title); } }), { class: 'primary' })]);
    input.focus();
  }
  function confirm(title, message, submit) {
    let pop, saving = false;
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    pop = popup(title, el('div', {}, el('p', {}, message), error), [button('取消', () => pop.close()), button('确认', () => action(async () => {
      saving = true; pop.inert = true; error.hidden = true;
      try { await submit(); pop.close(); render(); }
      catch (failure) { error.textContent = failure.message; error.hidden = false; report(failure, title); }
      finally { saving = false; pop.inert = false; }
    }), { class: 'primary' })]);
    pop.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  }
  async function commitLibrary(build) {
    if (task || editing) throw new Error('请先结束生成或保存章节编辑。');
    await persist();
    if (backgroundSave) await backgroundSave;
    while (imageCommit) await imageCommit;
    if (task || editing) throw new Error('请先结束生成或保存章节编辑。');
    await persist(build(state));
  }
  function tagEditor(scope, input) {
    const panel = el('div', { id: id(), class: 'dropdown-panel source-menu', hidden: true, role: 'group', 'aria-label': '已有标签选项' });
    input.classList.add('dropdown-trigger');
    input.setAttribute('placeholder', '输入标签，可加多个，用逗号分隔');
    input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', panel.id);
    let restoringFocus = false;
    const menu = el('div', { class: 'source-dropdown tag-picker', 'data-open': 'false', onKeydown: e => {
      if (e.key === 'Escape' && menu.dataset.open === 'true') {
        e.preventDefault(); e.stopPropagation(); setDropdownOpen(menu, false);
        restoringFocus = true; input.focus(); restoringFocus = false;
      }
      if (e.key === 'ArrowDown' && e.target === input) { e.preventDefault(); open(); search.focus(); }
    } }, label('标签', input), panel);
    const open = () => {
      if (restoringFocus) return;
      for (const other of [...openDropdowns]) if (other !== menu && !setDropdownOpen(other, false)) return;
      setDropdownOpen(menu, true);
    };
    input.addEventListener('focus', open); input.addEventListener('click', open);
    const list = el('div', { class: 'tag-options', 'aria-label': '已有标签' }), chips = new Map();
    // 已选标签单独成行，能看清“打了哪几个”，每个都可单点移除。
    const picked = el('div', { class: 'tag-selected', 'aria-label': '已选标签', hidden: true });
    const paint = () => {
      const tags = parseTags(input.value);
      picked.replaceChildren(...tags.map(name => el('button', { type: 'button', class: 'tag-selected-chip', 'aria-label': `移除标签 ${name}`, 'data-tour': 'tag-chip', onClick: () => {
        input.value = parseTags(input.value).filter(tag => tag !== name).join('，');
        input.dispatchEvent(new Event('input', { bubbles: true })); paint();
      } }, name, el('span', { class: 'tag-remove', 'aria-hidden': true }, '×'))));
      picked.hidden = !tags.length;
    };
    const sync = () => {
      const selected = new Set(parseTags(input.value));
      for (const [name, chip] of chips) { chip.setAttribute('aria-pressed', String(selected.has(name))); chip.classList.toggle('selected', selected.has(name)); }
      paint();
    };
    const search = el('input', { type: 'search', placeholder: '搜索标签', 'aria-label': '搜索已有标签', onInput: () => draw() });
    const draw = () => {
      const names = tagNames(state, scope), query = search.value.trim().toLocaleLowerCase(); chips.clear();
      list.replaceChildren(...names.filter(name => name.toLocaleLowerCase().includes(query)).map(name => {
        const chip = button(name, () => {
          const selected = parseTags(input.value), has = selected.includes(name);
          if (!has && selected.length >= 100) return notify('每份作品最多添加 100 个标签。', true);
          input.value = (has ? selected.filter(t => t !== name) : [...selected, name]).join('，');
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }, { class: 'tag-chip', 'aria-pressed': false }); chips.set(name, chip); return chip;
      }));
      if (!chips.size) list.append(el('small', {}, names.length ? '没有匹配标签，可更换关键词或直接输入新标签。' : '暂无已有标签，可直接输入新标签。'));
      sync();
    };
    // 回车或逗号即确认一个标签，继续输入就是下一个。
    input.addEventListener('keydown', e => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      input.value = parseTags(input.value).join('，');
      paint();
    });
    input.addEventListener('input', e => {
      const value = e.target.value;
      if (/[,，\n]$/.test(value)) {
        input.value = parseTags(value).join('，'); e.target.value = input.value;
        paint();
      }
      sync();
    });
    // 兼容粘贴“a,b,c”与从别处带回已选标签的情形。
    input.addEventListener('paste', () => setTimeout(() => { input.value = parseTags(input.value).join('，'); sync(); }, 0));
    panel.append(search, list); draw(); paint();
    return el('div', { class: 'tag-editor' }, menu, picked);
  }
  function libraryItems(scope) { return scope === 'stories' ? filterStories(state, { category, tag, query }) : filterScripts(state, { tag: scriptTag, query: scriptQuery }); }
  function clearSelection(scope) { selections[scope].ids.clear(); updateSelection(scope); }
  function updateSelection(scope) {
    const selection = selections[scope], allowed = new Set(libraryItems(scope).map(item => item.id));
    for (const key of selection.ids) if (!allowed.has(key)) selection.ids.delete(key);
    const count = shadow.querySelector(`[data-selection-count="${scope}"]`), remove = shadow.querySelector(`[data-selection-delete="${scope}"]`);
    if (count) count.textContent = `已选 ${selection.ids.size} 项`;
    if (remove) remove.disabled = !selection.ids.size || Boolean(task) || editing;
    const all = shadow.querySelector(`[data-selection-all="${scope}"]`);
    if (all) { all.textContent = allowed.size && [...allowed].every(key => selection.ids.has(key)) ? '取消全选' : '全选'; all.disabled = !allowed.size || Boolean(task) || editing; }
  }
  function selectionToggle(scope) { return button(selections[scope].active ? '取消多选' : '多选', () => { selections[scope].active = !selections[scope].active; clearSelection(scope); render(); }, { class: 'text-button', disabled: Boolean(task) || editing }); }
  function selectionCheckbox(scope, item) { return selections[scope].active ? el('input', { class: 'library-select', type: 'checkbox', value: item.id, 'data-selection-scope': scope, 'aria-label': '选择' + item.title, checked: selections[scope].ids.has(item.id), onChange: e => { e.target.checked ? selections[scope].ids.add(item.id) : selections[scope].ids.delete(item.id); updateSelection(scope); } }) : null; }
  function selectionBar(scope) {
    if (!selections[scope].active) return null;
    updateSelection(scope);
    const selection = selections[scope];
    const ids = libraryItems(scope).map(item => item.id), allSelected = ids.length > 0 && ids.every(key => selection.ids.has(key));
    return el('div', { class: 'selection-bar' }, button(allSelected ? '取消全选' : '全选', () => {
      const visible = libraryItems(scope).map(item => item.id);
      selection.ids = visible.length && visible.every(key => selection.ids.has(key)) ? new Set() : new Set(visible);
      for (const check of shadow.querySelectorAll(`.library-select[data-selection-scope="${scope}"]`)) check.checked = selection.ids.has(check.value);
      updateSelection(scope);
    }, { 'data-selection-all': scope, disabled: !ids.length || Boolean(task) || editing }), el('span', { 'data-selection-count': scope, role: 'status' }, `已选 ${selection.ids.size} 项`), scope === 'stories' ? button('批量重套美化', () => bulkRestyle(selection), { class: 'text-button', disabled: !selection.ids.size || Boolean(task) || editing }) : null, button('删除选中', () => {
      updateSelection(scope);
      const ids = [...selection.ids]; if (!ids.length) return;
      confirm(scope === 'stories' ? '删除选中故事' : '删除选中剧本', `确认删除选中的 ${ids.length} 项${scope === 'stories' ? '及其全部章节' : '？已生成故事不受影响'}${scope === 'stories' ? '？' : ''}`, async () => {
        await commitLibrary(currentState => deleteCollectionPatch(currentState, scope, ids, libraryItems(scope).map(item => item.id)));
        if (scope === 'stories' && ids.includes(storyId) && !current()) { storyId = null; chapterIndex = 0; }
        selection.active = false; clearSelection(scope);
      });
    }, { class: 'text-button', 'data-selection-delete': scope, disabled: !selection.ids.size || Boolean(task) || editing }));
  }
  function manageTaxonomy(scope) {
    if (task || editing) return notify('请先结束生成或保存章节编辑。', true);
    const isCategory = scope === 'categories', title = isCategory ? '分类' : '标签', selected = new Set();
    const body = el('div', { class: 'choice-list taxonomy-list' }); let pop;
    const rows = () => isCategory ? state.categories : tagNames(state, scope).map(name => ({ id: name, name }));
    const reopen = () => setTimeout(() => manageTaxonomy(scope), 0);
    const rename = row => {
      pop.close(); ask('重命名' + title, row.name, async name => {
        await commitLibrary(s => isCategory ? categoryPatch(s, 'rename', [row.id], name) : tagPatch(s, scope, 'rename', [row.id], name));
        if (!isCategory) { if (scope === 'stories' && tag === row.name) tag = name; if (scope === 'scripts' && scriptTag === row.name) scriptTag = name; }
        clearSelection(isCategory ? 'stories' : scope); reopen();
      });
    };
    const remove = button('删除选中', () => {
      const ids = [...selected];
      confirm('删除' + title, `删除选中的 ${ids.length} 个${title}？只解除关联，作品会保留。`, async () => {
        await commitLibrary(s => isCategory ? categoryPatch(s, 'delete', ids) : tagPatch(s, scope, 'delete', ids));
        clearSelection(isCategory ? 'stories' : scope); pop.close(); reopen();
      });
    }, { disabled: true });
    const draw = () => { body.replaceChildren(...rows().map(row => el('div', { class: 'manage-row' }, el('input', { type: 'checkbox', 'aria-label': '选择' + row.name, checked: selected.has(row.id), onChange: e => { e.target.checked ? selected.add(row.id) : selected.delete(row.id); remove.disabled = !selected.size; } }), el('span', {}, row.name), button('改名', () => rename(row))))); };
    draw();
    pop = popup('管理' + title, body, [button('新建' + title, () => {
      pop.close(); ask('新建' + title, '', async name => { await commitLibrary(s => isCategory ? categoryPatch(s, 'create', [], name, id()) : tagPatch(s, scope, 'create', [name])); reopen(); });
    }), button('全选', () => { for (const row of rows()) selected.add(row.id); draw(); remove.disabled = !selected.size; }), remove, button('关闭', () => pop.close())]);
  }
  function organize(story) {
    let selectedIndex = story.id === storyId ? Math.min(chapterIndex, story.chapters.length - 1) : 0;
    let single = false, suggestedTitle = story.title;
    const titleForSelection = () => {
      if (!single) return story.title;
      const suffix = ' · 第 ' + (selectedIndex + 1) + ' 节';
      return story.title.slice(0, 120 - suffix.length) + suffix;
    };
    const title = el('input', { value: story.title, maxlength: 120 });
    const refreshTitle = () => {
      const next = titleForSelection();
      if (!title.value.trim() || title.value === suggestedTitle) title.value = next;
      suggestedTitle = next;
    };
    let range = null;
    if (story.chapters.length > 1) {
      const chapterSelect = el('select', { 'aria-label': '选择章节', onChange: e => { selectedIndex = Number(e.target.value); refreshTitle(); } },
        story.chapters.map((ch, i) => el('option', { value: i }, '第 ' + (i + 1) + ' 节 · ' + modeLabel(ch.mode || story.mode))));
      chapterSelect.value = String(selectedIndex); chapterSelect.hidden = true;
      const scope = el('select', { 'aria-label': '保存范围', onChange: e => { single = e.target.value === 'single'; chapterSelect.hidden = !single; refreshTitle(); } },
        el('option', { value: 'all' }, '整篇'), el('option', { value: 'single' }, '单独一节'));
      range = el('div', { class: 'field' }, el('span', { class: 'field-label' }, '保存范围'), el('div', { class: 'save-range' }, scope, chapterSelect));
    }
    const tags = el('input', { value: story.tags.join('，'), placeholder: '用逗号分隔，如：现代，甜，已完结' });
    const lastCategories = (state.settings.lastStoryCategoryIds || []).filter(key => state.categories.some(c => c.id === key));
    const initialCategories = enabled => !story.saved && enabled && state.settings.lastStoryCategoryIds ? lastCategories : story.categoryIds;
    let categorySet = new Set(initialCategories(state.settings.useLastStoryCategories)), categoriesEdited = false;
    const remember = el('input', { type: 'checkbox', checked: state.settings.useLastStoryCategories === true, onChange: () => {
      if (!categoriesEdited) categorySet = new Set(initialCategories(remember.checked));
      paintCategories();
    } });
    const names = () => state.categories.filter(c => categorySet.has(c.id)).map(c => c.name).join('、') || '未分类';
    const choices = dropdown('分类（多选）', names(), 'category-dropdown');
    const optionList = el('div', { class: 'category-options' });
    const empty = el('small', {}, '未选择分类时保存到未分类。');
    const search = el('input', { type:'search', placeholder:'搜索分类', 'aria-label':'搜索保存分类', onInput:() => paintCategories() });
    const paintCategories = () => {
      const query = search.value.trim().toLocaleLowerCase();
      const visible = state.categories.filter(c => c.name.toLocaleLowerCase().includes(query));
      optionList.replaceChildren(...visible.map(c => choiceRow(el('input', { type:'checkbox', checked:categorySet.has(c.id), 'aria-label':'归入' + c.name, onChange:e => {
        categoriesEdited = true;
        if (e.target.checked) categorySet.add(c.id); else categorySet.delete(c.id);
        choices.caption.textContent = names(); choices.caption.title = names();
      } }), c.name)));
      empty.hidden = visible.length > 0; empty.textContent = state.categories.length ? '没有匹配的分类。' : '未选择分类时保存到未分类。';
      choices.caption.textContent = names(); choices.caption.title = names();
    };
    choices.panel.append(search, optionList, el('div', {class:'category-create-row'}, empty, button('新建分类', () => addCategory(created => {
      categoriesEdited = true; categorySet.add(created.id); search.value = ''; paintCategories(); setDropdownOpen(choices.menu, true);
    }), {class:'text-button'})));
    paintCategories();
    let pop,saving=false;
    const selectedStory = () => single ? singleChapterStory(story, selectedIndex, title.value.trim() || suggestedTitle) : { ...story, title: title.value.trim() || suggestedTitle };
    const saveStory=button('保存',()=>action(async()=>{
      const updated={...selectedStory(),tags:parseTags(tags.value),categoryIds:[...categorySet],saved:true,updatedAt:Date.now()};
      const controls=[...pop.querySelectorAll('input,textarea,select,button')].map(control=>[control,control.disabled]);
      saving=true;for(const [control] of controls)control.disabled=true;saveStory.textContent='保存中…';
      try{
        await new Promise(resolve=>setTimeout(resolve,0));
        await commitLibrary(s => ({
          stories: single ? [updated, ...s.stories] : s.stories.map(item => item.id === updated.id ? updated : item),
          settings: { ...catalogSettings(s, 'stories', updated.tags), useLastStoryCategories: remember.checked, lastStoryCategoryIds: updated.categoryIds.slice() }
        }));
        const titleChanged=updated.title!==story.title;
        if (!single) { Object.assign(story,updated);state.stories=state.stories.map(item=>item.id===story.id?story:item); }
        pop.close();
        // Collection metadata does not change the reading document. Keep its
        // connected iframe, scroll and scripts unless the title actually changed.
        if(tab!=='generate'||storyId!==story.id||(!single && titleChanged))render();
        notify('已保存到收藏。');
      }finally{saving=false;for(const [control,disabled] of controls)control.disabled=disabled;saveStory.textContent='保存';if(!store.health.writable)applyReadOnly();}
    }),{class:'primary'});
    const categoryHeader = el('div', { class: 'save-category-heading' }, el('span', { class: 'field-label' }, '分类'),
      el('label', { class: 'check-row' }, remember, '使用上次分类'));
    pop = popup('保存番外', el('div', {}, range, label(story.chapters.every(ch => (ch.mode || story.mode) === 'phone') ? '收藏名称' : '标题', title), el('div', { class: 'field' }, categoryHeader, choices.menu), tagEditor('stories', tags)), [button('取消', () => pop.close()),saveStory]);
    pop.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
    const exportButton = button('导出', () => exportStory(selectedStory()), { class: 'text-button save-story-export', disabled: !story.chapters.length });
    const heading = pop.querySelector('.popup-heading');
    heading.insertBefore(exportButton, heading.lastElementChild);
  }
  function exportStory(story) {
    const snapshot = clone(story), error = el('p', { class: 'form-error', hidden: true, role: 'alert' });
    const exportFile = format => action(async () => {
      error.hidden = true; pop.inert = true;
      try {
        const file = format === 'txt' ? await storyTextFile(state, snapshot, undefined, phoneRenderOptions(snapshot)) : storyHtmlFile(state, snapshot, phoneRenderOptions(snapshot));
        download(file.content, file.name, file.type); pop.close(); notify('整篇番外已导出。');
      } catch (e) { error.textContent = e.message; error.hidden = false; }
      finally { pop.inert = false; }
    });
    const pop = popup('导出番外', el('div', {}, el('p', {}, '按章节顺序导出整篇番外。'), error), [
      button('取消', () => pop.close()), button('HTML', () => exportFile('html'), { class: 'primary' }),
      canExportText(snapshot) ? button('TXT', () => exportFile('txt'), { class: 'outline' }) : null,
    ]);
  }
  function copyStory(story) {
    const write = async (kind, all) => {
      if (task || editing) return notify('请先结束生成或保存编辑。');
      let value = '';
      if (kind === 'reader') {
        const themeForChapter = ch => resolveChapterTheme(state, story, ch);
        value = renderReader(story, themeForChapter(story.chapters[chapterIndex ?? 0] || {}), all ? null : chapterIndex, themeForChapter, null, { followFont: state.settings.followFont !== false, cardScripts: state.settings.cardScripts === true, readScale: state.settings.readScale, readingFontSize: { prose: state.settings.proseFontSize, phone: state.settings.phoneFontSize }, phoneTheme: resolveTheme(state, 'phone', state.settings.phoneTheme), ...phoneRenderOptions(story) });
      }
      else value = kind === 'code' ? storySourceText(story, { all, chapterIndex }) : storyPlainText(story, { all, chapterIndex });
      try { if (!value.trim()) throw new Error('没有可复制的内容。'); await navigator.clipboard.writeText(value); pop.close(); notify('已复制。'); }
      catch { popup('手动复制', el('textarea', { rows: 12, value: value || '', readonly: true })); }
    };
    const single = story.mode === 'html' || story.chapters.length <= 1;
    let pop;
    pop = popup('复制番外', single ? el('div', { class: 'choice-list' },
      button('文本', () => write('text', false), { 'data-tour': 'copy-text' }),
      button('源码', () => write('code', false), { 'data-tour': 'copy-code' }),
      button('阅读页 HTML', () => write('reader', false)))
      : el('div', { class: 'choice-list' },
        button('文本·本节', () => write('text', false), { 'data-tour': 'copy-text' }),
        button('文本·整篇', () => write('text', true)),
        button('源码·本节', () => write('code', false), { 'data-tour': 'copy-code' }),
        button('源码·整篇', () => write('code', true)),
        button('阅读页·整篇', () => write('reader', true))));
  }
  // 外部导入：文本原样进入正文，源码按 <小手机> / <瞬息-html> 解析后混排渲染。
  function importExternal() {
    if (task || editing) return notify('请先结束生成或保存编辑。');
    const file = el('input', { type: 'file', accept: '.txt,.md,.markdown,.text,.html,.htm,text/plain,text/markdown', hidden: true, onChange: e => {
      const picked = e.target.files?.[0];
      fileName.textContent = picked ? picked.name : '未选择文件'; chosen = picked || null;
      if (picked && !titleInput.value.trim()) titleInput.value = picked.name.replace(/\.(txt|md|markdown|text|html|htm)$/i, '').trim().slice(0, 120);
    } });
    const fileName = el('small', { class: 'muted' }, '未选择文件');
    const titleInput = el('input', { value: '', maxlength: 120, placeholder: '导入后的标题，留空就用文件名' });
    const paste = el('textarea', { rows: 6, placeholder: '没有文件时，也可以直接粘贴文本或源码' });
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    let chosen = null, kind = 'mixed', destination = 'new';
    const current0 = current(), canAppend = Boolean(current0 && current0.mode !== 'html' && current0.chapters.length && current0.chapters.at(-1).complete);
    const kindChoice = singleChoice('导入方式', [{ value: 'mixed', label: '源码 · 识别格式' }, { value: 'prose', label: '文本 · 原样显示' }], 'mixed', value => { kind = value; });
    const destChoice = singleChoice('导入到', canAppend ? [{ value: 'new', label: '新建一篇番外' }, { value: 'append', label: '追加到当前番外' }] : [{ value: 'new', label: '新建一篇番外' }], 'new', value => { destination = value; });
    let pop;
    const doImport = button('导入', () => action(async () => {
      error.hidden = true;
      let text = chosen ? await chosen.text() : paste.value;
      text = String(text || '').replace(/\r\n?/g, '\n').trim();
      if (!text) throw new Error('先选一个文本文件，或把内容粘贴到输入框。');
      if (text.length > 1000000) throw new Error('内容超过 1 MB，请拆分后再导入。');
      doImport.disabled = true;
      try {
        const mode = kind === 'prose' ? 'prose' : 'mixed';
        // 整份 HTML 文件没有混合标记时，当成一张网页卡片来渲染，而不是把标签按正文显示。
        const bareHtml = mode === 'mixed' && !/小手机|瞬息-html|瞬息html|shunxi-html|网页卡片|html卡片/i.test(text) && /^\s*</.test(text);
        const content = bareHtml ? `<瞬息-html>\n${text}\n</瞬息-html>` : text;
        const settings = clone(state.settings);
        const theme = resolveTheme(state, mode, settings.proseTheme);
        // 外部导入不需要角色上下文：没打开聊天时也要能落地，缺快照就留空。
        let snapshot = current0?.snapshot || null;
        if (!snapshot) { try { snapshot = await host.snapshot(settings); } catch { snapshot = null; } }
        const names = { character: snapshot?.character?.name, persona: snapshot?.persona?.name };
        const chapter = { content, sourceContent: '', readingRegex: [], stickerSnapshot: captureStickerSnapshot(content, settings.stickers, names), instruction: '', complete: true, mode, themeId: theme.id, readingTheme: captureReadingTheme(theme, mode), wordCount: contentLength(content, mode, names), targetWords: 0 };
        const title = (titleInput.value.trim() || (chosen ? chosen.name.replace(/\.(txt|md|markdown|text|html|htm)$/i, '').trim() : '') || '导入番外').slice(0, 120);
        if (destination === 'append' && current0) {
          appendChapter(current0, chapter);
          current0.updatedAt = Date.now();
          storyId = current0.id; chapterIndex = current0.chapters.length - 1;
        } else {
          const story = newStory({ title, prompt: '外部导入', mode, themeId: theme.id, snapshot });
          appendChapter(story, chapter);
          // 导入的内容是有意留下的成品，直接进收藏，不按临时草稿处理。
          story.saved = true;
          state.stories.unshift(story); storyId = story.id; chapterIndex = 0;
        }
        await persist(); pop.close(); render(); notify(`已导入「${title}」。`);
      } finally { doImport.disabled = false; }
    }), { class: 'primary' });
    pop = popup('导入番外', el('div', {},
      el('p', {}, '选一个本地文本文件或直接粘贴，导入后会出现在番外结果区。'),
      el('div', { class: 'actions' }, button('选择文件', () => file.click(), { class: 'outline' }), fileName), file,
      label('标题', titleInput), label('粘贴', paste),
      dropdownField('导入方式', kindChoice), dropdownField('导入到', destChoice), error),
      [button('取消', () => pop.close()), doImport]);
  }
  // 章节的阅读主题是生成时冻结的快照；换美化后旧番外不会自动升级，
  // 这个入口按当前设置重拍快照（结构级原始规则一并带上），只动样式不动内容。
  function applyReadingTheme(story, { onlyFollowing = false } = {}) {
    let count = 0;
    for (const ch of story.chapters) {
      const mode = ch.mode || story.mode;
      if (mode === 'html') continue;
      // “仍跟随作品主题”＝没被单独换过主题的章节
      if (onlyFollowing && (ch.themeId || story.themeId) !== story.themeId) continue;
      const theme = resolveTheme(state, mode, state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme']);
      ch.themeId = theme.id;
      ch.readingTheme = captureReadingTheme(theme, mode);
      count++;
    }
    return count;
  }
  function restyleStory(story) {
    const rows = story.chapters.filter(ch => (ch.mode || story.mode) !== 'html');
    if (story.mode === 'html' || !rows.length) return notify('这篇是 HTML 作品，没有阅读主题可套用。');
    confirm('重新套用美化', `用当前的正文／小手机主题刷新 ${rows.length} 个章节的阅读样式？只改外观，内容不变。`, async () => {
      const count = applyReadingTheme(story);
      story.updatedAt = Date.now();
      await persist(); render(); notify(`已按当前美化刷新 ${count} 节阅读样式。`);
    });
  }
  function bulkRestyle(selection) {
    const targets = [...selection.ids].map(key => state.stories.find(s => s.id === key)).filter(s => s && s.mode !== 'html' && s.chapters.some(ch => (ch.mode || s.mode) !== 'html'));
    if (!targets.length) return notify('选中的条目里没有可刷新的章节。');
    let pop;
    const runBulk = onlyFollowing => action(async () => {
      for (const b of pop.querySelectorAll('.actions button')) b.disabled = true;
      let chapters = 0;
      for (const story of targets) chapters += applyReadingTheme(story, { onlyFollowing });
      if (!chapters) { pop.close(); render(); return notify('这些章节都单独设置过主题；选「全部章节刷新」可强制覆盖。', true); }
      for (const story of targets) story.updatedAt = Date.now();
      await persist(); pop.close(); selection.active = false; clearSelection('stories'); render(); notify(`已按当前美化刷新 ${targets.length} 篇作品的 ${chapters} 节。`);
    });
    pop = popup('批量重套美化', el('p', {}, `用当前的正文／小手机主题刷新选中的 ${targets.length} 篇作品。只改外观，内容不变。`), [
      button('取消', () => pop.close()),
      button('仅跟随作品主题的章节', () => runBulk(true), { class: 'outline', title: '跳过单独换过主题的章节' }),
      button('全部章节刷新', () => runBulk(false), { class: 'primary' }),
    ]);
  }
  // 续写被“最后一节未完成”拦住：直接给两个处理动作，不再只留一句提示。
  function incompleteLastChapter(story) {
    const last = story.chapters.at(-1);
    const names = { character: story.snapshot?.character?.name, persona: story.snapshot?.persona?.name };
    let pop;
    const lock = () => { for (const b of pop.querySelectorAll('.actions button')) b.disabled = true; };
    const mark = button('标记完成并续写', () => action(async () => {
      lock();
      const mode = last.mode || story.mode;
      try { const size = contentLength(last.content, mode, names); if (mode === 'phone') last.messageCount = size; else last.wordCount = size; } catch { /* 内容不合规时保留原计数，编辑里仍能修正 */ }
      last.complete = true; story.updatedAt = Date.now();
      await persist(); pop.close(); run(true);
    }), { class: 'primary' });
    const drop = button('删除该节并续写', () => action(async () => {
      if (story.chapters.length <= 1) { notify('只剩这一节，删掉就没内容了；请用「标记完成」。', true); return; }
      lock();
      invalidateSummaries(story, story.chapters.length - 1);
      story.chapters.pop(); story.updatedAt = Date.now();
      chapterIndex = Math.max(0, story.chapters.length - 1);
      await persist(); pop.close(); run(true);
    }));
    pop = popup('最后一节未完成', el('p', {}, `「${story.title}」的最后一节还没标记完成。为避免接在半截内容后续写，先选一种处理。`), [button('取消', () => pop.close()), drop, mark]);
    if (story.chapters.length <= 1) drop.disabled = true;
  }
  function deleteStory(story) {
    const whole = () => confirm(story.mode === 'html' ? '删除 HTML 作品' : '删除整篇番外', `删除「${story.title}」及全部章节？`, async () => {
      await commitLibrary(s => deleteCollectionPatch(s, 'stories', [story.id], [story.id]));
      storyId = null; chapterIndex = 0;
    });
    if (story.mode === 'html' || !story.chapters.length) return whole();
    const chapterId = story.chapters[chapterIndex]?.id;
    let pop; pop = popup('删除内容', el('p', {}, '删除后无法在插件内撤销。可以先到设置导出备份。'), [
      button('删除本节', () => {
        if (story.chapters.length <= 1) return;
        pop.close(); confirm('删除本节', `删除第 ${chapterIndex + 1} 节？后续章节不会自动重写。`, async () => {
          const target = state.stories.find(s => s.id === story.id), index = target?.chapters.findIndex(ch => ch.id === chapterId) ?? -1;
          // Recheck after confirmation; a stale dialog must never remove the last chapter.
          if (!target || target.chapters.length <= 1 || index < 0) return;
          invalidateSummaries(target, index); target.chapters.splice(index, 1); target.updatedAt = Date.now();
          chapterIndex = Math.max(0, index - 1); await persist();
        });
      }, { disabled: story.chapters.length <= 1 }),
      button('删除整篇', () => { pop.close(); whole(); })
    ]);
  }
  function categoryItems() { return [...(state.categories.length ? [{ id: 'all', name: '全部' }, ...state.categories] : []), { id: 'uncategorized', name: '未分类' }]; }
  function chooseCategory(value) { clearSelection('stories'); category = value; render(); }
  function addCategory(onCreated) { ask('新建分类', '', async name => { const key=id(); await commitLibrary(s => categoryPatch(s,'create',[],name,key)); if (typeof onCreated === 'function') onCreated(state.categories.find(c=>c.id===key)); }); }
  function manageCategories() { manageTaxonomy('categories'); }
  function storyRows() {
    const stories = filterStories(state, { category, tag, query });
    if (!stories.length) return [el('div', { class: 'empty-state' }, el('h2', {}, '这里还没有故事'), el('p', {}, '换个分类或标签看看，或生成新的番外。'))];
    return stories.map(story => el('article', { class: 'story-row' + (selections.stories.active ? ' selection-row' : '') }, selectionCheckbox('stories',story), button(story.title, () => { if (task) return notify('请先完成当前生成。'); storyId = story.id; chapterIndex = Math.max(0, story.chapters.length - 1); tab = 'generate'; continuationOpen = false; render(); }, { class: 'story-title', disabled: selections.stories.active }),
      el('span', { class: 'story-meta' }, `${story.mode === 'html' ? '独立作品' : `${story.chapters.length} 节`} · ${new Set(story.chapters.map(ch => ch.mode || story.mode)).size > 1 ? '混合' : modeLabel(story.chapters[0]?.mode || story.mode)}`,
        (() => { const family = branchesOf(state.stories, story); return family.length > 1 ? ` · ${story.branch.through ? `第 ${story.branch.through} 节分出` : '源'} · 同组 ${family.length} 篇` : ''; })()),
      el('span', { class: 'story-categories' }, story.categoryIds.map(key => state.categories.find(c => c.id === key)?.name).filter(Boolean).join(' / ') || '未分类'),
      el('span', { class: 'story-tags' }, story.tags.slice(0, 3).join(' · ')),
      button('续写', () => { if (task) return notify('请先完成当前生成。'); if (!story.chapters.length) return notify('这篇番外还没有章节。'); storyId = story.id; chapterIndex = story.chapters.length - 1; tab = 'generate'; continuationOpen = true; render(); }, { class: 'text-button', 'aria-label': `续写${story.title}`, disabled: selections.stories.active || Boolean(task) }),
      button('⋯', () => organize(story), { 'aria-label': `整理${story.title}`, class: 'icon-button', disabled: selections.stories.active })));
  }
  async function commitScripts(collections) {
    if (task) throw new Error('请等待当前生成完成，再保存或删除剧本。');
    await persist();
    if (collections.scripts) collections = {...collections,settings:catalogSettings(state,'scripts',collections.scripts.flatMap(item=>item.tags))};
    await store.save({ ...state, ...collections });
    Object.assign(state, collections);
  }
  function saveComposerScript() {
    const content = state.draft.prompt;
    if (!content.trim()) return notify('先写下想保存的番外指令。');
    let draft = state.scriptDrafts.find(d => !d.scriptId && d.content === content && d.mode === state.draft.mode);
    if (!draft) { draft = newScriptDraft({ content, mode: state.draft.mode }); state.scriptDrafts.push(draft); scheduleSave(); }
    editScriptDraft(draft);
  }
  function saveStoryAsScript(story) {
    const content = String(story.prompt || '').trim();
    if (!content) return notify('这篇番外没有保存设定，无法存成剧本。');
    let draft = state.scriptDrafts.find(d => !d.scriptId && d.content === content);
    if (!draft) {
      draft = newScriptDraft({ content, mode: story.mode });
      draft.title = story.title.slice(0, 120);
      draft.tagsText = story.tags.join('，');
      state.scriptDrafts.push(draft);
      scheduleSave();
    }
    editScriptDraft(draft);
  }
  function startScript(script = null) {
    if (!script) {
      const pending = state.scriptDrafts.filter(d => !d.scriptId || !state.scripts.some(s => s.id === d.scriptId));
      if (pending.length) {
        let pop; pop = popup('新建剧本', el('div', { class: 'choice-list' },
          button('新建空白剧本', () => { pop.close(); const draft = newScriptDraft(); state.scriptDrafts.push(draft); scheduleSave(); editScriptDraft(draft); }),
          pending.map(d => button(`继续编辑 · ${d.title || '未命名剧本'}`, () => { pop.close(); editScriptDraft(d); }))));
        return;
      }
    }
    let draft = state.scriptDrafts.find(d => d.scriptId === (script?.id || ''));
    if (!draft) { draft = newScriptDraft({ script }); state.scriptDrafts.push(draft); scheduleSave(); }
    editScriptDraft(draft);
  }
  function editScriptDraft(draft) {
    const update = (key, value) => { draft[key] = value; scheduleSave(); };
    const title = el('input', { value: draft.title, maxlength: 120, onInput: e => update('title', e.target.value) });
    const content = el('textarea', { rows: 10, value: draft.content, onInput: e => update('content', e.target.value) });
    const tags = el('input', { value: draft.tagsText, placeholder: '用逗号分隔，如：小手机，甜', onInput: e => update('tagsText', e.target.value) });
    const mode = singleChoice('生成方式', ['any', 'prose', 'mixed', 'phone', 'html'].map(value => ({ value, label: scriptModeLabel(value) })), draft.mode, value => update('mode', value));
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    let pop; pop = popup(draft.scriptId ? '编辑剧本' : '新建剧本', el('div', {}, label('名称', title), label('指令内容', content), tagEditor('scripts', tags), dropdownField('生成方式', mode), error), [
      button('删除草稿', () => { pop.close(); confirm('删除剧本草稿', '删除这份未完成的编辑？已保存的剧本不受影响。', async () => {
        await commitScripts({ scriptDrafts: state.scriptDrafts.filter(d => d.id !== draft.id) });
      }); }),
      button('关闭', () => pop.close()), button('保存', () => action(async () => {
        pop.inert = true;
        try {
          const next = saveScriptDraft(state, draft.id);
          await commitScripts({ scripts: next.scripts, scriptDrafts: next.scriptDrafts });
          pop.close(); render(); notify('剧本已保存。');
        } catch (e) { error.hidden = false; error.textContent = e.message; report(e, '保存剧本'); }
        finally { pop.inert = false; }
      }), { class: 'primary' })], 'script-editor');
    title.focus();
  }
  function importScripts() {
    let rows = null, request = 0, pop;
    const result = el('div', { class: 'script-import-result', 'aria-live': 'polite' });
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    const submit = button('确认导入', () => action(async () => {
      if (!rows) return;
      pop.inert = true;
      try {
        const next = prepareScriptImport(state, rows);
        await commitScripts({ scripts: next.scripts });
        pop.close(); render(); notify(`已导入 ${next.added.length} 份剧本${next.skipped ? `，跳过 ${next.skipped} 份重复剧本` : ''}。`);
      } catch (e) { error.hidden = false; error.textContent = e.message; }
      finally { pop.inert = false; }
    }), { class: 'primary', disabled: true });
    const fileInput = el('input', { type: 'file', accept: '.json,application/json', onChange: async e => {
      const file = e.target.files?.[0], current = ++request;
      rows = null; submit.disabled = true; result.replaceChildren(); error.hidden = true;
      if (!file) return;
      try {
        if (file.size > 50000000) throw new Error('剧本文件请小于 50 MB。');
        const source = await file.text(); if (current !== request || !pop.isConnected) return;
        let raw; try { raw = JSON.parse(source.replace(/^\uFEFF/, '')); } catch { throw new Error('文件不是有效 JSON，请按格式样例转换后再导入。'); }
        rows = parseScriptImport(raw); const next = prepareScriptImport(state, rows);
        result.append(el('p', {}, `共 ${rows.length} 条，将新增 ${next.added.length} 条，跳过重复 ${next.skipped} 条。`),
          el('div', { class: 'choice-list' }, next.added.slice(0, 20).map(s => el('p', {}, s.title))),
          next.added.length > 20 ? el('small', {}, `其余 ${next.added.length - 20} 条将一并导入。`) : null);
        submit.disabled = !next.added.length;
      } catch (e) { rows = null; error.hidden = false; error.textContent = e.message; }
    } });
    pop = popup('导入剧本', el('div', {}, label('选择 JSON 文件', fileInput),
      el('p', { class: 'muted' }, '使用瞬息标准格式，可导入单条剧本或剧本合集。已有剧本不会被覆盖。'), result, error),
      [button('取消', () => pop.close()), submit]);
    pop.addEventListener('cancel', e => { if (pop.inert) e.preventDefault(); });
  }
  function useScript(script) {
    if (task || editing) return notify('请先结束当前生成或章节编辑。');
    const apply = async () => {
      if (task || editing) throw new Error('请先结束当前生成或章节编辑。');
      state.draft = scriptToPrompt(script, state.draft); await persist();
      storyId = null; chapterIndex = 0; continuationOpen = false; generationError = null; tab = 'generate';
      render(); content.scrollTop = 0;
    };
    if (state.draft.prompt && state.draft.prompt !== script.content) confirm('使用剧本', '指令框里已有其他内容，是否替换为这个剧本？', apply);
    else action(apply);
  }
  function deleteScript(script) {
    confirm('删除剧本', `删除「${script.title}」？已生成的故事会保留。`, async () => {
      await commitScripts({ scripts: state.scripts.filter(s => s.id !== script.id) });
    });
  }
  function viewScript(script) {
    let pop; pop = popup(script.title, el('div', {}, el('p', { class: 'muted' }, [scriptModeLabel(script.mode), ...script.tags].join(' · ')),
      label('指令内容', el('textarea', { rows: 12, value: script.content, readonly: true }))), [
      button('删除', () => { pop.close(); deleteScript(script); }), button('编辑', () => { pop.close(); startScript(script); }),
      button('使用剧本', () => { pop.close(); useScript(script); }, { class: 'primary', disabled: Boolean(task) || editing })], 'script-detail');
  }
  function scriptRows() {
    const scripts = filterScripts(state, { tag: scriptTag, query: scriptQuery });
    if (!scripts.length) return [el('div', { class: 'empty-state' }, el('h2', {}, '这里还没有剧本'), el('p', {}, '新建一份剧本，或换个标签、关键词看看。'))];
    return scripts.map(script => el('article', { class: 'story-row script-row' + (selections.scripts.active ? ' selection-row' : '') }, selectionCheckbox('scripts',script), button(script.title, () => viewScript(script), { class: 'story-title', disabled: selections.scripts.active }),
      el('span', { class: 'story-meta' }, scriptModeLabel(script.mode)), el('span', { class: 'script-excerpt' }, script.content),
      el('span', { class: 'story-tags' }, script.tags.slice(0, 3).join(' · ')), button('⋯', () => viewScript(script), { 'aria-label': `查看${script.title}`, class: 'icon-button', disabled: selections.scripts.active })));
  }
  function scriptsPage() {
    const tags = tagNames(state,'scripts');
    if (!tags.includes(scriptTag)) scriptTag = '';
    const list = el('div', { class: 'story-list' }, scriptRows());
    const search = el('input', { type: 'search', placeholder: '搜索剧本', value: scriptQuery, 'aria-label': '搜索剧本', onInput: e => { clearSelection('scripts'); scriptQuery = e.target.value; list.replaceChildren(...scriptRows()); updateSelection('scripts'); } });
    return el('section', { class: 'page library-main scripts-page' }, el('div', { class: 'page-heading' }, el('h1', {}, '剧本收藏'), selectionToggle('scripts')), search,
      el('div', { class: 'library-tools' }, button('＋ 新建剧本', () => startScript()), button('导入剧本', importScripts), button('管理标签',()=>manageTaxonomy('scripts'))),
      libraryFilterRow('标签', [{ value: '', name: '全部' }, ...tags.map(t => ({ value: t, name: t }))].map(t => button(t.name, () => { clearSelection('scripts'); scriptTag = t.value; render(); }, { 'aria-pressed': scriptTag === t.value, class: scriptTag === t.value ? 'active' : '' })), 'tag-filter', 'scripts-tags'), selectionBar('scripts'), list);
  }
  function libraryFilterRow(title, controls, className, key = className) {
      filterExpanded[key] ??= false;
      const strip = el('div', { id: `shunxi-filter-${key}`, class: 'filter-strip', role: 'group', 'aria-label': `${title}筛选` }, controls);
      const toggle = button(chevron('doubleDown'), () => { filterExpanded[key] = !filterExpanded[key]; layout(); }, { class: 'filter-toggle', 'aria-controls': strip.id, 'aria-expanded': filterExpanded[key], 'aria-label': `${filterExpanded[key] ? '收起' : '展开'}${title}`, hidden: true });
      let lastWidth = -1;
      const layout = width => {
        if (!strip.isConnected || width !== undefined && width === lastWidth) return;
        lastWidth = strip.getBoundingClientRect().width;
        controls.forEach(control => { control.hidden = false; });
        const firstTop = controls[0]?.offsetTop;
        const overflow = controls.filter(control => control.offsetTop > firstTop + 1);
        toggle.hidden = !overflow.length;
        toggle.setAttribute('aria-expanded', String(filterExpanded[key]));
        toggle.setAttribute('aria-label', `${filterExpanded[key] ? '收起' : '展开'}${title}`);
        if (!filterExpanded[key]) overflow.forEach(control => { control.hidden = true; });
      };
      filterLayouts.set(strip, layout); filterObserver.observe(strip);
      requestAnimationFrame(() => layout());
      return el('div', { class: `filter-row ${className}` }, el('span', { class: 'filter-label' }, title), strip, toggle);
  }
  function libraryPage() {
    const categories = categoryItems(); if (!categories.some(c => c.id === category)) category = state.categories.length ? 'all' : 'uncategorized';
    const tags = tagNames(state,'stories'); if (!tags.includes(tag)) tag = '';
    const list = el('div', { class: 'story-list' }, storyRows());
    const search = el('input', { type: 'search', placeholder: '搜索番外', value: query, 'aria-label': '搜索番外', onInput: e => { clearSelection('stories'); query = e.target.value; list.replaceChildren(...storyRows()); updateSelection('stories'); } });
    return el('section', { class: 'page library-main' }, el('div', { class: 'page-heading' }, el('h1', {}, '故事收藏'), selectionToggle('stories')), search,
      el('div', { class: 'library-tools' }, button('管理分类', manageCategories), button('管理标签',()=>manageTaxonomy('stories'))),
      libraryFilterRow('分类', categories.map(c => button(c.name, () => chooseCategory(c.id), { 'aria-pressed': category === c.id, class: category === c.id ? 'active' : '' })), 'category-filter'),
      libraryFilterRow('标签', [{ value: '', name: '全部' }, ...tags.map(t => ({ value: t, name: t }))].map(t => button(t.name, () => { clearSelection('stories'); tag = t.value; render(); }, { 'aria-pressed': tag === t.value, class: tag === t.value ? 'active' : '' })), 'tag-filter'), selectionBar('stories'), list);
  }
  function sampleStory(mode) {
    const mixedPreview = `${PROSE_PREVIEW_CONTENT}\n\n<小手机>\n[私聊]\n[char|21:40|今晚的雨好像不会停。]\n[user|21:41|那就别走了。]\n</小手机>\n\n<瞬息-html>\n<div class="demo-card"><span class="demo-kicker">今夜天气</span><strong>18°C · 小雨</strong><span class="demo-note">风从江面吹过来</span></div>\n<style>.demo-card{display:grid;gap:6px;padding:20px 22px;border-radius:18px;background:linear-gradient(140deg,#eef2f5,#e2e8ef);color:#2b3138}.demo-kicker{font-size:11px;letter-spacing:.24em;opacity:.55}.demo-card strong{font-size:20px;font-weight:500}.demo-note{font-size:12px;opacity:.6}</style>\n</瞬息-html>`;
    return { title: mode === 'phone' ? '晚安之前' : PROSE_PREVIEW_TITLE, mode, snapshot: { character: { name: preview ? '林舟' : catalog.currentCharacter || '角色' } }, chapters: [{ complete: true, readingFontSize: state.settings[((mode === 'mixed' || mode === 'any') ? 'prose' : mode) + 'FontSize'], ...(mode === 'phone' ? { phoneAppearance: phoneAppearance(state.settings.phoneAppearance) } : {}), ...(mode === 'mixed' ? { phoneAppearance: phoneAppearance(state.settings.phoneAppearance) } : {}), content: mode === 'phone' ? serializePhone([...PHONE_EXAMPLES, { type: 'retract', sender: 'char', time: '23:54', text: '其实，只是想多听一会儿你的声音。' }]) : mode === 'mixed' ? mixedPreview : PROSE_PREVIEW_CONTENT }] };
  }
  async function savePhoneAppearance(value) {
    const previous = state.settings.phoneAppearance;
    state.settings.phoneAppearance = phoneAppearance(value);
    try { await persist(); }
    catch (error) {
      if (previous === undefined) delete state.settings.phoneAppearance;
      else state.settings.phoneAppearance = previous;
      store.checkpoint(state); throw error;
    }
  }
  function editPhoneRemark(refresh) {
    const input = el('input', { value: phoneAppearance(state.settings.phoneAppearance).remark, maxlength: 120, placeholder: '留空使用角色姓名' });
    const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    let pop; pop = popup('修改备注', el('div', {}, label('对方备注', input), error), [button('取消', () => pop.close()), button('确定', () => action(async () => {
      pop.inert = true;
      try { await savePhoneAppearance({ ...phoneAppearance(state.settings.phoneAppearance), remark: input.value }); pop.close(); refresh(); }
      catch (e) { error.hidden = false; error.textContent = e.message; }
      finally { pop.inert = false; }
    }), { class: 'primary' })]);
    pop.addEventListener('cancel', e => { if (pop.inert) e.preventDefault(); });
  }
  function editPhoneAvatars(refresh) {
    const values = phoneAppearance(state.settings.phoneAppearance), error = el('p', { class: 'form-error', role: 'alert', hidden: true });
    let pop, loading = 0;
    const fields = [['userAvatar', '我方头像'], ['charAvatar', '对方头像']].map(([key, title]) => {
      let request = 0;
      const fallback = key === 'userAvatar' ? USER_AVATAR : CHAR_AVATAR;
      const img = el('img', { alt: title, referrerpolicy: 'no-referrer', src: values[key] || fallback });
      const paint = value => { img.src = avatarUrl(value) || fallback; };
      const link = el('input', { type: 'url', value: values[key].startsWith('data:') ? '' : values[key], placeholder: values[key].startsWith('data:') ? '已选择本地图片，也可改填图片直链' : 'https://…', onInput: e => {
        request++; values[key] = e.target.value.trim(); paint(values[key]); error.hidden = true;
      } });
      const upload = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', hidden: true, onChange: async e => {
        const file = e.target.files?.[0], current = ++request; if (!file) return;
        loading++; error.hidden = true;
        try {
          const url = await avatarFile(file);
          if (current !== request || !pop.isConnected) return;
          values[key] = url; link.value = ''; link.placeholder = '已选择本地图片，也可改填图片直链'; paint(url);
        } catch (e) { if (current === request) { error.hidden = false; error.textContent = e.message; } }
        finally { loading--; upload.value = ''; }
      } });
      return el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, title), img, label(`${title}直链`, link),
        el('div', { class: 'actions' }, button('本地上传', () => upload.click(), { 'aria-label': `本地上传${title}` }),
          button('恢复默认', () => { request++; values[key] = ''; link.value = ''; link.placeholder = 'https://…'; paint(''); }, { 'aria-label': `恢复默认${title}` })), upload);
    });
    // 小手机背景图：仅支持直链（背景图不做本地压缩，避免画质损失）。
    const bgLink = el('input', { type: 'url', value: values.background.startsWith('data:') ? '' : values.background, placeholder: values.background.startsWith('data:') ? '已选择本地图片' : 'https://…（竖屏图效果最佳）', onInput: e => {
      values.background = e.target.value.trim(); error.hidden = true;
    } });
    // 磨砂强度滑杆（仅梦境白皮肤消费）与低性能模式开关
    const frostVal = el('span', { class: 'muted' }, values.frost ? Math.round(values.frost * 100) + '%' : '默认 62%');
    const frostRange = el('input', { type: 'range', min: 15, max: 95, step: 5, value: values.frost ? Math.round(values.frost * 100) : 62, onInput: e => {
      values.frost = Number(e.target.value) / 100; frostVal.textContent = e.target.value + '%'; error.hidden = true;
    } });
    const perfCheck = el('input', { type: 'checkbox', checked: values.perf === true, onChange: e => { values.perf = e.target.checked; } });
    const perfField = el('label', { class: 'field-label', style: 'display:flex;align-items:center;gap:8px;font-weight:normal' }, perfCheck, '低性能模式（关闭磨砂模糊，核显机器更流畅）');
    const tavernBtn = button('酒馆头像：开', () => {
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
    const bgField = el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, '小手机背景'), bgImg,
      label('背景图直链', bgLink),
      el('div', { class: 'actions' }, button('本地上传', () => bgUpload.click(), { 'aria-label': '本地上传小手机背景' }), button('恢复默认', () => { values.background = ''; bgLink.value = ''; bgLink.placeholder = 'https://…（竖屏图效果最佳）'; bgPaint(''); })), bgUpload);
    pop = popup('修改头像与背景', el('div', {}, el('div', { class: 'avatar-fields' }, fields, bgField), el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, '头像来源'), tavernBtn), el('div', { class: 'avatar-field' }, el('span', { class: 'field-label' }, '磨砂强度（梦境白）'), el('div', { style: 'display:flex;align-items:center;gap:10px' }, frostRange, frostVal)), perfField, el('small', { class: 'muted' }, '本地图片会缩小为静态头像，保留透明背景；背景图建议使用竖屏直链，三种皮肤（梦境白／星空夜／深海蓝）会以磨砂形式透出。'), error), [button('取消', () => pop.close()), button('确定', () => action(async () => {
      pop.inert = true; error.hidden = true;
      try {
        if (loading) throw new Error('图片仍在读取，请稍后确认。');
        for (const [key, title] of [['userAvatar', '我方头像'], ['charAvatar', '对方头像']]) {
          if (values[key] && !avatarUrl(values[key])) throw new Error(`${title}请使用 HTTP(S) 图片直链或本地上传。`);
          values[key] = avatarUrl(values[key]);
        }
        if (values.background && !avatarUrl(values.background)) throw new Error('背景图请使用 HTTP(S) 图片直链。');
        values.background = avatarUrl(values.background);
        await Promise.all([checkAvatarImage(values.userAvatar), checkAvatarImage(values.charAvatar), checkAvatarImage(values.background)]);
        await savePhoneAppearance({ ...phoneAppearance(state.settings.phoneAppearance), userAvatar: values.userAvatar, charAvatar: values.charAvatar, background: values.background, frost: values.frost || '', perf: values.perf === true, useTavernAvatar: values.useTavernAvatar !== false });
        pop.close(); refresh();
      } catch (e) { error.hidden = false; error.textContent = e.message; }
      finally { pop.inert = false; }
    }), { class: 'primary' })], 'avatar-editor');
    pop.addEventListener('cancel', e => { if (pop.inert) e.preventDefault(); });
  }
  function themesPage() {
    const themes = [...BUILTIN_THEMES, ...state.themes];
    const deleteButton = button('删除', () => {
      const mode = skinPreview, theme = resolveTheme(state, mode, state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme']);
      if (!state.themes.some(t => t.id === theme.id)) return;
      confirm('删除主题', `确定删除${mode === 'phone' ? '小手机' : '正文'}主题「${theme.name}」？确认后会从主题库移除，并切换为${mode === 'prose' ? '邮票素笺' : '简白'}。已保存番外保留当时的样式。`, async () => {
        removeImportedTheme(state, theme.id); await persist();
      });
    }, { class: 'outline' });
    const refreshDelete = () => {
      const theme = resolveTheme(state, skinPreview, state.settings[skinPreview === 'phone' ? 'phoneTheme' : 'proseTheme']);
      deleteButton.disabled = !state.themes.some(t => t.id === theme.id);
      deleteButton.title = deleteButton.disabled ? '内置默认风格不能删除' : `删除${skinPreview === 'phone' ? '小手机' : '正文'}主题：${theme.name}`;
    };
    const refreshers = [];
    const panels = ['prose', 'phone'].map(mode => {
      const key = mode === 'prose' ? 'proseTheme' : 'phoneTheme', title = mode === 'prose' ? '正文风格' : '小手机风格';
      const activate = () => {
        skinPreview = mode;
        for (const column of shadow.querySelectorAll('.skin-column')) column.classList.toggle('current-preview', column.dataset.mode === mode);
        refreshDelete();
      };
      const previewPanel = el('div', { class: 'skin-preview' });
      const refreshPreview = () => previewPanel.replaceChildren(el('p', { class: 'muted' }, `正在预览：${title} · ${resolveTheme(state, mode, state.settings[key]).name}`), makeReader(sampleStory(mode), 0, state.settings[key]));
      const choice = singleChoice(title, themeChoices(state, mode), state.settings[key], value => { selectReadingTheme(mode, value); activate(); scheduleSave(); refreshPreview(); });
      // 分模式字号：随新章节冻结保存（chapter.readingFontSize），旧章节保持当时的大小；选“主题默认”则跟随主题。
      const sizeKey = mode + 'FontSize';
      const size = el('select', { 'aria-label': title + '字号', onChange: e => {
        if (e.target.value) state.settings[sizeKey] = Number(e.target.value);
        else delete state.settings[sizeKey];
        activate(); scheduleSave(); refreshPreview();
      } }, el('option', { value: '' }, '主题默认'), ...Array.from({ length: 13 }, (_, i) => el('option', { value: i + 12 }, (i + 12) + ' px')));
      size.value = String(state.settings[sizeKey] || '');
      choice.addEventListener('focusin', activate); refreshPreview(); refreshers.push(refreshPreview);
      const refreshPhone = () => { activate(); refreshPreview(); };
      const controls = el('div', { class: 'skin-controls' }, dropdownField(title, choice), el('label', { class: 'field' }, el('span', { class: 'field-label' }, '字号'), size));
      return el('div', { class: `skin-column ${skinPreview === mode ? 'current-preview' : ''}`, 'data-mode': mode, onPointerdown: activate }, controls, previewPanel,
        mode === 'phone' ? el('div', { class: 'phone-customization' }, button('修改备注', () => editPhoneRemark(refreshPhone), { class: 'text-button' }), button('修改头像与背景', () => editPhoneAvatars(refreshPhone), { class: 'text-button' })) : null);
    });
    // 面板关闭时预览被 park，重新打开时由这里按当前主题重建。
    restorePreviews = () => { for (const refresh of refreshers) refresh(); };
    const imported = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onChange: e => action(async () => {
      const file = e.target.files?.[0]; if (!file) return; e.target.value = '';
      if (file.size > 2000000) throw new Error('主题文件过大，请使用小于 2 MB 的 JSON。');
      let raw;
      try { raw = JSON.parse(await file.text()); } catch { throw new Error('不是有效的 JSON 文件。'); }
      const incoming = Array.isArray(raw) ? raw : Array.isArray(raw.themes) ? raw.themes : [raw];
      if (!incoming.length || incoming.length > 100) throw new Error('主题包数量不正确。');
      const apply = async withCss => {
        const warnings = [];
        const valid = incoming.flatMap(item => {
          if (!isTavernThemeJson(item)) { try { return [validateTheme(item)]; } catch (error) { warnings.push(error.message); return []; } }
          // 酒馆美化同时生成正文与小手机两套，配色共用，装饰样式按需转换。
          return ['prose', 'phone'].map(mode => {
            const converted = convertTavernTheme(item, mode, { withCss });
            warnings.push(...converted.warnings);
            try { return validateTheme({ id: `custom-${id()}`, name: `${converted.name}·${mode === 'phone' ? '小手机' : '正文'}`, mode, tokens: converted.tokens, css: converted.css }); }
            catch (error) { warnings.push(error.message); return null; }
          }).filter(Boolean);
        });
        if (!valid.length) throw new Error(warnings[0] || '没有可导入的主题。');
        const merged = new Map(state.themes.map(t => [t.id, t])); for (const t of valid) merged.set(t.id, t);
        if (merged.size > 100) throw new Error('自定义主题数量超过 100。');
        state.themes = [...merged.values()];
        for (const theme of valid) { selectReadingTheme(theme.mode, theme.id); skinPreview = theme.mode; }
        await persist(); render();
        notify(`已导入并选中：${valid.map(t => `${t.mode === 'phone' ? '小手机' : '正文'} · ${t.name}`).join('；')}。${warnings.length ? '（' + warnings[0] + '）' : ''}`);
      };
      if (incoming.some(isTavernThemeJson)) {
        let pop;
        pop = popup('导入酒馆美化', el('p', {}, '这份文件来自酒馆美化。要不要一起转换装饰样式？不合用的界面规则会自动跳过。'), [
          button('取消', () => pop.close()),
          button('配色', () => action(async () => { pop.close(); await apply(false); }), { class: 'outline' }),
          button('配色 + 装饰', () => action(async () => { pop.close(); await apply(true); }), { class: 'primary' })]);
        return;
      }
      await apply(false);
    }) });
    refreshDelete();
    // 酒馆主题库：直接取用酒馆「UI 主题」里已保存的美化，正文与小手机可以各选一套，不必和酒馆当前主题相同。
    let libraryBusy = false;
    const libraryStatus = el('small', { class: 'muted' }, tavernLibrary ? `已读取 ${tavernLibrary.length} 套酒馆主题，选择后只影响番外。` : '还没有读取。读取只取配色，不改动酒馆当前主题。');
    const libraryCount = el('small', { class: 'muted', 'aria-live': 'polite' }, tavernLibrary ? `共 ${tavernLibrary.length} 套` : '');
    const librarySearch = el('input', { type: 'search', value: libraryQuery, placeholder: '按名称筛选，例如 樱、蓝、暗', 'aria-label': '搜索酒馆主题', disabled: !tavernLibrary, onInput: e => { libraryQuery = e.target.value; drawLibrary(); } });
    const libraryRows = el('div', { class: 'library-theme-rows' });
    // 主题 id 只允许 custom- 加小写字母数字，用名字的短哈希保证同一套酒馆主题每次拿到同一个 id。
    const libId = (mode, name) => {
      let hash = 7;
      for (const ch of String(name)) hash = (hash * 31 + ch.codePointAt(0)) % 0xffffff;
      return `custom-lib-${mode}-${hash.toString(16)}`;
    };
    const currentLibraryName = mode => {
      const prefix = `custom-lib-${mode}-`;
      const theme = state.themes.find(t => t.id.startsWith(prefix) && t.id === state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme']);
      return theme ? theme.name.replace(/·(小手机|正文)$/, '') : null;
    };
    // 主题自带的装饰规则（原美化 custom_css 转换而来）跟配色一起套上；太长就截到最后一个完整规则。
    const fitCss = css => {
      const text = String(css || '');
      if (text.length <= 29000) return text;
      const cut = text.slice(0, 29000), last = cut.lastIndexOf('}');
      return last > 0 ? cut.slice(0, last + 1) : '';
    };
    const applyLibraryTheme = (mode, name) => action(async () => {
      const source = (tavernLibrary || []).find(item => item.name === name);
      if (!source) throw new Error('这个主题不在酒馆主题库里了，请重新读取。');
      // 主题库读取时不再一次转完 427 套；这里只转选中的这一套（13–50 ms），带装饰也带配色。
      const converted = convertTavernTheme({ ...source, custom_css: source.raw || '' }, mode, { withCss: state.settings.libraryCss !== false });
      const css = fitCss(converted.css);
      // 装饰规则偶尔会有阅读区接不住的写法，兜底退回只用配色，不让选择直接失败。
      let theme;
      try {
        theme = validateTheme({ id: libId(mode, name), name: `${name}·${mode === 'phone' ? '小手机' : '正文'}`, mode, tokens: converted.tokens, css });
      } catch {
        theme = validateTheme({ id: libId(mode, name), name: `${name}·${mode === 'phone' ? '小手机' : '正文'}`, mode, tokens: converted.tokens, css: converted.css });
      }
      // 每种模式只保留当前选中的这一套，避免主题库越选越臃肿。
      state.themes = [...state.themes.filter(t => !t.id.startsWith(`custom-lib-${mode}-`)), theme];
      selectReadingTheme(mode, theme.id);
      skinPreview = mode;
      await persist(); render();
      notify(`已套用酒馆主题「${name}」到${mode === 'phone' ? '小手机' : '正文'}。`);
    });
    const drawLibrary = () => {
      if (!tavernLibrary) return;
      const keyword = String(libraryQuery || '').trim().toLowerCase();
      const matches = keyword ? tavernLibrary.filter(item => String(item.name || '').toLowerCase().includes(keyword)) : tavernLibrary;
      libraryCount.textContent = keyword ? `${matches.length}/${tavernLibrary.length} 套匹配` : `共 ${tavernLibrary.length} 套`;
      // 只给正文提供酒馆主题库：小手机不走酒馆美化这条路，样式由内置/导入的手机主题负责。
      libraryRows.replaceChildren(...['prose'].map(mode => {
        const label = mode === 'phone' ? '小手机用它' : '正文用它';
        const selected = currentLibraryName(mode);
        const options = [];
        // 搜索时保留当前选中项，避免下拉框看起来像“没选中”。
        if (selected && !matches.some(item => item.name === selected)) options.push(el('option', { value: selected, selected: true }, `当前：${selected}`));
        options.push(...matches.map(item => el('option', { value: item.name, selected: item.name === selected }, item.name)));
        if (!matches.length) options.push(el('option', { value: '', disabled: true }, '没有匹配的主题'));
        const select = el('select', { 'aria-label': `从酒馆主题库为${mode === 'phone' ? '小手机' : '正文'}选一套`, onChange: e => { const value = e.target.value; if (value) applyLibraryTheme(mode, value).catch(() => {}); } },
          el('option', { value: '' }, selected ? '选择其他酒馆主题' : keyword ? `从 ${matches.length} 套匹配结果中选择` : '选择酒馆主题库里的美化'),
          ...options);
        return el('div', { class: 'library-theme-row' }, el('span', { class: 'field-label' }, label), select);
      }));
    };
    const loadLibrary = () => action(async () => {
      if (libraryBusy) return;
      libraryBusy = true; libraryStatus.textContent = '正在读取酒馆主题库…';
      try {
        tavernLibrary = await host.tavernThemes({ refresh: true });
        libraryStatus.textContent = tavernLibrary.length ? `已读取 ${tavernLibrary.length} 套酒馆主题，选择后只影响番外。` : '酒馆主题库里还没有保存过主题。';
        librarySearch.disabled = !tavernLibrary.length;
        libraryCount.textContent = `共 ${tavernLibrary.length} 套`;
        drawLibrary();
      } finally { libraryBusy = false; }
    });
    const librarySection = el('section', { class: 'settings-group', 'data-tour': 'theme-library' }, el('h2', {}, '酒馆主题库'),
      el('p', { class: 'muted' }, '如果番外想用的美化和你酒馆现在这套不一样，就在这里从酒馆「UI 主题」里另选一套。'),
      el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: state.settings.libraryCss !== false, onChange: e => { state.settings.libraryCss = e.target.checked; scheduleSave(); render(); } }), '连装饰一起套上'),
      el('p', { class: 'muted' }, '勾上后字体、底纹、边框、装饰图都按这套美化来；取消只留配色。'),
      el('div', { class: 'field library-theme-search' }, el('span', { class: 'field-label' }, '搜索主题'), librarySearch, libraryCount),
      el('div', { class: 'actions' }, button('读取主题库', loadLibrary, { class: 'outline' }), libraryStatus), libraryRows);
    if (tavernLibrary) drawLibrary();
    return el('section', { class: 'page' }, el('div', { class: 'page-heading theme-heading' }, el('h1', {}, '阅读美化'),
      el('div', { class: 'theme-actions' }, button('导入', () => imported.click(), { class: 'outline', 'data-tour': 'theme-import' }), button('导出', () => download(JSON.stringify({ format: 'shunxi-reading-themes', version: 1, themes: ['prose','phone'].map(mode => resolveTheme(state, mode, state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme'])) }, null, 2), '瞬息-阅读主题.json', 'application/json'), { class: 'outline' }), deleteButton)),
      el('p', { class: 'muted' }, '选择新章节的阅读风格，已生成内容保留原样。'), el('div', { class: 'skins-grid' }, panels), librarySection, imported);
  }
  function selectReadingTheme(mode, themeId) {
    state.settings[mode === 'phone' ? 'phoneTheme' : 'proseTheme'] = themeId;
    if (isTavernThemeId(themeId)) primeLiveDecor();
  }
  // 结构级皮肤：选中的主题库美化还没拿到原始规则时后台补一次；拿到就重绘。
  // 只对当前在用的那一两套发力，其余主题不预载，内存和酒馆响应都不受影响。
  const nativePending = new Set();
  function ensureLibraryNative() {
    if (state.settings.libraryCss === false || !host.tavernNativeCss) return;
    for (const mode of ['prose', 'phone']) {
      const key = mode === 'phone' ? 'phoneTheme' : 'proseTheme';
      const theme = state.themes.find(t => t.id === state.settings[key] && t.id.startsWith(`custom-lib-${mode}-`));
      if (!theme || theme.native) continue;
      const name = theme.name.replace(/·(小手机|正文)$/, '');
      if (nativePending.has(name)) continue;
      nativePending.add(name);
      // 推迟到首屏交互之后再去读设置，避免刚打开酒馆就抢带宽和主线程。
      setTimeout(() => {
        host.tavernNativeCss(name).then(native => {
          nativePending.delete(name);
          if (!native || disposed) return;
          const stored = state.themes.find(t => t.id === theme.id);
          if (!stored) return;
          stored.native = native;
          scheduleSave();
          render();
        }).catch(() => nativePending.delete(name));
      }, 1200);
    }
  }
  async function refreshCatalog(showNotice = true) {
    if (!ready || disposed || !store.health.writable) return;
    const request = ++catalogRequest;
    try {
      const next = await host.catalog();
      if (disposed || restoringBackup || request !== catalogRequest) return;
      catalog = next;
      if (catalog.characterSources && syncCharacterBooks(state.settings, catalog.characterSources)) scheduleSave();
      if (tab === 'settings') render();
      if (showNotice) notify('酒馆资料列表已刷新。');
    } catch (e) { if (!disposed && request === catalogRequest && e.code !== 'CHARACTER_CHANGED') report(e, '读取酒馆资料'); }
  }
  function errorRows() {
    return state.errors.length ? state.errors.map(e => el('article', { class: 'error-row' }, el('small', {}, `${new Date(e.time).toLocaleString()} · ${e.stage}`), el('strong', {}, e.code), el('p', {}, e.message))) : [el('p', { class: 'muted' }, '暂无报错')];
  }
  async function saveSourcePatch(patch) {
    if (!store.health.writable) throw new Error('资料正在保护性只读，不能保存。');
    while (imageCommit) await imageCommit;
    const pending = Boolean(saveTimer), savedPatch = clone(patch);
    clearTimeout(saveTimer); saveTimer = null;
    // Keep unconfirmed edits out of state, journals, background saves and sync.
    imageCommit = store.save({ ...state, settings: { ...state.settings, ...savedPatch } })
      .then(() => { Object.assign(state.settings, savedPatch); });
    try { await imageCommit; try { autoSync?.changed(); autoSync?.saved(); } catch { /* The settings are already confirmed. */ } }
    catch (error) { if (pending && store.health.writable) scheduleSave(); throw error; }
    finally { imageCommit = null; }
  }
  function sourceSaveControls(heading, body, close, changed, patch, done = close) {
    const feedback = el('p', { class: 'source-save-status', role: 'status', hidden: true });
    const menu = heading.closest('.source-dropdown');
    let saving = false;
    const save = button('保存', () => action(async () => {
      if (!changed()) { done(); return; }
      saving = true; if (menu) menu.sourceSaving = true;
      save.disabled = closeButton.disabled = true; body.inert = true;
      save.textContent = '保存中…'; feedback.hidden = true;
      try { await saveSourcePatch(patch()); if (menu) menu.sourceSaving = false; done(); }
      catch (error) { feedback.hidden = false; feedback.textContent = errorRecord(error, '保存设置', host.getKey()).message; }
      finally { saving = false; if (menu) menu.sourceSaving = false; body.inert = false; save.textContent = '保存'; save.disabled = !store.health.writable; closeButton.disabled = false; }
    }), { class: 'text-button source-save' });
    const closeButton = heading.querySelector('button[aria-label="关闭"]');
    closeButton.before(save); body.before(feedback);
    const pop = heading.closest('dialog.popup');
    pop?.addEventListener('cancel', e => { if (saving) e.preventDefault(); });
    if (!store.health.writable) applyReadOnly();
  }
  function sourceMenuControls(menu, panel, body, changed, patch, done = () => setDropdownOpen(menu, false)) {
    menu.guardUnsaved = changed;
    const heading = el('div', { class: 'source-menu-heading' }, el('span', {}, '修改后请保存'),
      button('×', () => setDropdownOpen(menu, false), { class: 'icon-button', 'aria-label': '关闭' }));
    // 面板自己滚动，搜索框一滚就没了：把标题行和搜索框并成一个吸顶区，列表在它们下面滚。
    const top = el('div', { class: 'source-menu-top' }, heading);
    const search = body.querySelector(':scope > input[type=search]');
    if (search) top.append(search);
    panel.replaceChildren(top, body);
    sourceSaveControls(heading, body, () => setDropdownOpen(menu, false), changed, patch, done);
  }
  function entryRows(entries, overrides) {
    const set = (id, patch) => {
      overrides[id] = { ...overrides[id], ...patch };
    };
    return entries.map(entry => {
      const change = overrides[entry.id] || {};
      const checkbox = el('input', { type: 'checkbox', checked: change.enabled ?? entry.enabled, 'aria-label': `启用${entry.name}`, onClick: e => e.stopPropagation(), onChange: e => set(entry.id, { enabled: e.target.checked }) });
      return el('details', { class: 'source-entry' }, el('summary', {}, checkbox, el('span', {}, entry.name)),
        entry.marker ? el('p', { class: 'muted' }, '酒馆资料占位项') : label(`${entry.name}内容`, el('textarea', { rows: 4, value: change.content ?? entry.content, onInput: e => set(entry.id, { content: e.target.value }) })));
    });
  }
  function sourceArrow(kind, name, title) {
    const control = button('', () => action(async () => {
      const menu = control.closest('.source-dropdown'); if (menu) { setDropdownOpen(menu, false); menu.querySelector('.dropdown-trigger').focus(); }
      const body = el('div', { class: 'source-detail' }, el('p', { class: 'muted' }, '正在读取条目…'));
      const pop = popup(kind === 'preset' ? '预设条目' : '世界书条目', body, [], 'source-popup');
      try {
        const details = [kind === 'preset' ? await host.presetDetail(name) : await host.bookDetail(name)];
        if (!pop.isConnected) return;
        const mapKey = kind === 'preset' ? 'presetOverrides' : 'bookOverrides';
        const drafts = Object.fromEntries(details.map(detail => [detail.name, clone(state.settings[mapKey][detail.name] || {})]));
        const original = JSON.stringify(drafts);
        const choices = [];
        const syncAll = () => { selectAll.textContent = choices.length && choices.every(choice => choice.input.checked) ? '全选取消' : '全选'; };
        const selectAll = button('全选', () => {
          const enabled = !choices.every(choice => choice.input.checked);
          choices.forEach(choice => {
            choice.input.checked = enabled;
            drafts[choice.name][choice.id] = { ...drafts[choice.name][choice.id], enabled };
          });
          syncAll();
        }, { class: 'text-button' });
        const sections = details.map(detail => {
          const entries = kind === 'preset' ? detail.prompts : detail.entries;
          const title = kind === 'book' ? catalog.books.find(b => b.value === detail.name)?.label || detail.name : detail.name;
          const rows = entryRows(entries, drafts[detail.name]);
          rows.forEach((row, i) => choices.push({ name: detail.name, id: entries[i].id, input: row.querySelector('input[type=checkbox]') }));
          return el('section', {}, el('h3', {}, title), entries.length ? rows : el('p', { class: 'muted' }, '暂无条目'));
        });
        selectAll.disabled = choices.length === 0;
        choices.forEach(choice => choice.input.addEventListener('change', syncAll)); syncAll();
        body.replaceChildren(el('div', { class: 'source-detail-toolbar' }, el('p', { class: 'muted' }, '修改后请点右上角保存，关闭不保存。'), selectAll), ...sections);
        sourceSaveControls(pop.querySelector('.popup-heading'), body, () => pop.close(), () => JSON.stringify(drafts) !== original,
          () => ({ [mapKey]: { ...state.settings[mapKey], ...drafts } }));
      } catch (error) { body.replaceChildren(el('p', {}, '条目读取失败，详情已记录在报错记录。')); report(error, kind === 'preset' ? '读取预设' : '读取世界书'); }
    }), { class: 'source-arrow icon-button', 'aria-label': `查看${kind === 'preset' ? '预设' : '世界书'}：${title}` });
    control.innerHTML = phoneIcon('arrow'); return control;
  }
  function sourceSelector(kind) {
    const isBook = kind === 'book', title = isBook ? '世界书' : '预设', field = isBook ? 'books' : 'preset';
    const options = isBook ? catalog.books : [{ value: '', label: '使用当前已保存预设' }, { value: '__none__', label: '不采用预设' }, ...catalog.presets];
    let draft = clone(state.settings[field]);
    const selectedNames = () => isBook ? draft.map(v => catalog.books.find(b => b.value === v)?.label || v).join('、') || '选择世界书（可多选）' : options.find(o => o.value === draft)?.label || draft;
    const { menu, caption, panel } = dropdown(`${title}（${isBook ? '多选' : '单选'}）`, selectedNames());
    panel.setAttribute('aria-label', `${title}选项`);
    const paint = () => {
      const characterKey = state.settings.bookCharacter;
      draft = clone(state.settings[field]); caption.textContent = selectedNames(); caption.title = caption.textContent;
      const rows = options.map(option => {
        const input = el('input', { type: isBook ? 'checkbox' : 'radio', name: isBook ? null : 'shunxi-preset-choice', value: option.value, checked: isBook ? draft.includes(option.value) : draft === option.value, 'aria-label': `${isBook ? '使用世界书' : '使用预设'}${option.label}`, onChange: e => {
          draft = isBook ? e.target.checked ? [...new Set([...draft, option.value])] : draft.filter(v => v !== option.value) : option.value;
        } });
        return { label: option.label, row: choiceRow(input, option.label, option.value === '__none__' ? null : sourceArrow(kind, option.value, option.label)) };
      });
      // 预设、世界书都可能几十上百条，给列表一个搜索框，只按名字过滤，不改动已勾选的选择。
      const list = el('div', { class: isBook ? 'source-list' : null }, rows.map(item => item.row));
      const empty = el('p', { class: 'muted source-list-empty', hidden: true }, isBook ? '没有匹配的世界书。' : '没有匹配的预设。');
      const search = el('input', { type: 'search', placeholder: `搜索${title}`, 'aria-label': `搜索${title}`, onInput: e => {
        const q = e.target.value.trim().toLowerCase();
        let shown = 0;
        for (const item of rows) { const hide = Boolean(q) && !item.label.toLowerCase().includes(q); item.row.hidden = hide; if (!hide) shown++; }
        empty.hidden = shown > 0;
      } });
      const body = el('div', { class: 'source-body' }, rows.length ? [search, list, empty] : el('p', { class: 'muted' }, `当前酒馆没有${title}。`));
      sourceMenuControls(menu, panel, body, () => JSON.stringify(draft) !== JSON.stringify(state.settings[field]), () => {
        if (isBook && characterKey !== state.settings.bookCharacter) throw new Error('角色已切换，请关闭列表后重新选择世界书。');
        const patch = { [field]: draft }, key = state.settings.bookCharacter;
        if (isBook && key) patch.characterBooks = { ...state.settings.characterBooks,
          [key]: { ...state.settings.characterBooks[key], selected: [...draft] } };
        return patch;
      }, () => { setDropdownOpen(menu, false); if (!isBook) refreshRegexOptions(); });
    };
    menu.onSourceClose = paint; paint();
    return sourceRow(title, menu);
  }
  function regexSelector(kind = 'preset') {
    const character = kind === 'character', global = kind === 'global';
    const title = character ? '角色正则' : global ? '全局正则' : '预设正则';
    const field = character ? 'regexCharacters' : global ? 'regexGlobals' : 'regexPresets';
    const emptyText = global ? '全局暂无正则' : `此${character ? '角色' : '预设'}暂无正则`;
    const { menu, caption, panel } = dropdown(title + '（多选）', '正在读取…');
    const row = sourceRow(title, menu); row.classList.add('regex-source-row');
    let request = 0;
    const paint = detail => {
      const key = detail.key || detail.name;
      const read = () => clone(state.settings[field][key] || { selected: defaultRegexSelection(detail.rules), edits: {} });
      const draft = read(), original = JSON.stringify(draft);
      const patch = value => ({ [field]: { ...state.settings[field], [key]: value } });
      const name = rule => draft.edits[rule.id]?.scriptName || rule.scriptName;
      const updateCaption = () => { caption.textContent = detail.rules.filter(rule => draft.selected.includes(rule.id)).map(name).join('、') || (detail.rules.length ? '选择正则（可多选）' : emptyText); caption.title = caption.textContent; };
      updateCaption();
      const entries = detail.rules.map(rule => {
        const check = el('input', { type:'checkbox', checked:draft.selected.includes(rule.id), 'aria-label':'使用正则' + name(rule), onChange:e => {
          draft.selected = e.target.checked ? [...new Set([...draft.selected, rule.id])] : draft.selected.filter(id => id !== rule.id);
        } });
        const arrow = button('', () => {
          const value = clone(draft), ruleDraft = { ...rule, ...value.edits[rule.id] };
          setDropdownOpen(menu, false);
          const controlField = (title, key, rows) => label(title, el(rows ? 'textarea' : 'input', { value: key === 'trimStrings' ? ruleDraft[key].join('\n') : ruleDraft[key], rows, onInput:e => {
            ruleDraft[key] = key === 'trimStrings' ? e.target.value.split('\n').filter(Boolean) : e.target.value;
            value.edits = { ...value.edits, [rule.id]:{ ...ruleDraft } };
          } }));
          const scopes = rule.placement.map(n => ({ 1:'用户输入', 2:'AI 回复', 3:'快捷命令', 5:'世界书', 6:'思考内容' }[n] || String(n))).join('、');
          const detailBody = el('div', { class: 'source-detail' }, controlField('正则名称','scriptName'), controlField('表达式','findRegex',4), controlField('替换式','replaceString',7), controlField('裁剪内容（每行一项）','trimStrings',3),
            el('p',{class:'muted'},'修改后请点右上角保存，关闭不保存。'),
            el('p',{class:'muted'},`来源原设置：${rule.disabled ? '已禁用' : '已启用'}；${scopes || '未指定范围'}；${rule.markdownOnly ? '仅显示' : rule.promptOnly ? '仅提示词' : '通用'}；深度 ${rule.minDepth ?? '不限'}—${rule.maxDepth ?? '不限'}；编辑时运行：${rule.runOnEdit ? '是' : '否'}；表达式宏：${['不替换','替换','转义后替换'][rule.substituteRegex]}。`));
          const pop = popup(title + '详情', detailBody, [], 'source-popup');
          sourceSaveControls(pop.querySelector('.popup-heading'), detailBody, () => pop.close(), () => JSON.stringify(value) !== original, () => patch(value));
          pop.addEventListener('close', () => paint(detail), { once:true });
        }, { class:'source-arrow icon-button', 'aria-label':'查看正则：' + name(rule) });
        arrow.innerHTML = phoneIcon('arrow'); return { label: name(rule), row: choiceRow(check, name(rule), arrow) };
      });
      const regexList = el('div', { class: 'source-list' }, entries.map(item => item.row));
      const regexEmpty = el('p', { class: 'muted source-list-empty', hidden: true }, '没有匹配的正则。');
      const regexSearch = el('input', { type: 'search', placeholder: '搜索正则', 'aria-label': `搜索${title}`, onInput: e => {
        const q = e.target.value.trim().toLowerCase();
        let shown = 0;
        for (const item of entries) { const hide = Boolean(q) && !item.label.toLowerCase().includes(q); item.row.hidden = hide; if (!hide) shown++; }
        regexEmpty.hidden = shown > 0;
      } });
      const body = el('div', {}, entries.length ? [regexSearch, regexList, regexEmpty].filter(Boolean) : el('p', {class:'muted'}, emptyText));
      sourceMenuControls(menu, panel, body, () => JSON.stringify(draft) !== original, () => patch(draft));
      menu.onSourceClose = () => paint(detail);
    };
    const refresh = async () => {
      const currentRequest = ++request, preset = state.settings.preset;
      caption.textContent = '正在读取…'; panel.replaceChildren();
      try {
        const detail = global ? host.globalRegexDetail() : character ? catalog.characterSources || {key:'',name:'',rules:[]} : await host.presetRegexDetail(preset);
        if (currentRequest === request && row.isConnected) paint(detail);
      } catch(error) {
        if (currentRequest !== request || !row.isConnected) return;
        caption.textContent = '读取失败'; panel.append(el('p', {class:'muted'}, '读取失败，请刷新酒馆资料。')); report(error, '读取' + title);
      }
    };
    if (!character && !global) refreshRegexOptions = refresh;
    queueMicrotask(refresh);
    return row;
  }
  function editPersona() {
    action(async () => {
      const s = state.settings;
      let following = s.personaMode !== 'custom';
      const initial = following ? await host.personaDetail() : { name: s.customPersonaName, description: s.customPersonaDescription };
      const name = el('input', { value: initial.name, maxlength: 120, onInput: () => { following = false; } });
      const description = el('textarea', { value: initial.description, rows: 8, maxlength: 50000, onInput: () => { following = false; } });
      let pop;
      pop = popup('当前面具', el('div', {}, label('面具名字', name), label('面具内容', description), el('p', { class: 'muted' }, '保存后用于新番外，已有番外保留原有人设。')),
        [button('读取当前面具', () => action(async () => {
          const persona = await host.personaDetail(); following = true; name.value = persona.name; description.value = persona.description;
          s.personaMode = 'current'; s.customPersonaName = ''; s.customPersonaDescription = ''; catalog.currentPersona = persona.name;
          await persist(); render(); notify('已恢复跟随酒馆当前面具。');
        }), { class: 'outline' }), button('保存面具', () => action(async () => {
          if (!name.value.trim()) throw new Error('请填写面具名字。');
          s.personaMode = following ? 'current' : 'custom'; s.customPersonaName = following ? '' : name.value.trim(); s.customPersonaDescription = following ? '' : description.value;
          await persist(); pop.close(); render(); notify('面具已保存，后续新番外使用此人设。');
        }), { class: 'primary' })]);
    });
  }
  function stickerLibrary() {
    const grid = el('div', { class: 'sticker-grid', 'aria-label': '表情包缩略图' });
    const thumbnail = (item, className = 'sticker-thumbnail') => {
      const fallback = el('span', { class: 'sticker-image-fallback' }, (item.name || '未命名').slice(0, 2));
      const url = safeStickerUrl(item.url);
      const image = url ? el('img', { src: host.previewImage?.(url) || url, alt: item.name || '表情包', loading: 'lazy', referrerpolicy: 'no-referrer', onLoad: () => { fallback.hidden = true; }, onError: e => { e.target.hidden = true; fallback.hidden = false; } }) : null;
      return el('span', { class: className }, fallback, image);
    };
    async function commitStickers(patch) {
      clearTimeout(saveTimer);
      const next = { ...state, settings: { ...state.settings, ...patch } };
      // Debounced/generation saves wait until the image transaction commits,
      // then capture the current state instead of queuing the old catalogue.
      imageCommit = store.save(next).then(() => { Object.assign(state.settings, patch); });
      try { await imageCommit; } finally { imageCommit = null; }
    }
    function batchEditor() {
      const draft = state.settings.stickerBatchDraft;
      if (!draft?.items?.length) return;
      let pop;
      const body = el('div', { class: 'sticker-batch-body' });
      const feedback = el('p', { role: 'alert', class: 'sticker-editor-error' });
      const drawEditor = () => {
        const i = Math.max(0, Math.min(draft.items.length - 1, draft.selected || 0)), item = draft.items[i]; draft.selected = i;
        const choose = n => { draft.selected = n; scheduleSave(); drawEditor(); };
        const field = (title, key, max) => label(title, el(key === 'description' ? 'textarea' : 'input', { value: item[key], maxlength: max, rows: 3, onInput: e => { item[key] = e.target.value; scheduleSave(); } }));
        body.replaceChildren(el('div', { class: 'sticker-batch-picks', role: 'group', 'aria-label': '待添加的表情包' }, draft.items.map((row, n) => button(thumbnail(row), () => choose(n), { 'aria-label': `填写第 ${n + 1} 张表情包`, 'aria-pressed': n === i }))),
          el('p', { class: 'muted' }, `第 ${i + 1} / ${draft.items.length} 张`), field('表情包名字', 'name', 120), field('描述', 'description', 1000),
          el('div', { class: 'actions' }, button('上一张', () => choose(i - 1), { disabled: i === 0 }), button('下一张', () => choose(i + 1), { disabled: i === draft.items.length - 1 })));
      };
      drawEditor();
      pop = popup('添加表情包', el('div', {}, body, feedback), [button('取消', () => action(async () => {
        body.inert = true;
        try { await commitStickers({ stickerBatchDraft: null, stickerDraft: null }); pop.close(); draw(); }
        catch (error) { feedback.textContent = error.message; }
        finally { body.inert = false; }
      })), button('保存全部', () => action(async () => {
        feedback.textContent = '';
        const names = new Set(state.settings.stickers.map(item => item.name.trim()));
        const items = draft.items.map(item => ({ name: item.name.trim(), url: safeStickerUrl(item.url), description: item.description.trim() }));
        for (let i = 0; i < items.length; i++) {
          if (!items[i].name || !items[i].url || names.has(items[i].name)) {
            draft.selected = i; drawEditor(); feedback.textContent = !items[i].name ? '请填写表情包名字。' : !items[i].url ? '这张图片无法读取，请重新选择。' : '已有同名表情包，请换一个名字。'; return;
          }
          names.add(items[i].name);
        }
        if (state.settings.stickers.length + items.length > 500) { feedback.textContent = '最多保存 500 个表情包。'; return; }
        body.inert = true;
        try { await commitStickers({ stickers: [...state.settings.stickers, ...items], stickerBatchDraft: null, stickerDraft: null }); pop.close(); draw(); }
        catch (error) { feedback.textContent = error.message; }
        finally { body.inert = false; }
      }), { class: 'primary' })]);
    }
    const editSticker = index => {
      if (index === null && state.settings.stickerBatchDraft?.items?.length) { batchEditor(); return; }
      const old = state.settings.stickerDraft;
      const draft = old && old.index === index ? old : { index, item: { ...(index === null ? { name: '', url: '', description: '' } : state.settings.stickers[index]) } };
      state.settings.stickerDraft = draft; scheduleSave();
      const control = (key, max, placeholder, attrs = {}) => el(key === 'description' ? 'textarea' : 'input', { value: key === 'url' && localStickerUrl(draft.item.url) ? '' : draft.item[key], maxlength: max, rows: key === 'description' ? 3 : null, placeholder, onInput: e => { draft.item[key] = e.target.value; scheduleSave(); }, ...attrs });
      const field = (title, key, max, placeholder) => label(title, control(key, max, placeholder));
      const feedback = el('p', { role: 'alert', class: 'sticker-editor-error' });
      const invalid = message => { feedback.textContent = message; throw new Error(message); };
      let pop, active = true;
      const usePictures = async items => {
        if (disposed || !active || pop.open === false) return;
        if (index === null) {
          await commitStickers({ stickerBatchDraft: { items, selected: 0 } }); pop.close(); batchEditor();
        } else {
          const next = { ...draft, item: { ...draft.item, url: items[0].url } };
          await commitStickers({ stickerDraft: next }); pop.close(); editSticker(index);
        }
      };
      const pasteLinks = () => {
        let linkPop, open = true;
        const text = el('textarea', { rows: 7, maxlength: 1000000, 'aria-label': '粘贴图床链接', placeholder: index === null ? '粘贴含图片直链的文本，每批最多 9 张。' : '粘贴一个图片直链，替换当前图片。' });
        const error = el('p', { role: 'alert', class: 'sticker-editor-error' });
        const read = button('识别并预览', () => action(async () => {
          linkPop.inert = true; error.textContent = '正在识别并读取图片…';
          try {
            const items = await readStickerLinks(text.value, index === null ? 9 : 1);
            if (!open || disposed || linkPop.open === false) return;
            await usePictures(items); linkPop.close();
          } catch (failure) { error.textContent = failure.message; }
          finally { linkPop.inert = false; }
        }), { class: 'primary' });
        linkPop = popup('图床上传', el('div', {}, label('粘贴文本', text), error), [button('取消', () => linkPop.close()), read]);
        linkPop.addEventListener('close', () => { open = false; }, { once: true });
      };
      const upload = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', multiple: index === null, hidden: true, onChange: e => action(async () => {
        const files = Array.from(e.target.files || []); e.target.value = ''; if (!files.length) return;
        feedback.textContent = '正在读取图片…'; pop.inert = true;
        try {
          if (index !== null && files.length !== 1) throw new Error('修改表情包时请选择一张图片。');
          const items = await readStickerFiles(files);
          await usePictures(items);
        } catch (error) { feedback.textContent = error.message; }
        finally { pop.inert = false; }
      }) });
      const sources = el('div', { class: 'sticker-sources' }, button('本地上传', () => upload.click(), { class: 'text-button' }), button('图床上传', pasteLinks, { class: 'text-button' }), upload);
      pop = popup(index === null ? '添加表情包' : '修改表情包', el('div', {}, sources, field('表情包名字', 'name', 120, '猫猫点头'), safeStickerUrl(draft.item.url) ? thumbnail(draft.item) : null, field('描述', 'description', 1000, '开心地赞同、答应对方'), feedback),
        [button('取消', () => action(async () => {
          pop.inert = true;
          try { await commitStickers({ stickerDraft: null }); pop.close(); draw(); }
          catch (error) { feedback.textContent = error.message; }
          finally { pop.inert = false; }
        })), button('保存', () => action(async () => {
          const item = { name: draft.item.name.trim(), url: safeStickerUrl(draft.item.url.trim()), description: draft.item.description.trim() };
          feedback.textContent = '';
          if (!item.name) return invalid('请填写表情包名字。');
          if (!item.url) return invalid('请先选择本地图片或粘贴图床链接。');
          if (state.settings.stickers.some((row, i) => i !== index && row.name.trim() === item.name)) return invalid('已有同名表情包，请换一个名字。');
          if (index === null && state.settings.stickers.length >= 500) return invalid('最多保存 500 个表情包。');
          const stickers = [...state.settings.stickers]; if (index === null) stickers.push(item); else stickers[index] = item;
          await commitStickers({ stickers, stickerDraft: null }); pop.close(); draw();
        }), { class: 'primary' })]);
      pop.addEventListener('close', draw, { once: true });
      pop.addEventListener('close', () => { active = false; }, { once: true });
    };
    const inspectSticker = (index, anchor) => {
      const item = state.settings.stickers[index];
      const menu = el('div', { class: 'sticker-menu', popover: 'auto', role: 'group', 'aria-label': '表情包操作' });
      const close = () => { menu.hidePopover(); menu.remove(); };
      menu.append(button('编辑', () => { close(); editSticker(index); }), button('删除', () => {
        close(); confirm('删除表情包', `确认删除“${item.name}”吗？`, async () => {
          state.settings.stickers.splice(index, 1);
          const draft = state.settings.stickerDraft;
          if (draft?.index === index) state.settings.stickerDraft = null;
          else if (draft?.index > index) draft.index--;
          await persist();
        });
      }));
      dialog.append(menu); menu.showPopover();
      const rect = anchor.getBoundingClientRect(), box = menu.getBoundingClientRect();
      menu.style.left = Math.max(8, Math.min(rect.left + rect.width / 2 - box.width / 2, innerWidth - box.width - 8)) + 'px';
      menu.style.top = Math.max(8, rect.bottom + box.height + 8 < innerHeight ? rect.bottom + 6 : rect.top - box.height - 6) + 'px';
      menu.addEventListener('toggle', e => { if (e.newState === 'closed') menu.remove(); });
      menu.querySelector('button').focus({ preventScroll: true });
    };
    const add = button('添加表情包', () => editSticker(null), { class: 'text-button' });
    const draw = () => {
      grid.replaceChildren(...state.settings.stickers.map((item, index) => {
        const tile = button('', e => inspectSticker(index, e.currentTarget), { class: 'sticker-tile', title: item.name || '未命名表情包', 'aria-label': '查看表情包：' + (item.name || '未命名') });
        tile.append(thumbnail(item)); return tile;
      }));
    };
    draw();
    return el('section', { class: 'settings-group sticker-library' }, el('div', { class: 'page-heading' }, el('h2', {}, '小手机表情包'), add), grid);
  }
  function syncCopies() {
    let pop;
    const copies=state.stories.filter(story=>story.syncConflict);
    const scripts=state.scripts.filter(script=>script.syncConflict);
    pop=popup('同步保留的副本',el('div',{},copies.map(story=>el('div',{class:'actions'},el('span',{},story.title),button('查看',()=>{
      if(!story.chapters.length){popup('保留的番外设定',label('番外设定',el('textarea',{rows:10,value:story.prompt,readonly:true})));return;}
      pop.close();storyId=story.id;chapterIndex=0;tab='generate';render();
    }))),scripts.map(script=>el('div',{class:'actions'},el('span',{},script.title),button('查看',()=>{pop.close();viewScript(script);}))),
    !copies.length&&!scripts.length?el('p',{},'目前没有需要查看的副本。'):null));
  }
  function syncPanel() {
    const recovery=()=>action(async()=>{
      const saved=await store.syncRecovery();
      if(!saved){notify('还没有同步前备份。');return;}
      download(libraryBackup(saved),`瞬息-同步前备份-${Date.now()}.zip`,'application/zip');
    });
    return el('div',{},
      el('label',{class:'check-row'},el('input',{type:'checkbox','aria-label':'使用期间自动同步',checked:state.settings.autoSync===true,disabled:!sync,onChange:e=>{
        state.settings.autoSync=e.target.checked;
        autoSync?.pause();scheduleSave();
        if(state.settings.autoSync){autoSync?.status('空闲后检查服务器更新。');autoSync?.wake();}
        refreshSyncStatus(sync.status);
      }}),'使用期间自动同步'),
      el('div',{class:'actions'},button('上传到云端',()=>sync?.run('upload'),{disabled:!sync}),button('从云端下载',()=>sync?.run('download'),{disabled:!sync}),button('查看保留副本',syncCopies),button('下载同步前备份',recovery)),
      el('p',{class:'muted','data-sync-status':true,role:'status',hidden:!syncStatusText()},syncStatusText()));
  }
  function settingsPage() {
    const s = state.settings;
    const update = (key, value) => { s[key] = value; scheduleSave(); };
    const settingNumber = (title, key, min, max, hint, fallback = s[key]) => label(title, el('input', { type: 'number', min, max, value: s[key] ?? fallback, onInput: e => { const v = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(v) && v >= min && v <= max) update(key, Math.floor(v)); }, onChange: e => { const v = Number(e.target.value); if (!Number.isFinite(v) || v < min || v > max) { e.target.value = s[key] ?? fallback; return notify(`${title}需在 ${min}–${max} 之间。`, true); } update(key, Math.floor(v)); } }), hint);
    const topUpValue = () => s.maxAutoTopUps ?? 2;
    const topUpInput = el('input', { type: 'number', min: 1, max: 50, step: 1, value: topUpValue(), 'aria-label': '自动补足次数', onInput: e => {
      const value = Number(e.target.value);
      if (e.target.value !== '' && Number.isInteger(value) && value >= 1 && value <= 50) { update('maxAutoTopUps', value); refreshTopUpStepper(); }
    }, onChange: () => { topUpInput.value = topUpValue(); refreshTopUpStepper(); } });
    const stepTopUp = delta => { update('maxAutoTopUps', Math.max(1, Math.min(50, topUpValue() + delta))); topUpInput.value = topUpValue(); refreshTopUpStepper(); };
    const topUpMinus = button('−', () => stepTopUp(-1), { 'aria-label': '减少自动补足次数' });
    const topUpPlus = button('+', () => stepTopUp(1), { 'aria-label': '增加自动补足次数' });
    const topUpStepper = el('fieldset', { class: 'top-up-stepper', 'aria-label': '自动补足次数选择器' }, topUpMinus, topUpInput, topUpPlus);
    function refreshTopUpStepper() { topUpStepper.disabled = s.autoTopUp === false; topUpMinus.disabled = topUpValue() <= 1; topUpPlus.disabled = topUpValue() >= 50; }
    refreshTopUpStepper();
    const readScaleValue = () => Math.round((Number(s.readScale) || 1) * 100);
    const readScaleOut = el('small', {}, `${readScaleValue()}%`);
    const readScaleInput = el('input', { type: 'range', min: 80, max: 140, step: 5, value: String(readScaleValue()), 'aria-label': '阅读字号', onInput: e => {
      const value = Number(e.target.value);
      if (value >= 80 && value <= 140) { update('readScale', value / 100); readScaleOut.textContent = `${value}%`; }
    }, onChange: () => render() });
    const readScaleRow = el('div', { class: 'context-row' }, el('label', { class: 'check-row' }, el('span', {}, '阅读字号'), readScaleInput, readScaleOut));
    const keyInput = el('input', { type: 'password', autocomplete: 'off', value: host.getKey(), placeholder: 'API Key', onInput: e => { try { host.setKey(e.target.value.trim()); } catch (error) { report(error); } } });
    const apiActions = el('div', { class:'api-actions' });
    const connectionStatus = el('small', { class:'model-status', role:'status', 'data-connection-status':true });
    const connectionKey=()=>JSON.stringify([s.apiMode,s.endpoint,s.model]);
    const testConnection = button('测试连接', () => action(async () => {
      if (task) throw new Error('请先完成当前生成。');
      const tested=connectionKey();testConnection.disabled=true;
      connectionStatus.textContent='正在测试连接…';
      try {
        await probeConnection(host,s);
        connectionStatus.textContent=connectionKey()===tested?'连接测试成功。':'连接设置已改变，请重新测试。';
      } catch(error) {
        report(error,'测试连接');
        connectionStatus.textContent=connectionKey()===tested?state.errors[0].message:'连接设置已改变，请重新测试。';
      } finally { testConnection.disabled=false; }
    }), { class:'outline' });
    const apiFields = el('div');
    const identityStatus = el('small', { class: 'model-status', role: 'status' });
    const identityReport = el('pre', { class: 'stream-output identity-report', hidden: true });
    const identityMany = el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.identityRounds === 3,
      onChange: e => update('identityRounds', e.target.checked ? 3 : 1) }), '打三枪比方差（多花 2 次）');
    const probeIdentity = button('验明正身', () => action(async () => {
      if (task) throw new Error('请先完成当前生成。');
      const rounds = s.identityRounds === 3 ? 3 : 1;
      const peek = createPeek(); peek.install();
      probeIdentity.disabled = true; identityReport.hidden = true;
      const samples = [];
      try {
        for (let index = 0; index < rounds; index++) {
          identityStatus.textContent = `取证第 ${index + 1}/${rounds} 枪…`;
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 180000);
          try {
            const text = await host.generate({ messages: forensicsMessages(), settings: { ...s, maxTokens: FORENSICS_MAX_TOKENS, stream: true, thinkingMode: 'off' }, snapshot: null, signal: controller.signal });
            samples.push(Object.assign({}, peek.requests.at(-1), { text }));
          } catch (error) { samples.push(Object.assign({}, peek.requests.at(-1), { error: String(error?.message || error) })); } finally { clearTimeout(timer); }
          if (index + 1 < rounds) await new Promise(resolve => setTimeout(resolve, 800));
        }
      } finally { peek.restore(); probeIdentity.disabled = false; }
      const result = analyzeForensics(samples);
      identityReport.textContent = verdictText(result); identityReport.hidden = false;
      identityStatus.textContent = `取证 ${result.计数.成功}/${result.计数.总数} 枪有回执。`;
    }), { class: 'outline' });
    const refreshApiFields = () => {
      apiActions.replaceChildren(testConnection, probeIdentity, identityMany);
      if (s.apiMode !== 'independent') { apiFields.replaceChildren(el('p', { class: 'muted' }, '支持酒馆 Chat Completion 连接。正文生成时等待；可在独立 API 下同时生成。')); return; }
      const modelsArea = el('div');
      const refreshModels = () => {
        const values = s.modelsEndpoint === s.endpoint ? [...s.models] : [];
        if (s.model && !values.includes(s.model)) values.unshift(s.model);
        modelsArea.replaceChildren(dropdownField('模型', singleChoice('选择模型', [{ value: '', label: values.length ? '请选择模型' : '请先拉取模型' }, ...values.map(value => ({ value, label: value }))], s.model, value => update('model', value))));
      };
      const fetchModels = button('拉取模型', async () => {
        const endpoint = s.endpoint, controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30000);
        fetchModels.disabled = true; fetchModels.textContent = '拉取中…'; modelStatus.textContent = '';
        try {
          const models = await host.listModels(endpoint, { signal: controller.signal });
          if (s.endpoint !== endpoint) return;
          s.models = models; s.modelsEndpoint = endpoint;
          if (!models.includes(s.model)) s.model = '';
          await persist(); refreshModels(); modelStatus.textContent = '已拉取 ' + models.length + ' 个模型，请选择。';
        } catch (error) { if (error.name === 'AbortError') error = new Error('拉取模型超时，请稍后重试。'); report(error, '拉取模型'); modelStatus.textContent = state.errors[0].message; }
        finally { clearTimeout(timer); fetchModels.disabled = false; fetchModels.textContent = '拉取模型'; }
      }, { class: 'outline' });
      const modelStatus = el('small', { class: 'model-status', 'aria-live': 'polite' });
      refreshModels();
      apiActions.replaceChildren(fetchModels, testConnection, probeIdentity, identityMany);
      apiFields.replaceChildren(el('div', { class: 'form-grid' }, label('API 地址', el('input', { type: 'url', placeholder: 'https://example.com/v1', value: s.endpoint, onInput: e => { update('endpoint', e.target.value); s.model = ''; refreshModels(); scheduleSave(); } })), label('API 密钥', keyInput, '密钥保存在当前浏览器，不进入番外、主题或备份。'), modelsArea), modelStatus);
    };
    const apiChoice = singleChoice('生成连接', [{ value: 'main', label: '跟随主 API · 与正文轮流生成' }, { value: 'independent', label: '独立 API · 可与正文同时请求' }], s.apiMode, value => { update('apiMode', value); refreshApiFields(); });
    refreshApiFields();
    const restore = el('input', { type: 'file', accept: '.json,.zip,application/json,application/zip', hidden: true, onChange: e => action(async () => {
      const file = e.target.files?.[0]; if (!file) return;
      const incoming = limitDraftStories(await restoreLibraryBackup(file)); incoming.themes = incoming.themes.map(validateTheme);
      // Restoring a different device's backup must never opt this device in.
      if(Object.hasOwn(state.settings,'autoSync'))incoming.settings.autoSync=state.settings.autoSync;else delete incoming.settings.autoSync;
      // 悬浮球的开关与位置是本机的事：拿手机备份恢复到电脑，不该把小球搬去手机的坐标。
      incoming.settings.launcher = state.settings.launcher; incoming.settings.launcherEnabled = state.settings.launcherEnabled;
      confirm('恢复备份', `将替换当前资料库为 ${incoming.stories.length} 篇番外、${incoming.scripts.length} 份剧本、${incoming.categories.length} 个分类。恢复前会自动下载当前备份。`, async () => {
        if (task) throw new Error('请先停止生成再恢复备份。');
        download(libraryBackup(state,store.health), `瞬息-恢复前备份-${Date.now()}.zip`, 'application/zip');
        restoringBackup=true;autoSync?.pause();clearTimeout(saveTimer);saveTimer=null;saveAgain=false;
        let saved=false;
        const checkRoute=()=>{try{const route=libraryLocation.current();if(route.scope!==store.scope||route.databaseName!==store.databaseName)throw Error('资料库入口已变化，请重新打开瞬息后再恢复。');}catch(error){error.code='LIBRARY_LOCATION_CHANGED';throw error;}};
        try{
          await backgroundSave;while(imageCommit)await imageCommit;
          checkRoute();await store.save(incoming,{syncMeta:null});saved=true;
          const verified=await store.load();
          if(!store.health.writable)throw Error('恢复资料未通过重新读取检查，原记录已保留。');
          checkRoute();state=verified;inputDirty=false;
          storyId = state.stories[0]?.id || null; root.dataset.theme = launcher.dataset.theme = state.settings.theme; launcher.hidden = !state.settings.launcherEnabled;
        try { localStorage.setItem('shunxi-launcher-enabled', state.settings.launcherEnabled === false ? '0' : '1'); } catch { }
        nativePanel?.sync(state.settings.launcherEnabled); render(); notify('备份已恢复并确认保存。');
        }catch(error){
          if(saved||error.code==='LIBRARY_LOCATION_CHANGED'){store.health={kind:'unavailable',writable:false,issues:[{stage:error.code==='LIBRARY_LOCATION_CHANGED'?'location':'restore'}]};store.onHealth?.(store.health);}
          throw error;
        }finally{restoringBackup=false;}
      });
    }) });
    return el('section', { class: 'page settings-page' }, el('div', { class: 'page-heading' }, el('h1', {}, '设置'), button('刷新酒馆资料', () => refreshCatalog(), { class: 'text-button' })),
      el('section', { class: 'settings-group' }, el('h2', {}, '人物与资料'),
        el('div', { class: 'sources-compact' }, sourceRow('当前角色', el('div', { class: 'source-text' }, el('strong', {}, catalog.currentCharacter || '未打开角色聊天'))),
          sourceRow('当前面具', el('div', { class: 'source-text persona-current' }, el('strong', {}, s.personaMode === 'custom' ? s.customPersonaName || '我' : catalog.currentPersona || '我'), (() => { const arrow = button('', editPersona, { class: 'source-arrow icon-button', 'aria-label': '编辑当前面具' }); arrow.innerHTML = phoneIcon('arrow'); return arrow; })())),
          sourceSelector('preset'), regexSelector(), regexSelector('character'), regexSelector('global'), sourceSelector('book')),
        el('div', { class: 'context-row' }, el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.readContext, onChange: e => { update('readContext', e.target.checked); render(); } }), '读取正文上下文'),
          el('input', { type: 'number', min: 1, max: 200, value: s.contextCount, disabled: !s.readContext, 'aria-label': '读取最近消息数', onChange: e => { update('contextCount', Math.min(200, Math.max(1, Math.floor(Number(e.target.value)) || 10))); e.target.value = s.contextCount; } }), el('small', {}, '条')),
        el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.readMemoryExtensions === true, onChange: e => update('readMemoryExtensions', e.target.checked) }), '读取记忆扩展（Horae／柏宝书）'),
        el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.duanpingEnabled === true, onChange: e => update('duanpingEnabled', e.target.checked) }), '晋江段评')),
      el('section', { class: 'settings-group', 'data-tour': 'look' }, el('h2', {}, '外观'),
        el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.followFont !== false, onChange: e => { update('followFont', e.target.checked); render(); } }), '字体跟随酒馆'),
        el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.followBackground === true, onChange: e => { update('followBackground', e.target.checked); render(); } }), '背景沿用酒馆聊天背景'),
        el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: s.cardScripts === true, onChange: e => { update('cardScripts', e.target.checked); render(); } }), '卡片脚本'),
        readScaleRow,
        el('p', { class: 'muted' }, '只作用于瞬息自己的阅读区与面板；「跟随酒馆」风格会在每次渲染时读取一次酒馆配色，不监听、不轮询。'),
        el('p', { class: 'muted' }, '「卡片脚本」默认关：开启后混合模式里模型写的脚本会在独立沙箱里运行，只能改自己那张卡片，读不到酒馆页面；但写出死循环会占满渲染线程，整个标签页会卡住且无法中途停止。'),
        el('div', { class: 'actions' }, button('重新观看功能介绍', () => startTourGuide(), { class: 'text-button' }))),
      el('section', { class: 'settings-group' }, el('h2', {}, '生成参数'),
        el('div', { class: 'parameter-pair' }, settingNumber('目标正文字数', 'words', 100, 20000, '中文逐字、英文按单词，代码和标签不计'), settingNumber('目标消息条数', 'targetMessages', 1, 1000)),
        el('div', { class: 'parameter-pair top-up-options' }, el('label', { class: 'top-up-toggle' }, el('input', { type: 'checkbox', checked: s.autoTopUp !== false, onChange: e => { update('autoTopUp', e.target.checked); refreshTopUpStepper(); } }), el('span', {}, '开启自动补足字数')), el('div', { class: 'top-up-setting' }, el('span', {}, '自动补足'), topUpStepper, el('span', {}, '次'))),
        el('div', { class: 'parameter-pair reply-parameters' }, settingNumber('最大回复token', 'maxTokens', 128, 200000), el('label', { class: 'stream-setting' }, el('input', { type: 'checkbox', checked: s.stream, onChange: e => update('stream', e.target.checked) }), el('span', {}, '流式传输'))),
        dropdownField('思考压制', singleChoice('思考压制', THINKING_OPTIONS, normalizeThinkingMode(s.thinkingMode), value => { update('thinkingMode', value); render(); })),
        el('p', { class: 'muted' }, '只改番外自己发的请求；参数能不能真降思考取决于中转，正文与思维链的计费口径以接口回传为准。')),
      el('section', { class: 'settings-group' }, el('h2', {}, 'API'), dropdownField('生成连接', apiChoice), apiFields, apiActions, connectionStatus, identityStatus, identityReport),
      stickerLibrary(),
      el('section', { class: 'settings-group' }, el('h2', {}, '备份'),
        el('div', { class: 'actions' }, button('分类导出', exportCategories), button('备份全部资料', () => action(async () => download(libraryBackup(state,store.health), `瞬息-备份-${new Date().toISOString().slice(0, 10)}.zip`, 'application/zip'))), button('恢复备份', () => restore.click(), { disabled: Boolean(task) })), restore,
        el('p', { class: 'muted' }, '请养成定期备份的习惯，重要修改前建议先备份全部资料。')),
      el('section', { class: 'settings-group' }, el('h2', {}, '云同步'), syncPanel()),
      el('section', { class: 'settings-group update-group' }, el('h2', {}, '更新'), el('p', {}, `当前版本 · ${VERSION}`), el('p', { class: 'muted' }, '1.3.0：新增混合模式（正文／小手机／网页卡片同篇穿插）、阅读区字体与美化跟随酒馆、可导入酒馆美化 JSON、标签多选、文本与源码两种复制、外部文本导入；原版功能全部保留。'), button('检查更新', () => action(async () => { notify('正在检查更新…'); notify(await host.checkUpdate()); }))),
      el('section', { class: 'settings-group' }, el('div', { class: 'error-heading' }, el('h2', {}, '报错记录'), button('复制存储诊断', () => copyLibraryDiagnostic(store.journalDiagnostic(state)), { class: 'text-button storage-diagnostic' })), el('div', { class: 'error-list', 'aria-live': 'polite' }, errorRows())));
  }
  function exportCategories() {
    const choices = [...state.categories, { id: 'uncategorized', name: '未分类' }], selected = new Set(choices.map(c => c.id));
    let pop; pop = popup('按分类导出', el('div', {}, el('p', {}, 'ZIP 解压后按分类展示，同篇在多个分类下各保留一份。阅读文件不展示标签。'), el('div', { class: 'choice-list' }, choices.map(c => el('label', { class: 'check-row' }, el('input', { type: 'checkbox', checked: true, onChange: e => e.target.checked ? selected.add(c.id) : selected.delete(c.id) }), c.name))), el('small', {}, '导出 HTML 自带阅读样式；外部图片仍需网络。本功能不是完整备份。')), [button('取消', () => pop.close()), button('导出 ZIP', () => action(async () => {
      if (!selected.size) throw new Error('请至少选择一个分类。');
      download(makeZip(categoryFiles(state, [...selected], story => phoneRenderOptions(story))), `瞬息-分类导出-${new Date().toISOString().slice(0, 10)}.zip`, 'application/zip'); pop.close(); notify('分类导出已开始下载。');
    }), { class: 'primary' })]);
  }
  function placeLauncher() {
    if (launcher.parentElement !== root) return; // The collector owns docked positioning.
    const position = state?.settings.launcher || {}, size = 32;
    const x = Math.max(8, Math.min(innerWidth - size - 8, position.x ?? innerWidth - size - 18));
    const y = Math.max(8, Math.min(innerHeight - size - 8, position.y ?? innerHeight * 0.65 - 44));
    launcher.style.left = `${x}px`; launcher.style.top = `${y}px`;
  }
  let drag = null, wasDragged = false;
  launcher.addEventListener('pointerdown', e => { if (!ready || e.button !== 0 || launcher.parentElement !== root) return; drag = { x: e.clientX, y: e.clientY, left: parseFloat(launcher.style.left), top: parseFloat(launcher.style.top) }; wasDragged = false; launcher.setPointerCapture(e.pointerId); });
  launcher.addEventListener('pointermove', e => { if (!drag || launcher.parentElement !== root) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) < 6 && !wasDragged) return; wasDragged = true; state.settings.launcher = { x: drag.left + dx, y: drag.top + dy }; placeLauncher(); });
  launcher.addEventListener('pointerup', () => { if (wasDragged) { scheduleSave(); rememberLauncherPrefs(); } drag = null; });
  launcher.addEventListener('pointercancel', () => { drag = null; });
  launcher.addEventListener('click', e => { if (wasDragged) { e.stopImmediatePropagation(); e.preventDefault(); wasDragged = false; } }, true);
  const launcherObserver = new MutationObserver(() => {
    drag = null; wasDragged = false;
    if (launcher.parentElement === root) placeLauncher();
  });
  launcherObserver.observe(root, { childList: true });
  const flushInputs = () => { if (!ready || disposed || restoringBackup || !inputDirty || imageCommit || !store.health.writable) return; try { store.checkpoint(state); } catch (error) { report(error, '保存'); } };
  const onVisibilityChange = () => { if (document.visibilityState === 'hidden') { autoSync?.pause(); flushInputs(); if(ready&&inputDirty&&!restoringBackup&&store?.health.writable)saveWhenIdle().catch(report); } else autoSync?.wake(); };
  const onOnline = () => autoSync?.wake();
  const onOffline = () => { autoSync?.pause(); if(state?.settings.autoSync)autoSync?.status('网络已断开 · 有修改尚未同步时，将在联网并空闲后重试。'); };
  const beforeUnload = e => { flushInputs(); if (task || editing) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('resize', placeLauncher); window.addEventListener('beforeunload', beforeUnload);
  launcher.hidden = false;
  try { nativePanel = host.mountSettingsPanel?.({ enabled: !launcher.hidden, setEnabled: setLauncherEnabled, disabled: true }); } catch (error) { report(error); }
  try { wandEntry = host.mountWandEntry?.({ open }); } catch (error) { report(error); }
  window.addEventListener('pagehide', flushInputs); document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);
  function syncStatusText(){
    if(!sync)return '';
    if(sync.running&&!sync.automatic)return sync.status.text;
    if(state.settings.autoSync){
      const text=autoSync?.text||'';
      if(/失败/.test(text))return text;
      if(/有修改尚未同步/.test(text))return '有修改尚未同步';
      return /^(正在|已自动同步)/.test(text)?text:'';
    }
    return sync.status.automatic||sync.status.kind==='idle'?'':sync.status.text;
  }
  const refreshSyncStatus = value => {
    if(!sync?.running&&!value.automatic&&autoSync){autoSync.text=value.text;}
    for(const node of shadow.querySelectorAll('[data-sync-status]')){const text=syncStatusText();node.textContent=text;node.hidden=!text;}
    // Prevent edits while awaiting the atomic commit. Closing/reloading still leaves
    // the last committed library or its pending-input journal recoverable.
    const busy=value.kind==='syncing'&&!value.automatic;content.inert=busy;nav.inert=busy;themeButton.disabled=busy;
    if(ready)applyReadOnly();
  };
  function initializeSync() {
  if(host.libraryRemote&&store.health.writable) {
    sync=new LibrarySync({store,remote:host.libraryRemote(),getState:()=>state,prepare:persist,
      canApply:()=>!disposed&&!task&&!editing&&!busyAction&&!shadow.querySelector('.popup[open]'),
      canApplyShared:shared=>{
        // Do not reload a running HTML game or scripted card when another device
        // updates this work. Other works can still merge without touching its frame.
        const page=panes.get('generate')?.page;
        const live=page?.querySelector('iframe.html-frame,iframe.prose-frame[sandbox*="allow-scripts"]');
        return !live||equalSync(current(),shared.stories.find(story=>story.id===storyId));
      },
      onStatus:refreshSyncStatus,onError:error=>report(error,'跨设备同步'),
      apply:async(shared,metadata,guard)=>{
        const changed=!equalSync(sharedState(state),shared),next=applyShared(state,shared);
        const recovery=changed||!await store.syncRecovery();
        await store.save(next,{syncMeta:metadata,recovery,...guard});
        state=next;
        if(!state.stories.some(story=>story.id===storyId))storyId=state.stories[0]?.id||null;
        chapterIndex=Math.min(chapterIndex,Math.max(0,(current()?.chapters.length||1)-1));
        root.dataset.theme=launcher.dataset.theme=state.settings.theme;themeButton.replaceChildren(windowIcon(state.settings.theme));
        if(changed&&!disposed)render(sync.automatic);
      }
    });
    autoSync=new AutoSync({sync,enabled:()=>ready&&store.health.writable&&state.settings.autoSync===true,
      active:()=>!disposed&&dialog.open&&document.visibilityState!=='hidden'&&navigator.onLine!==false,
      idle:()=>store.persistedSequence===store.sequence&&!task&&!editing&&!busyAction&&!imageCommit&&!saveTimer&&!shadow.querySelector('.popup[open]')&&!openDropdowns.size&&!dialog.classList.contains('reading-fullscreen')&&!shadow.activeElement?.matches('textarea,input:not([type=checkbox]):not([type=radio]),select,[contenteditable],iframe'),
      dirty:()=>!equalSync(sharedState(state),store.syncMeta?.base),onStatus:()=>refreshSyncStatus(sync.status)});
    store.onSaved=()=>autoSync?.saved();
    autoSync.wake();
  }
  }
  function renderStartup() {
    if (disposed) return;
    nav.replaceChildren(); themeButton.disabled = true;
    const message = startupError ? errorRecord(startupError, '启动', host.getKey()).message : '正在读取资料…';
    content.replaceChildren(el('section', { class: 'page startup-page', 'aria-busy': !startupError },
      el('h1', {}, startupError ? '资料暂时无法打开' : '正在读取资料…'),
      startupError ? el('p', { class: 'startup-message', role: 'alert' }, message) : null,
      startupError ? el('p', { class: 'muted' }, libraryAttempted ? '可以继续使用新的本地资料库，旧资料单独保留。' : '请检查扩展文件与浏览器权限后重试。') : null,
      startupError ? el('div', { class: 'actions' }, libraryAttempted ? button('继续使用瞬息', () => initialize(true), { class: 'primary' }) : null,
        button('重试', () => initialize(), { class: 'outline' }),startupDiagnostic ? button('复制诊断',()=>copyLibraryDiagnostic(startupDiagnostic),{class:'text-button'}) : null) : null));
  }
  function initialize(fresh = false, recoverInterrupted = false) {
    if (loading || disposed || ready && store.health.writable) return loading;
    if (task) { stop(); notify('正在停止生成，请稍后再试。'); return; }
    ready = false; protection.hidden = true; libraryAttempted = false;
    autoSync?.dispose(); autoSync = null; sync?.dispose(); sync = null;
    clearTimeout(saveTimer); saveTimer = null; saveAgain = false;
    editing = false; editText = ''; storyId = null; chapterIndex = 0;
    startupError = null; startupDiagnostic = null; renderStartup();
    // Defer work until loading holds the promise, so repeated clicks share one attempt.
    loading = Promise.resolve().then(async () => {
      let phase = 'open';
      try {
        if (disposed) return;
        if (stylesheet === null) {
          const response = await fetch(new URL('../style.css', import.meta.url));
          if (!response.ok) throw new Error('瞬息样式文件加载失败，请检查扩展目录是否完整。');
          stylesheet = await response.text();
        }
        if (disposed) return;
        startupStyle.textContent = stylesheet;
        if (store) await store.close(); if (disposed) return;
        libraryAttempted = true;
        phase = 'location';
        const route = fresh ? libraryLocation.next() : libraryLocation.current();
        store = new LibraryStore(route.scope, undefined, null, { databaseName: route.databaseName });
        store.onHealth=health=>{if(ready&&!health.writable){autoSync?.pause();task?.controller.abort();applyReadOnly();}};
        phase = 'open';
        let loaded = await store.open({recoverInterrupted,deferInputSave:true});
        if (disposed) return;
        phase = 'startup-validation';
        loaded.themes = loaded.themes.map(validateTheme);
        if(store.health.writable){
          const retained=limitDraftStories(loaded),migrated=migrateStickerCatalogue(retained.settings);
          if(retained!==loaded||migrated||store.recoveredCheckpoint){
            try{await store.save(retained,{waitForLock:true});loaded=retained;}
            catch(error){if(error.code!=='STORAGE_CONFLICT')throw error;loaded=await store.load({skipInputRecovery:true});loaded.themes=loaded.themes.map(validateTheme);store.notices?.add('input-deferred');}
          }else loaded=retained;
        }
        if (disposed) return;
        if (fresh) {
          if (!store.health.writable) throw new Error('新的资料库暂时无法使用，请重试。');
          await store.save(loaded); if (disposed) return;
          phase = 'location'; libraryLocation.activate(route);
        }
        state = loaded;inputDirty=false; storyId = state.stories[0]?.id || null;
        if (state.editorDraft) {
          const saved = state.stories.find(story => story.id === state.editorDraft.storyId);
          const index = saved?.chapters.findIndex(ch => ch.id === state.editorDraft.chapterId) ?? -1;
          if (index >= 0) { storyId = saved.id; chapterIndex = index; editing = true; editText = state.editorDraft.content; }
        }
        ready = true;
        root.dataset.theme = launcher.dataset.theme = state.settings.theme;
        // 本机记过的开关与坐标优先：资料库里那份可能是别的设备写下的。
        const localLauncher = readLauncherPrefs(store?.scope, localStorage);
        if (localLauncher) { state.settings.launcherEnabled = localLauncher.enabled; if (localLauncher.position) state.settings.launcher = localLauncher.position; }
        else rememberLauncherPrefs();
        launcher.hidden = state.settings.launcherEnabled === false;
        try { localStorage.setItem('shunxi-launcher-enabled', state.settings.launcherEnabled === false ? '0' : '1'); } catch { }
        nativePanel?.sync(!launcher.hidden);
        themeButton.disabled = false; themeButton.replaceChildren(windowIcon(state.settings.theme));
        placeLauncher(); content.replaceChildren(); panes.clear(); render(); initializeSync();
        if (fresh) notify('已进入新的本地资料库，可以继续使用瞬息。');
        else if(store.notices?.has('interrupted'))notify('上次保存被打断，已恢复最近确认的资料；未完成内容另行保留，上次修改可能未保存。');
        else if(store.notices?.has('previous'))notify('旧保留副本无法完整读取，当前资料已通过检查，可以正常使用。');
        else if(store.notices?.has('input-deferred'))notify('另一页面正在保存或资料已更新，本次未回放输入草稿；原输入记录仍保留。');
      } catch (error) {
        const diagnostic=store?.diagnostic?.();
        if(diagnostic)startupDiagnostic={...diagnostic,stages:phase==='location'?{location:1}:Object.keys(diagnostic.stages||{}).length?diagnostic.stages:{[phase]:1}};
        ready = false; state = null; editing = false; editText = ''; storyId = null; chapterIndex = 0; panes.clear();
        launcher.hidden = false; try { localStorage.setItem('shunxi-launcher-enabled', '1'); } catch { }
        nativePanel?.sync(!launcher.hidden, true);
        autoSync?.dispose();autoSync=null;sync?.dispose(); sync = null;
        await store?.close().catch(() => {}); store = null;
        if (!disposed) { startupError = error; renderStartup(); }
      } finally { loading = null; }
      if (ready && !disposed) await refreshCatalog(false);
    });
    return loading;
  }
  placeLauncher(); renderStartup();
  host.onCharacterChange?.(() => { if (ready) refreshCatalog(false); });
  if (preview) open();
  const initialLoad = initialize();
  return { open, ready: initialLoad, retry: initialize, async dispose() { disposed = true; autoSync?.dispose(); finishedSound.dispose(); wandEntry?.dispose(); fullscreen.dispose(); sync?.dispose(); stop(); launcherObserver.disconnect(); filterObserver.disconnect(); filterLayouts.clear(); clearTimeout(saveTimer); clearTimeout(noticeTimer); if (imageCommit) await imageCommit.catch(() => {}); if (ready&&store.health.writable&&inputDirty&&!restoringBackup) await store.save(state).catch(() => {}); await store?.close(); host.dispose(); window.removeEventListener('message', onReaderMessage); window.removeEventListener('resize', placeLauncher); window.removeEventListener('beforeunload', beforeUnload); window.removeEventListener('pagehide', flushInputs); document.removeEventListener('visibilitychange', onVisibilityChange); window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline);nativePanel?.dispose(); launcher.remove(); removeLauncherStyle(); root.remove(); } };
}
