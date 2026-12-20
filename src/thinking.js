// 番外请求的「思考压制」。两条通道：
//   1) 顶层 reasoning_effort —— 酒馆服务端只在模型命中白名单时才转发（chat-completions.js 的 CUSTOM/OPENAI 分支）；
//   2) custom_include_body —— 服务端对 custom 源会把它 merge 进上游请求体，是唯一稳的通道。
// 所以两边都写；已有 include_body 解析不动时只写顶层，绝不覆盖用户自己的额外请求体。
export const THINKING_OPTIONS = [
  { value: 'off', label: '不压制 · 跟连接设置走' },
  { value: 'low', label: '请求低思考' },
  { value: 'direct', label: '直接创作（最低档 + 改用预设栏目思考）' },
];

export const normalizeThinkingMode = value => (value === 'low' || value === 'direct' ? value : 'off');

const EFFORT = { low: 'low', direct: 'minimal' };
// 只在 direct 追加：这一档的语义就是"别用接口原生思维链，把构思写进预设已有的栏目"。
export const THINKING_HINT = '【思考方式】不要用接口原生思维链推演剧情；把构思直接写进本次指令里已有的分析、规划或自检栏目，写完立刻开始正文，不重复规划同一件事。';

// 顶层字段之外的部分交给 include_body；值用 JSON（YAML 的合法子集，服务端按 YAML 解析）。
function parseInclude(value) {
  if (typeof value !== 'string' || !value.trim()) return { data: {}, ok: true };
  try {
    const json = JSON.parse(value);
    return json && typeof json === 'object' && !Array.isArray(json) ? { data: json, ok: true } : { data: {}, ok: false };
  } catch { /* 不是 JSON，再试最朴素的两级 YAML */ }
  const lines = value.split('\n');
  const data = {};
  let ok = true;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    // 缩进行、列表行、块标量这类结构不猜，直接判定不可安全合并。
    if (/^\s/.test(line) || line.trim().startsWith('-')) { ok = false; continue; }
    const match = line.match(/^([\w$.-]+)\s*:\s*(.*)$/);
    if (!match) { ok = false; continue; }
    data[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
  }
  return { data, ok: ok && Object.keys(data).length > 0 };
}

export function applyThinking(payload, mode, messages) {
  const effort = EFFORT[normalizeThinkingMode(mode)];
  if (!payload || !effort) return { changed: false, note: '' };
  payload.reasoning_effort = effort;
  const current = parseInclude(payload.custom_include_body);
  if (current.ok) {
    payload.custom_include_body = JSON.stringify({ ...current.data, reasoning_effort: effort });
  }
  if (mode === 'direct') {
    const host = messages?.find(message => message?.role === 'system') || messages?.[0];
    if (host && typeof host.content === 'string' && !host.content.includes(THINKING_HINT)) {
      host.content = `${host.content}\n\n${THINKING_HINT}`;
    }
  }
  return { changed: true, note: current.ok ? '' : '额外请求体不是可合并的键值写法，思考参数只写在顶层' };
}
