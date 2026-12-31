// Uji integrasi terhadap project Supabase ASLI (bukan tiruan).
//
// Pemakaian (PowerShell):
//   $env:SUPABASE_URL = "https://xxxx.supabase.co"
//   $env:SUPABASE_KEY = "sb_publishable_..."   (atau anon key JWT lama)
//   node tests/cloud/supabase-live.mjs
//
// Skrip membuat baris uji berawalan TEST-LIVE di store `remaja`, menguji
// push multi-baris, konflik LWW, update, tombstone, pull inkremental, view,
// lalu menandai semua baris ujinya terhapus (tombstone) di akhir.
// Tidak memerlukan service_role key.
const BASE = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = String(process.env.SUPABASE_KEY || '');
if (!BASE || !KEY) {
  console.error('Set SUPABASE_URL dan SUPABASE_KEY terlebih dahulu.');
  process.exit(2);
}
const RPC = BASE + '/rest/v1/rpc/';
const headers = { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY };
let failed = 0;
function check(name, condition, detail) {
  const ok = !!condition;
  if (!ok) failed++;
  console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${name}${ok ? '' : '\n        -> ' + JSON.stringify(detail).slice(0, 600)}`);
}
async function rpc(fn, body) {
  const res = await fetch(RPC + fn, { method: 'POST', headers, body: JSON.stringify(body || {}) });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (error) { data = text; }
  return { status: res.status, data };
}
function row(key, updatedAt, name, byId, byName, deleted) {
  return {
    store: 'remaja',
    key,
    deleted: !!deleted,
    payload: deleted ? {} : { nik: key, nama: name, dusun: 'UJI', rt: '001' },
    updated_at: updatedAt,
    created_at: updatedAt,
    created_by_id: 'KDR-01',
    created_by_name: 'KADER SATU',
    updated_by_id: byId,
    updated_by_name: byName,
    kode_desa: 'UJI-LIVE'
  };
}

const stamp = Date.now();
const KEY_A = `TEST-LIVE-${stamp}-A`;
const KEY_B = `TEST-LIVE-${stamp}-B`;
const KEY_C = `TEST-LIVE-${stamp}-C`;
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();

try {
  /* 1. ping */
  const ping = await rpc('sync_ping', {});
  check('sync_ping mengembalikan ok:true', ping.status === 200 && ping.data && ping.data.ok === true, ping);

  /* 2. push 3 baris dalam SATU panggilan */
  const push1 = await rpc('sync_push', {
    p_kader_id: 'KDR-01', p_kader_name: 'KADER SATU',
    p_rows: [
      row(KEY_A, iso(now - 3000), 'UJI A', 'KDR-01', 'KADER SATU', false),
      row(KEY_B, iso(now - 3000), 'UJI B', 'KDR-01', 'KADER SATU', false),
      row(KEY_C, iso(now - 3000), 'UJI C', 'KDR-01', 'KADER SATU', false)
    ]
  });
  const actions1 = (push1.data && push1.data.results || []).map((r) => r.action);
  check('sync_push banyak baris: ketiganya insert (bukan skipped)', push1.status === 200 && actions1.length === 3 && actions1.every((a) => a === 'insert'), push1.data);

  /* 3. pull penuh */
  const pull1 = await rpc('sync_pull', { p_since: null });
  const found1 = (pull1.data.rows || []).filter((r) => [KEY_A, KEY_B, KEY_C].includes(r.key));
  check('sync_pull (p_since null) memuat ketiga baris', found1.length === 3 && found1.every((r) => r.deleted === false && r.payload && r.payload.nama), found1);
  const cursor1 = pull1.data.server_time;

  /* 4. konflik: lokal basi ditolak, versi server dikembalikan */
  const stale = await rpc('sync_push', {
    p_kader_id: 'KDR-02', p_kader_name: 'KADER DUA',
    p_rows: [row(KEY_A, iso(now - 60000), 'VERSI LAMA', 'KDR-02', 'KADER DUA', false)]
  });
  const staleItem = stale.data && stale.data.results && stale.data.results[0];
  check('Push dengan updated_at lebih lama -> skipped + baris server dikembalikan',
    stale.status === 200 && staleItem && staleItem.action === 'skipped' && staleItem.row && staleItem.row.payload && staleItem.row.payload.nama === 'UJI A' && staleItem.row.updated_by_name === 'KADER SATU',
    stale.data);

  /* 5. kader lain mengubah: updated_at lebih baru -> update + updated_by berganti */
  const newer = await rpc('sync_push', {
    p_kader_id: 'KDR-02', p_kader_name: 'KADER DUA',
    p_rows: [row(KEY_A, iso(now + 1000), 'DIUBAH KADER DUA', 'KDR-02', 'KADER DUA', false)]
  });
  const newerItem = newer.data && newer.data.results && newer.data.results[0];
  check('Push dengan updated_at lebih baru -> update', newer.status === 200 && newerItem && newerItem.action === 'update', newer.data);

  /* 6. pull inkremental sejak kursor sebelumnya */
  const pull2 = await rpc('sync_pull', { p_since: cursor1 });
  const updatedA = (pull2.data.rows || []).find((r) => r.key === KEY_A);
  check('sync_pull inkremental memuat baris yang baru diubah', updatedA && updatedA.payload.nama === 'DIUBAH KADER DUA' && updatedA.updated_by_name === 'KADER DUA' && updatedA.updated_by_id === 'KDR-02', { cursor1, newCursor: pull2.data.server_time, updatedA });
  const cursor2 = pull2.data.server_time;
  // Kursor sengaja diberi jeda aman 30 detik, jadi baris yang baru diubah dalam
  // 30 detik terakhir boleh terulang; yang penting tidak ada versi yang berubah.
  const pullRepeat = await rpc('sync_pull', { p_since: cursor2 });
  const repeatA = (pullRepeat.data.rows || []).filter((r) => r.key === KEY_A);
  check('sync_pull berulang dengan kursor baru tidak menghasilkan versi lebih baru',
    pullRepeat.status === 200 && repeatA.every((r) => r.payload.nama === 'DIUBAH KADER DUA' && r.updated_by_name === 'KADER DUA'),
    { cursor2, newCursor: pullRepeat.data.server_time, repeatA });

  /* 7. tombstone: hapus KEY_B */
  const del = await rpc('sync_push', {
    p_kader_id: 'KDR-03', p_kader_name: 'KADER TIGA',
    p_rows: [row(KEY_B, iso(now + 2000), '', 'KDR-03', 'KADER TIGA', true)]
  });
  const delItem = del.data && del.data.results && del.data.results[0];
  check('Tombstone (deleted=true) diterima sebagai delete', del.status === 200 && delItem && delItem.action === 'delete', del.data);
  const pull3 = await rpc('sync_pull', { p_since: null });
  const rowB = (pull3.data.rows || []).find((r) => r.key === KEY_B);
  check('Baris terhapus tetap ada dengan deleted=true dan payload lama dipertahankan',
    rowB && rowB.deleted === true && rowB.payload && rowB.payload.nama === 'UJI B' && rowB.updated_by_name === 'KADER TIGA', rowB);

  /* 8. view & keamanan tabel mentah */
  const vRes = await fetch(BASE + '/rest/v1/v_sasaran?select=kategori,nik,nama,deleted,updated_by_name&nik=eq.' + encodeURIComponent(KEY_A), { headers });
  const vData = await vRes.json().catch(() => null);
  check('View v_sasaran dapat dibaca anon dan memuat data terbaru',
    vRes.status === 200 && Array.isArray(vData) && vData.some((r) => r.nama === 'DIUBAH KADER DUA' && r.updated_by_name === 'KADER DUA' && r.deleted === false), { status: vRes.status, vData });
  const rawRes = await fetch(BASE + '/rest/v1/remaja?select=key&limit=1', { headers });
  check('Tabel mentah remaja tidak dapat dibaca langsung dengan anon key', rawRes.status === 401 || rawRes.status === 403 || rawRes.status === 404, { status: rawRes.status, body: await rawRes.text() });

  /* 9. bersih-bersih: tandai semua baris uji sebagai terhapus */
  const cleanup = await rpc('sync_push', {
    p_kader_id: 'KDR-01', p_kader_name: 'KADER SATU',
    p_rows: [
      row(KEY_A, iso(now + 5000), '', 'KDR-01', 'KADER SATU', true),
      row(KEY_C, iso(now + 5000), '', 'KDR-01', 'KADER SATU', true)
    ]
  });
  const cleanActions = (cleanup.data && cleanup.data.results || []).map((r) => r.action);
  check('Baris uji A dan C ditandai terhapus pada akhir pengujian', cleanup.status === 200 && cleanActions.length === 2 && cleanActions.every((a) => a === 'delete'), cleanup.data);
} catch (error) {
  failed++;
  console.error('ERROR PENGUJIAN:', error && error.stack || error);
}

console.log(`\nRingkasan Supabase asli: ${failed ? 'ADA ' + failed + ' GAGAL' : 'semua lulus'}.`);
if (failed) {
  console.log('Bila kegagalan terkait push banyak baris/skipsi, jalankan ulang berkas supabase/schema.sql di SQL Editor Supabase lalu coba lagi.');
}
process.exit(failed ? 1 : 0);
