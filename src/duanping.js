// 晋江段评：移植自 Rainday·晋江段落评论（酒馆助手全局脚本），功能与美化保持一致。
// 本模块父侧只做纯逻辑（提示词、拆块、解析、清洗）；渲染与交互全部在
// duanpingClient 里，它被序列化进阅读 iframe 内联脚本，必须完全自包含。

export const DUANPING_DEFAULTS = Object.freeze({
  pointRange: Object.freeze({ min: 3, max: 6 }), commentRange: Object.freeze({ min: 2, max: 5 }),
  markerScale: 64, theme: 'jinjiang', glassBlur: 12, glassEnabled: false, panelScale: 100,
});
export const DUANPING_THEMES = Object.freeze(['jinjiang', 'auto', 'blue', 'pink', 'green', 'day', 'night', 'glass', 'custom']);
const COLOR_KEYS = Object.freeze(['paper', 'ink', 'muted', 'accent', 'soft', 'reply']);
const DEFAULT_COLORS = Object.freeze({ paper: '#ffffff', ink: '#2d2d2d', muted: '#aeaeae', accent: '#2a9c8f', soft: '#f4fafa', reply: '#ebebeb' });
const COUNT_MAX = 12;

const dpNormal = value => String(value == null ? '' : value).replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const dpShortText = (value, max) => dpNormal(typeof value === 'string' ? value : '').slice(0, max);
const dpClamp = (value, min, max, fallback) => Number.isFinite(Number(value)) ? Math.max(min, Math.min(max, Math.round(Number(value)))) : fallback;
function dpHexColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const color = value.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(color)) return color;
  if (/^#[0-9a-f]{3}$/.test(color)) return '#' + Array.from(color.slice(1), ch => ch + ch).join('');
  return fallback;
}
function dpCountRange(value, fallback) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...fallback };
  const integer = n => (typeof n === 'number' || (typeof n === 'string' && n.trim())) && Number.isInteger(Number(n));
  if (!integer(value.min) || !integer(value.max)) return { ...fallback };
  const min = Number(value.min), max = Number(value.max);
  return min >= 1 && max <= COUNT_MAX && min <= max ? { min, max } : { ...fallback };
}
function dpHash(value) {
  const text = String(value);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36) + '-' + text.length.toString(36);
}

// ---------- 拆块（1.4.8 加固）----------
// V121 让模型把数据块紧跟在所选段落之后，实际写法五花八门：贴在同一行、忘写闭标签、
// 断在开标签上、干脆不写标签。这些都剥得掉，但绝不吞掉块后面的正文；引号内的 </rdpc-data> 不算闭标签。
const AUX_OPEN = /<rdpc-data\b[^>]*>/gi;
function findJsonObject(text) {
  const at = text.indexOf('{');
  if (at === -1) return null;
  let depth = 0, inString = false, escaped = false;
  for (let i = at; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') depth++;
    else if (ch === '}') { depth--; if (depth === 0) return [at, i + 1]; }
  }
  return null;
}
// 独占一行、形状正确的裸数据（模型整块忘了打标签）也算附加数据。
function looseAuxiliary(value) {
  const hit = /\{\s*"paragraphs"\s*:/.exec(value);
  if (!hit) return null;
  const start = hit.index;
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  if (!/^[\t ]*(?:```[\t ]*(?:json)?)?[\t ]*$/i.test(value.slice(lineStart, start))) return null;
  const found = findJsonObject(value.slice(start));
  if (!found) return null;
  const end = start + found[1];
  const tail = /^[\t ]*(?:```[\t ]*)?(?=$|\r?\n)/.exec(value.slice(end));
  if (!tail) return null;
  let cutTo = end + tail[0].length;
  if (value[cutTo] === '\r') cutTo++;
  if (value[cutTo] === '\n') cutTo++;
  let cutFrom = lineStart;
  const fenceLine = /(```[\t ]*(?:json)?[\t \r\n]*)$/i.exec(value.slice(0, lineStart));
  const fenced = Boolean(fenceLine) || /^[\t ]*```/i.test(value.slice(lineStart, start));
  if (fenceLine) cutFrom = lineStart - fenceLine[1].length;
  if (fenced) {
    const closer = /^```[\t ]*(?:\r?\n|$)/.exec(value.slice(cutTo));
    if (closer) cutTo += closer[0].length;
  }
  const payload = value.slice(start, end);
  const object = duanpingParseJsonLoose(payload);
  if (!object || !Array.isArray(object.paragraphs)) return null;
  if (!object.paragraphs.some(item => item && typeof item.quote === 'string' && Array.isArray(item.comments))) return null;
  return { body: value.slice(0, cutFrom) + value.slice(cutTo), payload };
}
export function duanpingSplitAuxiliary(value) {
  const raw = typeof value === 'string' ? value : '';
  const payloads = [];
  let body = '', cursor = 0, found = false, incomplete = false, closedCount = 0, match;
  AUX_OPEN.lastIndex = 0;
  while ((match = AUX_OPEN.exec(raw))) {
    const openingEnd = match.index + match[0].length;
    let closed = null, firstClosing = null, quoted = false, escaped = false;
    for (let i = openingEnd; i < raw.length; i++) {
      if (raw[i] === '<') {
        const tag = /^<\/rdpc-data\s*>/i.exec(raw.slice(i));
        if (tag) {
          const candidate = { index: i, length: tag[0].length };
          if (!firstClosing) firstClosing = candidate;
          if (!quoted) { closed = candidate; break; }
        }
      }
      if (escaped) { escaped = false; continue; }
      if (quoted && raw[i] === '\\') { escaped = true; continue; }
      if (raw[i] === '"') quoted = !quoted;
    }
    if (!closed) closed = firstClosing;
    const inner = closed ? raw.slice(openingEnd, closed.index) : raw.slice(openingEnd);
    const before = raw.slice(cursor, match.index);
    // 独占一行即视为数据块；贴在正文行内时，只有真的带 JSON 才算，免得吃掉故事里提到的字样。
    const anchored = /(^|[\r\n>])[\t ]*(?:<!--[\t \r\n]*)?$/.test(before);
    if (!anchored && !/^[\t \r\n]*(?:```[\t ]*(?:json)?[\t \r\n]*)?\{/i.test(inner)) { AUX_OPEN.lastIndex = openingEnd; continue; }
    const commentOpen = /<!--[\t \r\n]*$/.exec(before);
    const start = commentOpen ? match.index - commentOpen[0].length : match.index;
    if (!closed) {
      const object = findJsonObject(inner);
      if (!object && !anchored) { AUX_OPEN.lastIndex = openingEnd; continue; }
      found = true;
      incomplete = true;
      body += raw.slice(cursor, start);
      if (!object) { payloads.push(inner.trim()); cursor = raw.length; break; }
      // 没写闭标签时只吃掉配得上对的那段 JSON，后面的正文原样留下。
      payloads.push(inner.slice(object[0], object[1]));
      cursor = openingEnd + object[1];
      if (commentOpen) {
        const commentEnd = /^[\t \r\n]*-->/.exec(raw.slice(cursor));
        if (commentEnd) cursor += commentEnd[0].length;
      }
      AUX_OPEN.lastIndex = cursor;
      continue;
    }
    found = true;
    closedCount++;
    body += raw.slice(cursor, start);
    payloads.push(inner.trim());
    cursor = closed.index + closed.length;
    if (commentOpen) {
      const commentEnd = /^[\t \r\n]*-->/.exec(raw.slice(cursor));
      if (commentEnd) commentEnd && (cursor += commentEnd[0].length);
    }
    AUX_OPEN.lastIndex = cursor;
  }
  // 回复正好断在开标签上：独占一行的残留标签也吃掉，不让它漏在屏幕上。
  const dangling = /<rdpc-data\b[^>]*$/i.exec(raw.slice(cursor));
  if (dangling && /(^|[\r\n>])[\t ]*(?:<!--[\t \r\n]*)?$/.test(raw.slice(cursor, cursor + dangling.index))) {
    found = true;
    incomplete = true;
    body += raw.slice(cursor, cursor + dangling.index);
    cursor = raw.length;
  }
  body += raw.slice(cursor);
  if (!payloads.length) {
    const loose = looseAuxiliary(raw);
    if (loose) { body = loose.body; payloads.push(loose.payload); found = true; closedCount++; }
  }
  return { body, found, payload: payloads[payloads.length - 1] ?? null, payloads, complete: closedCount > 0, incomplete };
}
function stripFence(text) {
  return text.trim().replace(/^```[\t ]*(?:json)?[\t \r\n]*/i, '').replace(/[\t \r\n]*```$/, '').trim();
}
function repairJsonText(text) {
  let result = '', inString = false, escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escaped) { result += ch; escaped = false; continue; }
    if (inString && ch === '\\') { result += ch; escaped = true; continue; }
    if (ch === '"') { inString = !inString; result += ch; continue; }
    // 只在字符串外修形：评论正文里的 ",]" 之类的字符原样保留。
    if (!inString && ch === ',' && /^\s*[}\]]/.test(text.slice(i + 1))) continue;
    if (inString && (ch === '\n' || ch === '\r' || ch === '\t')) { result += ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : '\\t'; continue; }
    result += ch;
  }
  return result;
}
// 回复被截断时，把已经写完的那几处段评抠出来，别整楼作废。
function salvageTruncated(text) {
  const marker = text.indexOf('"paragraphs"');
  if (marker === -1) return null;
  const bracket = text.indexOf('[', marker);
  if (bracket === -1) return null;
  const items = [];
  let depth = 0, inString = false, escaped = false, itemStart = -1;
  for (let i = bracket + 1; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') { inString = true; continue; }
    if (ch === '{') { if (depth === 0) itemStart = i; depth++; continue; }
    if (ch === '}') { depth--; if (depth === 0 && itemStart !== -1) { items.push(text.slice(itemStart, i + 1)); itemStart = -1; } continue; }
    if (ch === ']' && depth === 0) break;
  }
  if (!items.length) return null;
  try { return JSON.parse('{"paragraphs":[' + items.join(',') + ']}'); } catch (_) { return null; }
}
export function duanpingParseJsonLoose(raw) {
  const text = stripFence(typeof raw === 'string' ? raw : '');
  if (!text) return null;
  try { return JSON.parse(text); } catch (_) {}
  const repaired = repairJsonText(text);
  try { return JSON.parse(repaired); } catch (_) {}
  return salvageTruncated(repaired);
}

// ---------- 解析（数量上限、读者名兜底、按点赞排序、热度下限=条数） ----------
export function duanpingParsePayload(raw, limits = null) {
  if (typeof raw !== 'string' || raw.length > 200000) throw new Error('本次段评数据不完整或过长，正文已保留。');
  const pointsLimit = dpCountRange(limits?.pointRange, { min: 1, max: COUNT_MAX }).max;
  const commentsLimit = dpCountRange(limits?.commentRange, { min: 1, max: COUNT_MAX }).max;
  const text = stripFence(raw);
  let object;
  try { object = JSON.parse(text); } catch (_) { object = duanpingParseJsonLoose(raw); }
  if (!object) throw new Error('本次附加段评不是有效 JSON，正文已保留。');
  if (!Array.isArray(object.paragraphs)) throw new Error('本次附加段评缺少 paragraphs 列表，正文已保留。');
  const used = new Set(), usedNames = new Set();
  const fallbackNames = ['阿困', '退堂鼓十级选手', '碗先别收', '橘子汽水', '嘴硬医保报销吗', '小周', '夜宵还没来', '已读但乱回', '芋泥', '被窝驻外大使', '这个班非上不可吗', '饭饭', '装死但在线', '三点半', '别管我我有病假', '咕咕'];
  function readerName(value) {
    const proposed = dpShortText(value, 28);
    if (proposed && !/^(?:路过的读者|读者|网友|用户|路人)[\d一二三四五六七八九十号\s]*$/.test(proposed)) {
      usedNames.add(proposed);
      return proposed;
    }
    const available = fallbackNames.find(name => !usedNames.has(name)) || '前排第' + (usedNames.size + 1) + '颗瓜子';
    usedNames.add(available);
    return available;
  }
  const result = [];
  for (const item of object.paragraphs) {
    if (result.length >= pointsLimit) break;
    if (!item || typeof item.quote !== 'string' || item.quote.length > 5000 || !Array.isArray(item.comments)) continue;
    const quote = dpNormal(item.quote);
    const occurrence = Number.isInteger(item.occurrence) && item.occurrence >= 1 && item.occurrence <= 100 ? item.occurrence : null;
    if (!quote || quote.length < 2) continue;
    const anchorKey = quote + '\u001f' + (occurrence ?? 'unique');
    if (used.has(anchorKey)) continue;
    const comments = [];
    for (const comment of item.comments) {
      if (comments.length >= commentsLimit) break;
      const commentText = dpShortText(comment?.text, 280);
      if (!commentText) continue;
      const id = 'c-' + dpHash(anchorKey + '|' + comments.length + '|' + commentText);
      const name = readerName(comment.name);
      const replies = (Array.isArray(comment.replies) ? comment.replies : []).slice(0, 3).map((reply, replyIndex) => {
        const replyText = dpShortText(reply?.text, 220);
        return {
          id: 'r-' + dpHash(id + '|' + replyIndex + '|' + replyText),
          name: readerName(reply?.name), text: replyText,
          likes: dpClamp(reply?.likes, 0, 99999, 0), downvotes: dpClamp(reply?.downvotes, 0, 99999, 0),
          liked: false, disliked: false, vote: 0,
        };
      }).filter(reply => reply.text);
      comments.push({
        id, name, text: commentText,
        likes: dpClamp(comment.likes, 0, 99999, 0), downvotes: dpClamp(comment.downvotes, 0, 99999, 0),
        liked: false, disliked: false, vote: 0, replies,
      });
    }
    if (!comments.length) continue;
    comments.sort((a, b) => b.likes - a.likes);
    result.push({ id: 'q-' + dpHash(anchorKey), text: quote, quote, occurrence, heat: dpClamp(item.heat, comments.length, 9999, comments.length), comments });
    used.add(anchorKey);
  }
  return result;
}

// ---------- 多块合并：自动补足后正文里可能有多个数据块，按锚点去重、先到先得 ----------
export function duanpingMergeRecords(payloads, limits = null) {
  const list = Array.isArray(payloads) ? payloads : payloads ? [payloads] : [];
  const merged = [];
  let firstError = null;
  for (const block of list) {
    try { for (const record of duanpingParsePayload(block, limits) || []) if (!merged.some(item => item.id === record.id)) merged.push(record); }
    catch (error) { if (!firstError) firstError = error; }
  }
  if (!merged.length && firstError) throw firstError;
  return merged;
}

// ---------- 重新生成时保留“我”的评论与投票（Rainday keepOwnComments 原样） ----------
export function duanpingKeepOwn(next, previous) {
  if (!previous || !Array.isArray(previous.paragraphs)) return next;
  function sameComment(list, old) {
    const exact = list.find(item => item.id === old.id && item.text === old.text) ||
      list.find(item => item.name === old.name && item.text === old.text);
    if (exact) return exact;
    const matches = list.filter(item => item.text === old.text);
    return matches.length === 1 ? matches[0] : null;
  }
  function preserveVotes(target, old) {
    target.likes = dpClamp(old.likes, 0, 99999, target.likes || 0);
    target.downvotes = dpClamp(old.downvotes, 0, 99999, 0);
    target.liked = old.liked === true || old.liked === 1 || old.liked === 'true';
    target.disliked = !target.liked && (old.disliked === true || old.disliked === 1 || old.disliked === 'true');
    target.vote = target.liked ? 1 : target.disliked ? -1 : 0;
  }
  for (const old of previous.paragraphs) {
    const own = (old.comments || []).filter(comment => comment.own === true);
    let target = next.find(paragraph => paragraph.id === old.id &&
      dpNormal(paragraph.quote || paragraph.text) === dpNormal(old.quote || old.text));
    if (!target) {
      const sameText = next.filter(paragraph => paragraph.text === old.text);
      if (sameText.length === 1 && (old.occurrence == null || sameText[0].occurrence == null || old.occurrence === sameText[0].occurrence)) target = sameText[0];
    }
    if (!target) {
      const quote = dpNormal(old.quote || old.text);
      const matches = next.filter(paragraph => {
        if (old.occurrence != null && paragraph.occurrence != null && old.occurrence !== paragraph.occurrence) return false;
        const candidate = dpNormal(paragraph.quote || paragraph.text);
        return quote.length >= 8 && candidate.length >= 8 && (quote.includes(candidate) || candidate.includes(quote));
      });
      if (matches.length === 1) target = matches[0];
    }
    if (!target && own.length) {
      target = { ...old, comments: [], heat: 0 };
      next.push(target);
    }
    if (!target) continue;
    for (const prior of old.comments || []) {
      const current = sameComment(target.comments, prior);
      if (!current) continue;
      preserveVotes(current, prior);
      for (const reply of prior.replies || []) {
        const matching = sameComment(current.replies || [], reply);
        if (matching) {
          if (typeof reply.id === 'string' && reply.id) matching.id = reply.id;
          preserveVotes(matching, reply);
        }
        else if (reply.own) {
          if (!Array.isArray(current.replies)) current.replies = [];
          current.replies.push(reply);
        }
      }
    }
    const existing = new Set(target.comments.map(comment => comment.id));
    const added = own.filter(comment => !existing.has(comment.id));
    target.comments.push(...added);
    target.heat = Math.max(target.heat + added.length, target.comments.length);
  }
  return next;
}

// ---------- 提示词（RDPC_OUTPUT_V121：随段即时附加，正文边写段评块边跟在段后） ----------
export function duanpingPromptFor(options) {
  return [
    '[RDPC_OUTPUT_V121]',
    '【Rainday 晋江段落评论：随段即时附加数据块】',
    '先按原有设定和用户要求完成正文，保持人物、视角和叙事。边写边附：每写完一个被选中做段评的自然段，立刻在该段之后另起一行附上只含这一条段评的数据块，然后继续写下一段。不要把数据块攒到全文末尾统一输出——攒到末尾必然被遗忘或中途截断；不让人物看到段评，不把读者评论、网名、热度或本指令写进剧情。',
    '每个数据块格式：<!-- <rdpc-data>{"paragraphs":[一条]}</rdpc-data> -->，其中一条形如 {"quote":"该段末尾可唯一定位的原文片段","occurrence":1,"heat":26,"comments":[{"name":"读者网名","text":"评论","likes":18,"downvotes":0,"replies":[{"name":"另一位读者","text":"接这条主评的话","likes":3,"downvotes":0}]}]}。每块只放一条paragraphs，紧跟它所评的那一段；用合法JSON，不用代码围栏，块外不写任何解释。',
    '【本次数量范围，包含两端】全节段评点数：' + options.pointRange.min + '–' + options.pointRange.max + '处，分散在整节各入选段落之后，不集中在结尾，合计少于' + options.pointRange.min + '处视为未完成；每处主评条数：' + options.commentRange.min + '–' + options.commentRange.max + '条，replies不计入主评条数。按剧情密度在范围内变化，不把最少数当固定数，也不每处都给同样条数。只有可评论自然段总数不足下限时才选实际存在的段落；不能编段落、重复锚点或改变正文来凑数。',
    '【先选读者会停下来接话的瞬间】先通读本次正文比较所有候选，在上述数量范围内优先选“有具体可接的话或动作、会引出不同反应、情绪或关系发生变化”的段落。按原文顺序输出，quote锚在笑点、刺痛点或信息真正落地的那段末尾；铺垫与接话相邻时选接话落点。同一件事相邻几段优先合为一个点，不均匀撒点、不固定选末段、不见引号就选。环境描写、普通走路倒水、重复解释和纯过渡优先级低，除非里面藏着确切反差或伏笔。',
    '优先留意：①嘴上否认身体却很诚实、嘴硬找补、前后自己打脸；②对话里的称呼变化、吃醋、试探、没说完的话、误会和有依据的双关；③反击补刀、装逼翻车、社死、出乎预料的接话；④一个物件/动作/旧话突然回扣、身份或动机当场露出线索；⑤忍着不说的委屈、被接住的脆弱、边界与选择，让读者想代入或争两句。悬疑、日常、痛苦的段落各按自身情绪接话，不把每个故事都变成嗑CP大会。',
    'quote逐字复制所选段末尾连续12到40个字的可见文本，保留标点，不加省略号，不含Markdown/HTML格式符；短段复制整段。片段应能在本楼唯一定位，确有重复时occurrence为匹配段落从1开始的序号。只选已有故事正文，不选思考、状态栏或辅助说明，不能为了安放段评添改故事。选点判断留在内部，不输出打分、分类、解释或分析过程。',
    '【读者记得已经读过的前文】读者是一路追读到当前段的人，不会每楼清空记忆。评论可以联系当前请求中实际可见的历史楼层正文、明确记录已发生剧情的摘要，以及本楼当前段之前的情节；气泡的quote仍只锚定本次正文。回看的是故事事实，不需要旧读者评论或旧段评数据。',
    '有自然呼应时，偶尔拿前文一句嘴硬、一次拒绝、一个承诺、曾经的习惯或旧物，与眼前行动对照：抓打脸、真香、立场反转、旧话重提、同一句话意思变了，或早先细节终于有了回应。可以像记性好的读者顺手翻出旧账，也可以由楼中楼补一句提醒；不是每次都回顾，不设每楼必有callback的任务，没有合适呼应就正常接当前这一段。',
    'callback要短而贴当前情境，用记得的那一个词或反差接话，不写前情提要，不反复套“还记得第几章吗”。先确认人物、先后与前文依据；原话确实可见才逐字引用，仅有摘要时用概括，不杜撰台词、楼号、细节或模型已看不到的历史。读者可以打趣角色先前的flag，但不能根据未来情节假装自己早就知道。',
    '数据块必须真正写在回复文本里、紧跟它所评的那一段，不要只在思考里计划或输出。正文有<content>或<story>等外层标签时，数据块放在该标签内部、紧跟对应段落；没有被选中的段落后面不输出块，正文照常连续。不要把数据块放进think、thinking、analysis或reasoning标签，不要省略数据块。',
    '【像旁边有人正在看，不像一排解说员】整组评论明确贴住本段，但不要求每条重新交代剧情。大多数一句或半句，长短、标点和语气不齐；少数细节党可以多说一句。允许个别短评只重复一个词、拖长称呼、问号、表情或笑声，借同组上下文成立；别为了每条有信息量，把现场反应补成完整解释。不显示身份或类型标签。',
    '同一个梗可以几个人接着玩：有人代角色喊冤，有人对着角色拆台，有人只在旁边笑。只要语气、说话对象或推进方向不同，就不算重复；避免同一意思换几个近义词写满一组。可有CP粉、角色粉、吃瓜党、细节党、边骂边追的人，也可有人没反应过来或有根据地不买账；不强制凑齐、不全员懂王、不凭空制造分歧。',
    '称呼突然变亲近、嘴上装无事动作却露馅时，可以抓原文刚出现的称呼，用波浪号、停顿、重复和拉长音起哄，模仿读到此处的语气。只抓真的有变化的词，不凭空制造亲昵称呼，不每条都拉长音。可以直接对角色说半句，读者不必先说“他这是吃醋了”再接笑话。',
    '允许“角色名：一句话”式代言，替角色喊冤、嘴硬、自我安慰、装镇定；用本故事已公开且看得懂的姓名或现成称呼，别把其他小说的角色名和私有绰号搬来，也不根据秘密设定临时起外号。代言是读者的戏谑理解，不是角色正式台词或真实内心。物件代言只在本段确有此物且自然好笑时用，不统一套“某物：我又受伤了”。',
    '口吻可以嘴欠、阴阳怪气、自然爆粗、发疯、口语省略，成年人暧昧场景可接不露骨的荤梗、双关和“懂的都懂”；情境合适才开车，不把普通接触强行性化，不拿未成年角色开荤梗。笑点来自原文，别硬套热词，不用每条都礼貌解释自己的梗。难过时可以直接难过，真正委屈的地方别硬抖包袱。',
    '允许长笑夹着带态度的剧情落差、夸张念白、生活化抱怨和熟悉的节奏感，像在调侃身边朋友倒霉；这与逐句复述后统一加“哈哈哈”不同。影视、歌曲或流行梗只在贴情境时简短化用，不背长台词或歌词。无需每条评论都创造新比喻或精心设计一个段子。',
    '避免平淡与模板：不整屏刷同一句嗑糖话，不写赏析、人物总结、教育读者或泛夸文笔；不每条都“建议XX/这不是XX是XX/XX文学/我宣布”；不全员工整对仗、职业术语、金句和长段拟人小剧场。可以不完整、可以有口癖与表情，普通短反应和真正有梗的评论穿插。',
    '【楼中楼像真的有人被逗到了】每组点赞数最高的主评必须带2到3条回复，其余主评0到2条。主要回复接住主评的梗、判断或情绪，可接半句、补刀、轻反驳、纠正误读，也允许一条只是短笑、表情、重复好笑的词；不必每个人都比主评聪明。允许第二条接第一条，不每人重新评正文。主评和回复分别给likes；downvotes通常0或很少。不要地域、IP、日期、头像或会员等级。',
    '读者ID与评论里的角色代言分开：ID是读者自己的网名，不必概括本段剧情。朴素小名、食物、简短字符、自然数字名、日常废话、谐音与好笑长名混排。部分普通、部分搞笑，不让所有ID抢着讲段子。每组不同名，不用“读者1/网友2”整齐编号，不全是四字诗意名，不统一“XX的XX”“XX十级选手”等句式；每次重新取名，别复用固定样例名单。',
    '读者的已知范围是截至当前段已经公开、且本次请求能够看到的故事，包括上述历史正文与已发生剧情摘要。角色卡、世界书、作者说明或思考里的隐藏身份、秘密和未揭示动机不能当成读者已知事实。玩笑、角色代言与猜测可以夸张，但不冒充确切内心或已经发生的情节；也不在前段提前说本楼后段的揭示。',
    'heat是模拟总讨论热度，不是comments数组长度；likes是模拟点赞数，与各条反应的吸引力拉开差距，不全用整齐递减数列。评论不提AI、酒馆、玩家、系统或本数据格式。有正文时不能用空列表代替段评。提交前核对paragraphs和每个comments是否在本次范围内，楼中楼单独计数；检查整组贴合剧情即可，不把自然的短笑或起哄删成一本正经的解释。',
    '[/RDPC_OUTPUT_V121]'
  ].join('\n');
}

// ---------- 偏好清洗（父侧存储与客户端预览共用规则） ----------
export function normalizeDuanpingPrefs(raw) {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const bounded = (input, min, max, fallback) => { if (input === null || input === undefined || typeof input === 'boolean' || input === '') return fallback; const n = Number(input); return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback; };
  const normalizeRange = (input, fallback) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return { ...fallback };
    const min = bounded(input.min, 1, COUNT_MAX, fallback.min), max = bounded(input.max, 1, COUNT_MAX, fallback.max);
    return min <= max ? { min, max } : { ...fallback };
  };
  const normalizeSize = input => {
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.width !== 'number' || !Number.isFinite(input.width) || typeof input.height !== 'number' || !Number.isFinite(input.height)) return null;
    return { width: bounded(input.width, 240, 1200, 480), height: bounded(input.height, 180, 1600, 480) };
  };
  const colors = { ...DEFAULT_COLORS };
  for (const key of COLOR_KEYS) if (typeof value.customColors?.[key] === 'string' && /^#[0-9a-f]{6}$/i.test(value.customColors[key])) colors[key] = value.customColors[key].toLowerCase();
  if (!(typeof value.customColors?.reply === 'string' && /^#[0-9a-f]{6}$/i.test(value.customColors.reply)) && typeof value.customColors?.soft === 'string' && /^#[0-9a-f]{6}$/i.test(value.customColors.soft)) colors.reply = value.customColors.soft.toLowerCase();
  const position = value.panelPosition;
  const validPosition = position && typeof position === 'object' && Number.isFinite(position.x) && Number.isFinite(position.y);
  const theme = DUANPING_THEMES.includes(value.theme) ? value.theme : DUANPING_DEFAULTS.theme;
  return {
    pointRange: normalizeRange(value.pointRange, DUANPING_DEFAULTS.pointRange),
    commentRange: normalizeRange(value.commentRange, DUANPING_DEFAULTS.commentRange),
    markerScale: bounded(value.markerScale, 55, 75, DUANPING_DEFAULTS.markerScale),
    theme,
    glassEnabled: theme === 'glass' || value.glassEnabled === true,
    glassBlur: bounded(value.glassBlur, 0, 40, DUANPING_DEFAULTS.glassBlur),
    customColors: colors,
    panelScale: bounded(value.panelScale, 60, 140, DUANPING_DEFAULTS.panelScale),
    panelSize: normalizeSize(value.panelSize),
    panelPosition: validPosition ? { x: Math.max(0, Math.min(1, position.x)), y: Math.max(0, Math.min(1, position.y)) } : null,
  };
}

// ---------- 章节段评记录清洗（normalizeState 用） ----------
export function normalizeDuanpingStored(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.paragraphs)) return null;
  const paragraphs = input.paragraphs.slice(0, 20).map((item, index) => {
    if (!item || typeof item !== 'object') return null;
    const text = dpShortText(item.text || item.quote, 6000);
    if (!text) return null;
    const cleanComment = (comment, commentIndex) => {
      if (!comment || typeof comment !== 'object') return null;
      const commentText = dpShortText(comment.text, 280);
      if (!commentText) return null;
      return {
        id: dpShortText(comment.id, 80) || 'c-' + index + '-' + commentIndex,
        name: dpShortText(comment.name, 60) || '路过的读者',
        text: commentText,
        likes: dpClamp(comment.likes, 0, 99999, 0), downvotes: dpClamp(comment.downvotes, 0, 99999, 0),
        liked: comment.liked === true, disliked: comment.disliked === true,
        vote: comment.liked === true ? 1 : comment.disliked === true ? -1 : 0,
        own: comment.own === true,
        replies: (Array.isArray(comment.replies) ? comment.replies : []).slice(0, 3).map((reply, replyIndex) => {
          if (!reply || typeof reply !== 'object') return null;
          const replyText = dpShortText(reply.text, 220);
          if (!replyText) return null;
          return {
            id: dpShortText(reply.id, 80) || 'r-' + index + '-' + commentIndex + '-' + replyIndex,
            name: dpShortText(reply.name, 60) || '路过的读者', text: replyText,
            likes: dpClamp(reply.likes, 0, 99999, 0), downvotes: dpClamp(reply.downvotes, 0, 99999, 0),
            liked: reply.liked === true, disliked: reply.disliked === true,
            vote: reply.liked === true ? 1 : reply.disliked === true ? -1 : 0,
            own: reply.own === true,
          };
        }).filter(Boolean),
      };
    };
    return {
      id: dpShortText(item.id, 80) || 'q-' + dpHash(text),
      text,
      quote: dpShortText(item.quote, 5000) || text,
      occurrence: Number.isInteger(item.occurrence) && item.occurrence >= 1 && item.occurrence <= 100 ? item.occurrence : null,
      heat: dpClamp(item.heat, 0, 9999, 0),
      comments: (Array.isArray(item.comments) ? item.comments : []).slice(0, COUNT_MAX).map(cleanComment).filter(Boolean),
    };
  }).filter(Boolean);
  return paragraphs.length ? { version: 1, paragraphs } : null;
}

// ---------- 客户端：整体序列化进阅读 iframe，必须完全自包含 ----------
export function duanpingClient(payload) {
  const win = window, doc = document;
  const paragraphsData = Array.isArray(payload?.paragraphs) ? payload.paragraphs : [];
  if (!paragraphsData.length) return;
  const token = doc.querySelector('meta[name="shunxi-reader"]')?.content || '';
  const storyId = String(payload.storyId || ''), chapterId = String(payload.chapterId || '');
  let seq = 0;
  const pendingAcks = new Map();
  function post(action, patch) {
    const id = 'ack-' + (++seq);
    return new Promise(resolve => {
      const timer = win.setTimeout(() => { pendingAcks.delete(id); resolve(false); }, 5000);
      pendingAcks.set(id, value => { win.clearTimeout(timer); pendingAcks.delete(id); resolve(Boolean(value)); });
      parent.postMessage({ type: 'shunxi-rdpc', token, id, action, storyId, chapterId, ...patch }, '*');
    });
  }
  win.addEventListener('message', event => {
    const data = event.data;
    if (!data || data.type !== 'shunxi-rdpc-ack' || data.token !== token) return;
    const waiter = pendingAcks.get(data.id);
    if (waiter) waiter(data.ok);
  });

  const PALETTES = Object.freeze({
    jinjiang: { paper: '#ffffff', ink: '#2d2d2d', muted: '#aeaeae', accent: '#2a9c8f', soft: '#f4fafa', reply: '#ebebeb' },
    day: { paper: '#fbfbf8', ink: '#343b3c', muted: '#89928e', accent: '#7b9b8b', soft: '#f0f3ee' },
    night: { paper: '#232725', ink: '#dce3dc', muted: '#93a397', accent: '#a8b8a7', soft: '#2c342e' },
    blue: { paper: '#f3f7fa', ink: '#384651', muted: '#8193a0', accent: '#7b9bab', soft: '#e9f0f5' },
    pink: { paper: '#fbf6f7', ink: '#57484d', muted: '#a18d94', accent: '#b08e9b', soft: '#f3e9ee' },
    green: { paper: '#f5f7f1', ink: '#414c43', muted: '#8a9786', accent: '#90a184', soft: '#eaf0e4' },
  });
  const DEFAULT_COLORS = Object.freeze({ ...PALETTES.jinjiang });
  const COLOR_KEYS = Object.freeze(['paper', 'ink', 'muted', 'accent', 'soft', 'reply']);
  const THEMES = [['jinjiang', '晋江原皮'], ['auto', '跟随页面'], ['blue', '浅蓝'], ['pink', '浅粉'], ['green', '浅绿'], ['day', '日间'], ['night', '夜间'], ['glass', '透明玻璃'], ['custom', '自定义']];
  const COLOR_FIELDS = [['paper', '背景'], ['ink', '文字'], ['muted', '读者名'], ['accent', '强调色'], ['soft', '原文框底色'], ['reply', '展开回复底色']];
  const BLOCKS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'LI', 'UL', 'OL']);
  const SKIP = 'script,style,pre,code,textarea,button,input,select,option,iframe,svg,canvas,table,form,details:not([open]),summary,rdpc-data,.mixed-phone,.mixed-card,.diagnostic,.rdpc-marker';

  const MARKER_CSS = `
button.rdpc-marker {
  all: unset !important;
  box-sizing: border-box !important;
  position: relative !important;
  display: inline-block !important;
  vertical-align: .22em !important;
  width: auto !important;
  min-width: 0 !important;
  max-width: none !important;
  height: calc(var(--rdpc-marker-size,11px) * 1.32) !important;
  min-height: 0 !important;
  max-height: none !important;
  margin: 0 2px 0 6px !important;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  color: inherit !important;
  -webkit-text-fill-color: currentColor !important;
  -webkit-text-stroke: 0 !important;
  font-family: -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif !important;
  font-size: var(--rdpc-marker-size,11px) !important;
  font-weight: 400 !important;
  font-style: normal !important;
  font-variant: tabular-nums !important;
  line-height: 1 !important;
  letter-spacing: 0 !important;
  text-indent: 0 !important;
  text-align: center !important;
  text-transform: none !important;
  text-decoration: none !important;
  text-shadow: none !important;
  background: transparent !important;
  box-shadow: none !important;
  filter: none !important;
  transform: none !important;
  opacity: .72 !important;
  visibility: visible !important;
  overflow: visible !important;
  pointer-events: auto !important;
  cursor: pointer !important;
  touch-action: manipulation !important;
  white-space: nowrap !important;
  -webkit-tap-highlight-color: transparent !important;
}
button.rdpc-marker::before {
  content: '' !important;
  position: absolute !important;
  inset: -10px -5px !important;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  pointer-events: auto !important;
}
button.rdpc-marker::after { content: none !important; }
button.rdpc-marker:focus-visible {
  outline: 1px solid currentColor !important;
  outline-offset: 5px !important;
  opacity: 1 !important;
}
button.rdpc-marker > .rdpc-bubble {
  all: unset !important;
  position: relative !important;
  display: inline-flex !important;
  align-items: center !important;
  justify-content: center !important;
  box-sizing: border-box !important;
  width: auto !important;
  min-width: 1.45em !important;
  max-width: none !important;
  height: calc(var(--rdpc-marker-size,11px) * 1.32) !important;
  min-height: 0 !important;
  max-height: none !important;
  padding: 0 .32em !important;
  margin: 0 !important;
  border: .75px solid currentColor !important;
  border-left: 0 !important;
  border-radius: 2px !important;
  background: transparent !important;
  color: inherit !important;
  -webkit-text-fill-color: currentColor !important;
  -webkit-text-stroke: 0 !important;
  font: inherit !important;
  font-size: var(--rdpc-marker-size,11px) !important;
  line-height: 1 !important;
  letter-spacing: 0 !important;
  text-indent: 0 !important;
  text-shadow: none !important;
  box-shadow: none !important;
  transform: none !important;
  pointer-events: none !important;
}
button.rdpc-marker > .rdpc-bubble::before {
  content: '' !important;
  position: absolute !important;
  inset: -.75px auto -.75px 0 !important;
  width: .75px !important;
  height: auto !important;
  background: linear-gradient(to bottom,currentColor 0,currentColor calc(50% - 2.5px),transparent calc(50% - 2.5px),transparent calc(50% + 2.5px),currentColor calc(50% + 2.5px),currentColor 100%) !important;
  color: inherit !important;
  border: 0 !important;
  padding: 0 !important;
  margin: 0 !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  transform: none !important;
  opacity: 1 !important;
  pointer-events: none !important;
}
button.rdpc-marker > .rdpc-bubble::after {
  content: '' !important;
  position: absolute !important;
  box-sizing: border-box !important;
  inset: 50% auto auto -2px !important;
  width: 4px !important;
  height: 4px !important;
  padding: 0 !important;
  margin: 0 !important;
  border: 0 !important;
  border-left: .75px solid currentColor !important;
  border-bottom: .75px solid currentColor !important;
  border-radius: 0 !important;
  background: transparent !important;
  color: inherit !important;
  box-shadow: none !important;
  transform: translateY(-50%) rotate(45deg) !important;
  opacity: 1 !important;
  pointer-events: none !important;
}
button.rdpc-marker .rdpc-count {
  all: unset !important;
  display: inline !important;
  color: inherit !important;
  -webkit-text-fill-color: currentColor !important;
  -webkit-text-stroke: 0 !important;
  font: inherit !important;
  font-size: var(--rdpc-marker-size,11px) !important;
  line-height: 1 !important;
  letter-spacing: 0 !important;
  text-shadow: none !important;
  opacity: 1 !important;
  pointer-events: none !important;
}
[data-rdpc-ui]::backdrop { background: transparent !important; pointer-events: none !important; }
`;

  const UI_CSS = `
:host { all: initial; --paper:#ffffff; --ink:#2d2d2d; --muted:#aeaeae; --accent:#2a9c8f; --soft:#f4fafa; --reply:#ebebeb; --line:rgba(80,100,90,.12); --shadow:rgba(32,44,38,.12); --rdpc-backdrop:none; font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif; }
* { box-sizing:border-box; }
[hidden] { display:none!important; }
button,input,textarea { font:inherit; }
button { color:inherit; cursor:pointer; touch-action:manipulation; -webkit-tap-highlight-color:transparent; }
button:disabled { opacity:.45; cursor:default; }
button:focus-visible,input:focus-visible { outline:1px solid var(--accent); outline-offset:3px; }
.rdpc-overlay { position:absolute; inset:0; pointer-events:auto; touch-action:none; background:rgba(12,20,17,.035); }
.rdpc-card { position:absolute; pointer-events:auto; left:0; top:0; bottom:auto; transform-origin:0 0; transform:translate(8px,8px) scale(1); width:min(480px,calc(100% - 16px)); max-height:min(63vh,calc(var(--rdpc-visible-height,100vh) - 20px)); max-height:min(63dvh,calc(var(--rdpc-visible-height,100vh) - 20px)); display:flex; flex-direction:column; padding:3px 14px 24px; border:1px solid var(--line); border-radius:15px; background:var(--paper); color:var(--ink); box-shadow:0 9px 34px var(--shadow); backdrop-filter:var(--rdpc-backdrop); -webkit-backdrop-filter:var(--rdpc-backdrop); font-size:14px; line-height:1.65; overflow:hidden; text-align:left; }
.rdpc-settings { max-height:min(80vh,calc(var(--rdpc-visible-height,100vh) - 20px)); max-height:min(80dvh,calc(var(--rdpc-visible-height,100vh) - 20px)); }
.rdpc-head { position:relative; display:grid; grid-template-columns:72px minmax(0,1fr) 72px; align-items:center; flex-shrink:0; min-height:44px; cursor:grab; touch-action:none; user-select:none; -webkit-user-select:none; }
.rdpc-heading { grid-column:2; margin:0; text-align:center; font-size:15px; line-height:1.4; font-weight:500; white-space:nowrap; }
.rdpc-head-actions { cursor:default; touch-action:manipulation; grid-column:3; display:flex; justify-content:flex-end; align-items:center; gap:0; margin-right:-5px; }
.rdpc-icon-button { display:inline-flex; align-items:center; justify-content:center; width:36px; height:42px; border:0; padding:0; color:var(--muted); background:transparent; }
.rdpc-icon { width:20px; height:20px; flex:none; fill:none; stroke:currentColor; stroke-width:1.35; stroke-linecap:round; stroke-linejoin:round; pointer-events:none; }
.rdpc-close .rdpc-icon { width:18px; height:18px; }
.rdpc-settings-link .rdpc-icon { width:17px; height:17px; }
.rdpc-handle { position:relative; cursor:grab; touch-action:none; width:23px; height:3px; border-radius:3px; flex-shrink:0; margin:0 auto 8px; background:var(--accent); opacity:.85; }
.rdpc-handle::before { content:''; position:absolute; inset:-5px -22px; }
.rdpc-card[data-gesture='move'] .rdpc-head,.rdpc-card[data-gesture='move'] .rdpc-handle { cursor:grabbing; }
.rdpc-resize-handle { position:absolute; right:0; bottom:0; width:28px; height:24px; padding:5px; display:flex; align-items:center; justify-content:center; border:0; background:transparent; color:var(--muted); cursor:nwse-resize; touch-action:none; }
.rdpc-resize-handle .rdpc-icon { width:13px; height:13px; }
.rdpc-resize-edge { position:absolute; z-index:1; padding:0; border:0; background:transparent; color:var(--muted); touch-action:none; }
.rdpc-resize-x { right:0; top:58px; bottom:28px; width:12px; cursor:ew-resize; }
.rdpc-resize-y { bottom:0; left:12px; right:28px; height:12px; cursor:ns-resize; }
.rdpc-resize-edge::after { content:''; position:absolute; border-radius:2px; background:currentColor; opacity:.4; }
.rdpc-resize-x::after { width:2px; height:22px; top:50%; right:3px; transform:translateY(-50%); }
.rdpc-resize-y::after { width:24px; height:2px; left:50%; bottom:3px; transform:translateX(-50%); }
.rdpc-tools { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px 12px; flex-shrink:0; margin:0 0 6px; min-height:30px; color:var(--accent); font-size:12px; line-height:1.5; pointer-events:none; cursor:default; }
.rdpc-tool-item,.rdpc-tool-group { display:inline-flex; align-items:center; gap:5px; white-space:nowrap; }
.rdpc-tool-group { gap:9px; flex-wrap:wrap; margin-left:auto; }
.rdpc-tool-item .rdpc-icon { width:15px; height:15px; }
.rdpc-tool-item:first-child .rdpc-icon { width:16px; height:16px; }
.rdpc-quote { flex-shrink:0; margin:0 0 8px; padding:9px 11px; border-radius:5px; background:var(--soft); color:var(--ink); font-size:12px; line-height:1.65; }
.rdpc-quote-text { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; white-space:pre-wrap; overflow-wrap:anywhere; }
.rdpc-quote-label { color:var(--accent); margin-right:7px; }
.rdpc-list { overflow-y:auto; overscroll-behavior:contain; min-height:0; flex:1; scrollbar-width:thin; scrollbar-color:var(--line) transparent; }
.rdpc-comment { padding:12px 0 5px; }
.rdpc-comment + .rdpc-comment { border-top:1px solid var(--line); margin-top:5px; }
.rdpc-name,.rdpc-reply-name { margin:0 0 7px; color:var(--muted); font-size:14px; line-height:1.65; font-weight:400; overflow-wrap:anywhere; }
.rdpc-text,.rdpc-reply-text { margin:0; color:var(--ink); font-size:14px; line-height:1.75; font-weight:400; white-space:pre-wrap; overflow-wrap:anywhere; }
.rdpc-actions { display:flex; align-items:center; justify-content:flex-end; gap:13px; min-height:42px; margin:3px 0 0; color:var(--muted); font-size:12px; }
.rdpc-vote,.rdpc-reply-toggle { display:inline-flex; align-items:center; justify-content:center; gap:5px; min-width:34px; min-height:38px; border:0; padding:0 2px; color:var(--muted); background:transparent; font-size:12px; line-height:1; font-variant-numeric:tabular-nums; }
.rdpc-vote .rdpc-icon,.rdpc-reply-toggle .rdpc-icon { width:20px; height:20px; }
.rdpc-vote[aria-pressed='true'] { color:var(--accent); }
.rdpc-vote[aria-pressed='true'] .rdpc-icon { fill:currentColor; fill-opacity:1; }
.rdpc-reply-box { background:var(--reply); border-radius:6px; padding:10px 11px 4px; margin:1px 0 8px; }
.rdpc-reply { padding:5px 0 0; }
.rdpc-reply + .rdpc-reply { border-top:1px solid var(--line); padding-top:12px; margin-top:2px; }
.rdpc-reply .rdpc-actions { min-height:36px; margin-top:0; }
.rdpc-reply .rdpc-vote { min-height:34px; }
.rdpc-reply .rdpc-icon { width:18px; height:18px; }
.rdpc-empty { color:var(--muted); margin:16px 0; font-size:13px; }
.rdpc-reply-empty { margin:4px 0 10px; color:var(--muted); font-size:12px; }
.rdpc-form { display:flex; flex-shrink:0; align-items:center; gap:9px; border-top:1px solid var(--line); margin-top:6px; padding-top:9px; }
.rdpc-input { min-width:0; width:0; flex:1; height:40px; padding:0 10px; border:1px solid var(--line); border-radius:7px; color:var(--ink); background:var(--soft); font-size:16px; }
.rdpc-input::placeholder { color:var(--muted); font-size:13px; }
.rdpc-send { min-width:40px; min-height:42px; border:0; padding:0; background:transparent; color:var(--accent); font-size:13px; }
.rdpc-settings-scroll { min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:0 1px; scrollbar-width:thin; }
.rdpc-section-title { margin:13px 0 9px; color:var(--muted); font-size:12px; line-height:1.5; font-weight:400; }
.rdpc-themes { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; margin-bottom:12px; }
.rdpc-theme-card { min-width:0; display:flex; flex-direction:column; align-items:center; gap:6px; border:1px solid var(--line); border-radius:8px; padding:8px 5px 6px; background:transparent; color:var(--muted); font-size:11px; line-height:1.4; }
.rdpc-theme-card[aria-pressed='true'] { color:var(--accent); border-color:var(--accent); box-shadow:inset 0 0 0 .3px var(--accent); }
.rdpc-theme-preview { display:block; position:relative; width:38px; height:23px; border:1px solid rgba(70,90,80,.12); border-radius:4px; background:var(--preview-paper); overflow:hidden; }
.rdpc-theme-preview::before,.rdpc-theme-preview::after { content:''; position:absolute; left:7px; height:2px; border-radius:2px; background:var(--preview-ink); opacity:.65; }
.rdpc-theme-preview::before { top:7px; width:22px; }.rdpc-theme-preview::after { top:13px; width:15px; background:var(--preview-accent); }
.rdpc-setting { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:48px; border-bottom:1px solid var(--line); }
.rdpc-setting label,.rdpc-setting-label { flex:1; font-size:13px; }
.rdpc-setting input[type='number'] { width:64px; min-height:36px; border:1px solid var(--line); border-radius:7px; padding:5px; background:var(--soft); color:var(--ink); font-size:16px; }
.rdpc-setting input[type='checkbox'] { width:19px; height:19px; margin:0 3px 0 0; accent-color:var(--accent); }
.rdpc-range-setting { display:block; padding:9px 0; }
.rdpc-range-inputs { display:flex; align-items:center; justify-content:flex-end; gap:8px; margin-top:6px; color:var(--muted); font-size:12px; }
.rdpc-range-inputs input[type='number'] { width:62px; }
.rdpc-color-input { width:40px; height:28px; padding:1px; border:1px solid var(--line); border-radius:5px; background:transparent; cursor:pointer; }
.rdpc-color-input::-webkit-color-swatch-wrapper { padding:1px; }.rdpc-color-input::-webkit-color-swatch { border:0; border-radius:3px; }
.rdpc-range { display:grid; grid-template-columns:minmax(62px,1fr) minmax(65px,1.4fr) 35px; gap:6px; }
.rdpc-range input { min-width:0; width:100%; height:32px; margin:0; accent-color:var(--accent); touch-action:pan-y; }
.rdpc-range output { color:var(--muted); text-align:right; font-size:12px; }
.rdpc-color-section { border-top:1px solid var(--line); margin-top:4px; }
.rdpc-help { color:var(--muted); font-size:11px; line-height:1.7; margin:9px 0; }
.rdpc-setting-actions { display:flex; flex-shrink:0; justify-content:space-between; align-items:center; gap:10px; padding-top:10px; }
.rdpc-button { min-height:40px; padding:7px 10px; border:1px solid var(--line); border-radius:7px; background:var(--soft); color:var(--ink); font-size:12px; }
.rdpc-primary { background:var(--accent); color:var(--button-ink,#fff); border-color:transparent; }
.rdpc-settings-status { color:var(--muted); margin-top:12px; font-size:11px; line-height:1.6; white-space:pre-line; overflow-wrap:anywhere; }
.rdpc-toast { position:absolute; pointer-events:none; top:calc(18px + env(safe-area-inset-top,0px)); left:50%; transform:translateX(-50%); width:max-content; max-width:calc(100% - 32px); padding:9px 14px; border:1px solid var(--line); border-radius:10px; box-shadow:0 5px 22px var(--shadow); background:var(--paper); color:var(--ink); backdrop-filter:var(--rdpc-backdrop); -webkit-backdrop-filter:var(--rdpc-backdrop); font-size:13px; line-height:1.6; white-space:pre-wrap; overflow-wrap:anywhere; }
.rdpc-live { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
.rdpc-card[data-rdpc-compact='true'] .rdpc-quote,.rdpc-card[data-rdpc-compact='true'] .rdpc-tools { display:none; }
:host([data-rdpc-keyboard='true']) .rdpc-card { max-height:calc(var(--rdpc-visible-height,100vh) - 20px); }
@media(max-width:340px) { .rdpc-card { padding-left:11px; padding-right:11px; }.rdpc-head { grid-template-columns:66px minmax(0,1fr) 66px; }.rdpc-icon-button { width:33px; }.rdpc-themes { gap:6px; } }
@media(max-height:470px) { .rdpc-card { max-height:calc(var(--rdpc-visible-height,100vh) - 20px); }.rdpc-quote-text { -webkit-line-clamp:1; } }
`;

  function node(tag, className, text) { const el = doc.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = String(text); return el; }
  function number(value, fallback = 0) { const n = Number(value); return Number.isFinite(n) ? Math.max(0, Math.round(n)) : fallback; }
  function bounded(value, min, max, fallback) { if (value === null || value === undefined || typeof value === 'boolean' || value === '') return fallback; const n = Number(value); return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback; }
  function isHex(value) { return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value); }
  function normalizePrefs(raw) {
    const value = raw && typeof raw === 'object' ? raw : {};
    const normalizeRange = (input, fallback) => {
      if (!input || typeof input !== 'object' || Array.isArray(input)) return { ...fallback };
      const min = bounded(input.min, 1, 12, fallback.min), max = bounded(input.max, 1, 12, fallback.max);
      return min <= max ? { min, max } : { ...fallback };
    };
    const normalizeSize = input => {
      if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.width !== 'number' || !Number.isFinite(input.width) || typeof input.height !== 'number' || !Number.isFinite(input.height)) return null;
      return { width: bounded(input.width, 240, 1200, 480), height: bounded(input.height, 180, 1600, 480) };
    };
    const colors = { ...DEFAULT_COLORS };
    for (const key of Object.keys(colors)) if (isHex(value.customColors?.[key])) colors[key] = value.customColors[key].toLowerCase();
    if (!isHex(value.customColors?.reply) && isHex(value.customColors?.soft)) colors.reply = value.customColors.soft.toLowerCase();
    const position = value.panelPosition;
    const validPosition = position && typeof position === 'object' && typeof position.x === 'number' && Number.isFinite(position.x) && typeof position.y === 'number' && Number.isFinite(position.y);
    return { pointRange: normalizeRange(value.pointRange, { min: 3, max: 6 }), commentRange: normalizeRange(value.commentRange, { min: 2, max: 5 }), markerScale: bounded(value.markerScale, 55, 75, 64), theme: THEMES.some(([key]) => key === value.theme) ? value.theme : 'jinjiang', glassEnabled: value.glassEnabled === true, glassBlur: bounded(value.glassBlur, 0, 40, 12), customColors: colors, panelScale: bounded(value.panelScale, 60, 140, 100), panelSize: normalizeSize(value.panelSize), panelPosition: validPosition ? { x: Math.max(0, Math.min(1, position.x)), y: Math.max(0, Math.min(1, position.y)) } : null };
  }
  function mergePatch(base, patch) {
    const next = { ...base, ...patch };
    for (const key of ['customColors', 'pointRange', 'commentRange', 'panelSize', 'panelPosition']) if (base[key] && patch[key]) next[key] = { ...base[key], ...patch[key] };
    return next;
  }
  function mergePrefs(base, patch) { return normalizePrefs(mergePatch(base, patch)); }
  let prefs = normalizePrefs(payload.prefs);
  let card = null, list = null, commentInput = null, sendButton = null, settingsStatus = null, settingsReturn = null, settingsView = null;
  let activeRecord = null, activeSave = null, restoreFocus = null, themeAnchor = null;
  let disposed = false, toastTimer = 0, inTopLayer = false, gesture = null, geometry = null, geometryFrame = 0, cardResizeObserver = null;
  const state = { status: '' };
  const expandedComments = new Set(), pendingRecords = new WeakSet();
  const markers = new Set();

  const style = doc.createElement('style');
  style.textContent = MARKER_CSS;
  (doc.head || doc.documentElement).append(style);
  const host = doc.createElement('div'); host.dataset.rdpcUi = 'true';
  host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;transform:none!important;translate:none!important;rotate:none!important;scale:none!important;filter:none!important;perspective:none!important;contain:none!important;overflow:visible!important;z-index:2147483647!important;pointer-events:none!important;box-sizing:border-box!important;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif!important;font-size:14px!important;line-height:1.55!important;text-align:left!important;-webkit-text-fill-color:currentColor!important;';
  const shadow = host.attachShadow({ mode: 'open' }), localStyle = doc.createElement('style');
  localStyle.textContent = UI_CSS; shadow.append(localStyle);
  const overlay = node('div', 'rdpc-overlay'); overlay.hidden = true;
  overlay.addEventListener('click', event => { event.stopPropagation(); close(); });
  const toast = node('div', 'rdpc-toast'); toast.hidden = true; toast.setAttribute('role', 'status'); toast.setAttribute('aria-live', 'polite');
  const live = node('div', 'rdpc-live'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  const safeAreaProbe = node('div'); safeAreaProbe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
  shadow.append(overlay, toast, live, safeAreaProbe); (doc.body || doc.documentElement).append(host);

  function glassOn(value = prefs) { return value.theme === 'glass' || value.glassEnabled === true; }
  function basePalette(value = prefs, dark = lastPageDark) {
    if (value.theme === 'custom') return { ...value.customColors };
    const palette = PALETTES[value.theme] || PALETTES[dark ? 'night' : 'day'];
    return { ...palette, reply: palette.reply || palette.soft };
  }
  function rgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); }
  function rgba(hex, alpha) { return 'rgba(' + rgb(hex).join(',') + ',' + alpha + ')'; }
  function luminance(color) { return color[0] * .2126 + color[1] * .7152 + color[2] * .0722; }
  let lastPageDark = false;
  function applyPalette(dark) {
    lastPageDark = Boolean(dark);
    const palette = basePalette(), glass = glassOn(), surfaceDark = luminance(rgb(palette.paper)) < 135;
    host.dataset.rdpcTheme = surfaceDark ? 'dark' : 'light'; host.dataset.rdpcPalette = prefs.theme; host.dataset.rdpcGlass = String(glass);
    for (const key of COLOR_KEYS) host.style.setProperty('--' + key, glass && (key === 'paper' || key === 'soft' || key === 'reply') ? rgba(palette[key], key === 'paper' ? (surfaceDark ? .34 : .32) : (surfaceDark ? .28 : .24)) : palette[key]);
    host.style.setProperty('--line', rgba(palette.ink, surfaceDark ? .12 : .11));
    host.style.setProperty('--shadow', surfaceDark ? 'rgba(0,0,0,.32)' : 'rgba(34,45,39,.13)');
    host.style.setProperty('--button-ink', luminance(rgb(palette.accent)) > 165 ? '#29332d' : '#ffffff');
    host.style.setProperty('--rdpc-glass-blur', prefs.glassBlur + 'px');
    host.style.setProperty('--rdpc-backdrop', glass ? 'blur(' + prefs.glassBlur + 'px) saturate(108%)' : 'none');
    host.style.setProperty('color-scheme', surfaceDark ? 'dark' : 'light', 'important');
  }
  function cssColor(value) {
    const source = String(value || '').trim().toLowerCase();
    if (source === 'transparent') return [0, 0, 0, 0];
    const match = source.match(/^rgba?\(([^)]+)\)$/);
    const wide = source.match(/^color\((?:srgb|display-p3)\s+([^)]+)\)$/);
    if (!match && !wide) return null;
    const parts = (match ? match[1] : wide[1]).split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 3) return null;
    const clamp = (n, max) => Math.min(max, Math.max(0, n));
    const rgbValue = parts.slice(0, 3).map(part => {
      const n = parseFloat(part);
      return clamp(part.endsWith('%') ? n * 2.55 : wide ? n * 255 : n, 255);
    });
    const a = parts[3] === undefined ? 1 : clamp(parseFloat(parts[3]) / (parts[3].endsWith('%') ? 100 : 1), 1);
    return rgbValue.every(Number.isFinite) && Number.isFinite(a) ? [...rgbValue, a] : null;
  }
  function themeToken(value) {
    const text = String(value || '').trim().toLowerCase();
    if (/(?:^|[\s_-])(?:dark|night)(?:$|[\s_-])/.test(text) || /夜间|深色|暗色/.test(text)) return true;
    if (/(?:^|[\s_-])(?:light|day)(?:$|[\s_-])/.test(text) || /日间|浅色|亮色/.test(text)) return false;
    return null;
  }
  function explicitTheme(el) {
    for (const attr of Array.from(el.attributes || [])) {
      if (!/(?:theme|mode|scheme|appearance)/i.test(attr.name) || attr.name === 'class' || attr.name === 'style') continue;
      const result = themeToken(attr.value);
      if (result !== null) return result;
    }
    for (const value of Array.from(el.classList || [])) {
      if (/(?:^|[-_])(?:text|font|border|icon|button|btn|bg)(?:$|[-_])/.test(value)) continue;
      const result = themeToken(value);
      if (result !== null) return result;
    }
    return null;
  }
  function resolveAnchor(candidate) {
    if (candidate && candidate.nodeType === 3) candidate = candidate.parentElement;
    const usable = el => el && el.nodeType === 1 && el.isConnected && el !== host && el.getRootNode() !== shadow;
    if (usable(candidate)) return candidate;
    if (usable(themeAnchor)) return themeAnchor;
    const focused = doc.activeElement;
    if (usable(focused) && focused.closest && focused.closest('.rdpc-marker')) return focused;
    return doc.querySelector('section.chapter .paragraph') || doc.querySelector('main') || doc.body || doc.documentElement;
  }
  function ancestorChain(anchor) {
    const result = [], seen = new Set();
    for (let el = anchor; el && result.length < 64 && !seen.has(el);) {
      if (el.nodeType !== 1) break;
      seen.add(el); result.push(el);
      el = el.parentElement;
    }
    return result;
  }
  function syncAppearance() {
    themeAnchor = resolveAnchor(themeAnchor);
    const chain = ancestorChain(themeAnchor);
    let dark = null, background = null, hasImage = false, inheritedScheme = null;
    const foreground = cssColor(getComputedStyle(themeAnchor).color);
    const sampled = [];
    for (const el of chain) {
      const explicit = explicitTheme(el);
      if (explicit !== null) { dark = explicit; break; }
    }
    for (const el of chain) {
      if (dark !== null) break;
      const computed = getComputedStyle(el);
      const color = cssColor(computed.backgroundColor);
      sampled.push(color);
      if (computed.backgroundImage && computed.backgroundImage !== 'none') hasImage = true;
      if (inheritedScheme === null && /^(?:dark|light)$/.test(computed.colorScheme)) inheritedScheme = computed.colorScheme === 'dark';
      if (color && color[3] >= .98) { background = color.slice(0, 3); break; }
    }
    if (dark === null) {
      if (hasImage && foreground && (luminance(foreground) > 180 || luminance(foreground) < 65)) {
        dark = luminance(foreground) > 180;
      } else if (background) {
        const opaqueIndex = sampled.findIndex(color => color && color[3] >= .98);
        for (let i = opaqueIndex - 1; i >= 0; i--) {
          const color = sampled[i];
          if (color && color[3]) background = background.map((channel, j) => color[j] * color[3] + channel * (1 - color[3]));
        }
        dark = luminance(background) < 135;
      } else if (foreground && (luminance(foreground) > 170 || luminance(foreground) < 85)) {
        dark = luminance(foreground) > 170;
      } else {
        dark = inheritedScheme !== null ? inheritedScheme : Boolean(win.matchMedia && win.matchMedia('(prefers-color-scheme: dark)').matches);
      }
    }
    applyPalette(dark);
  }
  function safeAppearance() {
    try { syncAppearance(); }
    catch (_) { let dark = false; try { dark = Boolean(win.matchMedia?.('(prefers-color-scheme: dark)')?.matches); } catch (_) {} applyPalette(dark); }
  }
  function icon(name) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'rdpc-icon'); svg.setAttribute('aria-hidden', 'true');
    const paths = { up: ['M7 10v11H3V10h4Z', 'M7 10l4.5-7c.8-1.2 2.5-.7 2.5.8V8h5.1c1.3 0 2.2 1.2 1.9 2.4l-1.8 8.5c-.3 1.2-1.3 2.1-2.6 2.1H7Z'], down: ['M7 14V3H3v11h4Z', 'M7 14l4.5 7c.8 1.2 2.5.7 2.5-.8V16h5.1c1.3 0 2.2-1.2 1.9-2.4l-1.8-8.5C18.9 3.9 17.9 3 16.6 3H7Z'], reply: ['M19.5 4.5h-15A2 2 0 0 0 2.5 6.5v10a2 2 0 0 0 2 2h10l4 3v-3h1a2 2 0 0 0 2-2v-10a2 2 0 0 0-2-2Z', 'M7 11.5h.01M12 11.5h.01M17 11.5h.01'], close: ['M6 6l12 12M18 6 6 18'], settings: ['M4 7h7M15 7h5M4 17h3M11 17h9', 'M11 4v6M7 14v6'], resize: ['M8 20 20 8M14 20l6-6M20 20h.01'], help: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z', 'M9.5 8a2.5 2.5 0 0 1 5 .4c0 1.8-2.5 2-2.5 4M12 17h.01'], refresh: ['M20 7a9 9 0 0 0-16 2M20 3v4h-4', 'M4 17a9 9 0 0 0 16-2M4 21v-4h4'], grid: ['M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z'] };
    for (const d of paths[name] || paths.reply) { const p = doc.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.append(p); }
    return svg;
  }
  function showSurface() { if (disposed || inTopLayer || typeof host.showPopover !== 'function') return; try { host.setAttribute('popover', 'manual'); host.showPopover(); inTopLayer = true; } catch (_) { host.removeAttribute('popover'); inTopLayer = false; } }
  function releaseSurface() { if (card || !toast.hidden) return; if (inTopLayer) try { host.hidePopover(); } catch (_) {} host.removeAttribute('popover'); inTopLayer = false; }
  function notice(message, error = false) {
    if (disposed) return; safeAppearance(); showSurface(); win.clearTimeout(toastTimer);
    toast.setAttribute('role', error ? 'alert' : 'status'); toast.textContent = String(message || ''); toast.hidden = !message;
    toastTimer = win.setTimeout(() => { toast.hidden = true; releaseSurface(); }, error ? 6500 : 3200);
  }

  // 段落切分与锚点匹配（Rainday paragraphs/matchParagraph 原样，root 换成章节容器）
  const normal = value => String(value == null ? '' : value).replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
  const hash = value => { const text = String(value); let a = 2166136261, b = 5381; for (let i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ text.charCodeAt(i); } return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36) + '-' + text.length.toString(36); };
  function paragraphs(root) {
    const result = [];
    let buffer = '', endNode = null;
    function flush() {
      const text = normal(buffer);
      if (text && endNode) result.push({ text, endNode });
      buffer = ''; endNode = null;
    }
    function walk(nodeToVisit) {
      if (nodeToVisit.nodeType === 3) {
        buffer += nodeToVisit.nodeValue || '';
        if (normal(nodeToVisit.nodeValue)) endNode = nodeToVisit;
        return;
      }
      if (nodeToVisit.nodeType !== 1) return;
      if (nodeToVisit !== root && nodeToVisit.matches(SKIP)) return;
      if (nodeToVisit !== root) {
        const computedStyle = win.getComputedStyle(nodeToVisit);
        if (computedStyle.display === 'none' || computedStyle.visibility === 'hidden') return;
      }
      if (nodeToVisit.tagName === 'BR' || nodeToVisit.tagName === 'HR') { flush(); return; }
      const block = nodeToVisit !== root && BLOCKS.has(nodeToVisit.tagName);
      if (block) flush();
      Array.from(nodeToVisit.childNodes).forEach(walk);
      if (block) flush();
    }
    walk(root); flush();
    const duplicate = new Map();
    return result.map(item => {
      const count = duplicate.get(item.text) || 0;
      duplicate.set(item.text, count + 1);
      return { ...item, id: 'p-' + hash(item.text) + '-' + count, occurrence: count + 1 };
    });
  }
  function matchParagraph(stored, available) {
    if (typeof stored?.text !== 'string') return null;
    if (!stored.quote) return available.find(paragraph => paragraph.id === stored.id && paragraph.text === stored.text) || null;
    const quote = normal(stored.quote);
    let matches = available.filter(paragraph => paragraph.text === quote);
    if (!matches.length && quote.length >= 8) matches = available.filter(paragraph => paragraph.text.includes(quote));
    if (!matches.length && quote.length >= 8) {
      const compact = value => normal(value).replace(/\s+/g, '');
      const key = compact(quote);
      matches = available.filter(paragraph => compact(paragraph.text).includes(key));
    }
    if (stored.occurrence != null) return matches[stored.occurrence - 1] || null;
    return matches.length === 1 ? matches[0] : null;
  }
  function sizeMarker(marker) {
    marker.style.setProperty('--rdpc-marker-size', '1em');
    const critical = {
      'font-size': prefs.markerScale + '%', 'line-height': '1', 'display': 'inline-block',
      'width': 'auto', 'height': '1.32em', 'min-width': '0', 'min-height': '0',
      'max-width': 'none', 'max-height': 'none', 'padding': '0', 'margin': '0 0 0 .55em',
      'pointer-events': 'auto', 'position': 'relative', 'vertical-align': '.22em',
      'float': 'none', 'text-indent': '0', 'transform': 'none', 'cursor': 'pointer',
      'font-weight': '400', 'box-sizing': 'border-box', 'touch-action': 'manipulation',
      '-webkit-text-size-adjust': '100%', 'text-size-adjust': '100%',
    };
    Object.entries(critical).forEach(([key, value]) => marker.style.setProperty(key, value, 'important'));
    marker.querySelectorAll('.rdpc-bubble,.rdpc-count').forEach(part => {
      part.style.setProperty('font-size', '1em', 'important');
      part.style.setProperty('line-height', '1', 'important');
      part.style.setProperty('font-weight', '400', 'important');
      part.style.setProperty('letter-spacing', '0', 'important');
    });
  }
  function recordFor(paragraphId) { return paragraphsData.find(item => item.id === paragraphId) || null; }
  function mount() {
    doc.querySelectorAll('section.chapter.prose-chapter, section.chapter.mixed-chapter').forEach(root => {
      const available = paragraphs(root);
      const wanted = new Map();
      for (const stored of paragraphsData) {
        const paragraph = matchParagraph(stored, available);
        if (paragraph && !wanted.has(paragraph.id)) {
          wanted.set(paragraph.id, { paragraph, stored });
          stored.text = paragraph.text;
        }
      }
      root.querySelectorAll('.rdpc-marker').forEach(marker => { if (!wanted.has(marker.dataset.rdpcParagraph)) { marker.remove(); markers.delete(marker); } });
      for (const [id, { paragraph, stored }] of wanted) {
        const existing = Array.from(root.querySelectorAll('.rdpc-marker')).find(marker => marker.dataset.rdpcParagraph === id);
        if (existing) {
          const count = existing.querySelector('.rdpc-count');
          if (count && count.textContent !== String(stored.heat)) count.textContent = String(stored.heat);
          existing.dataset.rdpcRecord = stored.id;
          sizeMarker(existing);
          existing.setAttribute('aria-label', '查看本段热评，模拟讨论热度 ' + stored.heat);
          markers.add(existing);
          continue;
        }
        const button = doc.createElement('button');
        button.type = 'button'; button.className = 'rdpc-marker';
        button.dataset.rdpcParagraph = id;
        button.dataset.rdpcRecord = stored.id;
        button.setAttribute('aria-label', '查看本段热评，模拟讨论热度 ' + stored.heat);
        const bubble = doc.createElement('span'); bubble.className = 'rdpc-bubble';
        const numberEl = doc.createElement('span'); numberEl.className = 'rdpc-count'; numberEl.textContent = String(stored.heat);
        bubble.append(numberEl); button.append(bubble);
        const anchor = paragraph.endNode.parentElement?.closest('a');
        if (anchor && root.contains(anchor)) anchor.after(button);
        else paragraph.endNode.after(button);
        sizeMarker(button);
        markers.add(button);
      }
    });
  }
  function updateMarkerSize() { doc.querySelectorAll('.rdpc-marker').forEach(marker => sizeMarker(marker)); }
  doc.addEventListener('click', event => {
    const marker = event.target?.closest?.('.rdpc-marker');
    if (!marker || !doc.contains(marker)) return;
    event.preventDefault(); event.stopPropagation();
    const stored = recordFor(marker.dataset.rdpcRecord);
    if (!stored) { mount(); notice('这一段刚刚发生了变化，正在刷新段评；请稍后再点。'); return; }
    const saveMutation = () => post('record', { paragraph: JSON.parse(JSON.stringify(stored)) });
    activeSave = saveMutation;
    open(stored, saveMutation, marker);
  }, true);

  function viewportBounds() {
    const vv = win.visualViewport;
    const positive = (value, fallback) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : fallback;
    const width = positive(vv?.width, positive(win.innerWidth, doc.documentElement.clientWidth || 800));
    const height = positive(vv?.height, positive(win.innerHeight, doc.documentElement.clientHeight || 600));
    let insets = {}; try { insets = win.getComputedStyle(safeAreaProbe); } catch (_) {}
    const inset = key => Math.max(0, parseFloat(insets[key]) || 0);
    const left = (Number(vv?.offsetLeft) || 0) + 8 + inset('paddingLeft');
    const top = (Number(vv?.offsetTop) || 0) + 8 + inset('paddingTop');
    return { left, top, width: Math.max(1, width - 16 - inset('paddingLeft') - inset('paddingRight')), height: Math.max(1, height - 16 - inset('paddingTop') - inset('paddingBottom')), visibleHeight: height };
  }
  function applyPanelGeometry() {
    if (disposed || !card) return null;
    const bounds = viewportBounds(), size = gesture?.size || prefs.panelSize;
    const wantedWidth = size?.width || Math.min(480, bounds.width);
    const fittedWidth = Math.min(size ? 240 : wantedWidth, bounds.width);
    const maxScale = Math.min(1.4, bounds.width / fittedWidth), requested = (gesture?.scale ?? prefs.panelScale) / 100;
    const scale = Math.max(.6, Math.min(maxScale, requested));
    const baseWidth = Math.min(wantedWidth, bounds.width / scale);
    const heightRatio = host.dataset.rdpcKeyboard === 'true' || bounds.visibleHeight < 470 ? 1 : (card.classList.contains('rdpc-settings') ? .8 : .63);
    const logicalMax = Math.max(1, Math.min(size?.height || bounds.visibleHeight * heightRatio, bounds.height / scale));
    card.style.width = baseWidth + 'px'; card.style.maxHeight = logicalMax + 'px'; card.style.height = size ? logicalMax + 'px' : ''; card.dataset.rdpcCompact = String(logicalMax < 270);
    const baseHeight = size ? logicalMax : Math.max(1, Math.min(card.offsetHeight || card.scrollHeight || logicalMax, logicalMax));
    const width = baseWidth * scale, height = baseHeight * scale, travelX = Math.max(0, bounds.width - width), travelY = Math.max(0, bounds.height - height);
    let position = gesture?.position || prefs.panelPosition || { x: .5, y: 1 };
    let left = bounds.left + travelX * position.x, top = bounds.top + travelY * position.y;
    if (gesture?.mode.startsWith('resize')) {
      left = Math.max(bounds.left, Math.min(bounds.left + travelX, gesture.anchor.left));
      top = Math.max(bounds.top, Math.min(bounds.top + travelY, gesture.anchor.top));
      position = { x: travelX ? (left - bounds.left) / travelX : .5, y: travelY ? (top - bounds.top) / travelY : 1 };
      gesture.position = position;
    }
    card.style.transform = 'translate(' + left.toFixed(2) + 'px,' + top.toFixed(2) + 'px) scale(' + scale.toFixed(4) + ')';
    card.dataset.rdpcScale = String(Math.round(scale * 100));
    geometry = { bounds, baseWidth, baseHeight, width, height, travelX, travelY, left, top, scale, maxScale, position: { ...position }, size: size ? { ...size } : null };
    refreshScaleView(); return geometry;
  }
  function queueGeometry() {
    if (disposed || !card || geometryFrame) return;
    geometryFrame = win.requestAnimationFrame(() => { geometryFrame = 0; applyPanelGeometry(); });
  }
  function refreshScaleView() {
    if (!settingsView?.scaleInput) return;
    const max = Math.max(60, Math.min(140, Math.floor((geometry?.maxScale || 1.4) * 100)));
    settingsView.scaleInput.max = String(max);
    settingsView.scaleInput.value = String(Math.min(max, gesture?.scale ?? prefs.panelScale));
    settingsView.scaleOutput.textContent = Math.round((geometry?.scale || Math.min(prefs.panelScale, max) / 100) * 100) + '%';
    const size = gesture?.size || prefs.panelSize || { width: geometry?.baseWidth || 480, height: geometry?.baseHeight || 480 };
    for (const key of ['width', 'height']) {
      const input = settingsView.size?.[key];
      if (input && shadow.activeElement !== input) input.value = String(Math.round(size[key]));
    }
  }
  function detachGestureListeners() {
    win.removeEventListener('pointermove', onGestureMove, true);
    win.removeEventListener('pointerup', onGestureUp, true);
    win.removeEventListener('pointercancel', onGestureCancel, true);
    win.removeEventListener('lostpointercapture', onLostPointerCapture, true);
    win.removeEventListener('blur', onGestureCancel, true);
  }
  function cancelGesture(redraw = true) {
    const previous = gesture; gesture = null; detachGestureListeners();
    if (card) delete card.dataset.gesture;
    if (previous) try { previous.capture.releasePointerCapture?.(previous.pointerId); } catch (_) {}
    if (redraw) applyPanelGeometry();
  }
  function beginGesture(event, mode, capture) {
    if (disposed || !card || gesture || event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
    if (mode === 'move' && event.target?.closest?.('button,input,textarea,select,a,[contenteditable="true"]')) return;
    const measured = applyPanelGeometry(); if (!measured) return;
    event.preventDefault(); event.stopPropagation();
    gesture = { mode, capture, pointerId: event.pointerId, startX: Number(event.clientX) || 0, startY: Number(event.clientY) || 0, start: { ...measured }, anchor: { left: measured.left, top: measured.top }, position: { ...measured.position }, scale: Math.round(measured.scale * 100), size: mode === 'move' ? null : { width: prefs.panelSize?.width || measured.baseWidth, height: prefs.panelSize?.height || measured.baseHeight }, moved: false };
    card.dataset.gesture = mode;
    try { capture.setPointerCapture?.(event.pointerId); } catch (_) {}
    win.addEventListener('pointermove', onGestureMove, { capture: true, passive: false });
    win.addEventListener('pointerup', onGestureUp, true);
    win.addEventListener('pointercancel', onGestureCancel, true);
    win.addEventListener('lostpointercapture', onLostPointerCapture, true);
    win.addEventListener('blur', onGestureCancel, true);
  }
  function onGestureMove(event) {
    const current = gesture; if (!current || event.pointerId !== current.pointerId) return;
    const dx = (Number(event.clientX) || 0) - current.startX, dy = (Number(event.clientY) || 0) - current.startY;
    if (!current.moved && Math.hypot(dx, dy) < 4) return;
    current.moved = true; event.preventDefault(); event.stopPropagation();
    if (current.mode === 'move') {
      const start = current.start;
      current.position = { x: start.travelX ? Math.max(0, Math.min(1, (start.left + dx - start.bounds.left) / start.travelX)) : .5, y: start.travelY ? Math.max(0, Math.min(1, (start.top + dy - start.bounds.top) / start.travelY)) : 1 };
    } else {
      const start = current.start;
      if (current.mode === 'resize-x' || current.mode === 'resize-both') current.size.width = bounded(start.baseWidth + dx / current.scale, 240, 1200, start.baseWidth);
      if (current.mode === 'resize-y' || current.mode === 'resize-both') current.size.height = bounded(start.baseHeight + dy / current.scale, 180, 1600, start.baseHeight);
    }
    applyPanelGeometry();
  }
  function onGestureUp(event) {
    const current = gesture; if (!current || event.pointerId !== current.pointerId) return;
    if (current.moved) { event.preventDefault(); event.stopPropagation(); }
    const patch = current.mode.startsWith('resize') ? { panelSize: { ...current.size }, panelScale: current.scale, panelPosition: { ...current.position } } : { panelPosition: { ...current.position } };
    cancelGesture(false);
    if (current.moved) void queuePreferencePatch(patch); else applyPanelGeometry();
  }
  function onGestureCancel(event) { if (gesture && (event.type === 'blur' || event.pointerId === gesture.pointerId)) cancelGesture(); }
  function onLostPointerCapture(event) { if (gesture && event.pointerId === gesture.pointerId && event.target === gesture.capture) cancelGesture(); }
  function syncViewport() {
    const viewport = win.visualViewport, visibleHeight = viewport?.height || win.innerHeight || 600;
    const keyboard = viewport ? Math.max(0, (win.innerHeight || visibleHeight) - visibleHeight - (viewport.offsetTop || 0)) : 0;
    host.dataset.rdpcKeyboard = keyboard > 80 ? 'true' : 'false';
    host.style.setProperty('--rdpc-visible-height', Math.max(1, visibleHeight) + 'px');
    host.style.setProperty('--rdpc-keyboard', keyboard + 'px');
    if (gesture) cancelGesture(false); queueGeometry();
  }

  let preferenceQueue = Promise.resolve();
  function queuePreferencePatch(patch) {
    prefs = normalizePrefs(mergePatch(prefs, patch));
    safeAppearance(); updateMarkerSize(); refreshSettingsView(); queueGeometry();
    preferenceQueue = preferenceQueue.then(() => post('prefs', { patch })).catch(() => false);
    return preferenceQueue;
  }

  function close(restore = true) {
    cancelGesture(false);
    if (geometryFrame) { win.cancelAnimationFrame(geometryFrame); geometryFrame = 0; }
    if (cardResizeObserver) { cardResizeObserver.disconnect(); cardResizeObserver = null; }
    geometry = null;
    if (card) card.remove();
    card = list = commentInput = sendButton = settingsStatus = null; settingsView = null; settingsReturn = null; activeRecord = null; activeSave = null;
    expandedComments.clear(); overlay.hidden = true;
    if (restore && restoreFocus?.isConnected && !/^(INPUT|TEXTAREA)$/.test(restoreFocus.tagName)) try { restoreFocus.focus({ preventScroll: true }); } catch (_) {}
    restoreFocus = null; releaseSurface();
  }
  function makeCard(title, mode) {
    const previous = restoreFocus || doc.activeElement; close(false); restoreFocus = previous;
    safeAppearance(); syncViewport(); showSurface(); overlay.hidden = false;
    card = node('section', 'rdpc-card' + (mode === 'settings' ? ' rdpc-settings' : '')); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'rdpc-dialog-title');
    card.addEventListener('click', event => event.stopPropagation());
    const head = node('header', 'rdpc-head'), heading = node('h2', 'rdpc-heading', title), actions = node('div', 'rdpc-head-actions'); heading.id = 'rdpc-dialog-title';
    if (mode === 'comments') {
      const settingsButton = node('button', 'rdpc-icon-button rdpc-settings-link'); settingsButton.type = 'button'; settingsButton.setAttribute('aria-label', '段评设置'); settingsButton.append(icon('settings'));
      settingsButton.addEventListener('click', () => { const back = activeRecord && activeSave ? { record: activeRecord, save: activeSave, anchor: themeAnchor } : null; openSettings(back); }); actions.append(settingsButton);
    }
    const exit = node('button', 'rdpc-icon-button rdpc-close'); exit.type = 'button'; exit.setAttribute('aria-label', '关闭'); exit.append(icon('close')); exit.addEventListener('click', () => close()); actions.append(exit);
    const handle = node('div', 'rdpc-handle');
    head.title = '拖动移动面板'; handle.title = '拖动移动面板';
    head.addEventListener('pointerdown', event => beginGesture(event, 'move', head));
    handle.addEventListener('pointerdown', event => beginGesture(event, 'move', handle));
    for (const [axis, label, className] of [['x', '拖动调整宽度', 'rdpc-resize-edge rdpc-resize-x'], ['y', '拖动调整高度', 'rdpc-resize-edge rdpc-resize-y'], ['both', '拖动自由调整宽高', 'rdpc-resize-handle']]) {
      const resize = node('button', className); resize.type = 'button'; resize.title = label; resize.dataset.resizeAxis = axis; resize.setAttribute('aria-label', label + '，方向键微调，Home恢复默认尺寸'); if (axis === 'both') resize.append(icon('resize'));
      resize.addEventListener('pointerdown', event => beginGesture(event, 'resize-' + axis, resize));
      resize.addEventListener('keydown', event => {
        const horizontal = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0, vertical = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
        if (event.key !== 'Home' && !((axis !== 'y' && horizontal) || (axis !== 'x' && vertical))) return;
        event.preventDefault(); event.stopPropagation();
        if (event.key === 'Home') { void queuePreferencePatch({ panelSize: null }); return; }
        const measured = applyPanelGeometry(); if (!measured) return;
        const size = { width: prefs.panelSize?.width || measured.baseWidth, height: prefs.panelSize?.height || measured.baseHeight }, step = event.shiftKey ? 20 : 10;
        if (axis !== 'y' && horizontal) size.width = bounded(measured.baseWidth + horizontal * step, 240, 1200, measured.baseWidth);
        if (axis !== 'x' && vertical) size.height = bounded(measured.baseHeight + vertical * step, 180, 1600, measured.baseHeight);
        void queuePreferencePatch({ panelSize: size });
      });
      card.append(resize);
    }
    head.append(heading, actions); card.append(head, handle); shadow.append(card);
    if (typeof win.ResizeObserver === 'function') { cardResizeObserver = new win.ResizeObserver(queueGeometry); cardResizeObserver.observe(card); }
    queueGeometry();
    try { exit.focus({ preventScroll: true }); } catch (_) {}
    return card;
  }
  function normalizeVote(item) {
    item.likes = number(item.likes); item.downvotes = number(item.downvotes);
    const liked = item.liked === true || item.liked === 1 || item.liked === 'true';
    const disliked = !liked && (item.disliked === true || item.disliked === 1 || item.disliked === 'true');
    item.liked = liked; item.disliked = disliked; item.vote = liked ? 1 : disliked ? -1 : 0;
    return item;
  }
  async function change(record, saver, mutate, rollback) {
    if (pendingRecords.has(record) || disposed) return false;
    pendingRecords.add(record); mutate();
    if (activeRecord === record) renderComments(record, saver);
    try {
      const saved = await saver();
      if (saved === false) { rollback(); if (activeRecord === record) close(); notice('正文刚刚变化，评论未能保存，请重新打开这一段。', true); return false; }
      mount();
      return true;
    } catch (_) { rollback(); notice('评论未能保存，请稍后重试。', true); return false; }
    finally { pendingRecords.delete(record); if (!disposed && activeRecord === record) renderComments(record, saver); }
  }
  function voteButton(record, saver, item, direction) {
    const up = direction === 'up', selected = up ? item.liked : item.disliked, count = up ? number(item.likes) : number(item.downvotes);
    const button = node('button', 'rdpc-vote'); button.type = 'button'; button.dataset.vote = direction; button.disabled = pendingRecords.has(record); button.setAttribute('aria-pressed', String(Boolean(selected)));
    button.setAttribute('aria-label', (selected ? '取消' : '') + (up ? '点赞' : '踩') + '：' + String(item.text || '').slice(0, 50)); button.append(icon(direction));
    if (up || count > 0) button.append(node('span', 'rdpc-vote-count', count));
    button.addEventListener('click', async () => {
      const before = { likes: number(item.likes), downvotes: number(item.downvotes), liked: Boolean(item.liked), disliked: Boolean(item.disliked), vote: item.vote };
      const ok = await change(record, saver, () => {
        const wasSelected = up ? before.liked : before.disliked;
        item.likes = Math.max(0, before.likes - (before.liked ? 1 : 0)); item.downvotes = Math.max(0, before.downvotes - (before.disliked ? 1 : 0));
        item.liked = up && !wasSelected; item.disliked = !up && !wasSelected;
        if (item.liked) item.likes++; if (item.disliked) item.downvotes++; item.vote = item.liked ? 1 : item.disliked ? -1 : 0;
      }, () => Object.assign(item, before));
      if (ok) live.textContent = item.liked ? '已点赞' : item.disliked ? '已踩' : '已取消评价';
    });
    return button;
  }
  function renderComments(record, saver) {
    if (activeRecord !== record || !list || disposed) return;
    const oldScroll = list.scrollTop; list.replaceChildren();
    const comments = Array.isArray(record.comments) ? record.comments : [];
    const sorted = comments.map((comment, index) => ({ comment, index })).sort((a, b) => Number(Boolean(a.comment.own)) - Number(Boolean(b.comment.own)) || number(b.comment.likes) - number(a.comment.likes) || a.index - b.index);
    if (!sorted.length) list.append(node('p', 'rdpc-empty', '这里还没有评论，可以先写下你的想法。'));
    for (const { comment, index } of sorted) {
      const id = String(comment.id || index), row = node('article', 'rdpc-comment'); row.dataset.commentId = id;
      row.append(node('div', 'rdpc-name', comment.name || '路过的读者'), node('p', 'rdpc-text', comment.text || ''));
      const actions = node('div', 'rdpc-actions'); actions.append(voteButton(record, saver, comment, 'up'), voteButton(record, saver, comment, 'down'));
      const replies = Array.isArray(comment.replies) ? comment.replies : [], replyButton = node('button', 'rdpc-reply-toggle'), replyBox = node('div', 'rdpc-reply-box');
      replyButton.type = 'button'; replyButton.append(icon('reply'), node('span', 'rdpc-reply-count', replies.length)); replyButton.setAttribute('aria-label', replies.length + '条回复');
      replyBox.id = 'rdpc-replies-' + index; replyBox.dataset.commentId = id; replyBox.hidden = !expandedComments.has(id); replyButton.setAttribute('aria-expanded', String(!replyBox.hidden)); replyButton.setAttribute('aria-controls', replyBox.id);
      replyButton.addEventListener('click', () => { if (expandedComments.has(id)) expandedComments.delete(id); else expandedComments.add(id); replyBox.hidden = !expandedComments.has(id); replyButton.setAttribute('aria-expanded', String(!replyBox.hidden)); queueGeometry(); });
      actions.append(replyButton); row.append(actions);
      if (!replies.length) replyBox.append(node('p', 'rdpc-reply-empty', '还没有回复。'));
      for (const reply of replies) {
        const item = node('article', 'rdpc-reply'); item.dataset.replyId = String(reply.id || ''); item.append(node('div', 'rdpc-reply-name', reply.name || '路过的读者'), node('p', 'rdpc-reply-text', reply.text || ''));
        const votes = node('div', 'rdpc-actions'); votes.append(voteButton(record, saver, reply, 'up'), voteButton(record, saver, reply, 'down')); item.append(votes); replyBox.append(item);
      }
      row.append(replyBox); list.append(row);
    }
    list.scrollTop = oldScroll;
    if (sendButton && commentInput) sendButton.disabled = pendingRecords.has(record) || !commentInput.value.trim();
    queueGeometry();
  }
  function decorativeTools() {
    const row = node('div', 'rdpc-tools');
    const rules = node('span', 'rdpc-tool-item'); rules.append(doc.createTextNode('段评规则'), icon('help'));
    const group = node('span', 'rdpc-tool-group'), refresh = node('span', 'rdpc-tool-item'), sort = node('span', 'rdpc-tool-item');
    refresh.append(icon('refresh'), doc.createTextNode('刷新段评')); sort.append(icon('grid'), doc.createTextNode('按回复时间倒序'));
    group.append(refresh, sort); row.append(rules, group); return row;
  }
  function open(record, saveMutation, anchorElement) {
    if (disposed || !record || typeof record !== 'object' || typeof saveMutation !== 'function') return;
    (record.comments || []).forEach(comment => { normalizeVote(comment); (comment.replies || []).forEach(normalizeVote); });
    themeAnchor = resolveAnchor(anchorElement);
    const panel = makeCard('段落评价', 'comments'); activeRecord = record; activeSave = saveMutation;
    if (anchorElement?.nodeType === 1 && anchorElement.isConnected) restoreFocus = anchorElement;
    const quote = node('div', 'rdpc-quote'), quoteText = node('div', 'rdpc-quote-text');
    quoteText.append(node('span', 'rdpc-quote-label', '原文：'), doc.createTextNode(String(record.text || ''))); quote.append(quoteText);
    panel.append(quote, decorativeTools());
    list = node('div', 'rdpc-list'); list.setAttribute('aria-label', '段落评价'); panel.append(list);
    const form = node('form', 'rdpc-form'); commentInput = node('input', 'rdpc-input'); commentInput.type = 'text'; commentInput.maxLength = 400; commentInput.placeholder = '写下你的评论…'; commentInput.autocomplete = 'off'; commentInput.setAttribute('aria-label', '发表评论');
    sendButton = node('button', 'rdpc-send', '发送'); sendButton.type = 'submit'; sendButton.disabled = true;
    const localInput = commentInput;
    localInput.addEventListener('input', () => { if (activeRecord === record && sendButton) sendButton.disabled = pendingRecords.has(record) || !localInput.value.trim(); });
    form.addEventListener('submit', async event => {
      event.preventDefault(); const value = localInput.value.trim(); if (!value || pendingRecords.has(record)) return;
      const comment = { id: 'reader-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), name: '我', text: value, likes: 0, downvotes: 0, liked: false, disliked: false, vote: 0, replies: [], own: true };
      const previousHeat = number(record.heat);
      const ok = await change(record, saveMutation, () => { record.comments.push(comment); record.heat = previousHeat + 1; }, () => { const index = record.comments.indexOf(comment); if (index >= 0) record.comments.splice(index, 1); record.heat = previousHeat; });
      if (ok && activeRecord === record && sendButton && list) { localInput.value = ''; sendButton.disabled = true; list.scrollTop = list.scrollHeight; live.textContent = '评论已保存'; }
    });
    form.append(commentInput, sendButton); panel.append(form); renderComments(record, saveMutation);
  }
  function refreshSettingsView() {
    const view = settingsView; if (!view) return;
    const palette = basePalette(), isGlass = glassOn();
    for (const [key, button] of view.themeButtons) button.setAttribute('aria-pressed', String(prefs.theme === key));
    for (const [key, input] of Object.entries(view.colors)) if (input.value.toLowerCase() !== palette[key].toLowerCase()) input.value = palette[key];
    view.glassInput.checked = isGlass; view.blurRow.hidden = !isGlass; view.blurInput.value = String(prefs.glassBlur); view.blurOutput.textContent = String(prefs.glassBlur);
    const custom = view.themeButtons.get('custom')?.querySelector('.rdpc-theme-preview');
    if (custom) { custom.style.setProperty('--preview-paper', prefs.customColors.paper); custom.style.setProperty('--preview-ink', prefs.customColors.ink); custom.style.setProperty('--preview-accent', prefs.customColors.accent); }
    if (settingsStatus) settingsStatus.textContent = prefs.status || state.status || '段评随下一次正文生成。';
    refreshScaleView();
  }
  function openSettings(back = null) {
    if (disposed) return;
    const panel = makeCard('段评设置', 'settings'); settingsReturn = back;
    const scroll = node('div', 'rdpc-settings-scroll'); panel.append(scroll);
    const view = { themeButtons: new Map(), colors: {}, numeric: {}, ranges: {}, size: {}, glassInput: null, blurRow: null, blurInput: null, blurOutput: null, scaleInput: null, scaleOutput: null }; settingsView = view;
    scroll.append(node('h3', 'rdpc-section-title', '位置与大小'));
    for (const [key, label, min, max] of [['width', '面板宽度', 240, 1200], ['height', '面板高度', 180, 1600]]) {
      const row = node('div', 'rdpc-setting'), labelNode = node('label', '', label), input = node('input'); input.type = 'number'; input.min = String(min); input.max = String(max); input.step = '1'; input.inputMode = 'numeric'; labelNode.htmlFor = input.id;
      input.addEventListener('change', () => {
        const value = Number(input.value); if (!input.value || !Number.isInteger(value) || value < min || value > max) { notice(label + '请填写 ' + min + '–' + max + ' 之间的整数。', true); refreshScaleView(); return; }
        const measured = applyPanelGeometry(), size = { width: prefs.panelSize?.width || measured?.baseWidth || 480, height: prefs.panelSize?.height || measured?.baseHeight || 480 }; size[key] = value;
        void queuePreferencePatch({ panelSize: size });
      }); row.append(labelNode, input); scroll.append(row); view.size[key] = input;
    }
    const scaleRow = node('div', 'rdpc-setting rdpc-range'), scaleLabel = node('label', '', '面板整体缩放'), scaleInput = node('input'), scaleOutput = node('output');
    scaleInput.type = 'range'; scaleInput.min = '60'; scaleInput.max = '140'; scaleInput.step = '1'; scaleLabel.htmlFor = scaleInput.id; scaleOutput.htmlFor = scaleInput.id;
    scaleInput.addEventListener('input', () => { void queuePreferencePatch({ panelScale: bounded(scaleInput.value, 60, 140, 100) }); });
    scaleRow.append(scaleLabel, scaleInput, scaleOutput); scroll.append(scaleRow); Object.assign(view, { scaleInput, scaleOutput });
    const resetRow = node('div', 'rdpc-setting'), reset = node('button', 'rdpc-button rdpc-reset-layout', '恢复位置与大小'); reset.type = 'button';
    reset.addEventListener('click', () => { cancelGesture(false); void queuePreferencePatch({ panelSize: null, panelScale: 100, panelPosition: null }); });
    resetRow.append(node('span', 'rdpc-setting-label', '默认尺寸 · 100%'), reset);
    scroll.append(resetRow, node('p', 'rdpc-help', '拖标题移动；拖右边改宽、底边改高，右下角自由调整宽高。整体缩放会同时改变文字和图标。位置与大小自动保存，小屏和键盘仅临时适配。'));
    scroll.append(node('h3', 'rdpc-section-title', '外观'));
    const themes = node('div', 'rdpc-themes'); themes.setAttribute('aria-label', '段评主题');
    for (const [key, label] of THEMES) {
      const button = node('button', 'rdpc-theme-card'); button.type = 'button'; button.dataset.theme = key; button.setAttribute('aria-label', label + '主题'); button.setAttribute('aria-pressed', String(prefs.theme === key));
      const preview = node('span', 'rdpc-theme-preview'); preview.setAttribute('aria-hidden', 'true'); const palette = key === 'custom' ? prefs.customColors : PALETTES[key] || PALETTES.day;
      preview.style.setProperty('--preview-paper', key === 'auto' ? 'linear-gradient(130deg,#f7f8f4 51%,#354139 51%)' : key === 'glass' ? 'linear-gradient(135deg,#edf2efcc,#c9d6d0a0)' : palette.paper);
      preview.style.setProperty('--preview-ink', palette.ink); preview.style.setProperty('--preview-accent', palette.accent); button.append(preview, node('span', '', label));
      button.addEventListener('click', () => { void queuePreferencePatch({ theme: key, glassEnabled: key === 'glass' || (key === 'custom' && glassOn()) }); }); view.themeButtons.set(key, button); themes.append(button);
    }
    scroll.append(themes);
    const glassRow = node('div', 'rdpc-setting'), glassLabel = node('label', '', '透明玻璃'), glassInput = node('input'); glassInput.type = 'checkbox'; glassLabel.htmlFor = glassInput.id;
    glassInput.addEventListener('change', () => { const enabled = glassInput.checked; void queuePreferencePatch({ glassEnabled: enabled, ...(!enabled && prefs.theme === 'glass' ? { theme: 'jinjiang' } : {}) }); });
    glassRow.append(glassLabel, glassInput); scroll.append(glassRow); view.glassInput = glassInput;
    const blurRow = node('div', 'rdpc-setting rdpc-range'), blurLabel = node('label', '', '背景模糊'), blurInput = node('input'), blurOutput = node('output'); blurInput.type = 'range'; blurInput.min = '0'; blurInput.max = '40'; blurInput.step = '1'; blurLabel.htmlFor = blurInput.id; blurOutput.htmlFor = blurInput.id;
    blurInput.addEventListener('input', () => { const value = bounded(blurInput.value, 0, 40, 12); blurOutput.textContent = String(value); void queuePreferencePatch({ glassBlur: value }); });
    blurRow.append(blurLabel, blurInput, blurOutput); scroll.append(blurRow); Object.assign(view, { blurRow, blurInput, blurOutput });
    const colors = node('section', 'rdpc-color-section'); colors.append(node('h3', 'rdpc-section-title', '颜色'));
    for (const [key, label] of COLOR_FIELDS) {
      const row = node('div', 'rdpc-setting'), name = node('label', '', label), input = node('input', 'rdpc-color-input'); input.type = 'color'; input.dataset.colorKey = key; name.htmlFor = input.id; input.setAttribute('aria-label', label + '颜色');
      input.addEventListener('input', () => { if (!isHex(input.value)) return; const current = basePalette(); void queuePreferencePatch({ theme: 'custom', glassEnabled: glassOn(), customColors: { ...current, [key]: input.value } }); });
      row.append(name, input); colors.append(row); view.colors[key] = input;
    }
    scroll.append(colors, node('p', 'rdpc-help', '修改颜色后存为自定义；透明玻璃可与自定义颜色一起使用。'));
    scroll.append(node('h3', 'rdpc-section-title', '生成数量范围'));
    for (const [key, label, unit] of [['pointRange', '每楼段评点数', '点'], ['commentRange', '每处主评条数', '条']]) {
      const row = node('div', 'rdpc-setting rdpc-range-setting'), title = node('div', 'rdpc-setting-label', label), inputs = node('div', 'rdpc-range-inputs'); view.ranges[key] = {};
      for (const edge of ['min', 'max']) {
        if (edge === 'max') inputs.append(node('span', '', '至'));
        const input = node('input'); input.type = 'number'; input.min = '1'; input.max = '12'; input.step = '1'; input.inputMode = 'numeric'; input.value = String(prefs[key][edge]); input.setAttribute('aria-label', label + (edge === 'min' ? '最少' : '最多')); inputs.append(input); view.ranges[key][edge] = input;
      }
      inputs.append(node('span', '', unit)); row.append(title, inputs); scroll.append(row);
    }
    scroll.append(node('p', 'rdpc-help', '点数是每节正文的段评气泡数；条数是每处主评，不含楼中楼。气泡上的数字是模拟讨论热度。'), node('p', 'rdpc-help', '保存后从下一次正文生成生效，正在生成的一节和旧段评保留。'));
    for (const [key, label, min, max] of [['markerScale', '气泡字号 / 正文字号（%）', 55, 75]]) {
      const row = node('div', 'rdpc-setting'), name = node('label', '', label), input = node('input'); input.type = 'number'; input.min = String(min); input.max = String(max); input.step = '1'; input.inputMode = 'numeric'; input.value = String(prefs[key]); name.htmlFor = input.id; row.append(name, input); scroll.append(row); view.numeric[key] = input;
    }
    settingsStatus = node('div', 'rdpc-settings-status', state.status || '段评随下一次正文生成。'); settingsStatus.setAttribute('aria-live', 'polite'); scroll.append(settingsStatus);
    const actions = node('div', 'rdpc-setting-actions');
    if (settingsReturn) { const backButton = node('button', 'rdpc-button', '返回评论'); backButton.type = 'button'; backButton.addEventListener('click', () => { const target = settingsReturn; if (target) open(target.record, target.save, target.anchor); }); actions.append(backButton); }
    else actions.append(node('span'));
    const save = node('button', 'rdpc-button rdpc-primary', '保存数量与气泡'); save.type = 'button';
    save.addEventListener('click', async () => {
      const patch = {};
      for (const [key, label] of [['pointRange', '每楼段评点数'], ['commentRange', '每处主评条数']]) {
        const inputs = view.ranges[key], range = {};
        for (const edge of ['min', 'max']) { const input = inputs[edge], value = Number(input.value); if (input.value === '' || !Number.isInteger(value) || value < 1 || value > 12) { input.focus(); notice(label + '请填写 1–12 之间的整数。', true); return; } range[edge] = value; }
        if (range.min > range.max) { inputs.min.focus(); notice(label + '的最小值不能大于最大值。', true); return; } patch[key] = range;
      }
      { const input = view.numeric.markerScale, value = Number(input.value); if (input.value === '' || !Number.isInteger(value) || value < 55 || value > 75) { input.focus(); notice('请填写 55–75 之间的整数。', true); return; } patch.markerScale = value; }
      save.disabled = true; const ok = await queuePreferencePatch(patch);
      if (!disposed) { if (ok) notice('已保存：每楼 ' + patch.pointRange.min + '–' + patch.pointRange.max + ' 点，每处 ' + patch.commentRange.min + '–' + patch.commentRange.max + ' 条主评；下一次正文生效。'); else notice('设置未能保存，请重试。', true); }
      save.disabled = false;
    });
    actions.append(save); panel.append(actions); refreshSettingsView(); queueGeometry();
  }
  doc.addEventListener('keydown', event => {
    if (!card) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key !== 'Tab') return;
    const controls = Array.from(card.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]')).filter(el => !el.closest('[hidden]'));
    if (!controls.length) return;
    const current = shadow.activeElement, first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && (current === first || !card.contains(current))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (current === last || !card.contains(current))) { event.preventDefault(); first.focus(); }
  }, true);
  win.addEventListener('resize', syncViewport);
  if (win.visualViewport) { win.visualViewport.addEventListener('resize', syncViewport); win.visualViewport.addEventListener('scroll', syncViewport); }
  if (doc.fonts?.ready) doc.fonts.ready.then(mount);
  mount();
  safeAppearance(); syncViewport();
}
