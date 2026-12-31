// Helper CDP untuk WebView aplikasi di HP (adb forward tcp:9222 ...)
// Pemakaian:
//   node cdp.mjs eval "<ekspresi JS>"        -> cetak hasil (JSON)
//   node cdp.mjs eval-file <berkas.js>       -> jalankan isi berkas, cetak hasil (JSON)
//   node cdp.mjs nav <url-relatif>           -> navigasi ke halaman lain lalu tunggu selesai
//   node cdp.mjs shot <berkas.png>           -> screenshot WebView
//   node cdp.mjs reload                      -> muat ulang halaman
import { readFileSync, writeFileSync } from 'node:fs';

const PORT = process.env.CDP_PORT || 9222;
const [, , cmd, arg] = process.argv;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
const page = list.find((t) => t.type === 'page');
if (!page) { console.error('Tidak ada target WebView'); process.exit(2); }

const ws = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
ws.addEventListener('close', () => { for (const [, res] of pending) res({ __closed: true }); pending.clear(); });
await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
const send = (method, params = {}, ms = 20000) => new Promise((res) => {
  const id = nextId++;
  const timer = setTimeout(() => { pending.delete(id); res({ __timeout: true }); }, ms);
  pending.set(id, (m) => { clearTimeout(timer); res(m); });
  ws.send(JSON.stringify({ id, method, params }));
});
const finish = (code = 0) => { try { ws.close(); } catch {} setTimeout(() => process.exit(code), 100); };

if (cmd === 'eval' || cmd === 'eval-file') {
  const expr = cmd === 'eval-file' ? readFileSync(arg, 'utf8') : arg;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.__timeout || r.__closed) { console.error('eval timeout/terputus (mungkin karena navigasi)'); finish(1); }
  else {
    if (r.result?.exceptionDetails) { console.error(JSON.stringify(r.result.exceptionDetails, null, 2)); finish(1); }
    else { const v = r.result?.result?.value; console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2)); finish(0); }
  }
} else if (cmd === 'nav') {
  const base = page.url.replace(/[^/]*$/, '');
  const url = new URL(arg, base).href;
  await send('Page.navigate', { url });
  await sleep(2500);
  const r = await send('Runtime.evaluate', { expression: `JSON.stringify({url:location.href,text:document.body.innerText.slice(0,300)})`, returnByValue: true });
  console.log(r.result?.result?.value || 'navigasi selesai');
  finish(0);
} else if (cmd === 'shot') {
  const r = await send('Page.captureScreenshot', { format: 'png' }, 30000);
  if (r.__timeout || r.__closed || !r.result?.data) { console.error('screenshot gagal'); finish(1); }
  else { writeFileSync(arg, Buffer.from(r.result.data, 'base64')); console.log('saved', arg); finish(0); }
} else if (cmd === 'reload') {
  await send('Page.reload', {});
  console.log('reloaded'); finish(0);
} else {
  console.error('perintah tidak dikenal'); finish(2);
}
