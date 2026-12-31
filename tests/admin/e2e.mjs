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
const detailBase = { nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA', nama_kpm: 'KADER UJI HYBRID', created_at: '2026-12-05T02:00:00Z', updated_at: '2026-12-05T02:00:00Z', deleted: false };
const detailViews = {
  v_keluarga: [
    { ...detailBase, nik_kk: '5201010101010001', nama_kk: 'BUDI SANTOSO', no_hp: '081234567890', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading' },
    { ...detailBase, nik_kk: '5201010101010004', nama_kk: 'SITI AMINAH', no_hp: '081298765432', dusun: 'SINAR OGAN', rt: '003', alamat: 'RT 003 Dusun Sinar Ogan' }
  ],
  v_anak: [
    { ...detailBase, nik: '5201010101010002', no_kk: '5201010101010001', nama: 'ANDI PRATAMA', tgl_lahir: '2024-11-10', jenis_kelamin: 'Laki-laki', nama_ayah: 'BUDI SANTOSO', nama_ibu: 'SITI RAHMAWATI', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading', paud: 'PAUD ANISHA' },
    { ...detailBase, nik: '5201010101010007', no_kk: '5201010101010004', nama: 'AISYAH PUTRI', tgl_lahir: '2025-06-15', jenis_kelamin: 'Perempuan', nama_ayah: 'AHMAD FAUZI', nama_ibu: 'SITI AMINAH', dusun: 'SINAR OGAN', rt: '003', alamat: 'RT 003 Dusun Sinar Ogan', paud: 'PAUD ANISHA' }
  ],
  v_remaja: [{ ...detailBase, nik: '5201010101010003', no_kk: '5201010101010001', nama: 'DEWI LESTARI', tgl_lahir: '2010-01-01', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading' }],
  v_catin: [{ ...detailBase, nik: '5201010101010005', no_kk: '5201010101010004', nama: 'RINA WULANDARI', tgl_lahir: '2004-05-12', pernikahan_ke: '1', dusun: 'SINAR OGAN', rt: '003', alamat: 'RT 003 Dusun Sinar Ogan', tgl_pernikahan: '' }],
  v_ibu: [{ ...detailBase, nik: '5201010101010006', no_kk: '5201010101010001', nama: 'SITI RAHMAWATI', tgl_lahir: '1998-03-20', kehamilan_ke: '1', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading', tph: '2026-10-01', tpl: '2027-07-08' }]
};
const VIEWS = { v_sasaran_pantau: sasaran, v_pemantauan: pemantauan, v_status_sasaran: status, v_audit_log: audit, ...detailViews };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };

const auditGas = [
  { id: 1, store: 'Log_Sinkron', row_key: 'baru 2, diperbarui 1, dilewati 0, bentrok 0 — Policy: latest_wins', action: 'push', kader_id: 'KDR-01', kader_name: 'KADER UJI HYBRID', record_updated_at: '2026-12-07T02:00:00Z', received_at: '2026-12-07T02:00:00Z' }
];
function readBody(req) {
  return new Promise((resolve) => {
    let text = '';
    req.on('data', (c) => { text += c; });
    req.on('end', () => resolve(text));
  });
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/gas' && req.method === 'POST') {
    const body = JSON.parse((await readBody(req)) || '{}');
    const auth = body.auth || {};
    if (auth.token !== 'DESA-UJI') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'Kode Desa / Token tidak cocok.' })); return; }
    if (body.action === 'ping') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, dashboard: true, message: 'Terhubung ke spreadsheet uji' })); return; }
    if (body.action === 'dashboard') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, dashboard: true, sasaran, pemantauan, status_sasaran: status, audit_log: auditGas })); return; }
    res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'aksi tidak dikenal' })); return;
  }
  if (url.pathname.startsWith('/custom/') && req.method === 'POST') {
    await readBody(req);
    if ((req.headers.authorization || '') !== 'Bearer rest-token') { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'Token salah' })); return; }
    if (url.pathname === '/custom/sync/ping') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return; }
    if (url.pathname === '/custom/dashboard/data') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, sasaran, pemantauan, status_sasaran: status, audit_log: audit })); return; }
    res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: 'endpoint tidak ada' })); return;
  }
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
    const filterTops = Array.from(document.querySelectorAll('#filter-bar .filter-item .cselect-btn, #filter-bar .filter-reset')).map((el) => Math.round(el.getBoundingClientRect().top));
    return {
      vals,
      charts: Array.from(document.querySelectorAll('#content canvas')).map((c) => c.width > 0 && c.height > 0),
      conn: document.getElementById('conn-badge').textContent,
      filterVisible: !document.getElementById('filter-bar').hidden,
      sub: document.getElementById('page-subtitle').textContent,
      filterOneRow: filterTops.length === 8 && (Math.max(...filterTops) - Math.min(...filterTops)) <= 2,
      tablesFit: Array.from(document.querySelectorAll('#content .card .table-wrap')).every((w) => w.scrollWidth <= w.clientWidth + 1)
    };
  })()`);
  check('Dashboard memuat Ikhtisar dari Supabase tiruan (tahun berjalan 2026)', ikhtisar.vals[0] === '6' && ikhtisar.filterVisible && /Supabase/.test(ikhtisar.conn), ikhtisar);
  check('Filter global & tombol Reset tersusun dalam satu baris rapi', ikhtisar.filterOneRow, ikhtisar);
  check('Tabel ringkasan di Ikhtisar tidak terpotong di kartu', ikhtisar.tablesFit, ikhtisar);
  check('Dua grafik Ikhtisar (tren & sebaran dusun) tergambar', ikhtisar.charts.length === 2 && ikhtisar.charts.every(Boolean), ikhtisar.charts);
  await shot('admin-03-ikhtisar');

  const filterDropdown = await evaluate(`(async () => {
    const host = document.getElementById('filter-bulan').closest('.cselect');
    const btn = host.querySelector('.cselect-btn');
    btn.click();
    await new Promise((r) => setTimeout(r, 250));
    const menu = host.querySelector('.cselect-menu');
    const br = btn.getBoundingClientRect(), mr = menu.getBoundingClientRect();
    const out = {
      open: !menu.hidden,
      sameLeft: Math.abs(br.left - mr.left) <= 1,
      sameWidth: Math.abs(br.width - mr.width) <= 1,
      noScroller: menu.scrollHeight <= menu.clientHeight + 1,
      options: menu.querySelectorAll('.cselect-option').length,
      overflowX: document.documentElement.scrollWidth > innerWidth + 1,
      menuBottom: Math.round(mr.bottom), viewportH: innerHeight
    };
    btn.click();
    await new Promise((r) => setTimeout(r, 150));
    return out;
  })()`);
  check('Dropdown filter: menu sejajar & selebar tombol, tanpa scroller di pilihan',
    filterDropdown.open && filterDropdown.sameLeft && filterDropdown.sameWidth && filterDropdown.noScroller && filterDropdown.options === 13 && !filterDropdown.overflowX, filterDropdown);

  const allYears = await evaluate(`(async () => {
    const sel = document.getElementById('filter-tahun');
    sel.value = 'all'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 300));
    return { total: document.querySelector('.kpi-value').textContent.trim(), bulanDisabled: document.getElementById('filter-bulan').disabled };
  })()`);
  check('Filter Semua Tahun menampilkan seluruh sasaran (7) dan menonaktifkan filter bulan', allYears.total === '7' && allYears.bulanDisabled, allYears);

  const sasaranTab = await evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#sidebar-nav .nav-item[data-tab="sasaran"]').click();
    await wait(350);
    const subtabLabels = Array.from(document.querySelectorAll('[data-sasaran-tab]')).map((b) => b.textContent.replace(/\\s+/g, ' ').trim());
    const activeDefault = (document.querySelector('.subtab.active') || {}).getAttribute ? document.querySelector('.subtab.active').getAttribute('data-sasaran-tab') : '';
    const defaultRows = document.querySelectorAll('#sasaran-tbody tr').length;
    document.querySelector('[data-sasaran-tab="anak"]').click();
    await wait(350);
    const activeAfter = (document.querySelector('.subtab.active') || {}).getAttribute ? document.querySelector('.subtab.active').getAttribute('data-sasaran-tab') : '';
    const rows = document.querySelectorAll('#sasaran-tbody tr');
    const firstText = rows[0] ? rows[0].innerText.replace(/\\s+/g, ' ').trim() : '';
    const headText = (document.getElementById('sasaran-thead') || {}).innerText ? document.getElementById('sasaran-thead').innerText.replace(/\\s+/g, ' ').trim() : '';
    document.getElementById('sasaran-search').value = 'ANDI';
    document.getElementById('sasaran-search').dispatchEvent(new Event('input', { bubbles: true }));
    await wait(150);
    const filtered = document.querySelectorAll('#sasaran-tbody tr').length;
    const count = document.getElementById('sasaran-count').textContent;
    const filteredRow = document.querySelector('#sasaran-tbody tr');
    if (filteredRow) filteredRow.click();
    await wait(700);
    const modal = document.querySelector('.modal-card');
    const modalText = modal ? modal.innerText.replace(/\\s+/g, ' ').slice(0, 600) : '';
    const modalRect = modal ? modal.getBoundingClientRect() : null;
    let statusText = '';
    if (modal) {
      const tab = modal.querySelector('[data-detail-tab="status"]');
      if (tab) tab.click();
      await wait(200);
      const pane = modal.querySelector('[data-detail-pane="status"]');
      statusText = pane ? pane.innerText.replace(/\\s+/g, ' ') : '';
    }
    return { subtabLabels, activeDefault, defaultRows, activeAfter, rows: rows.length, firstText, headText, filtered, count,
      modalTitle: modal ? modal.querySelector('h2').textContent : '', modalText,
      modalHasDetail: !!(modal && /TANGGAL LAHIR/.test(modalText) && /JENIS KELAMIN/.test(modalText)),
      modalHasRiwayat: !!(modal && /Riwayat Pemantauan/.test(modalText)),
      noModalScroll: !!(modal && modal.scrollHeight <= modal.clientHeight + 1),
      modalFits: !!(modalRect && modalRect.top >= 0 && modalRect.bottom <= innerHeight + 1),
      statusTabWorks: /Gizi Kurang/.test(statusText)
    };
  })()`);
  check('Tab Data Sasaran dipisah per kategori sasaran (5 sub-tab)',
    sasaranTab.subtabLabels.length === 5 && sasaranTab.subtabLabels.some((t) => /Keluarga Sasaran/.test(t)) && sasaranTab.subtabLabels.some((t) => /Ibu Hamil & Nifas/.test(t)) &&
    sasaranTab.activeDefault === 'keluarga' && sasaranTab.defaultRows === 2 && sasaranTab.activeAfter === 'anak' && sasaranTab.rows === 2 && /PAUD/.test(sasaranTab.headText), sasaranTab);
  check('Pencarian dan detail sasaran bekerja pada sub-tab kategori', sasaranTab.filtered === 1 && /1 sasaran Anak 0-59 Bulan/.test(sasaranTab.count) && sasaranTab.modalTitle === 'ANDI PRATAMA' && sasaranTab.modalHasDetail && sasaranTab.modalHasRiwayat, sasaranTab);
  check('Pop-up detail sasaran ringkas: tanpa scroller, muat di layar, tab Riwayat/Status berfungsi',
    sasaranTab.noModalScroll && sasaranTab.modalFits && sasaranTab.statusTabWorks, sasaranTab);
  await shot('admin-05-detail');
  const closedByX = await evaluate(`(async () => {
    document.querySelector('.modal-card .modal-close').click();
    await new Promise((r) => setTimeout(r, 180));
    return !document.querySelector('.modal-card');
  })()`);
  check('Tombol X pada pop-up detail menutup modal', closedByX === true, closedByX);
  await evaluate(`(async () => {
    const s = document.getElementById('sasaran-search');
    s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 250));
  })()`);
  await shot('admin-04-sasaran');

  const pemantauanTab = await evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#sidebar-nav .nav-item[data-tab="pemantauan"]').click();
    await wait(400);
    const subtabs = Array.from(document.querySelectorAll('[data-pemantauan-tab]')).map((b) => b.textContent.replace(/\\s+/g, ' ').trim());
    const activeDefault = (document.querySelector('.subtab.active') || {}).getAttribute ? document.querySelector('.subtab.active').getAttribute('data-pemantauan-tab') : '';
    document.querySelector('[data-pemantauan-tab="anak"]').click();
    await wait(400);
    const contentText = document.getElementById('content').innerText.replace(/\\s+/g, ' ');
    const targetRows = document.querySelectorAll('#pemantauan-detail tbody tr[indikator], #pemantauan-detail [data-pem-toggle]');
    const andiRow = Array.from(document.querySelectorAll('#pemantauan-detail tr[data-pem-toggle]')).find((tr) => /ANDI PRATAMA/.test(tr.innerText));
    const andiProgress = andiRow ? andiRow.innerText.replace(/\\s+/g, ' ') : '';
    const headCols = () => Array.from(document.querySelectorAll('#pemantauan-detail .monitor-table thead th')).map((th) => Math.round(th.getBoundingClientRect().left + th.getBoundingClientRect().width / 2));
    const beforeCols = headCols();
    if (andiRow) andiRow.click();
    await wait(350);
    const afterCols = headCols();
    const detailRow = Array.from(document.querySelectorAll('.indikator-detail-row')).find((r) => !r.hidden);
    const detailText = detailRow ? detailRow.innerText.replace(/\\s+/g, ' ') : '';
    return {
      subtabs, activeDefault, contentText,
      hasHeader: /Pilih kategori sasaran/.test(contentText),
      hasRekap: /Indikator terisi & belum — Anak 0-59 Bulan/.test(contentText),
      hasIndikatorName: /Layanan Imunisasi HB0/.test(contentText),
      andiProgress,
      expanded: !!detailRow,
      detailHasYa: /✓ Ya/.test(detailText),
      detailHasBelum: /○ Belum diisi/.test(detailText),
      detailHasGizi: /Tambahan Gizi/.test(detailText),
      columnsStable: beforeCols.length === afterCols.length && beforeCols.every((v, i) => Math.abs(v - afterCols[i]) <= 1),
      cardGap: getComputedStyle(document.getElementById('pemantauan-detail')).rowGap,
      beforeCols, afterCols
    };
  })()`);
  check('Tab Pemantauan punya sub-tab per kategori & rekap indikator terisi/belum',
    pemantauanTab.subtabs.length === 5 && pemantauanTab.activeDefault === 'keluarga' && pemantauanTab.hasHeader && pemantauanTab.hasRekap && pemantauanTab.hasIndikatorName, pemantauanTab);
  check('Tiap sasaran dapat dibuka untuk melihat indikator yang terisi (Ya/Tidak) dan belum diisi tanpa menggeser kolom tabel',
    /ANDI PRATAMA/.test(pemantauanTab.andiProgress) && /\d+\/\d+/.test(pemantauanTab.andiProgress) && pemantauanTab.expanded && pemantauanTab.detailHasYa && pemantauanTab.detailHasBelum && pemantauanTab.detailHasGizi && pemantauanTab.columnsStable, pemantauanTab);
  check('Kartu di tab Pemantauan tidak saling menempel (jarak 16px)', pemantauanTab.cardGap === '16px', pemantauanTab.cardGap);
  await evaluate(`(async () => { const c = document.getElementById('pemantauan-detail'); if (c) window.scrollTo(0, Math.max(0, c.getBoundingClientRect().top + window.scrollY - 86)); await new Promise((x) => setTimeout(x, 300)); })()`);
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
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    document.querySelector('#sidebar-nav .nav-item[data-tab="ekspor"]').click();
    await wait(350);
    document.getElementById('export-xlsx-btn').click();
    await wait(1100);
    let sheetNames = [];
    if (window.__saved[0]) {
      try {
        const bytes = Uint8Array.from(atob(window.__saved[0].base64), (c) => c.charCodeAt(0));
        const file = new File([bytes], window.__saved[0].name, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const sheets = await EHDWXLSX.read(file);
        sheetNames = sheets.map((s) => s.name);
      } catch (e) { sheetNames = ['ERROR: ' + e.message]; }
    }
    const typeSel = document.getElementById('export-type');
    typeSel.value = 'monitoring'; typeSel.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('export-pdf-btn').click();
    await wait(1300);
    const head = (b64) => { try { return atob(b64.slice(0, 8)); } catch (e) { return ''; } };
    return { saved: window.__saved.map((s) => ({ name: s.name, head: head(s.base64), len: s.base64.length })), sheetNames, status: document.getElementById('export-status').textContent };
  })()`);
  check('Ekspor Excel Data Sasaran memakai format kader (lembar per kategori)',
    eksporTab.saved.length >= 1 && /ADMIN DESA_Data Sasaran.*\.xlsx$/.test(eksporTab.saved[0].name) && eksporTab.saved[0].head.startsWith('PK') &&
    ['Keluarga Sasaran', 'Anak 0-59 Bulan', 'Remaja Putri', 'Calon Pengantin', 'Ibu Hamil & Nifas'].every((n) => eksporTab.sheetNames.includes(n)), eksporTab);
  check('Ekspor PDF Hasil Pemantauan memakai format kader (kop laporan + tanda tangan)',
    eksporTab.saved.length >= 2 && /ADMIN DESA_Hasil Pemantauan.*\.pdf$/.test(eksporTab.saved[1].name) &&
    eksporTab.saved[1].head.startsWith('%PDF') && eksporTab.saved[1].len > 1000, eksporTab);

  await shot('admin-08-ekspor');
  const koneksiTab = await evaluate(`(async () => {
    document.querySelector('#sidebar-nav .nav-item[data-tab="koneksi"]').click();
    await new Promise((r) => setTimeout(r, 300));
    const url = document.getElementById('conn-supabase-url');
    const key = document.getElementById('conn-supabase-key');
    if (url) url.value = 'https://contoh-project.supabase.co';
    if (key) key.value = 'sb_publishable_contoh_saja';
    const toastNode = document.getElementById('toast');
    if (toastNode) toastNode.className = 'toast';
    return { hasForm: !!document.getElementById('conn-form'), hasNote: /schema\\.sql/.test(document.getElementById('content').innerText), hasProvider: !!document.getElementById('conn-provider') && document.querySelectorAll('#conn-provider option').length === 3 };
  })()`);
  check('Tab Koneksi Data menampilkan formulir integrasi manual tiga penyedia', koneksiTab.hasForm && koneksiTab.hasNote && koneksiTab.hasProvider, koneksiTab);
  await shot('admin-09-koneksi');

  const sqlModal = await evaluate(`(async () => {
    document.getElementById('open-dashboard-schema').click();
    await new Promise((r) => setTimeout(r, 350));
    const modal = document.querySelector('.modal-card');
    const ta = document.getElementById('dashboard-schema-text');
    const value = ta ? ta.value : '';
    return {
      title: modal ? modal.querySelector('h2').textContent : '',
      len: value.length,
      hasViews: /v_sasaran_pantau/.test(value) && /v_audit_log/.test(value) && /create or replace function public\\.sync_push/.test(value),
      copyBtn: !!document.getElementById('copy-dashboard-schema'),
      sameAsEmbedded: value.length > 10000
    };
  })()`);
  check('Tombol Lihat SQL Dashboard menampilkan skema lengkap + tombol Salin SQL', sqlModal.title === 'SQL Dashboard (schema.sql)' && sqlModal.hasViews && sqlModal.copyBtn, sqlModal);
  await shot('admin-10-sql-dashboard');
  await evaluate(`document.querySelector('.modal-close').click()`);
  await sleep(200);

  const providerSwitch = await evaluate(`(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    async function chooseProvider(provider, fill) {
      const sel = document.getElementById('conn-provider');
      sel.value = provider; sel.dispatchEvent(new Event('change', { bubbles: true }));
      fill();
      document.getElementById('conn-test-btn').click();
      for (let i = 0; i < 40; i++) { if (/ok|err/.test(document.getElementById('conn-status').className)) break; await wait(100); }
      const testMsg = document.getElementById('conn-status').textContent;
      const testClass = document.getElementById('conn-status').className;
      if (!/ok/.test(testClass)) return { testMsg, testClass };
      document.querySelector('#conn-form button[type="submit"]').click();
      for (let i = 0; i < 60; i++) { const b = document.getElementById('conn-badge'); if (b && document.getElementById('content').querySelector('.kpi-grid') && !/Belum|Terhubung$/.test(b.textContent)) break; await wait(150); }
      await wait(350);
      return { testMsg, badge: document.getElementById('conn-badge').textContent, total: (document.querySelector('.kpi-value') || {}).textContent || '' };
    }
    const gas = await chooseProvider('gas', () => {
      document.getElementById('conn-url').value = location.origin + '/gas';
      document.getElementById('conn-token').value = 'DESA-UJI';
    });
    const gasAudit = await (async () => {
      document.querySelector('#sidebar-nav .nav-item[data-tab="kader"]').click();
      await wait(350);
      const opts = Array.from(document.querySelectorAll('#audit-action option')).map((o) => o.textContent);
      const rows = document.querySelectorAll('#audit-tbody tr').length;
      return { opts, rows };
    })();
    // Kembali ke tab Koneksi untuk menguji REST.
    document.querySelector('#sidebar-nav .nav-item[data-tab="koneksi"]').click();
    await wait(300);
    const rest = await chooseProvider('rest', () => {
      document.getElementById('conn-rest-url').value = location.origin + '/custom';
      document.getElementById('conn-rest-mode').value = 'bearer';
      document.getElementById('conn-rest-token').value = 'rest-token';
    });
    return { gas, gasAudit, rest };
  })()`);
  check('Penyedia Google Sheets (Apps Script) dapat diuji, dimuat, dan audit ringkas tampil',
    /Google Sheets/.test(providerSwitch.gas.testMsg || '') && /Google Sheets/.test(providerSwitch.gas.badge || '') &&
    providerSwitch.gas.total === '7' && providerSwitch.gasAudit.rows === 1 && providerSwitch.gasAudit.opts.includes('Sinkron push'), { gas: providerSwitch.gas, gasAudit: providerSwitch.gasAudit });
  check('Penyedia REST kustom dapat diuji dan dimuat', /REST kustom/.test(providerSwitch.rest.testMsg || '') && /REST Kustom/.test(providerSwitch.rest.badge || '') && providerSwitch.rest.total === '7', providerSwitch.rest);

  const jsErrors = exceptions.filter((t) => !/favicon/i.test(t || ''));
  check('Tidak ada uncaught JavaScript error selama pengujian dashboard', jsErrors.length === 0, jsErrors);

  console.log(`\nRingkasan: ${results.filter((r) => r.ok).length}/${results.length} lulus, ${failed} gagal.`);
  try { ws.close(); } catch (e) { /* abaikan */ }
} catch (error) {
  failed++;
  console.error('ERROR PENGUJIAN:', error && error.stack || error);
} finally {
  try { chrome.kill(); } catch (e) { /* abaikan */ }
  await new Promise((resolve) => server.close(resolve));
  await sleep(300);
  try { await rm(userDataDir, { recursive: true, force: true }); } catch (e) { /* abaikan */ }
  process.exit(failed ? 1 : 0);
}
