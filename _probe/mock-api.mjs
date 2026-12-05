// 沙箱用 mock OpenAI 兼容 API：追加记录每个请求的关键信息，返回带 <orange> 卡片的正文。
import { createServer } from 'node:http';
import { appendFileSync, writeFileSync } from 'node:fs';

const LOG = 'D:/yiyou/酒馆/MomentTheatre-Plus/_probe/mock-requests.log';
const REPLY = [
  '夜色漫上来，她点开手机。',
  '',
  '<orange><style>.tcard{border:1px solid #9cf;border-radius:10px;padding:10px 12px;font-size:13px;background:#f4f9ff}</style><div class="tcard">【中插卡片】随机事件：楼下的猫又在叫。</div></orange>',
  '',
  '"回来了？"他问。',
].join('\n');

try { writeFileSync(LOG, ''); } catch { }

createServer((req, res) => {
  let body = '';
  req.on('data', c => { body += c; });
  req.on('end', () => {
    if (req.url.includes('/models')) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ object: 'list', data: [{ id: 'mock-model', object: 'model' }] }));
      return;
    }
    if (req.url.includes('/chat/completions')) {
      try {
        const parsed = JSON.parse(body);
        const flat = JSON.stringify(parsed.messages || parsed.prompt || '');
        appendFileSync(LOG, JSON.stringify({
          kind: flat.length < 800 ? 'short' : 'long',
          containsOrangeTag: flat.includes('orange'),
          containsBookDirective: flat.includes('中插测试'),
          containsRealOrangeModule: flat.includes('🍊随机html模块'),
          containsLightEntry: flat.includes('自然生成≥2个'),
          containsNsfwEntry: flat.includes('（宽度不超过310px）'),
          totalChars: flat.length,
          preview: flat.slice(0, 2200),
        }) + '\n');
      } catch (e) { appendFileSync(LOG, JSON.stringify({ err: String(e) }) + '\n'); }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
      res.end(JSON.stringify({ id: 'mock', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: REPLY }, finish_reason: 'stop' }], usage: { total_tokens: 1 } }));
    } else if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' });
      res.end();
    } else {
      res.writeHead(404); res.end('nope');
    }
  });
}).listen(8098, '127.0.0.1', () => console.log('mock api on 8098'));
