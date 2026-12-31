// Membuat tangkapan layar seluruh tampilan UI TUGAS KPM untuk dokumentasi
// (docs/images) memakai Chrome/Edge headless + data uji di IndexedDB.
//
// Jalankan: node tools/capture-galeri.mjs
// Data uji hanya dibuat di profil Chrome sementara; tidak menyentuh HP.
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises';
import { existsSync as exists } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMockCloud } from '../tests/cloud/mock-server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'images');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  for (const candidate of candidates) { if (exists(candidate)) return candidate; }
  throw new Error('Chrome/Edge tidak ditemukan. Set CHROME_PATH.');
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.waiters = new Map();
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result || {});
        return;
      }
      const list = this.waiters.get(msg.method);
      if (list && list.length) {
        const w = list.shift();
        clearTimeout(w.timer);
        w.resolve(msg.params);
      }
    });
  }
  open() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
  }
  send(method, params = {}, timeoutMs = 30000) {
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
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, 30000);
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error((d.exception && (d.exception.description || d.exception.value)) || d.text || 'evaluation error');
    }
    return r.result ? r.result.value : undefined;
  }
  close() { try { this.ws.close(); } catch (e) { /* abaikan */ } }
}

const mock = createMockCloud();
await new Promise((resolve) => mock.server.listen(0, '127.0.0.1', resolve));
const port = mock.server.address().port;
const base = `http://127.0.0.1:${port}/app/`;
const debugPort = 9400 + Math.floor(Math.random() * 400);
const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'kpm-galeri-'));
await mkdir(OUT, { recursive: true });

const chrome = spawn(findChrome(), [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
  '--disable-extensions', '--disable-background-networking', '--disable-component-update',
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${userDataDir}`, 'about:blank'
], { stdio: 'ignore' });

let cdp = null;
try {
  let target = null;
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
      if (target) break;
    } catch (e) { /* Chrome belum siap */ }
    await sleep(150);
  }
  if (!target) throw new Error('Target Chrome headless tidak ditemukan');
  cdp = new Cdp(target.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 459, height: 930, deviceScaleFactor: 2.35, mobile: true });
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `
      try { sessionStorage.setItem('ehdw_app_running', '1'); } catch (e) {}
      window.__bridgeCalls = [];
      window.AndroidBridge = {
        httpRequest: function (id) { window.__onAndroidHttpResponse && window.__onAndroidHttpResponse(id, { status: 0, body: '', error: 'offline' }); },
        saveFile: function (b64, name, mime) { window.__bridgeCalls.push({ fn: 'saveFile', name: name, mime: mime }); },
        openFile: function (b64, name, mime) { window.__bridgeCalls.push({ fn: 'openFile', name: name, mime: mime }); },
        shareFile: function (b64, name, mime) { window.__bridgeCalls.push({ fn: 'shareFile', name: name, mime: mime }); },
        showNotification: function () {}, exitApp: function () {},
        appVersion: function () { return '1.0'; },
        setReminder: function (enabled) { return !!enabled; },
        updateReminderState: function () {}
      };
    `
  });

  async function nav(rel, extraWait = 500) {
    const loaded = cdp.waitEvent('Page.loadEventFired', 15000).catch(() => null);
    await cdp.send('Page.navigate', { url: base + rel });
    await loaded;
    for (let i = 0; i < 80; i++) {
      try {
        if (await cdp.eval(`document.readyState === 'complete' && !!document.getElementById('app') && document.getElementById('app').children.length > 0`)) break;
      } catch (e) { /* konteks berganti */ }
      await sleep(100);
    }
    await sleep(extraWait);
  }

  async function shot(name) {
    const r = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true }, 30000);
    await writeFile(path.join(OUT, name + '.png'), Buffer.from(r.data, 'base64'));
    console.log('  ✓', name + '.png');
  }

  async function scrollToSelector(selector) {
    await cdp.eval(`(() => { const s = document.querySelector(${JSON.stringify(selector)}); if (!s) return false; window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + window.scrollY - 74)); return true; })()`);
    await sleep(350);
  }

  async function openSettingsCard(key, name) {
    await cdp.eval(`(() => {
      const s = document.querySelector('#app [data-collapsible][data-collapsible-key="${key}"]');
      if (!s) return false;
      const t = s.querySelector('.collapsible-toggle');
      if (t.getAttribute('aria-expanded') !== 'true') t.click();
      return true;
    })()`);
    await sleep(600);
    await cdp.eval(`(() => { const s = document.querySelector('#app [data-collapsible][data-collapsible-key="${key}"]'); window.scrollTo(0, Math.max(0, s.getBoundingClientRect().top + window.scrollY - 74)); })()`);
    await sleep(350);
    await shot(name);
  }

  await nav('index.html');
  // Profil kader uji + data sasaran/pemantauan uji (tanpa outbox, tidak menyentuh cloud).
  await cdp.eval(`(async () => {
    const opts = { preserveTimestamps: true, silent: true };
    await EHDWDB.put('profil', { id: 1, nama_kpm: 'KADER UJI HYBRID', kader_id: 'KDR-01', kampung: 'KAMPUNG SINAR GADING', posyandu: 'POSYANDU CEMPAKA', paud: 'PAUD ANISHA', wilayah: [{ dusun: 'SINAR GADING', rt: ['001', '002'] }, { dusun: 'SINAR OGAN', rt: ['003'] }, { dusun: 'SUKA MERINDU', rt: ['004'] }] }, opts);
    localStorage.removeItem('ehdw_cloud_config');
    localStorage.setItem('ehdw_tahun_pendataan', 'auto');
    localStorage.setItem('ehdw_reminder', 'false');
    return true;
  })()`);

  console.log('Mengambil tangkapan layar:');
  await nav('index.html', 800); await shot('layar-sambutan');
  await nav('login.html'); await shot('pilih-profil');
  await nav('profile.html'); await shot('buat-profil');

  // Beranda kosong (belum ada data sasaran) lalu beranda terisi data uji.
  await nav('dashboard.html', 900); await shot('beranda');

  await cdp.eval(`(async () => {
    const base = { created_at: '2026-12-05T02:00:00.000Z', updated_at: '2026-12-05T02:00:00.000Z', created_by_id: 'KDR-01', created_by_name: 'KADER UJI HYBRID', updated_by_id: 'KDR-01', updated_by_name: 'KADER UJI HYBRID' };
    const put = (store, rec) => EHDWDB.put(store, Object.assign({}, base, rec), { preserveTimestamps: true, silent: true });
    const rows = [
      ['keluarga', { nik_kk: '5201010101010001', nama_kk: 'BUDI SANTOSO', no_hp: '081234567890', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA' }],
      ['keluarga', { nik_kk: '5201010101010004', nama_kk: 'SITI AMINAH', no_hp: '081298765432', dusun: 'SINAR OGAN', rt: '003', alamat: 'RT 003 Dusun Sinar Ogan', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA' }],
      ['anak', { nik: '5201010101010002', no_kk: '5201010101010001', keluarga_id: '5201010101010001', nama: 'ANDI PRATAMA', tgl_lahir: '2024-11-10', jenis_kelamin: 'Laki-laki', nama_ayah: 'BUDI SANTOSO', nama_ibu: 'SITI RAHMAWATI', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA', paud: 'PAUD ANISHA' }],
      ['anak', { nik: '5201010101010007', no_kk: '5201010101010004', keluarga_id: '5201010101010004', nama: 'AISYAH PUTRI', tgl_lahir: '2025-06-15', jenis_kelamin: 'Perempuan', nama_ayah: 'AHMAD FAUZI', nama_ibu: 'SITI AMINAH', dusun: 'SINAR OGAN', rt: '003', alamat: 'RT 003 Dusun Sinar Ogan', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA', paud: 'PAUD ANISHA' }],
      ['remaja', { nik: '5201010101010003', no_kk: '5201010101010001', nama: 'DEWI LESTARI', tgl_lahir: '2010-01-01', jenis_kelamin: 'Perempuan', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA', status_nikah: 'belum' }],
      ['catin', { nik: '5201010101010005', no_kk: '5201010101010004', nama: 'RINA WULANDARI', tgl_lahir: '2004-05-12', jenis_kelamin: 'Perempuan', pernikahan_ke: '1', dusun: 'SINAR OGAN', rt: '003', alamat: 'RT 003 Dusun Sinar Ogan', tgl_pernikahan: '', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA' }],
      ['ibu', { nik: '5201010101010006', no_kk: '5201010101010001', nama: 'SITI RAHMAWATI', tgl_lahir: '1998-03-20', jenis_kelamin: 'Perempuan', kehamilan_ke: '1', dusun: 'SINAR GADING', rt: '001', alamat: 'RT 001 Dusun Sinar Gading', tph: '2026-10-01', tpl: '2027-07-08', nama_kpm: 'KADER UJI HYBRID', posyandu: 'POSYANDU CEMPAKA' }]
    ];
    for (const [store, rec] of rows) await put(store, rec);
    const status = [
      { id: 'anak|5201010101010002|2026-12', kategori: 'anak', nik_sasaran: '5201010101010002', bulan_pemantauan: '2026-12', kondisi: ['Gizi Kurang'], nama_kpm: 'KADER UJI HYBRID' },
      { id: 'keluarga|5201010101010001|2026-12', kategori: 'keluarga', nik_sasaran: '5201010101010001', bulan_pemantauan: '2026-12', kondisi: ['Rentan'], nama_kpm: 'KADER UJI HYBRID' },
      { id: 'remaja|5201010101010003|2026-12', kategori: 'remaja', nik_sasaran: '5201010101010003', bulan_pemantauan: '2026-12', kondisi: ['Normal'], nama_kpm: 'KADER UJI HYBRID' }
    ];
    for (const s of status) await EHDWDB.put('status_sasaran', Object.assign({}, base, s), { preserveTimestamps: true, silent: true });
    const pems = [
      ['anak', '5201010101010002', 'hb0', 'ya', 'cumulative'], ['anak', '5201010101010002', 'bcg-polio', 'ya', 'cumulative'],
      ['anak', '5201010101010002', 'dpt1-polio2', 'ya', 'cumulative'], ['anak', '5201010101010002', 'dpt2-polio3', 'ya', 'cumulative'],
      ['anak', '5201010101010002', 'bkb-paud', 'ya', 'monthly'], ['anak', '5201010101010002', 'tumbuh-kembang', 'ya', 'monthly'],
      ['anak', '5201010101010002', 'gizi', 'tidak', 'monthly'],
      ['keluarga', '5201010101010001', 'kk', 'ya', 'once'], ['keluarga', '5201010101010001', 'air', 'ya', 'once'],
      ['keluarga', '5201010101010001', 'jamban', 'ya', 'once'], ['keluarga', '5201010101010001', 'sanitasi', 'tidak', 'once'],
      ['remaja', '5201010101010003', 'anemia', 'tidak', 'period']
    ];
    for (const [kategori, nik, indikator_id, jawaban, periode] of pems) {
      await put('pemantauan', { kategori, nik_sasaran: nik, indikator_id, jawaban, periode, bulan_pemantauan: '2026-12', tgl_pemantauan: '2026-12-10', nama_kpm: 'KADER UJI HYBRID' });
    }
    return true;
  })()`);

  await nav('dashboard.html', 1200); await shot('beranda-terisi');
  await cdp.eval(`(async () => {
    document.getElementById('quick-search-trigger').click();
    await new Promise((r) => setTimeout(r, 250));
    const input = document.getElementById('global-search');
    input.value = 'ANDI';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 500));
  })()`);
  await shot('pencarian-global');

  await nav('tambah-data/index.html'); await shot('tambah-data');
  await nav('tambah-data/keluarga.html'); await shot('form-keluarga');
  await nav('tambah-data/anak.html'); await shot('form-anak');
  await nav('tambah-data/remaja.html'); await shot('form-remaja');
  await nav('tambah-data/catin.html'); await shot('form-catin');
  await nav('tambah-data/ibu.html'); await shot('form-ibu');

  await nav('pemantauan/index.html'); await shot('pemantauan');
  await nav('pemantauan/anak.html'); await shot('daftar-pemantauan');
  await nav('pemantauan/anak.html?nik=5201010101010002', 1200); await shot('form-pemantauan');

  await nav('data-sasaran/index.html', 1000); await shot('data-sasaran');
  await nav('data-sasaran/anak.html'); await shot('daftar-sasaran');
  await nav('data-sasaran/detail.html?kategori=anak&nik=5201010101010002', 900); await shot('detail-sasaran');
  await nav('data-sasaran/edit.html?kategori=anak&nik=5201010101010002', 900); await shot('edit-sasaran');
  await nav('data-sasaran/hapus.html?kategori=anak&nik=5201010101010002', 900); await shot('hapus-sasaran');

  await nav('export.html', 900); await shot('ekspor-impor');
  await cdp.eval(`(async () => {
    const btn = document.getElementById('export-xlsx');
    if (btn && !btn.disabled) btn.click();
    await new Promise((r) => setTimeout(r, 900));
    const r = document.getElementById('export-current-file');
    if (r) r.scrollIntoView({ block: 'nearest' });
    await new Promise((r2) => setTimeout(r2, 300));
  })()`);
  await shot('laporan-siap');

  await nav('edit-profil.html', 700); await shot('pengaturan-umum');
  await openSettingsCard('profil', 'pengaturan-profil');
  await openSettingsCard('wilayah', 'pengaturan-wilayah');
  await openSettingsCard('tahun', 'pengaturan-tahun');
  await cdp.eval(`(async () => {
    const host = document.getElementById('tahun-pendataan');
    host.querySelector('.custom-select').click();
    await new Promise((r) => setTimeout(r, 250));
  })()`);
  await shot('komponen-dropdown');
  await cdp.eval(`document.body.click()`);
  await openSettingsCard('pengingat', 'pengaturan-pengingat');
  await openSettingsCard('cadangan', 'pengaturan-cadangan');

  // Kartu cloud memakai nilai contoh (bukan kredensial nyata).
  await cdp.eval(`(() => {
    localStorage.setItem('ehdw_cloud_config', JSON.stringify({ provider: 'supabase', supabase_url: 'https://contoh-project.supabase.co', supabase_anon_key: 'sb_publishable_contoh_saja', auto_sync: false }));
    return true;
  })()`);
  await nav('edit-profil.html', 700);
  await openSettingsCard('cloud', 'pengaturan-cloud');
  await cdp.eval(`document.getElementById('open-schema-modal').click()`);
  await sleep(450);
  await shot('modal-sql-supabase');
  await cdp.eval(`document.querySelector('.code-modal-card .modal-close').click()`);
  await sleep(200);

  // Tutup kartu cloud lalu tampilkan kartu Tentang Aplikasi.
  await cdp.eval(`(() => {
    document.querySelector('#app [data-collapsible][data-collapsible-key="cloud"] .collapsible-toggle').click();
    return true;
  })()`);
  await sleep(400);
  await scrollToSelector('.about-settings-card');
  await shot('pengaturan-tentang');

  // Komponen: toast, dialog konfirmasi, validasi formulir.
  await cdp.eval(`(() => { window.scrollTo(0, 0); EHDWUI.toast('Profil berhasil diperbarui'); return true; })()`);
  await sleep(400); await shot('komponen-toast');
  await cdp.eval(`(() => { EHDWUI.modal({ title: 'Hapus data?', message: 'Tindakan ini tidak dapat dibatalkan. Data yang dihapus tidak dapat dikembalikan.', confirmText: 'Hapus', cancelText: 'Batal' }); return true; })()`);
  await sleep(450); await shot('komponen-modal');
  await cdp.eval(`document.querySelector('.modal-card .cancel').click()`);

  await nav('tambah-data/anak.html', 700);
  await cdp.eval(`(() => {
    const form = document.querySelector('#app form');
    const submit = form && form.querySelector('button[type="submit"]');
    if (submit) submit.click();
    window.scrollTo(0, 0);
    return true;
  })()`);
  await sleep(500); await shot('komponen-validasi');

  console.log('Selesai. Tangkapan layar tersimpan di docs/images/');
} finally {
  if (cdp) cdp.close();
  try { chrome.kill(); } catch (e) { /* abaikan */ }
  await new Promise((resolve) => mock.server.close(resolve));
  await sleep(300);
  try { await rm(userDataDir, { recursive: true, force: true }); } catch (e) { /* abaikan */ }
}
