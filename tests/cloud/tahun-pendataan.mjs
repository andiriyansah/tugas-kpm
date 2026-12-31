// Uji logika Tahun Pendataan pada cloud-sync.js (tanpa jaringan, Node VM).
// Jalankan: node tests/cloud/tahun-pendataan.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let failed = 0;
function check(name, condition, detail) {
  console.log(`${condition ? 'LULUS' : 'GAGAL'}  ${name}${condition ? '' : '  -> ' + JSON.stringify(detail)}`);
  if (!condition) failed++;
}

const storage = {};
const localStorage = {
  getItem: (key) => (key in storage ? storage[key] : null),
  setItem: (key, value) => { storage[key] = String(value); }
};
const ctx = {
  localStorage,
  setTimeout: () => 0,
  clearTimeout: () => {},
  navigator: { onLine: true },
  console, Promise, Date, JSON, Math, Number, String, Array, Object, RegExp, isNaN
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL('../../app/src/main/assets/js/cloud-sync.js', import.meta.url), 'utf8'), ctx);

const cloud = ctx.EHDWCloud;
const internals = cloud._internals;
const thisYear = new Date().getFullYear();

const def = cloud.getTahunPendataan();
check('Bawaan Otomatis mengikuti tahun nyata berjalan', def.mode === 'auto' && def.year === thisYear, def);

const rows = [
  { store: 'keluarga', key: 'A', payload: { created_at: '2026-03-01T00:00:00Z' } },
  { store: 'keluarga', key: 'B', payload: { created_at: '2025-12-31T00:00:00Z' } },
  { store: 'keluarga', key: 'C', payload: {}, created_at: '2026-06-01T00:00:00Z', updated_at: '2026-07-01T00:00:00Z' },
  { store: 'keluarga', key: 'D', payload: { created_at: '2025-01-01T00:00:00Z' }, created_at: '2026-01-01T00:00:00Z' },
  { store: 'keluarga', key: 'E', payload: {}, updated_at: '2026-05-05T00:00:00Z' },
  { store: 'keluarga', key: 'F', payload: {} },
  { store: 'keluarga', key: 'G', payload: { created_at: '2027-01-01T00:00:00Z' }, updated_at: '2027-01-01T00:00:00Z' }
].map((row) => ({ ...row, created_at: row.created_at, updated_at: row.updated_at }));

const keys2026 = internals.filterRowsByTahun(rows, 2026).map((r) => r.key).join(',');
check('Tahun 2026: data 2025 dan 2027 tidak diambil, data tanpa tanggal tetap diambil', keys2026 === 'A,C,E,F', keys2026);

const manual = cloud.setTahunPendataan('2025');
check('Setahun manual (2025) tersimpan dan aktif', manual.mode === 'manual' && manual.year === 2025 && localStorage.getItem('ehdw_tahun_pendataan') === '2025', manual);

const keys2025 = internals.filterRowsByTahun(rows, 2025).map((r) => r.key).join(',');
check('Tahun 2025: hanya data 2025 yang diambil', keys2025 === 'B,D,F', keys2025);

const auto = cloud.setTahunPendataan('auto');
check('Kembali ke Otomatis memakai tahun berjalan', auto.mode === 'auto' && auto.year === thisYear, auto);

const invalid = cloud.setTahunPendataan('bukan-tahun');
check('Nilai tidak valid jatuh ke Otomatis', invalid.mode === 'auto' && invalid.year === thisYear, invalid);

const cfg = { provider: 'supabase', supabase_url: 'https://contoh.supabase.co', supabase_anon_key: 'kunci', needs_reset: false };
function prepareWithCursor(cursor) {
  ctx.EHDWDB = {
    get: (store, key) => Promise.resolve(key === 'cursor' && cursor ? { value: cursor } : { value: undefined })
  };
  return internals.prepareState(cfg);
}

const endpoint = internals.connectionId(cfg);
const diffYear = await prepareWithCursor({ endpoint, since: '2026-12-01T00:00:00.000Z', year: 2025 });
check('Kursor tahun lain memicu tarik ulang (since null) tanpa full push', diffYear.since === null && diffYear.fullPush === false && diffYear.yearChanged === true, diffYear);

const sameYear = await prepareWithCursor({ endpoint, since: '2026-12-01T00:00:00.000Z', year: thisYear });
check('Kursor tahun sama memakai tarik bertahap (since dipertahankan)', sameYear.since === '2026-12-01T00:00:00.000Z' && sameYear.yearChanged === false, sameYear);

const noCursor = await prepareWithCursor(null);
check('Sinkron pertama tetap full push + tarik semua', noCursor.fullPush === true && noCursor.since === null && noCursor.reset === true, noCursor);

console.log(`\nRingkasan: ${failed === 0 ? 'semua lulus' : failed + ' gagal'}`);
process.exit(failed ? 1 : 0);
