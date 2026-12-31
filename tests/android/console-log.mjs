// Muat ulang halaman WebView sambil merekam pesan console & exception.
import { writeFileSync } from 'node:fs';
const PORT = process.env.CDP_PORT || 9222;
const out = process.argv[2] || 'console.log';
const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 1; const pending = new Map(); const log = [];
const send = (method, params = {}) => new Promise((res) => { const i = id++; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled') log.push(`[console.${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; log.push(`[exception] ${d.text} ${d.exception?.description || ''} @${d.url}:${d.lineNumber}`); }
  if (m.method === 'Log.entryAdded') log.push(`[log.${m.params.entry.level}] ${m.params.entry.text} ${m.params.entry.url || ''} ${m.params.entry.lineNumber || ''}`);
});
await new Promise((r) => ws.addEventListener('open', r));
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable');
await send('Page.reload', { ignoreCache: true });
await new Promise((r) => setTimeout(r, 4000));
const r = await send('Runtime.evaluate', { expression: `JSON.stringify({ready:document.readyState, appLen:document.getElementById('app')?.innerHTML.length, text:document.body.innerText.slice(0,300), scripts:[...document.scripts].map(s=>s.src)})`, returnByValue: true });
log.push('[state] ' + r.result?.result?.value);
writeFileSync(out, log.join('\n'), 'utf8');
console.log(log.join('\n'));
ws.close();
