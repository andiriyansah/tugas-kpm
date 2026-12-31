// Uji otomatis end-to-end sinkronisasi cloud memakai Chrome headless + IndexedDB asli.
// Jalankan: node tests/cloud/e2e.mjs
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createMockCloud, ANON_KEY } from './mock-server.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const results = [];
let failed = 0;

function check(name, condition, detail) {
  const ok = !!condition;
  results.push({ name, ok, detail });
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${ok ? '' : '  -> ' + JSON.stringify(detail)}`);
  if (!ok) failed++;
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  for (const candidate of candidates) {
    try { if (requireExists(candidate)) return candidate; } catch (error) { /* coba berikutnya */ }
  }
  throw new Error('Chrome/Edge tidak ditemukan. Set CHROME_PATH.');
}
import { existsSync } from 'node:fs';
function requireExists(p) { return existsSync(p); }

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.waiters = new Map();
    this.exceptions = [];
    this.consoleErrors = [];
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result || {});
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails || {};
        this.exceptions.push((d.exception && d.exception.description) || d.text || 'exception');
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry && msg.params.entry.level === 'error') {
        this.consoleErrors.push(msg.params.entry.text + ' ' + (msg.params.entry.url || ''));
      }
      const list = this.waiters.get(msg.method);
      if (list && list.length) {
        const waiter = list.shift();
        clearTimeout(waiter.timer);
        waiter.resolve(msg.params);
      }
    });
  }
  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  waitEvent(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const list = this.waiters.get(method) || [];
      const timer = setTimeout(() => reject(new Error('Event timeout: ' + method)), timeoutMs);
      list.push({ resolve, reject, timer });
      this.waiters.set(method, list);
    });
  }
  async evaluate(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, 30000);
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error((d.exception && (d.exception.description || d.exception.value)) || d.text || 'evaluation error');
    }
    return r.result ? r.result.value : undefined;
  }
  close() { try { this.ws.close(); } catch (error) { /* abaikan */ } }
}

const mock = createMockCloud();
await new Promise((resolve) => mock.server.listen(0, '127.0.0.1', resolve));
const appPort = mock.server.address().port;
const baseUrl = `http://127.0.0.1:${appPort}/app/`;
const debugPort = await freePort();
const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'kpm-cloud-e2e-'));
const chrome = spawn(findChrome(), [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--disable-component-update',
  '--window-size=412,915', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${userDataDir}`, 'about:blank'
], { stdio: 'ignore' });

let cdp = null;
try {
  let target = null;
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch (error) { /* Chrome belum siap */ }
    await sleep(150);
  }
  if (!target) throw new Error('Target Chrome headless tidak ditemukan');
  cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      try { sessionStorage.setItem('ehdw_app_running', '1'); } catch (e) {}
      window.__bridgeCalls = [];
      window.AndroidBridge = {
        httpRequest: function (id, method, url, body, headersJson) {
          var headers = {};
          try { headers = JSON.parse(headersJson || '{}'); } catch (e) {}
          var u = new URL(url);
          var route = u.pathname;
          if (u.hostname === 'script.google.com') route = '/gas';
          else if (u.hostname === 'rest.mock.local') route = '/custom' + u.pathname;
          window.__bridgeCalls.push({ method: method, url: url, route: route, headers: headers, body: body });
          fetch('/__mock/proxy', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ route: route, method: method, headers: headers, body: body || '' })
          }).then(function (r) { return r.json(); }).then(function (payload) {
            window.__onAndroidHttpResponse(id, payload);
          }).catch(function (err) {
            window.__onAndroidHttpResponse(id, { status: 0, body: '', error: String(err && err.message || err) });
          });
        },
        saveFile: function () {}, openFile: function () {}, shareFile: function () {},
        showNotification: function () {}, exitApp: function () {}
      };
    `
  });

  async function navigate(relative) {
    const loaded = cdp.waitEvent('Page.loadEventFired', 15000).catch(() => null);
    await cdp.send('Page.navigate', { url: baseUrl + relative });
    await loaded;
    for (let i = 0; i < 80; i++) {
      try {
        const ready = await cdp.evaluate(`document.readyState === 'complete' && !!window.EHDWCloud && !!window.EHDWDB && !!document.getElementById('app')`);
        if (ready) break;
      } catch (error) { /* konteks sedang berganti */ }
      await sleep(100);
    }
    await sleep(400);
  }

  async function mockState() {
    return (await fetch(`http://127.0.0.1:${appPort}/__mock/state`)).json();
  }

  async function nodePush(rows, kaderId, kaderName) {
    const res = await fetch(`http://127.0.0.1:${appPort}/rest/v1/rpc/sync_push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: ANON_KEY, Authorization: 'Bearer ' + ANON_KEY },
      body: JSON.stringify({ p_kader_id: kaderId, p_kader_name: kaderName, p_rows: rows })
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) throw new Error('nodePush gagal: ' + JSON.stringify(data));
    return data;
  }

  await navigate('index.html');

  /* ---------------------------------------------------------------- A. outbox */
  const initial = await cdp.evaluate(`(async () => {
    const profile = await EHDWDB.put('profil', { nama_kpm: 'KADER SATU', kader_id: 'KDR-01', kampung: 'KAMPUNG UJI', posyandu: 'POSYANDU UJI', paud: 'PAUD UJI', wilayah: [{ dusun: 'DUSUN UJI', rt: ['001', '002'] }] });
    const keluarga = await EHDWDB.put('keluarga', { nik_kk: '5201010101010001', nama_kk: 'KELUARGA SATU', no_hp: '0812', dusun: 'DUSUN UJI', rt: '001', alamat: 'RT 001', nama_kpm: 'KADER SATU', posyandu: 'POSYANDU UJI' });
    const anak = await EHDWDB.put('anak', { nik: '5201010101010002', no_kk: '5201010101010001', keluarga_id: '5201010101010001', nama: 'ANAK SATU', tgl_lahir: '2024-11-10', jenis_kelamin: 'Laki-laki', nama_ayah: 'AYAH', nama_ibu: 'IBU', dusun: 'DUSUN UJI', rt: '001', alamat: 'RT 001', nama_kpm: 'KADER SATU', posyandu: 'POSYANDU UJI', paud: 'PAUD UJI' });
    const pemantauan = await EHDWDB.put('pemantauan', { kategori: 'anak', nik_sasaran: '5201010101010002', indikator_id: 'imunisasi', jawaban: 'Mendapat', periode: 'bulanan', bulan_pemantauan: '2026-12', tgl_pemantauan: '2026-12-30', nama_kpm: 'KADER SATU' });
    const status = await EHDWDB.put('status_sasaran', { id: 'anak|5201010101010002|2026-12', kategori: 'anak', nik_sasaran: '5201010101010002', bulan_pemantauan: '2026-12', kondisi: ['Gizi Kurang'], nama_kpm: 'KADER SATU' });
    // preserveTimestamps mensimulasikan record hasil pull/restore: tidak boleh masuk outbox.
    await EHDWDB.put('remaja', { nik: '5201010101010003', no_kk: '5201010101010001', nama: 'REMAAJA UJI', tgl_lahir: '2010-01-01', dusun: 'DUSUN UJI', rt: '001' }, { preserveTimestamps: true });
    await EHDWDB.remove('remaja', '5201010101010003', { preserveTimestamps: true });
    const outbox = await EHDWDB.all('outbox');
    const snapshot = await EHDWDB.snapshot();
    return { profile, keluarga, anak, pemantauan, status, outbox, snapshotKeys: Object.keys(snapshot.data), stores: EHDWDB.stores };
  })()`);
  check('DB v3 menambah store outbox dan sync_meta', initial.stores.includes('outbox') && initial.stores.includes('sync_meta'), initial.stores);
  check('Setiap put data sasaran masuk outbox (4 entri)', initial.outbox.length === 4, initial.outbox);
  check('Kunci outbox memakai kunci sinkronisasi yang benar',
    initial.outbox.some((e) => e.store === 'keluarga' && e.key === '5201010101010001') &&
    initial.outbox.some((e) => e.store === 'pemantauan' && e.key === 'anak|5201010101010002|imunisasi|2026-12') &&
    initial.outbox.every((e) => e.store !== 'profil' && e.store !== 'remaja'), initial.outbox);
  check('Snapshot cadangan tidak memuat outbox/sync_meta/backup',
    !initial.snapshotKeys.includes('outbox') && !initial.snapshotKeys.includes('sync_meta') && !initial.snapshotKeys.includes('backup'), initial.snapshotKeys);

  /* -------------------------------------------- B. kunci salah lalu perbaiki */
  const wrongKey = await cdp.evaluate(`(async () => {
    EHDWCloud.saveConfig({ provider: 'supabase', supabase_url: 'https://mock.supabase.co', supabase_anon_key: 'kunci-salah', auto_sync: false });
    let message = '';
    try { await EHDWCloud.syncNow(); } catch (error) { message = error.message; }
    const afterFail = { message, outbox: (await EHDWDB.all('outbox')).length, cfg: EHDWCloud.getConfig() };
    EHDWCloud.saveConfig({ supabase_anon_key: '${ANON_KEY}' });
    const ping = await EHDWCloud.testConnection();
    return { afterFail, ping: ping.message, cfg: EHDWCloud.getConfig() };
  })()`);
  check('Sync dengan anon key salah gagal dengan pesan jelas', /anon key|Akses cloud ditolak/i.test(wrongKey.afterFail.message), wrongKey.afterFail.message);
  check('Kegagalan sync tidak menghapus outbox', wrongKey.afterFail.outbox === 4, wrongKey.afterFail.outbox);
  check('Status error tersimpan setelah kegagalan', wrongKey.afterFail.cfg.last_sync_status === 'error', wrongKey.afterFail.cfg.last_sync_message);
  check('Cek koneksi Supabase berhasil dengan kunci benar', /Terhubung ke Supabase/.test(wrongKey.ping), wrongKey.ping);

  /* --------------------------------------------------- C. sinkron pertama */
  const first = await cdp.evaluate(`(async () => {
    const res = await EHDWCloud.syncNow();
    return { res, outbox: (await EHDWDB.all('outbox')).length, cfg: EHDWCloud.getConfig(), status: await EHDWCloud.getStatus() };
  })()`);
  let state = await mockState();
  check('Sinkron pertama mengirim seluruh data lokal (4 perubahan)', /4 perubahan dikirim/.test(first.res.message), first.res.message);
  check('Data Supabase tiruan berisi 4 record', Object.keys(state.supabase.keluarga).length === 1 && Object.keys(state.supabase.anak).length === 1 && Object.keys(state.supabase.pemantauan).length === 1 && Object.keys(state.supabase.status_sasaran).length === 1, { keluarga: Object.keys(state.supabase.keluarga), anak: Object.keys(state.supabase.anak) });
  check('Outbox kosong setelah sinkron berhasil', first.outbox === 0, first.outbox);
  check('Status tersinkron dan antrean 0', first.status.state === 'good' && first.status.pending === 0 && /Tersinkron/.test(first.status.title), first.status);
  check('Penanda reset koneksi sudah dibersihkan', first.cfg.needs_reset === false, first.cfg.needs_reset);
  const rpcCalls = state.calls.filter((c) => c.path.startsWith('/rest/v1/rpc/'));
  const validRpcCalls = rpcCalls.filter((c) => c.headers.apikey === ANON_KEY);
  check('Bridge mengirim header apikey & Authorization ke Supabase', validRpcCalls.length >= 3 && validRpcCalls.every((c) => c.headers.apikey === ANON_KEY && c.headers.authorization === 'Bearer ' + ANON_KEY), validRpcCalls.map((c) => ({ path: c.path, headers: c.headers })));
  check('Tidak memakai service_role key', rpcCalls.every((c) => !/service_role/i.test(JSON.stringify(c.headers))), rpcCalls.map((c) => c.headers));
  check('Audit log mencatat 4 insert dari KDR-01', state.audit.length === 4 && state.audit.every((a) => a.action === 'insert' && a.kader_id === 'KDR-01'), state.audit);

  /* --------------------------------------- D. edit lokal berulang (coalesce) */
  const localEdit = await cdp.evaluate(`(async () => {
    const k = (await EHDWDB.all('keluarga'))[0];
    await EHDWDB.put('keluarga', Object.assign({}, k, { nama_kk: 'KELUARGA REVISI 1' }));
    await EHDWDB.put('keluarga', Object.assign({}, k, { nama_kk: 'KELUARGA REVISI 2' }));
    const pendingBefore = (await EHDWDB.all('outbox')).length;
    const res = await EHDWCloud.syncNow();
    return { pendingBefore, res, outbox: (await EHDWDB.all('outbox')).length, local: (await EHDWDB.all('keluarga'))[0] };
  })()`);
  state = await mockState();
  check('Dua edit lokal sebelum sync tercatat 2 entri outbox', localEdit.pendingBefore === 2, localEdit.pendingBefore);
  check('Outbox digabung menjadi 1 perubahan terkirim', /1 perubahan dikirim/.test(localEdit.res.message) && localEdit.outbox === 0, localEdit.res.message);
  check('Server menerima versi lokal terbaru', state.supabase.keluarga['5201010101010001'].payload.nama_kk === 'KELUARGA REVISI 2', state.supabase.keluarga['5201010101010001'].payload.nama_kk);
  check('updated_by terisi KADER SATU', state.supabase.keluarga['5201010101010001'].updated_by_name === 'KADER SATU', state.supabase.keluarga['5201010101010001'].updated_by_name);

  /* ------------------------------------- E. kader lain ubah & tambah data */
  const now = Date.now();
  await nodePush([
    { store: 'keluarga', key: '5201010101010001', deleted: false, updated_at: new Date(now + 5000).toISOString(), payload: { nik_kk: '5201010101010001', nama_kk: 'DIUBAH KADER DUA' }, created_by_id: 'KDR-01', created_by_name: 'KADER SATU', updated_by_id: 'KDR-02', updated_by_name: 'KADER DUA' },
    { store: 'anak', key: '5201010101010003', deleted: false, updated_at: new Date(now + 5001).toISOString(), payload: { nik: '5201010101010003', no_kk: '5201010101010001', nama: 'ANAK DARI KADER DUA', tgl_lahir: '2025-01-01' }, created_by_id: 'KDR-02', created_by_name: 'KADER DUA', updated_by_id: 'KDR-02', updated_by_name: 'KADER DUA' }
  ], 'KDR-02', 'KADER DUA');
  const pulled = await cdp.evaluate(`(async () => {
    const res = await EHDWCloud.syncNow();
    return { res, keluarga: (await EHDWDB.get('keluarga', '5201010101010001')), anakBaru: (await EHDWDB.get('anak', '5201010101010003')), outbox: (await EHDWDB.all('outbox')).length };
  })()`);
  check('Perubahan dari kader lain ditarik otomatis (2 data diterima)', /2 data diterima/.test(pulled.res.message), pulled.res.message);
  check('Data keluarga berubah ke versi kader lain + jejak updated_by_name', pulled.keluarga.nama_kk === 'DIUBAH KADER DUA' && pulled.keluarga.updated_by_name === 'KADER DUA', pulled.keluarga);
  check('Data anak baru dari kader lain masuk ke IndexedDB', pulled.anakBaru && pulled.anakBaru.nama === 'ANAK DARI KADER DUA', pulled.anakBaru);
  check('Hasil pull tidak menambah outbox', pulled.outbox === 0, pulled.outbox);

  /* ------------------------------------------------- F. hapus dari kader lain */
  await nodePush([
    { store: 'anak', key: '5201010101010003', deleted: true, payload: {}, updated_at: new Date(now + 9000).toISOString(), created_by_id: 'KDR-02', created_by_name: 'KADER DUA', updated_by_id: 'KDR-03', updated_by_name: 'KADER TIGA' }
  ], 'KDR-03', 'KADER TIGA');
  const remoteDelete = await cdp.evaluate(`(async () => {
    const res = await EHDWCloud.syncNow();
    return { res, anak: await EHDWDB.get('anak', '5201010101010003'), outbox: (await EHDWDB.all('outbox')).length };
  })()`);
  check('Hapus dari kader lain menghapus data lokal', remoteDelete.anak === null && /1 data dihapus/.test(remoteDelete.res.message), remoteDelete.res.message);
  check('Penghapusan dari cloud tidak memantul ke outbox', remoteDelete.outbox === 0, remoteDelete.outbox);

  /* --------------------------------------------------- G. hapus dari lokal */
  const localDelete = await cdp.evaluate(`(async () => {
    await EHDWDB.put('remaja', { nik: '5201010101010004', no_kk: '5201010101010001', nama: 'REMAAJA HAPUS', tgl_lahir: '2010-02-02', dusun: 'DUSUN UJI', rt: '001', nama_kpm: 'KADER SATU' });
    const resAdd = await EHDWCloud.syncNow();
    await new Promise((r) => setTimeout(r, 5));
    await EHDWDB.remove('remaja', '5201010101010004');
    const outboxBefore = await EHDWDB.all('outbox');
    const resDel = await EHDWCloud.syncNow();
    return { resAdd: resAdd.message, outboxBefore, resDel: resDel.message, outbox: (await EHDWDB.all('outbox')).length, local: await EHDWDB.get('remaja', '5201010101010004') };
  })()`);
  state = await mockState();
  check('Tambah lalu hapus lokal tercatat sebagai tombstone', localDelete.outboxBefore.length === 1 && localDelete.outboxBefore[0].op === 'delete' && localDelete.outboxBefore[0].key === '5201010101010004', localDelete.outboxBefore);
  check('Tombstone terkirim dan data lokal terhapus', /1 perubahan dikirim/.test(localDelete.resDel) && localDelete.local === null && localDelete.outbox === 0, { msg: localDelete.resDel, local: localDelete.local });
  check('Server menyimpan baris terhapus (deleted=true) dengan payload lama', state.supabase.remaja['5201010101010004'] && state.supabase.remaja['5201010101010004'].deleted === true && state.supabase.remaja['5201010101010004'].payload.nama === 'REMAAJA HAPUS', state.supabase.remaja['5201010101010004']);
  check('Audit log mencatat aksi delete', state.audit.some((a) => a.store === 'remaja' && a.action === 'delete'), state.audit.slice(-3));

  /* ------------------------------ H. konflik: lokal basi vs server lebih baru */
  await cdp.evaluate(`(async () => { await EHDWDB.put('keluarga', Object.assign({}, await EHDWDB.get('keluarga', '5201010101010001'), { nama_kk: 'VERSI LOKAL BASI' })); return true; })()`);
  await sleep(10);
  await nodePush([
    { store: 'keluarga', key: '5201010101010001', deleted: false, updated_at: new Date(Date.now() + 30000).toISOString(), payload: { nik_kk: '5201010101010001', nama_kk: 'VERSI SERVER TERBARU' }, created_by_id: 'KDR-01', created_by_name: 'KADER SATU', updated_by_id: 'KDR-02', updated_by_name: 'KADER DUA' }
  ], 'KDR-02', 'KADER DUA');
  const conflict = await cdp.evaluate(`(async () => {
    const res = await EHDWCloud.syncNow();
    return { res, keluarga: await EHDWDB.get('keluarga', '5201010101010001'), outbox: (await EHDWDB.all('outbox')).length };
  })()`);
  check('Konflik push (lokal lebih lama) ditolak server dan versi server dipakai', conflict.keluarga.nama_kk === 'VERSI SERVER TERBARU' && conflict.keluarga.updated_by_name === 'KADER DUA', conflict.keluarga);
  check('Outbox tetap bersih setelah konflik selesai', conflict.outbox === 0, conflict.outbox);

  /* --------------------------------------- I. sinkron otomatis + offline */
  await cdp.evaluate(`EHDWCloud.saveConfig({ auto_sync: true })`);
  const auto = await cdp.evaluate(`(async () => {
    await EHDWDB.put('catin', { nik: '5201010101010005', no_kk: '5201010101010001', nama: 'CATIN OTOMATIS', tgl_lahir: '2000-03-03', dusun: 'DUSUN UJI', rt: '001', nama_kpm: 'KADER SATU' });
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 150));
      const outbox = await EHDWDB.all('outbox');
      const cfg = EHDWCloud.getConfig();
      if (outbox.length === 0 && cfg.last_sync_status === 'good') break;
    }
    return { outbox: (await EHDWDB.all('outbox')).length, cfg: EHDWCloud.getConfig(), status: await EHDWCloud.getStatus() };
  })()`);
  state = await mockState();
  check('Perubahan lokal terkirim otomatis tanpa klik manual', !!state.supabase.catin['5201010101010005'] && auto.outbox === 0, { state: state.supabase.catin, auto });
  check('Status otomatis tersinkron', auto.status.state === 'good' && auto.status.pending === 0, auto.status);

  const offline = await cdp.evaluate(`(async () => {
    const desc = Object.getOwnPropertyDescriptor(Navigator.prototype, 'onLine');
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    await EHDWDB.put('ibu', { nik: '5201010101010006', no_kk: '5201010101010001', nama: 'IBU OFFLINE', tgl_lahir: '1995-04-04', dusun: 'DUSUN UJI', rt: '001', nama_kpm: 'KADER SATU' });
    await new Promise((r) => setTimeout(r, 2500));
    const whileOffline = { outbox: (await EHDWDB.all('outbox')).length, status: await EHDWCloud.getStatus() };
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    window.dispatchEvent(new Event('online'));
    for (let i = 0; i < 50; i++) {
      await new Promise((r) => setTimeout(r, 150));
      if ((await EHDWDB.all('outbox')).length === 0 && EHDWCloud.getConfig().last_sync_status === 'good') break;
    }
    return { whileOffline, outbox: (await EHDWDB.all('outbox')).length, status: await EHDWCloud.getStatus(), desc: !!desc };
  })()`);
  state = await mockState();
  check('Saat offline perubahan tetap di outbox dan status Offline', offline.whileOffline.outbox === 1 && /Offline/.test(offline.whileOffline.status.title), offline.whileOffline);
  check('Saat online kembali, data otomatis terkirim', !!state.supabase.ibu['5201010101010006'] && offline.outbox === 0, { ibu: state.supabase.ibu, offline });

  /* ----------------------------------------------- J. provider Google Sheets */
  const gas = await cdp.evaluate(`(async () => {
    EHDWCloud.saveConfig({ provider: 'gas', url: 'https://script.google.com/macros/s/mock/exec', token: 'gas-token', pin: '', conflict_policy: 'latest_wins', auto_sync: false });
    const ping = await EHDWCloud.testConnection();
    const res = await EHDWCloud.syncNow();
    return { ping: ping.message, res: res.message, outbox: (await EHDWDB.all('outbox')).length, cfg: EHDWCloud.getConfig() };
  })()`);
  state = await mockState();
  check('Provider Google Sheets: cek koneksi berhasil', /Terhubung ke Google Sheets/.test(gas.ping), gas.ping);
  check('Provider Google Sheets: full push + pull berhasil', /perubahan dikirim/.test(gas.res) && gas.outbox === 0 && gas.cfg.last_sync_status === 'good', gas);
  check('Provider Google Sheets: data & sync_key pemantauan terkirim', Object.keys(state.gas.keluarga).length === 1 && Object.keys(state.gas.pemantauan).length === 1 && !!state.gas.pemantauan['anak|5201010101010002|imunisasi|2026-12'].sync_key, { keluarga: Object.keys(state.gas.keluarga), pemantauan: Object.keys(state.gas.pemantauan) });

  /* ------------------------------------------------------- K. provider REST */
  const rest = await cdp.evaluate(`(async () => {
    EHDWCloud.saveConfig({ provider: 'rest', rest_url: 'https://rest.mock.local', rest_auth_mode: 'bearer', rest_token: 'rest-token', auto_sync: false });
    const ping = await EHDWCloud.testConnection();
    const res = await EHDWCloud.syncNow();
    return { ping: ping.message, res: res.message, outbox: (await EHDWDB.all('outbox')).length, cfg: EHDWCloud.getConfig() };
  })()`);
  state = await mockState();
  check('Provider REST kustom: cek koneksi berhasil', /Terhubung ke REST kustom/.test(rest.ping), rest.ping);
  check('Provider REST kustom: full push + pull berhasil', /perubahan dikirim/.test(rest.res) && rest.outbox === 0 && rest.cfg.last_sync_status === 'good', rest);
  check('Provider REST kustom: data diterima server tiruan', Object.keys(state.rest.keluarga).length === 1 && Object.keys(state.rest.anak).length === 1, { keluarga: Object.keys(state.rest.keluarga), anak: Object.keys(state.rest.anak) });
  check('Provider REST kustom: header Authorization terkirim', state.calls.some((c) => c.path.startsWith('/custom/') && c.headers.authorization === 'Bearer rest-token'), state.calls.filter((c) => c.path.startsWith('/custom/')).map((c) => c.headers));

  /* ----------------------------------------------- L. UI Pengaturan & Beranda */
  await cdp.evaluate(`EHDWCloud.saveConfig({ provider: 'supabase', supabase_url: 'https://mock.supabase.co', supabase_anon_key: '${ANON_KEY}', auto_sync: false }); true`);
  await navigate('edit-profil.html');
  let settingsReady = false;
  for (let i = 0; i < 40; i++) {
    settingsReady = await cdp.evaluate(`!!document.getElementById('cloud-provider')`);
    if (settingsReady) break;
    await sleep(100);
  }
  check('Halaman Pengaturan merender bagian Koneksi Cloud', settingsReady && /Koneksi Cloud/.test(await cdp.evaluate(`document.body.innerText`)), settingsReady);
  const ui = await cdp.evaluate(`(async () => {
    const host = document.getElementById('cloud-provider');
    const selectedValue = () => { const s = host.querySelector('.select-option.selected'); return s ? s.getAttribute('data-value') : ''; };
    const choose = (value) => {
      const btn = host.querySelector('.custom-select');
      if (btn.getAttribute('aria-expanded') !== 'true') btn.click();
      const opt = host.querySelector('.select-option[data-value="' + value + '"]');
      opt.click();
    };
    const vis = () => Array.from(document.querySelectorAll('[data-provider-fields]')).filter((b) => !b.hidden).map((b) => b.getAttribute('data-provider-fields'));
    const initial = { provider: selectedValue(), visible: vis(), supabaseUrl: document.getElementById('cloud-supabase-url').value, auto: document.getElementById('cloud-auto-sync').checked };
    choose('gas');
    const gasVisible = vis();
    choose('rest');
    const restVisible = vis();
    choose('supabase');
    document.getElementById('cloud-test-btn').click();
    await new Promise((r) => setTimeout(r, 1200));
    const afterTest = EHDWCloud.getConfig();
    document.getElementById('cloud-sync-btn').click();
    await new Promise((r) => setTimeout(r, 1500));
    const afterSync = EHDWCloud.getConfig();
    return { initial, gasVisible, restVisible, afterTest, afterSync, statusText: document.getElementById('cloud-status-box').innerText };
  })()`);
  check('Form Pengaturan: provider aktif Supabase & field terisi', ui.initial.provider === 'supabase' && ui.initial.visible.join(',') === 'supabase' && ui.initial.supabaseUrl === 'https://mock.supabase.co' && ui.initial.auto === false, ui.initial);
  check('Form Pengaturan: pindah provider menampilkan field yang sesuai', ui.gasVisible.join(',') === 'gas' && ui.restVisible.join(',') === 'rest', { gas: ui.gasVisible, rest: ui.restVisible });
  check('Form Pengaturan: tombol Cek Koneksi berhasil', ui.afterTest.last_sync_status === 'good' && /Terhubung ke Supabase/.test(ui.afterTest.last_sync_message), ui.afterTest.last_sync_message);
  check('Form Pengaturan: tombol Sinkronkan Sekarang berhasil', ui.afterSync.last_sync_status === 'good' && /Sinkron selesai/.test(ui.afterSync.last_sync_message), ui.afterSync.last_sync_message);
  check('Kotak status di Pengaturan menampilkan pesan sinkron', /Sinkron selesai|Sinkron terakhir/.test(ui.statusText), ui.statusText);

  await navigate('dashboard.html');
  let dashboard = null;
  for (let i = 0; i < 40; i++) {
    dashboard = await cdp.evaluate(`(async () => { const t = document.getElementById('cloud-summary-title'); if (!t) return null; return { title: t.textContent, detail: document.getElementById('cloud-summary-detail').textContent, actions: document.getElementById('cloud-summary-actions').innerText, body: document.body.innerText, status: await EHDWCloud.getStatus() }; })()`);
    if (dashboard && !/Memuat status/.test(dashboard.title)) break;
    await sleep(150);
  }
  check('Beranda menampilkan kartu status cloud', !!dashboard && /SINKRONISASI CLOUD/.test(dashboard.body), dashboard && dashboard.title);
  check('Beranda menampilkan status Tersinkron + tombol sinkron', !!dashboard && /Tersinkron/.test(dashboard.title) && /Sinkronkan Sekarang/.test(dashboard.actions), dashboard);

  /* ------------------------------- M. pengaturan ikut dalam cadangan JSON */
  const backupSettings = await cdp.evaluate(`(async () => {
    EHDWCloud.saveConfig({ provider: 'supabase', supabase_url: 'https://mock.supabase.co', supabase_anon_key: '${ANON_KEY}', auto_sync: false });
    localStorage.setItem('ehdw_tahun_pendataan', '2025');
    localStorage.setItem('ehdw_auto_backup', 'true');
    const snap = await EHDWDB.snapshot();
    EHDWCloud.saveConfig({ provider: 'gas', url: 'https://script.google.com/macros/s/lain/exec', token: 'token-lain', auto_sync: false });
    localStorage.setItem('ehdw_tahun_pendataan', 'auto');
    localStorage.setItem('ehdw_auto_backup', 'false');
    await EHDWDB.restore(snap);
    await new Promise((r) => setTimeout(r, 100));
    const cfg = EHDWCloud.getConfig();
    return {
      settings: snap.settings,
      provider: cfg.provider,
      url: cfg.supabase_url,
      key: cfg.supabase_anon_key,
      autoSync: cfg.auto_sync,
      tahun: localStorage.getItem('ehdw_tahun_pendataan'),
      autoBackup: localStorage.getItem('ehdw_auto_backup')
    };
  })()`);
  check('Cadangan JSON memuat pengaturan (Tahun, Cadangan Otomatis, koneksi cloud)',
    !!backupSettings.settings && backupSettings.settings.tahun_pendataan === '2025' && backupSettings.settings.auto_backup === true &&
    !!backupSettings.settings.cloud && backupSettings.settings.cloud.provider === 'supabase' &&
    backupSettings.settings.cloud.supabase_url === 'https://mock.supabase.co' && backupSettings.settings.cloud.supabase_anon_key === ANON_KEY &&
    backupSettings.settings.cloud.auto_sync === false, backupSettings.settings);
  check('Restore menerapkan kembali pengaturan dari cadangan',
    backupSettings.provider === 'supabase' && backupSettings.url === 'https://mock.supabase.co' && backupSettings.key === ANON_KEY &&
    backupSettings.autoSync === false && backupSettings.tahun === '2025' && backupSettings.autoBackup === 'true', backupSettings);

  await navigate('index.html');
  const cloudPrompt = await cdp.evaluate(`(async () => {
    const payload = {
      format: 'ehdw-sinar-gading', version: 3,
      settings: { tahun_pendataan: 'auto', auto_backup: false, cloud: { provider: 'gas', url: 'https://script.google.com/macros/s/uji/exec', token: 'token-uji', auto_sync: false } },
      data: { profil: [], keluarga: [], anak: [], remaja: [], catin: [], ibu: [], pemantauan: [], status_sasaran: [] }
    };
    const file = new File([JSON.stringify(payload)], 'uji.json', { type: 'application/json' });
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.getElementById('startup-backup');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 350));
    const modal = document.querySelector('.modal-card');
    const out = {
      title: modal ? modal.querySelector('h2').textContent : '',
      message: modal ? modal.querySelector('p').textContent : '',
      buttons: modal ? Array.from(modal.querySelectorAll('.modal-actions .button')).map((b) => b.textContent) : []
    };
    if (modal) modal.querySelector('.cancel').click();
    await new Promise((r) => setTimeout(r, 120));
    const cfg = EHDWCloud.getConfig();
    out.provider = cfg.provider;
    out.url = cfg.supabase_url;
    out.modalAfter = !!document.querySelector('.modal-card');
    return out;
  })()`);
  check('Cadangan dengan koneksi cloud berbeda meminta konfirmasi tambahan',
    cloudPrompt.title === 'Ganti koneksi cloud?' && /Google Sheets/.test(cloudPrompt.message) &&
    /Ganti & Pulihkan/.test(cloudPrompt.buttons.join(',')) && cloudPrompt.provider === 'supabase' &&
    cloudPrompt.url === 'https://mock.supabase.co' && !cloudPrompt.modalAfter, cloudPrompt);

  /* ---------------------- N. ekspor Data Sasaran/Pemantauan + berbagi file */
  await navigate('export.html');
  const exportFlow = await cdp.evaluate(`(async () => {
    const saved = [];
    const shared = [];
    AndroidBridge.saveFile = (b64, name, mime) => saved.push({ b64, name, mime });
    AndroidBridge.shareFile = (b64, name, mime) => shared.push({ b64, name, mime });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 40; i++) {
      const b = document.getElementById('export-xlsx');
      if (b && !b.disabled) break;
      await wait(150);
    }
    const before = {
      xlsxDisabled: document.getElementById('export-xlsx').disabled,
      pdfDisabled: document.getElementById('export-pdf').disabled,
      reports: Array.from(document.querySelectorAll('.report-choice strong')).map((e) => e.textContent)
    };
    document.getElementById('export-xlsx').click();
    await wait(500);
    const afterXlsx = document.getElementById('export-current-file').innerText;
    const saveXlsx = document.querySelector('#export-current-file [data-export-action="save"]');
    const shareXlsx = document.querySelector('#export-current-file [data-export-action="share"]');
    if (saveXlsx) saveXlsx.click();
    if (shareXlsx) shareXlsx.click();
    await wait(300);
    const monitorRadio = document.querySelector('input[name="export-report"][value="monitoring"]');
    if (monitorRadio) { monitorRadio.checked = true; monitorRadio.dispatchEvent(new Event('change', { bubbles: true })); }
    await wait(400);
    const afterSwitch = {
      xlsxDisabled: document.getElementById('export-xlsx').disabled,
      pdfDisabled: document.getElementById('export-pdf').disabled
    };
    document.getElementById('export-pdf').click();
    await wait(900);
    const afterPdf = document.getElementById('export-current-file').innerText;
    const savePdf = document.querySelector('#export-current-file [data-export-action="save"]');
    if (savePdf) savePdf.click();
    await wait(400);
    const head = (b64) => { try { return atob(b64.slice(0, 8)); } catch (e) { return ''; } };
    return {
      before, afterXlsx, afterSwitch, afterPdf,
      saved: saved.map((x) => ({ name: x.name, mime: x.mime, head: head(x.b64), len: x.b64.length })),
      shared: shared.map((x) => ({ name: x.name, mime: x.mime, len: x.b64.length })),
      toast: (document.getElementById('toast') || {}).textContent || ''
    };
  })()`);
  check('Halaman Ekspor & Impor memuat laporan Data Sasaran dan Hasil Pemantauan',
    exportFlow.before.xlsxDisabled === false && exportFlow.before.pdfDisabled === false &&
    exportFlow.before.reports.join('|') === 'Data Sasaran|Hasil Pemantauan', exportFlow.before);
  check('Ekspor Excel Data Sasaran terbentuk dan bisa disimpan/dibagikan',
    /Laporan Siap/.test(exportFlow.afterXlsx) && /Data Sasaran.*\.xlsx/.test(exportFlow.afterXlsx) &&
    exportFlow.saved.length >= 1 && /\.xlsx$/.test(exportFlow.saved[0].name) && exportFlow.saved[0].head.startsWith('PK') &&
    /spreadsheetml/.test(exportFlow.saved[0].mime) && exportFlow.shared.length >= 1 &&
    exportFlow.shared[0].name === exportFlow.saved[0].name && exportFlow.shared[0].len === exportFlow.saved[0].len,
    { afterXlsx: exportFlow.afterXlsx, saved: exportFlow.saved, shared: exportFlow.shared });
  check('Ekspor PDF Hasil Pemantauan terbentuk dan bisa disimpan',
    exportFlow.afterSwitch.xlsxDisabled === false && exportFlow.afterSwitch.pdfDisabled === false &&
    /Laporan Siap/.test(exportFlow.afterPdf) && /Hasil Pemantauan.*\.pdf/.test(exportFlow.afterPdf) &&
    exportFlow.saved.length >= 2 && /\.pdf$/.test(exportFlow.saved[1].name) && exportFlow.saved[1].head.startsWith('%PDF') &&
    exportFlow.saved[1].len > 1000, { afterPdf: exportFlow.afterPdf, pdf: exportFlow.saved[1] });

  /* ----------------------------------------------------- O. tanpa JS error */
  const jsErrors = cdp.exceptions.filter((t) => !/favicon/i.test(t));
  check('Tidak ada uncaught JavaScript error selama pengujian', jsErrors.length === 0, jsErrors);
  const badLogs = cdp.consoleErrors.filter((t) => !/favicon|Failed to load resource/i.test(t));
  check('Tidak ada error konsol tak terduga', badLogs.length === 0, badLogs);
} catch (error) {
  failed++;
  console.error('ERROR PENGUJIAN:', error && error.stack || error);
} finally {
  if (cdp) cdp.close();
  try { chrome.kill(); } catch (error) { /* abaikan */ }
  await new Promise((resolve) => mock.server.close(resolve));
  await sleep(300);
  try { await rm(userDataDir, { recursive: true, force: true }); } catch (error) { /* abaikan */ }
}

const total = results.length;
console.log(`\nRingkasan: ${total - failed}/${total} lulus, ${failed} gagal.`);
process.exit(failed ? 1 : 0);
