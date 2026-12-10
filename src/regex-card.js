import { createId } from './id.js';

const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const cardToken = () => createId().replaceAll('-', '');

// Only this bridge runs in the reading document. Rule scripts run one origin
// boundary further away, in individual opaque-origin card frames.
export function readerBridge(nonce) {
  return `<script nonce="${nonce}">(${function () {
    const token = document.currentScript.nonce;
    window.addEventListener('message', event => {
      const data = event.data;
      if (!data || data.type !== 'shunxi-card' || typeof data.id !== 'string') return;
      const frame = [...document.querySelectorAll('iframe[data-regex-card]')].find(f => f.dataset.regexCard === data.id && f.contentWindow === event.source);
      if (!frame) return;
      if (Number.isFinite(data.height)) frame.style.height = Math.min(2400, Math.max(40, data.height)) + 'px';
      if (typeof data.error === 'string') parent.postMessage({type:'shunxi-reader-error', token, error:data.error.slice(0, 1000)}, '*');
    });
  }.toString()})();</script>`;
}

export function cardFrame(content, css, scripts, nonce, id, name, options = {}) {
  // 默认只放行带 nonce 的脚本；「卡片脚本」开启时才额外允许卡片里模型写的内联脚本，
  // 沙箱仍是不透明源（没有 allow-same-origin），connect-src 保持 'none'。
  // options.external：这条规则模板自带 https 外链脚本（React/Babel 一类），
  // 该卡片额外允许 https 脚本并放开媒体源，否则播放器取不到音频。Babel 要在页面里
  // 现编译 JSX，必须给这一张卡片放行内联脚本——远程代码写什么就跑什么，风险只在这张卡片内。
  const external = options.external === true;
  const allowed = [`'nonce-${nonce}'`];
  if (options.scripts === true || external) allowed.push("'unsafe-inline'");
  if (external) allowed.push("'unsafe-eval'", 'https:');
  const media = external ? '; media-src https: http: data: blob:;' : '';
  const scriptSrc = 'script-src ' + allowed.join(' ');
  const bootstrap = `(${function (id, name) {
    let scheduled = false, previous = 0;
    function size() {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        const body = document.body;
        if (!body) return;
        const height = Math.ceil(Math.max(body.getBoundingClientRect().height, body.scrollHeight)) + 2;
        if (height !== previous) { previous = height; parent.postMessage({type:'shunxi-card', id, height}, '*'); }
      });
    }
    const reported = new Set();
    function fail(value) {
      const error = '正则「' + name + '」卡片脚本：' + String(value || '运行失败').slice(0, 800);
      if (reported.has(error) || reported.size >= 5) return;
      reported.add(error);
      function show() {
        const p = document.createElement('p'); p.className = 'shunxi-card-error'; p.textContent = error;
        p.style.cssText = 'font:13px/1.5 system-ui;padding:12px;border:1px solid currentColor;white-space:pre-wrap';
        document.body.append(p); size();
      }
      if (document.body) show(); else document.addEventListener('DOMContentLoaded', show, {once:true});
      parent.postMessage({type:'shunxi-card', id, error}, '*');
    }
    addEventListener('error', e => { if (e.message) { fail(e.message); e.preventDefault(); } });
    addEventListener('unhandledrejection', e => { fail(e.reason?.message || e.reason); e.preventDefault(); });
    document.addEventListener('DOMContentLoaded', () => {
      new ResizeObserver(size).observe(document.body);
      new MutationObserver(size).observe(document.body, {subtree:true, childList:true, attributes:true, characterData:true});
      document.fonts?.ready.then(size); size();
    }, {once:true});
    addEventListener('load', size); addEventListener('resize', size);
  }.toString()})(${JSON.stringify(id)},${JSON.stringify(name).replaceAll('<', '\\u003c')});`;
  for (const script of scripts) {
    const type = /^[a-z\/+-]{1,32}$/i.test(script.type || '') ? ` type="${script.type}"` : '';
    const tag = script.external
      ? `<script nonce="${nonce}"${type} src="${script.external.replace(/"/g, '&quot;')}"></script>`
      : `<script nonce="${nonce}"${type}>${script.code}</script>`;
    content = content.replaceAll(`<span data-regex-script="${script.id}"></span>`, () => tag);
  }
  const doc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${scriptSrc}; style-src 'unsafe-inline'; img-src https: http: data:; font-src https: http: data:${media} connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"><style>html{background:transparent;overflow:auto}body{display:flow-root;margin:0;min-height:0;background:transparent;font:14px/1.7 system-ui;overflow-wrap:anywhere}*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#8886 transparent}img{max-width:100%} ${css}</style><script nonce="${nonce}">${bootstrap}</script></head><body>${content}</body></html>`;
  return `<iframe class="regex-card" data-regex-card="${id}" title="${escape(name || '正文卡片')}" sandbox="allow-scripts" referrerpolicy="no-referrer" style="display:block;width:100%;height:160px;border:0;background:transparent" srcdoc="${escape(doc)}"></iframe>`;
}

export function readerToken(html) {
  return html.match(/<meta name="shunxi-reader" content="([a-f0-9]+)">/)?.[1] || '';
}
