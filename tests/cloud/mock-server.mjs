// Server tiruan untuk pengujian otomatis sinkronisasi cloud.
// - Menyajikan berkas aplikasi dari app/src/main/assets di /app/
// - Meniru RPC Supabase (/rest/v1/rpc/...), Apps Script (/gas), dan REST kustom (/custom/...)
// - /__mock/proxy dipakai jembatan Android tiruan di browser (tanpa CORS)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ASSETS = path.join(ROOT, 'app', 'src', 'main', 'assets');
export const ANON_KEY = 'anon-test-key';
const STORES = ['keluarga', 'anak', 'remaja', 'catin', 'ibu', 'pemantauan', 'status_sasaran'];
const KEY_FIELDS = { keluarga: 'nik_kk', anak: 'nik', remaja: 'nik', catin: 'nik', ibu: 'nik', pemantauan: 'sync_key', status_sasaran: 'id' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json' };

function emptyStores() {
  const stores = {};
  for (const store of STORES) stores[store] = new Map();
  return stores;
}

export function createMockCloud() {
  const supa = { rows: emptyStores(), audit: [] };
  const gas = { rows: emptyStores() };
  const rest = { rows: emptyStores() };
  const calls = [];
  let clock = 0;
  let serverTime = new Date().toISOString();

  function tick() {
    clock = Math.max(Date.now(), clock + 1, Date.parse(serverTime) + 1 || 0);
    serverTime = new Date(clock).toISOString();
    return serverTime;
  }

  function serialise(store, row) {
    return {
      store,
      key: row.key,
      payload: row.payload,
      deleted: row.deleted,
      updated_at: row.updated_at,
      created_by_id: row.created_by_id || '',
      created_by_name: row.created_by_name || '',
      updated_by_id: row.updated_by_id || '',
      updated_by_name: row.updated_by_name || '',
      created_at: row.created_at || row.updated_at
    };
  }

  function pushRows(rowsMap, audit, rows, kaderId, kaderName) {
    const results = [];
    for (const incoming of rows || []) {
      const store = incoming.store;
      if (!rowsMap[store]) throw new Error('store tidak dikenal: ' + store);
      const key = String(incoming.key || '');
      if (!key) throw new Error('key wajib diisi');
      const updatedAt = incoming.updated_at || tick();
      const deleted = incoming.deleted === true;
      const payload = incoming.payload && typeof incoming.payload === 'object' ? incoming.payload : {};
      const existing = rowsMap[store].get(key);
      let action;
      if (!existing) {
        rowsMap[store].set(key, {
          key,
          payload: deleted ? {} : payload,
          deleted,
          updated_at: updatedAt,
          server_updated_at: tick(),
          created_by_id: incoming.created_by_id || kaderId || '',
          created_by_name: incoming.created_by_name || kaderName || '',
          updated_by_id: kaderId || incoming.updated_by_id || '',
          updated_by_name: kaderName || incoming.updated_by_name || '',
          created_at: incoming.created_at || updatedAt
        });
        action = deleted ? 'delete' : 'insert';
        results.push({ store, key, action });
      } else if (Date.parse(updatedAt) > Date.parse(existing.updated_at)) {
        const nextPayload = deleted && Object.keys(payload).length === 0 ? existing.payload : payload;
        rowsMap[store].set(key, Object.assign({}, existing, {
          payload: nextPayload,
          deleted,
          updated_at: updatedAt,
          server_updated_at: tick(),
          created_by_id: existing.created_by_id || incoming.created_by_id || kaderId || '',
          created_by_name: existing.created_by_name || incoming.created_by_name || kaderName || '',
          updated_by_id: kaderId || incoming.updated_by_id || '',
          updated_by_name: kaderName || incoming.updated_by_name || ''
        }));
        action = deleted ? 'delete' : 'update';
        results.push({ store, key, action });
      } else {
        results.push({ store, key, action: 'skipped', row: serialise(store, existing) });
      }
      if (action && action !== 'skipped') {
        if (audit) audit.push({ store, key, action, kader_id: kaderId || '', kader_name: kaderName || '', record_updated_at: updatedAt });
      }
    }
    return results;
  }

  function pullRows(rowsMap, since) {
    const sinceMs = since ? Date.parse(since) : -Infinity;
    const out = [];
    for (const store of STORES) {
      for (const row of rowsMap[store].values()) {
        if (Date.parse(row.server_updated_at) > sinceMs) out.push(serialise(store, row));
      }
    }
    out.sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)));
    return out;
  }

  function json(res, status, body) {
    const text = JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(text) });
    res.end(text);
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }

  function supabaseAuthOk(headers) {
    return headers.apikey === ANON_KEY && headers.authorization === 'Bearer ' + ANON_KEY;
  }

  async function handleApi(route, method, headers, rawBody) {
    const url = new URL(route, 'http://mock.local');
    const pathname = url.pathname;
    const lowerHeaders = {};
    for (const [k, v] of Object.entries(headers || {})) lowerHeaders[String(k).toLowerCase()] = v;
    const body = rawBody ? JSON.parse(rawBody) : {};
    calls.push({ method, path: pathname, headers: lowerHeaders, body });

    if (pathname.startsWith('/rest/v1/rpc/')) {
      if (!supabaseAuthOk(lowerHeaders)) return { status: 401, body: { message: 'Invalid API key' } };
      const fn = pathname.slice('/rest/v1/rpc/'.length);
      if (fn === 'sync_ping') return { status: 200, body: { ok: true, app: 'tugas-kpm', server_time: tick() } };
      if (fn === 'sync_push') {
        try {
          const results = pushRows(supa.rows, supa.audit, body.p_rows, body.p_kader_id, body.p_kader_name);
          return { status: 200, body: { ok: true, server_time: tick(), results } };
        } catch (error) { return { status: 400, body: { message: error.message } }; }
      }
      if (fn === 'sync_pull') {
        return { status: 200, body: { ok: true, server_time: tick(), rows: pullRows(supa.rows, body.p_since || null) } };
      }
      return { status: 404, body: { message: 'Could not find the function public.' + fn + ' in the schema cache' } };
    }

    if (pathname === '/gas') {
      if (!body.auth || body.auth.token !== 'gas-token') return { status: 200, body: { ok: false, error: 'Kode Desa / Token tidak cocok.' } };
      const action = String(body.action || '').toLowerCase();
      if (action === 'ping') return { status: 200, body: { ok: true, message: 'Terhubung ke Google Sheets tiruan.', synced_at: tick() } };
      if (action === 'push') {
        const summary = { inserted: 0, updated: 0, skipped: 0, conflicts: 0 };
        for (const store of STORES) {
          for (const record of (body.data && body.data[store]) || []) {
            const key = String(record[KEY_FIELDS[store]] || '');
            if (!key) continue;
            const existing = gas.rows[store].get(key);
            const incomingTime = Date.parse(record.updated_at || record.created_at || '') || 0;
            if (!existing) {
              gas.rows[store].set(key, Object.assign({}, record, { server_updated_at: tick() }));
              summary.inserted++;
            } else {
              const oldTime = Date.parse(existing.updated_at || existing.created_at || '') || 0;
              const keepFirstConflict = body.auth.conflict_policy === 'keep_first' && existing.created_by_id && record.created_by_id && existing.created_by_id !== record.created_by_id && incomingTime > oldTime;
              if (keepFirstConflict) summary.conflicts++;
              else if (incomingTime <= oldTime) summary.skipped++;
              else {
                gas.rows[store].set(key, Object.assign({}, existing, record, { server_updated_at: tick() }));
                summary.updated++;
              }
            }
          }
        }
        return { status: 200, body: { ok: true, summary, synced_at: tick() } };
      }
      if (action === 'pull') {
        const data = {};
        for (const store of STORES) data[store] = Array.from(gas.rows[store].values()).map((row) => { const copy = Object.assign({}, row); delete copy.server_updated_at; return copy; });
        return { status: 200, body: { ok: true, data, synced_at: tick() } };
      }
      return { status: 200, body: { ok: false, error: 'Aksi tidak dikenali: ' + action } };
    }

    if (pathname.startsWith('/custom/')) {
      if (lowerHeaders.authorization !== 'Bearer rest-token') return { status: 401, body: { ok: false, error: 'Token REST salah.' } };
      if (pathname === '/custom/sync/ping') return { status: 200, body: { ok: true, message: 'Terhubung ke REST kustom tiruan.', server_time: tick() } };
      if (pathname === '/custom/sync/push') {
        const results = pushRows(rest.rows, null, body.rows, body.kader_id, body.kader_name);
        return { status: 200, body: { ok: true, server_time: tick(), results } };
      }
      if (pathname === '/custom/sync/pull') return { status: 200, body: { ok: true, server_time: tick(), rows: pullRows(rest.rows, body.since || null) } };
      return { status: 404, body: { ok: false, error: 'Endpoint tidak ada.' } };
    }

    return { status: 404, body: { ok: false, error: 'Tidak ditemukan: ' + pathname } };
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://mock.local');
      if (req.method === 'GET' && url.pathname.startsWith('/app/')) {
        let rel = decodeURIComponent(url.pathname.slice('/app/'.length));
        if (rel === '' || rel.endsWith('/')) rel += 'index.html';
        const file = path.resolve(ASSETS, rel);
        if (!file.startsWith(ASSETS)) { res.writeHead(403); res.end('Forbidden'); return; }
        try {
          const info = await stat(file);
          if (!info.isFile()) throw new Error('not file');
          const data = await readFile(file);
          res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
          res.end(data);
        } catch (error) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found: ' + rel);
        }
        return;
      }
      if (req.method === 'GET' && url.pathname === '/__mock/state') {
        const snapshot = { audit: supa.audit, calls, supabase: {}, gas: {}, rest: {} };
        for (const store of STORES) {
          snapshot.supabase[store] = Object.fromEntries(supa.rows[store]);
          snapshot.gas[store] = Object.fromEntries(gas.rows[store]);
          snapshot.rest[store] = Object.fromEntries(rest.rows[store]);
        }
        json(res, 200, snapshot);
        return;
      }
      if (req.method === 'POST' && url.pathname === '/__mock/reset') {
        supa.rows = emptyStores(); supa.audit = []; gas.rows = emptyStores(); rest.rows = emptyStores(); calls.length = 0; clock = 0; serverTime = new Date().toISOString();
        json(res, 200, { ok: true });
        return;
      }
      if (req.method === 'POST' && url.pathname === '/__mock/proxy') {
        const raw = await readBody(req);
        const payload = JSON.parse(raw || '{}');
        const result = await handleApi(payload.route, payload.method || 'POST', payload.headers || {}, payload.body || '');
        json(res, 200, { status: result.status, body: JSON.stringify(result.body), error: '' });
        return;
      }
      if (req.method === 'POST' && (url.pathname.startsWith('/rest/v1/rpc/') || url.pathname === '/gas' || url.pathname.startsWith('/custom/'))) {
        const raw = await readBody(req);
        const result = await handleApi(url.pathname, req.method, req.headers, raw);
        json(res, result.status, result.body);
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Tidak ditemukan');
    } catch (error) {
      json(res, 500, { ok: false, error: error.message });
    }
  });

  return { server, state: { supa, gas, rest, calls } };
}
