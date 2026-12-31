// Uji end-to-end Dashboard Pantau Admin (dashboard-admin/src) memakai Chrome headless
// + server REST tiruan yang meniru view Supabase (v_sasaran_pantau, v_pemantauan,
// v_status_sasaran, v_audit_log) dan jembatan desktop tiruan (request/saveFile).
// Jalankan: node tests/admin/e2e.mjs
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ROOT, 'dashboard-admin', 'src');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let failed = 0;
function check(name, condition, detail) {
  const ok = !!condition;
  results.push({ name, ok });
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${ok ? '' : '  -> ' + JSON.stringify(detail)}`);
  if (!ok) failed++;
}
function findChrome() {
  const list = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
  for (const p of list) if (existsSync(p)) return p;
  throw new Error('Chrome/Edge tidak ditemukan. Set CHROME_PATH.');
}
function freePort() {
  return new Promise((resolve, reject) => {
    const s = http.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

/* ---------------------------------------------------------------- data uji */
const base = { created_by_name: 'KADER UJI HYBRID', updated_by_name: 'KADER UJI HYBRID', deleted: false };
const sasaran = [
  { ...base, kategori: 'Keluarga Sasaran', nik: '5201010101010001', nama: 'BUDI SANTOSO', no_kk: '5201010101010001', dusun: 'SINAR GADING', rt: '001', posyandu: 'POSYANDU CEMPAKA', paud: null, nama_kpm: 'KADER UJI HYBRID', created_at: '2025-11-02T02:00:00Z', updated_at: '2025-11-02T02:00:00Z' },
  { ...base, kategori: 'Keluarga Sasaran', nik: '5201010101010004', nama: 'SITI AMINAH', no_kk: '5201010101010004', dusun: 'SINAR OGAN', rt: '003', posyandu: 'POSYANDU CEMPAKA', paud: null, nama_kpm: 'KADER UJI HYBRID', created_at: '2026-12-05T02:00:00Z', updated_at: '2026-12-05T02:00:00Z' },
  { ...base, kategori: 'Anak 0-59 Bulan', nik: '5201010101010002', nama: 'ANDI PRATAMA', no_kk: '5201010101010001', dusun: 'SINAR GADING', rt: '001', posyandu: 'POSYANDU CEMPAKA', paud: 'PAUD ANISHA', nama_kpm: 'KADER UJI HYBRID', created_at: '2026-12-05T02:00:00Z', updated_at: '2026-12-05T02:00:00Z' },
  { ...base, kategori: 'Anak 0-59 Bulan', nik: '5201010101010007', nama: 'AISYAH PUTRI', no_kk: '5201010101010004', dusun: 'SINAR OGAN', rt: '003', posyandu: 'POSYANDU CEMPAKA', paud: 'PAUD ANISHA', nama_kpm: 'KADER DUA', created_by_name: 'KADER DUA', updated_by_name: 'KADER DUA', created_at: '2026-12-06T02:00:00Z', updated_at: '2026-12-06T02:00:00Z' },
  { ...base, kategori: 'Remaja Putri', nik: '5201010101010003', nama: 'DEWI LESTARI', no_kk: '5201010101010001', dusun: 'SINAR GADING', rt: '001', posyandu: 'POSYANDU CEMPAKA', paud: null, nama_kpm: 'KADER UJI HYBRID', created_at: '2026-12-05T02:00:00Z', updated_at: '2026-12-05T02:00:00Z' },
  { ...base, kategori: 'Calon Pengantin', nik: '5201010101010005', nama: 'RINA WULANDARI', no_kk: '5201010101010004', dusun: 'SINAR OGAN', rt: '003', posyandu: 'POSYANDU CEMPAKA', paud: null, nama_kpm: 'KADER UJI HYBRID', created_at: '2026-12-05T02:00:00Z', updated_at: '2026-12-05T02:00:00Z' },
  { ...base, kategori: 'Ibu Hamil & Nifas', nik: '5201010101010006', nama: 'SITI RAHMAWATI', no_kk: '5201010101010001', dusun: 'SINAR GADING', rt: '001', posyandu: 'POSYANDU CEMPAKA', paud: null, nama_kpm: 'KADER UJI HYBRID', created_at: '2026-12-05T02:00:00Z', updated_at: '2026-12-05T02:00:00Z' }
];
const pemantauan = [
  ['anak', '5201010101010002', 'hb0', 'ya', 'cumulative'], ['anak', '5201010101010002', 'bcg-polio', 'ya', 'cumulative'],
  ['anak', '5201010101010002', 'dpt1-polio2', 'ya', 'cumulative'], ['anak', '5201010101010002', 'bkb-paud', 'ya', 'monthly'],
  ['anak', '5201010101010002', 'tumbuh-kembang', 'ya', 'monthly'], ['anak', '5201010101010002', 'gizi', 'tidak', 'monthly'],
  ['keluarga', '5201010101010001', 'kk', 'ya', 'once'], ['keluarga', '5201010101010001', 'air', 'ya', 'once'],
  ['keluarga', '5201010101010001', 'jamban', 'ya', 'once']
].map(([kategori, nik_sasaran, indikator_id, jawaban, periode], i) => ({
  ...base, key: `${kategori}|${nik_sasaran}|${indikator_id}|2026-12`, kategori, nik_sasaran, indikator_id, jawaban, periode,
  bulan_pemantauan: '2026-12', tgl_pemantauan: '2026-12-10', nama_kpm: 'KADER UJI HYBRID', updated_at: `2026-12-10T02:00:0${i}Z`
}));
const status = [
  { ...base, key: 'anak|5201010101010002|2026-12', kategori: 'anak', nik_sasaran: '5201010101010002', bulan_pemantauan: '2026-12', kondisi: 'Gizi Kurang', nama_kpm: 'KADER UJI HYBRID', updated_at: '2026-12-10T02:00:00Z' },
  { ...base, key: 'keluarga|5201010101010001|2026-12', kategori: 'keluarga', nik_sasaran: '5201010101010001', bulan_pemantauan: '2026-12', kondisi: 'Rentan', nama_kpm: 'KADER UJI HYBRID', updated_at: '2026-12-10T02:00:00Z' }
];
const audit = [
  { id: 4, store: 'keluarga', row_key: '5201010101010004', action: 'insert', kader_id: 'KDR-02', kader_name: 'KADER DUA', record_updated_at: '2026-12-06T02:00:00Z', received_at: '2026-12-06T02:00:01Z' },
  { id: 3, store: 'anak', row_key: '5201010101010002', action: 'update', kader_id: 'KDR-01', kader_name: 'KADER UJI HYBRID', record_updated_at: '2026-12-05T03:00:00Z', received_at: '2026-12-05T03:00:01Z' },
  { id: 2, store: 'anak', row_key: '5201010101010007', action: 'delete', kader_id: 'KDR-02', kader_name: 'KADER DUA', record_updated_at: '2026-12-04T02:00:00Z', received_at: '2026-12-04T02:00:01Z' },
  { id: 1, store: 'keluarga', row_key: '5201010101010001', action: 'insert', kader_id: 'KDR-01', kader_name: 'KADER UJI HYBRID', record_updated_at: '2025-11-02T02:00:00Z', received_at: '2025-11-02T02:00:01Z' }
];
const VIEWS = { v_sasaran_pantau: sasaran, v_pemantauan: pemantauan, v_status_sasaran: status, v_audit_log: audit };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname.startsWith('/rest/v1/')) {
    const view = url.pathname.slice('/rest/v1/'.length).split('/')[0];
    if (!VIEWS[view]) { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ message: 'view tidak ditemukan' })); return; }
    let rows = VIEWS[view].slice();
    if (view === 'v_audit_log') rows.sort((a, b) => String(b.received_at).localeCompare(String(a.received_at)));
    if (req.headers.apikey !== 'anon-test-key') { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ message: 'kunci salah' })); return; }
    const range = req.headers.range;
    if (range) { const [a, b] = range.split('-').map(Number); rows = rows.slice(a, b + 1); }
    const limit = url.searchParams.get('limit');
    if (limit) rows = rows.slice(0, Number(limit));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(rows));
    return;
  }
  let file = path.join(SRC, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  try {
    const st = await stat(file);
    if (st.isDirectory()) file = path.join(file, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch (error) {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;
const debugPort = await freePort();
const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'kpm-admin-e2e-'));
const chrome = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--window-size=1280,840', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${userDataDir}`, 'about:blank'], { stdio: 'ignore' });

let cdp = null;
try {
  let target = null;
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch (e) { /* belum siap */ }
    await sleep(150);
  }
  if (!target) throw new Error('Target Chrome tidak ditemukan');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  let seq = 1; const pending = new Map(); const waiters = new Map(); const exceptions = [];
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { const p = pending.get(msg.id); pending.delete(msg.id); clearTimeout(p.timer); if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result || {}); return; }
    if (msg.method === 'Runtime.exceptionThrown') exceptions.push((msg.params.exceptionDetails.exception || {}).description || msg.params.exceptionDetails.text);
    const list = waiters.get(msg.method);
    if (list && list.length) { const w = list.shift(); clearTimeout(w.timer); w.resolve(msg.params); }
  });
  const send = (method, params = {}, timeoutMs = 20000) => new Promise((resolve, reject) => {
    const id = seq++;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, 30000);
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result ? r.result.value : undefined;
  };
  const waitEvent = (method, ms = 15000) => new Promise((resolve, reject) => {
    const list = waiters.get(method) || [];
    const timer = setTimeout(() => reject(new Error('Event timeout: ' + method)), ms);
    list.push({ resolve, reject, timer });
    waiters.set(method, list);
  });
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 840, deviceScaleFactor: 1, mobile: false });
  const shot = async (name) => {
    if (process.env.CAPTURE_GALERI !== '1') return;
    await mkdir(path.join(ROOT, 'docs', 'images'), { recursive: true });
    const r = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 30000);
    await writeFile(path.join(ROOT, 'docs', 'images', name + '.png'), Buffer.from(r.data, 'base64'));
    console.log('  ✓', name + '.png');
  };
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      try {
        localStorage.setItem('ehdwdash_config', JSON.stringify({ url: '${baseUrl}', key: 'anon-test-key' }));
      } catch (e) {}
      window.__saved = [];
      window.desktopBridge = {
        isDesktop: true,
        appVersion: function () { return Promise.resolve('1.0.0'); },
        request: function (req) {
          return fetch(req.url, { method: req.method || 'GET', headers: req.headers || {}, body: req.body })
            .then(function (r) { return r.text().then(function (t) { return { status: r.status, ok: r.ok, text: t }; }); })
            .catch(function (e) { return { status: 0, ok: false, text: '', error: String(e && e.message || e) }; });
        },
        saveFile: function (payload) {
          window.__saved.push({ name: payload.name, base64: payload.base64 });
          return Promise.resolve({ saved: true, path: 'C:\\\\uji\\\\' + payload.name });
        }
      };
    `
  });
  const loaded = waitEvent('Page.loadEventFired').catch(() => null);
  await send('Page.navigate', { url: baseUrl + '/index.html' });
  await loaded;
  for (let i = 0; i < 80; i++) {
    try { if (await evaluate(`!!document.querySelector('#content .kpi-grid')`)) break; } catch (e) { /* konteks berganti */ }
    await sleep(150);
  }
  await sleep(600);

  const ikhtisar = await evaluate(`(() => {
    const vals = Array.from(document.querySelectorAll('.kpi-value')).map((e) => e.textContent.trim());
    return {
      vals,
      charts: Array.from(document.querySelectorAll('#content canvas')).map((c) => c.width > 0 && c.height > 0),
      conn: document.getElementById('conn-badge').textContent,
      filterVisible: !document.getElementById('filter-bar').hidden,
      sub: document.getElementById('page-subtitle').textContent
    };
  })()`);
  check('Dashboard memuat Ikhtisar dari Supabase tiruan (tahun berjalan 2026)', ikhtisar.vals[0] === '6' && ikhtisar.filterVisible && /Terhubung/.test(ikhtisar.conn), ikhtisar);
  check('Dua grafik Ikhtisar (tren & sebaran dusun) tergambar', ikhtisar.charts.length === 2 && ikhtisar.charts.every(Boolean), ikhtisar.charts);
  await shot('admin-03-ikhtisar');

  const allYears = await evaluate(`(async () => {
    const sel = document.getElementById('filter-tahun');
    sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    return { total: document.querySelector('.kpi-value').textContent.trim(), bulanDisabled: document.getElementById('filter-bulan').disabled };
  })()`);
  check('Filter Semua Tahun menampilkan seluruh sasaran (7) dan menonaktifkan filter bulan', allYears.total === '7' && allYears.bulanDisabled, allYears);

  const sasaranTab = await evaluate(`(async () => {
    document.querySelector('#sidebar-nav .nav-item[data-tab="sasaran"]').click();
    await new Promise((r) => setTimeout(r, 300));
    const rows = document.querySelectorAll('#sasaran-tbody tr');
    const firstText = rows[0] ? rows[0].innerText.replace(/\\s+/g, ' ').trim() : '';
    document.getElementById('sasaran-search').value = 'ANDI';
    document.getElementById('sasaran-search').dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 150));
    const filtered = document.querySelectorAll('#sasaran-tbody tr').length;
    const count = document.getElementById('sasaran-count').textContent;
    if (rows[0]) rows[0].click();
    await new Promise((r) => setTimeout(r, 500));
    const modal = document.querySelector('.modal-card');
    const modalText = modal ? modal.innerText.replace(/\\s+/g, ' ').slice(0, 400) : '';
    return { rows: rows.length, firstText, filtered, count, modalTitle: modal ? modal.querySelector('h2').textContent : '', modalText,
      modalHasDetail: !!(modal && /Nama/.test(modalText)), modalHasRiwayat: !!(modal && /Riwayat pemantauan/.test(modalText)) };
  })()`);
  check('Tab Data Sasaran menampilkan daftar dan pencarian', sasaranTab.rows === 7 && sasaranTab.filtered === 1 && /1 sasaran/.test(sasaranTab.count), sasaranTab);
  check('Klik baris membuka detail sasaran beserta riwayat pemantauan', !!sasaranTab.modalTitle && /AISYAH PUTRI/.test(sasaranTab.modalText) && sasaranTab.modalHasRiwayat, sasaranTab);
  await shot('admin-05-detail');
  await evaluate(`(async () => {
    document.querySelector('.modal-close').click();
    await new Promise((r) => setTimeout(r, 150));
    const s = document.getElementById('sasaran-search');
    s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 250));
  })()`);
  await shot('admin-04-sasaran');

  const pemantauanTab = await evaluate(`(async () => {
    document.querySelector('#sidebar-nav .nav-item[data-tab="pemantauan"]').click();
    await new Promise((r) => setTimeout(r, 350));
    const text = document.getElementById('content').innerText.replace(/\\s+/g, ' ');
    return { text, hasTable: /Kelengkapan pemantauan per kategori/.test(text), hasIndikator: /Layanan Imunisasi HB0/.test(text), hasMissing: /Sasaran belum terpantau/.test(text) };
  })()`);
  check('Tab Pemantauan menampilkan kelengkapan, daftar belum lengkap, dan rekap indikator', pemantauanTab.hasTable && pemantauanTab.hasIndikator && pemantauanTab.hasMissing, pemantauanTab);
  await shot('admin-06-pemantauan');

  const kaderTab = await evaluate(`(async () => {
    document.querySelector('#sidebar-nav .nav-item[data-tab="kader"]').click();
    await new Promise((r) => setTimeout(r, 350));
    const content = document.getElementById('content').innerText.replace(/\\s+/g, ' ');
    const rowsAll = document.querySelectorAll('#audit-tbody tr').length;
    const action = document.getElementById('audit-action');
    action.value = 'update'; action.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    const rowsUpdate = document.querySelectorAll('#audit-tbody tr').length;
    return { hasKaderDua: /KADER DUA/.test(content), hasAuditHeader: /Riwayat perubahan data/.test(content), rowsAll, rowsUpdate };
  })()`);
  check('Tab Kader & Audit menampilkan kontribusi kader serta filter audit log', kaderTab.hasKaderDua && kaderTab.hasAuditHeader && kaderTab.rowsAll === 4 && kaderTab.rowsUpdate === 1, kaderTab);
  await evaluate(`(async () => {
    const action = document.getElementById('audit-action');
    action.value = 'all'; action.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 250));
  })()`);
  await shot('admin-07-kader-audit');

  const eksporTab = await evaluate(`(async () => {
    document.querySelector('#sidebar-nav .nav-item[data-tab="ekspor"]').click();
    await new Promise((r) => setTimeout(r, 300));
    document.getElementById('export-xlsx-btn').click();
    await new Promise((r) => setTimeout(r, 600));
    document.getElementById('export-pdf-btn').click();
    await new Promise((r) => setTimeout(r, 900));
    const head = (b64) => { try { return atob(b64.slice(0, 8)); } catch (e) { return ''; } };
    return { saved: window.__saved.map((s) => ({ name: s.name, head: head(s.base64), len: s.base64.length })), status: document.getElementById('export-status').textContent };
  })()`);
  check('Ekspor Excel (.xlsx) dan PDF (.pdf) terbentuk dan tersimpan via jembatan desktop',
    eksporTab.saved.length === 2 && /\.xlsx$/.test(eksporTab.saved[0].name) && eksporTab.saved[0].head.startsWith('PK') &&
    /\.pdf$/.test(eksporTab.saved[1].name) && eksporTab.saved[1].head.startsWith('%PDF') && eksporTab.saved[1].len > 1000, eksporTab);

  await shot('admin-08-ekspor');
  const koneksiTab = await evaluate(`(async () => {
    document.querySelector('#sidebar-nav .nav-item[data-tab="koneksi"]').click();
    await new Promise((r) => setTimeout(r, 300));
    const url = document.getElementById('conn-url');
    const key = document.getElementById('conn-key');
    if (url) url.value = 'https://contoh-project.supabase.co';
    if (key) key.value = 'sb_publishable_contoh_saja';
    return { hasForm: !!document.getElementById('conn-form'), hasNote: /schema\\.sql/.test(document.getElementById('content').innerText) };
  })()`);
  check('Tab Koneksi Data menampilkan formulir integrasi manual Supabase', koneksiTab.hasForm && koneksiTab.hasNote, koneksiTab);
  await shot('admin-09-koneksi');

  const jsErrors = exceptions.filter((t) => !/favicon/i.test(t || ''));
  check('Tidak ada uncaught JavaScript error selama pengujian dashboard', jsErrors.length === 0, jsErrors);

  console.log(`\nRingkasan: ${results.filter((r) => r.ok).length}/${results.length} lulus, ${failed} gagal.`);
  try { ws.close(); } catch (e) { /* abaikan */ }
} finally {
  try { chrome.kill(); } catch (e) { /* abaikan */ }
  await new Promise((resolve) => server.close(resolve));
  await sleep(300);
  try { await rm(userDataDir, { recursive: true, force: true }); } catch (e) { /* abaikan */ }
  process.exit(failed ? 1 : 0);
}
