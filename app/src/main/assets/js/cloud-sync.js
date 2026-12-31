/*
 * Modul sinkronisasi cloud TUGAS KPM (satu modul untuk semua halaman).
 *
 * Prinsip:
 *  - Offline-first: IndexedDB tetap sumber kerja kader. Setiap perubahan lokal
 *    dicatat ke store `outbox` oleh db.js dan dikirim di latar belakang.
 *  - Satu provider aktif pada satu waktu: Supabase (utama), Google Sheets
 *    (Apps Script, kompatibel dengan versi sebelumnya), atau REST kustom
 *    (eksperimental; kontrak di docs/sinkronisasi-cloud.md).
 *  - Konflik antar kader diselesaikan dengan updated_at terbaru (last-write-wins).
 *  - Penghapusan memakai tombstone (deleted / status_data "hapus").
 *
 * Modul ini dimuat SEBELUM app.js. Saat dipanggil setelah app.js selesai,
 * window.EHDWAppsScriptCode sudah tersedia untuk provider Google Sheets.
 */
(function (global) {
  "use strict";

  var CONFIG_KEY = "ehdw_cloud_config";
  var YEAR_KEY = "ehdw_tahun_pendataan";
  var TARGET_STORES = ["keluarga", "anak", "remaja", "catin", "ibu"];
  var SYNC_STORES = TARGET_STORES.concat(["pemantauan", "status_sasaran"]);
  var STORE_KEYS = {
    keluarga: "nik_kk",
    anak: "nik",
    remaja: "nik",
    catin: "nik",
    ibu: "nik",
    pemantauan: "sync_key",
    status_sasaran: "id"
  };
  var PROVIDER_LABELS = {
    supabase: "Supabase",
    gas: "Google Sheets",
    rest: "REST Kustom"
  };
  var PROVIDERS = ["supabase", "gas", "rest"];
  var PUSH_BATCH_SIZE = 200;
  var DEFAULT_CONFIG = {
    provider: "supabase",
    supabase_url: "",
    supabase_anon_key: "",
    url: "",
    token: "",
    pin: "",
    rest_url: "",
    rest_token: "",
    rest_auth_mode: "bearer",
    kode_desa: "",
    conflict_policy: "latest_wins",
    auto_sync: true,
    last_sync_at: "",
    last_sync_message: "",
    last_sync_status: "",
    needs_reset: false
  };

  var pendingRequests = {};
  var requestSeq = 0;
  var activeSync = null;
  var syncing = false;
  var failureCount = 0;
  var lastKnownPending = 0;
  var autoTimer = null;
  var schedulerStarted = false;
  var pendingRefresh = null;

  /* ---------------------------------------------------------------- utilitas */

  function trim(value) { return String(value === undefined || value === null ? "" : value).trim(); }
  function trimSlash(value) { return trim(value).replace(/\/+$/, ""); }
  function nowIso() { return new Date().toISOString(); }
  function isSyncStore(store) { return SYNC_STORES.indexOf(store) >= 0; }
  function isSyncDataStore(store) { return SYNC_STORES.indexOf(store) >= 0; }
  function keyFieldFor(store) { return store === "pemantauan" ? "sync_key" : STORE_KEYS[store]; }
  function providerOf(config) {
    var p = String(config && config.provider || "supabase").toLowerCase();
    return PROVIDERS.indexOf(p) >= 0 ? p : "supabase";
  }

  /* ------------------------------------------------------ tahun pendataan */

  function currentRealYear() { return new Date().getFullYear(); }

  function normalizeTahunValue(value) {
    var text = trim(value).toLowerCase();
    if (!text || text === "auto" || text === "otomatis") return "auto";
    if (/^\d{4}$/.test(text)) {
      var n = Number(text);
      if (n >= 2000 && n <= 2100) return String(n);
    }
    return "auto";
  }

  // Tahun pendataan aktif. Bawaan "auto": selalu mengikuti tahun nyata berjalan
  // (berganti otomatis saat tahun baru). Pengguna dapat mengunci ke tahun lain.
  function getTahunPendataan() {
    var stored = "auto";
    try { stored = normalizeTahunValue(global.localStorage.getItem(YEAR_KEY)); } catch (error) { stored = "auto"; }
    var realYear = currentRealYear();
    var manual = stored !== "auto";
    return {
      mode: manual ? "manual" : "auto",
      stored: stored,
      year: manual ? Number(stored) : realYear,
      realYear: realYear
    };
  }

  function setTahunPendataan(value) {
    var stored = normalizeTahunValue(value);
    try { global.localStorage.setItem(YEAR_KEY, stored); } catch (error) { /* penyimpanan dibatasi */ }
    var info = getTahunPendataan();
    // Tahun berubah: sinkron berikutnya menarik ulang data tahun aktif. Bila
    // sinkron otomatis aktif, jalankan otomatis agar data baru segera masuk.
    if (isConfigured() && getConfig().auto_sync) scheduleAutoSync(800);
    return info;
  }

  function yearFromValue(value) {
    if (value === undefined || value === null || value === "") return null;
    var text = String(value).trim();
    var match = /^(\d{4})/.exec(text);
    if (match) {
      var y = Number(match[1]);
      if (y >= 2000 && y <= 2100) return y;
    }
    var parsed = new Date(text);
    return isNaN(parsed.getTime()) ? null : parsed.getFullYear();
  }

  // Tahun pendataan sebuah baris cloud diambil dari waktu data dibuat
  // (created_at), bukan waktu terakhir diubah. Baris lama tanpa tanggal
  // dikembalikan null dan tidak disaring (agar tidak hilang tanpa alasan).
  function rowDataYear(row) {
    if (!row || typeof row !== "object") return null;
    var payload = row.payload && typeof row.payload === "object" ? row.payload : {};
    var candidates = [payload.created_at, row.created_at, payload.updated_at, row.updated_at];
    for (var i = 0; i < candidates.length; i++) {
      var year = yearFromValue(candidates[i]);
      if (year) return year;
    }
    return null;
  }

  function filterRowsByTahun(rows, year) {
    if (!Array.isArray(rows)) return [];
    var target = year === undefined || year === null ? getTahunPendataan().year : Number(year);
    return rows.filter(function (row) {
      var y = rowDataYear(row);
      return y === null || y === target;
    });
  }

  function monitoringSyncKey(row) {
    var month = row.bulan_pemantauan || String(row.tgl_pemantauan || "").slice(0, 7) || String(row.periode || "");
    return [row.kategori || "", row.nik_sasaran || "", row.indikator_id || "", month].join("|");
  }

  function keyOfRow(store, row) {
    if (!row) return "";
    if (store === "pemantauan") return monitoringSyncKey(row);
    if (store === "status_sasaran") return row.id !== undefined && row.id !== null ? String(row.id) : "";
    var field = STORE_KEYS[store];
    return row[field] !== undefined && row[field] !== null ? String(row[field]) : "";
  }

  function localKeyValue(store, row) {
    if (!row) return "";
    if (store === "pemantauan") return row.id;
    return row[STORE_KEYS[store]];
  }

  function safeParse(text) {
    try { return JSON.parse(text); } catch (error) { return null; }
  }

  function pad(num) { return String(num).padStart(2, "0"); }
  function formatSyncTime(value) {
    if (!value) return "";
    var d = new Date(value);
    if (isNaN(d.getTime())) return "";
    return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function descriptiveError(error) {
    return error && error.message ? error.message : String(error || "Terjadi kesalahan.");
  }

  /* ------------------------------------------------------------------ config */

  function getConfig() {
    var parsed = null;
    try {
      var raw = global.localStorage.getItem(CONFIG_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch (error) { parsed = null; }
    parsed = parsed && typeof parsed === "object" ? parsed : {};
    var config = Object.assign({}, DEFAULT_CONFIG, parsed);
    // Kompatibilitas dengan konfigurasi lama: bila provider belum pernah
    // disimpan dan URL Apps Script sudah terisi, anggap provider Google Sheets.
    if (!parsed.provider) config.provider = trim(parsed.url) ? "gas" : "supabase";
    config.provider = providerOf(config);
    if (parsed.conflict_policy === undefined) config.conflict_policy = "latest_wins";
    if (parsed.auto_sync === undefined) config.auto_sync = true;
    config.supabase_url = trimSlash(config.supabase_url);
    config.supabase_anon_key = trim(config.supabase_anon_key);
    config.url = trim(config.url);
    config.token = trim(config.token);
    config.pin = trim(config.pin);
    config.rest_url = trimSlash(config.rest_url);
    config.rest_token = trim(config.rest_token);
    config.rest_auth_mode = ["bearer", "apikey", "none"].indexOf(config.rest_auth_mode) >= 0 ? config.rest_auth_mode : "bearer";
    config.kode_desa = trim(config.kode_desa);
    config.auto_sync = config.auto_sync !== false;
    return config;
  }

  function isConfigured(config) {
    config = config || getConfig();
    var provider = providerOf(config);
    if (provider === "supabase") return !!config.supabase_url && !!config.supabase_anon_key;
    if (provider === "gas") return !!config.url && !!config.token;
    if (provider === "rest") return !!config.rest_url;
    return false;
  }

  function connectionId(config) {
    config = config || getConfig();
    var provider = providerOf(config);
    if (provider === "supabase") return "supabase|" + config.supabase_url + "|" + config.supabase_anon_key;
    if (provider === "gas") return "gas|" + config.url + "|" + config.token;
    return "rest|" + config.rest_url + "|" + config.rest_auth_mode + "|" + config.rest_token;
  }

  function validateConfig(config) {
    var provider = providerOf(config);
    if (provider === "supabase") {
      if (!config.supabase_url) throw new Error("Isi URL project Supabase terlebih dahulu.");
      if (!/^https:\/\//i.test(config.supabase_url)) throw new Error("URL project Supabase harus diawali https://");
      if (!config.supabase_anon_key) throw new Error("Isi anon public key Supabase terlebih dahulu.");
      return;
    }
    if (provider === "gas") {
      if (!config.url) throw new Error("Isi URL Web App Google Apps Script terlebih dahulu.");
      if (!/^https:\/\//i.test(config.url)) throw new Error("URL Web App harus diawali https://");
      if (!config.token) throw new Error("Isi Kode Desa / Token keamanan terlebih dahulu.");
      return;
    }
    if (!config.rest_url) throw new Error("Isi URL server REST kustom terlebih dahulu.");
    if (!/^https:\/\//i.test(config.rest_url)) throw new Error("URL server REST kustom harus diawali https://");
    if (config.rest_auth_mode !== "none" && !config.rest_token) throw new Error("Isi token REST atau pilih mode autentikasi Tanpa token.");
  }

  function emitStatus() {
    try {
      if (typeof global.dispatchEvent === "function" && typeof global.CustomEvent === "function") {
        global.dispatchEvent(new global.CustomEvent("ehdw-cloud-status", {
          detail: {
            syncing: syncing,
            pending: lastKnownPending,
            last_status: getConfig().last_sync_status || "",
            failure_count: failureCount
          }
        }));
      }
    } catch (error) { /* lingkungan tanpa CustomEvent, abaikan */ }
  }

  function saveConfig(patch) {
    var current = getConfig();
    var next = Object.assign({}, current, patch || {});
    next.provider = providerOf(next);
    next.supabase_url = trimSlash(next.supabase_url);
    next.supabase_anon_key = trim(next.supabase_anon_key);
    next.url = trim(next.url);
    next.token = trim(next.token);
    next.pin = trim(next.pin);
    next.rest_url = trimSlash(next.rest_url);
    next.rest_token = trim(next.rest_token);
    next.rest_auth_mode = ["bearer", "apikey", "none"].indexOf(next.rest_auth_mode) >= 0 ? next.rest_auth_mode : "bearer";
    next.kode_desa = trim(next.kode_desa);
    next.auto_sync = next.auto_sync !== false;
    next.needs_reset = next.needs_reset === true;

    var changed = connectionId(next) !== connectionId(current);
    if (changed) {
      next.needs_reset = true;
      next.last_sync_at = "";
      next.last_sync_message = isConfigured(next)
        ? "Koneksi cloud berubah. Data lokal akan dikirim ulang ke penyedia baru."
        : "";
      next.last_sync_status = isConfigured(next) ? "warn" : "";
    }
    try {
      global.localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
    } catch (error) { /* penyimpanan dibatasi; konfigurasi tetap dipakai di memori pemanggil */ }

    if (changed || (!current.auto_sync && next.auto_sync)) {
      if (isConfigured(next) && next.auto_sync) scheduleAutoSync(800);
    }
    if (changed) emitStatus();
    return { config: next, urlChanged: changed };
  }

  /* ------------------------------------------------------------------- meta */

  function metaGet(key) {
    return global.EHDWDB.get("sync_meta", key).then(function (row) {
      return row ? row.value : undefined;
    });
  }

  function metaSet(key, value) {
    return global.EHDWDB.put("sync_meta", { key: key, value: value }, { preserveTimestamps: true });
  }

  /* ---------------------------------------------------------------- transport */

  global.__onAndroidHttpResponse = function (requestId, response) {
    var entry = pendingRequests[requestId];
    if (!entry) return;
    delete pendingRequests[requestId];
    if (response && response.error) {
      entry.reject(new Error(response.error));
      return;
    }
    entry.resolve({
      status: Number(response && response.status || 0),
      body: String(response && response.body || "")
    });
  };

  function httpRequest(method, url, bodyText, headers) {
    var body = bodyText === undefined || bodyText === null ? "" : String(bodyText);
    headers = headers || {};
    if (global.AndroidBridge && typeof global.AndroidBridge.httpRequest === "function") {
      return new Promise(function (resolve, reject) {
        requestSeq++;
        var requestId = "req_" + Date.now() + "_" + requestSeq;
        var settled = false;
        var timer = global.setTimeout(function () {
          if (pendingRequests[requestId]) {
            delete pendingRequests[requestId];
            reject(new Error("Waktu koneksi ke cloud habis. Periksa jaringan internet."));
          }
        }, 65000);
        function finish(fn, value) {
          if (settled) return;
          settled = true;
          global.clearTimeout(timer);
          fn(value);
        }
        pendingRequests[requestId] = {
          resolve: function (res) { finish(resolve, res); },
          reject: function (err) { finish(reject, err); }
        };
        try {
          global.AndroidBridge.httpRequest(requestId, String(method || "POST").toUpperCase(), url, body, JSON.stringify(headers));
        } catch (error) {
          delete pendingRequests[requestId];
          finish(reject, error);
        }
      });
    }
    if (typeof global.fetch !== "function") {
      return Promise.reject(new Error("Transport HTTP tidak tersedia di perangkat ini."));
    }
    return global.fetch(url, {
      method: String(method || "POST").toUpperCase(),
      headers: headers,
      body: body || undefined
    }).then(function (response) {
      return response.text().then(function (text) {
        return { status: response.status, body: text };
      });
    });
  }

  function parseJsonResponse(res, context) {
    var text = String(res && res.body || "");
    var data = text ? safeParse(text) : {};
    var status = Number(res && res.status || 0);
    if (status < 200 || status >= 300) {
      var message = (data && (data.message || data.error || data.msg || data.hint)) || "";
      if (/Invalid API key|No API key|apikey/i.test(message)) {
        message = "Anon key Supabase tidak valid. Salin ulang anon public key dari Settings > API.";
      } else if (/Could not find the function|schema cache|does not exist/i.test(message)) {
        message = "Fungsi sinkronisasi belum tersedia di Supabase. Jalankan berkas supabase/schema.sql di SQL Editor, lalu coba lagi.";
      } else if (status === 401 || status === 403) {
        message = "Akses cloud ditolak. Periksa anon key / token dan izin server. " + (message ? "(" + message + ")" : "");
      } else if (!message) {
        message = "Server cloud mengembalikan status " + status + ".";
      }
      throw new Error(message);
    }
    if (data === null || typeof data !== "object") {
      if (context === "gas") {
        throw new Error("Respons server tidak valid. Pastikan Web App Google Apps Script sudah di-deploy dengan akses 'Anyone' (Siapa saja).");
      }
      throw new Error("Respons server cloud tidak valid (bukan JSON).");
    }
    if (data.ok === false) {
      throw new Error(data.error || data.message || "Permintaan cloud gagal.");
    }
    return data;
  }

  function supabaseRpc(config, functionName, args) {
    var url = trimSlash(config.supabase_url) + "/rest/v1/rpc/" + functionName;
    var headers = {
      "apikey": config.supabase_anon_key,
      "Authorization": "Bearer " + config.supabase_anon_key,
      "Content-Type": "application/json",
      "Accept": "application/json",
      "X-Client-Info": "tugas-kpm-android"
    };
    return httpRequest("POST", url, JSON.stringify(args || {}), headers).then(function (res) {
      return parseJsonResponse(res, "supabase");
    });
  }

  function gasPost(config, payload) {
    return httpRequest("POST", config.url, JSON.stringify(payload), {
      "Content-Type": "text/plain;charset=utf-8",
      "Accept": "application/json"
    }).then(function (res) {
      return parseJsonResponse(res, "gas");
    });
  }

  function restHeaders(config) {
    var headers = { "Content-Type": "application/json", "Accept": "application/json" };
    if (config.rest_auth_mode === "bearer" && config.rest_token) headers.Authorization = "Bearer " + config.rest_token;
    if (config.rest_auth_mode === "apikey" && config.rest_token) headers.apikey = config.rest_token;
    return headers;
  }

  function restPost(config, path, payload) {
    var url = trimSlash(config.rest_url) + path;
    return httpRequest("POST", url, JSON.stringify(payload || {}), restHeaders(config)).then(function (res) {
      return parseJsonResponse(res, "rest");
    });
  }

  function buildAuthPayload(profile, config) {
    return {
      token: config.token,
      kader_id: trim(profile && profile.kader_id) || "KDR-01",
      nama_kpm: trim(profile && profile.nama_kpm),
      pin: config.pin || "",
      kampung: trim(profile && profile.kampung),
      kode_desa: config.kode_desa || trim(profile && profile.kampung),
      conflict_policy: config.conflict_policy || "latest_wins"
    };
  }

  /* -------------------------------------------------------------- outbox dll */

  function readOutbox() {
    return global.EHDWDB.all("outbox").then(function (rows) {
      return Array.isArray(rows) ? rows : [];
    });
  }

  // Gabungkan beberapa perubahan untuk record yang sama; yang dipakai adalah
  // penanda paling akhir (seq terbesar).
  function coalesceOutbox(entries) {
    var map = {};
    var order = [];
    (entries || []).slice().sort(function (a, b) { return Number(a.seq) - Number(b.seq); }).forEach(function (entry) {
      if (!entry || !isSyncStore(entry.store) || !entry.key) return;
      var composite = entry.store + "|" + entry.key;
      if (!map[composite]) order.push(composite);
      map[composite] = entry;
    });
    return order.map(function (key) { return map[key]; });
  }

  function pendingCount() {
    return readOutbox().then(function (rows) {
      lastKnownPending = coalesceOutbox(rows).length;
      return lastKnownPending;
    }).catch(function () { return lastKnownPending; });
  }

  function refreshPending() {
    if (pendingRefresh) return pendingRefresh;
    pendingRefresh = pendingCount().then(function (count) {
      pendingRefresh = null;
      emitStatus();
      return count;
    }, function () {
      pendingRefresh = null;
      return lastKnownPending;
    });
    return pendingRefresh;
  }

  function removeOutboxSeqs(seqs) {
    return (seqs || []).reduce(function (chain, seq) {
      return chain.then(function () { return global.EHDWDB.remove("outbox", seq); });
    }, Promise.resolve());
  }

  function resolveProfile(profile) {
    if (profile && (profile.nama_kpm || profile.kader_id)) return Promise.resolve(profile);
    return global.EHDWDB.all("profil").then(function (profiles) {
      return (profiles && profiles[0]) || {};
    });
  }

  function auditDefaults(store, row, key, profile) {
    var copy = Object.assign({}, row || {});
    var kaderId = trim(profile && profile.kader_id) || "KDR-01";
    var kaderName = trim(profile && profile.nama_kpm);
    if (store === "pemantauan") delete copy.id;
    delete copy.sync_key;
    if (!copy.created_by_id) copy.created_by_id = kaderId;
    if (!copy.created_by_name) copy.created_by_name = copy.nama_kpm || kaderName;
    if (!copy.updated_by_id) copy.updated_by_id = kaderId;
    if (!copy.updated_by_name) copy.updated_by_name = kaderName || copy.nama_kpm || "";
    if (!copy.updated_at) copy.updated_at = copy.created_at || nowIso();
    if (!copy.created_at) copy.created_at = copy.updated_at;
    copy.status_data = "aktif";
    if (key) copy[keyFieldFor(store)] = key;
    return copy;
  }

  function putChange(store, key, row, profile) {
    var payload = auditDefaults(store, row, key, profile);
    return {
      store: store,
      key: String(key),
      deleted: false,
      payload: payload,
      updated_at: payload.updated_at,
      created_by_id: payload.created_by_id,
      created_by_name: payload.created_by_name,
      updated_by_id: payload.updated_by_id,
      updated_by_name: payload.updated_by_name,
      created_at: payload.created_at
    };
  }

  function deleteChange(store, key, entry, profile) {
    var stamp = (entry && entry.updated_at) || nowIso();
    var kaderId = trim(profile && profile.kader_id) || "KDR-01";
    var kaderName = trim(profile && profile.nama_kpm);
    return {
      store: store,
      key: String(key),
      deleted: true,
      payload: {},
      updated_at: stamp,
      created_by_id: kaderId,
      created_by_name: kaderName,
      updated_by_id: kaderId,
      updated_by_name: kaderName,
      created_at: stamp
    };
  }

  // Susun daftar perubahan yang akan dikirim. Saat full push, seluruh record
  // lokal ikut dikirim; tombstone dari outbox tetap dipertahankan.
  function buildChanges(profile, fullPush) {
    return readOutbox().then(function (outbox) {
      var entries = coalesceOutbox(outbox);
      var seqs = outbox.map(function (entry) { return entry.seq; }).filter(function (seq) { return seq !== undefined && seq !== null; });
      if (!entries.length && !fullPush) return { changes: [], outboxSeqs: [] };
      return Promise.all(SYNC_STORES.map(function (store) { return global.EHDWDB.all(store); })).then(function (results) {
        var maps = {};
        SYNC_STORES.forEach(function (store, index) {
          var map = {};
          (results[index] || []).forEach(function (row) {
            var key = keyOfRow(store, row);
            if (key) map[key] = row;
          });
          maps[store] = map;
        });

        var changeMap = {};
        var order = [];
        function setChange(change) {
          var composite = change.store + "|" + change.key;
          if (!changeMap[composite]) order.push(composite);
          changeMap[composite] = change;
        }

        entries.forEach(function (entry) {
          var local = maps[entry.store] && maps[entry.store][entry.key];
          if (entry.op === "delete") {
            if (local) setChange(putChange(entry.store, entry.key, local, profile));
            else setChange(deleteChange(entry.store, entry.key, entry, profile));
          } else if (local) {
            setChange(putChange(entry.store, entry.key, local, profile));
          }
          // entri "put" yang record lokalnya sudah tidak ada (mis. dihapus
          // lewat pemulihan cadangan) cukup dibuang setelah push berhasil.
        });

        if (fullPush) {
          SYNC_STORES.forEach(function (store) {
            var map = maps[store];
            Object.keys(map).forEach(function (key) {
              var existing = changeMap[store + "|" + key];
              if (!existing || existing.deleted) setChange(putChange(store, key, map[key], profile));
            });
          });
        }

        return {
          changes: order.map(function (composite) { return changeMap[composite]; }),
          outboxSeqs: seqs
        };
      });
    });
  }

  function toTransportRow(change, profile, config) {
    var kodeDesa = config.kode_desa || trim(profile && profile.kampung) || "";
    return {
      store: change.store,
      key: change.key,
      payload: change.deleted ? {} : change.payload,
      deleted: !!change.deleted,
      updated_at: change.updated_at,
      kode_desa: kodeDesa,
      created_by_id: change.created_by_id || "",
      created_by_name: change.created_by_name || "",
      updated_by_id: change.updated_by_id || "",
      updated_by_name: change.updated_by_name || "",
      created_at: change.created_at || change.updated_at
    };
  }

  function gasPayload(changes) {
    var data = {};
    changes.forEach(function (change) {
      if (!data[change.store]) data[change.store] = [];
      var record;
      if (change.deleted) {
        record = {
          status_data: "hapus",
          updated_at: change.updated_at,
          created_by_id: change.created_by_id,
          created_by_name: change.created_by_name,
          updated_by_id: change.updated_by_id,
          updated_by_name: change.updated_by_name,
          created_at: change.created_at
        };
      } else {
        record = Object.assign({}, change.payload, { status_data: "aktif" });
      }
      record[keyFieldFor(change.store)] = change.key;
      data[change.store].push(record);
    });
    return data;
  }

  /* ----------------------------------------------------- push ke tiap provider */

  function pushChanges(profile, config, changes, fullPush) {
    if (!changes.length) {
      return Promise.resolve({ sent: 0, skipped: 0, skippedRows: [], serverTime: null, raw: null });
    }
    var provider = providerOf(config);
    if (provider === "supabase") {
      var rows = changes.map(function (change) { return toTransportRow(change, profile, config); });
      var skippedRows = [];
      var results = [];
      var serverTime = null;
      var chain = Promise.resolve();
      for (var offset = 0; offset < rows.length; offset += PUSH_BATCH_SIZE) {
        (function (chunk) {
          chain = chain.then(function () {
            return supabaseRpc(config, "sync_push", {
              p_kader_id: trim(profile && profile.kader_id) || "KDR-01",
              p_kader_name: trim(profile && profile.nama_kpm),
              p_rows: chunk
            }).then(function (res) {
              if (res.server_time) serverTime = res.server_time;
              if (Array.isArray(res.results)) {
                res.results.forEach(function (item) {
                  if (!item) return;
                  if (item.action === "skipped" && item.row) skippedRows.push(item.row);
                  else results.push(item);
                });
              }
            });
          });
        }(rows.slice(offset, offset + PUSH_BATCH_SIZE)));
      }
      return chain.then(function () {
        var skipped = results.filter(function (item) { return item && item.action === "skipped"; }).length;
        return { sent: rows.length, skipped: skipped, skippedRows: skippedRows, serverTime: serverTime, raw: { results: results } };
      });
    }

    if (provider === "gas") {
      return gasPost(config, {
        action: "push",
        auth: buildAuthPayload(profile, config),
        data: gasPayload(changes)
      }).then(function (res) {
        var summary = res.summary || {};
        return {
          sent: changes.length,
          skipped: Number(summary.skipped || 0),
          skippedRows: [],
          serverTime: res.synced_at || null,
          raw: res
        };
      });
    }

    var restRows = changes.map(function (change) { return toTransportRow(change, profile, config); });
    var restSkippedRows = [];
    var restResults = [];
    var restServerTime = null;
    var restChain = Promise.resolve();
    for (var restOffset = 0; restOffset < restRows.length; restOffset += PUSH_BATCH_SIZE) {
      (function (chunk) {
        restChain = restChain.then(function () {
          return restPost(config, "/sync/push", {
            kader_id: trim(profile && profile.kader_id) || "KDR-01",
            kader_name: trim(profile && profile.nama_kpm),
            kode_desa: config.kode_desa || trim(profile && profile.kampung) || "",
            rows: chunk
          }).then(function (res) {
            if (res.server_time) restServerTime = res.server_time;
            if (Array.isArray(res.results)) {
              res.results.forEach(function (item) {
                if (!item) return;
                if (item.action === "skipped" && item.row) restSkippedRows.push(item.row);
                else restResults.push(item);
              });
            }
          });
        });
      }(restRows.slice(restOffset, restOffset + PUSH_BATCH_SIZE)));
    }
    return restChain.then(function () {
      var skipped = restResults.filter(function (item) { return item && item.action === "skipped"; }).length;
      return { sent: restRows.length, skipped: skipped, skippedRows: restSkippedRows, serverTime: restServerTime, raw: { results: restResults } };
    });
  }

  /* ------------------------------------------------------ pull dari tiap provider */

  function gasRowsToServerRows(data) {
    var rows = [];
    SYNC_STORES.forEach(function (store) {
      var incoming = data && Array.isArray(data[store]) ? data[store] : [];
      incoming.forEach(function (record) {
        if (!record || typeof record !== "object") return;
        var copy = Object.assign({}, record);
        var key = store === "pemantauan"
          ? (copy.sync_key || monitoringSyncKey(copy))
          : String(copy[STORE_KEYS[store]] !== undefined && copy[STORE_KEYS[store]] !== null ? copy[STORE_KEYS[store]] : "");
        if (!key) return;
        if (store === "pemantauan") delete copy.sync_key;
        rows.push({
          store: store,
          key: key,
          payload: copy,
          deleted: copy.deleted === true || copy.status_data === "hapus",
          updated_at: copy.updated_at || copy.created_at || nowIso(),
          updated_by_id: copy.updated_by_id || "",
          updated_by_name: copy.updated_by_name || "",
          created_by_id: copy.created_by_id || "",
          created_by_name: copy.created_by_name || "",
          created_at: copy.created_at || copy.updated_at || ""
        });
      });
    });
    return rows;
  }

  function pullChanges(profile, config, since) {
    var provider = providerOf(config);
    if (provider === "supabase") {
      return supabaseRpc(config, "sync_pull", { p_since: since || null }).then(function (res) {
        return { rows: Array.isArray(res.rows) ? res.rows : [], serverTime: res.server_time || nowIso(), raw: res };
      });
    }
    if (provider === "gas") {
      return gasPost(config, {
        action: "pull",
        auth: buildAuthPayload(profile, config)
      }).then(function (res) {
        return { rows: gasRowsToServerRows(res.data || {}), serverTime: res.synced_at || nowIso(), raw: res };
      });
    }
    return restPost(config, "/sync/pull", {
      since: since || null,
      kader_id: trim(profile && profile.kader_id) || "KDR-01",
      kader_name: trim(profile && profile.nama_kpm),
      kode_desa: config.kode_desa || trim(profile && profile.kampung) || ""
    }).then(function (res) {
      return { rows: Array.isArray(res.rows) ? res.rows : [], serverTime: res.server_time || nowIso(), raw: res };
    });
  }

  /* --------------------------------------------------- terapkan baris dari server */

  function serverRowTime(row) {
    return Date.parse(row && (row.updated_at || (row.payload && row.payload.updated_at) || row.created_at) || "") || 0;
  }

  function payloadForLocal(store, key, serverRow, localRow) {
    var payload = serverRow.payload && typeof serverRow.payload === "object"
      ? Object.assign({}, serverRow.payload)
      : {};
    if (serverRow.updated_at) payload.updated_at = serverRow.updated_at;
    if (serverRow.created_at && !payload.created_at) payload.created_at = serverRow.created_at;
    ["created_by_id", "created_by_name", "updated_by_id", "updated_by_name"].forEach(function (field) {
      if (!payload[field] && serverRow[field]) payload[field] = serverRow[field];
    });
    if (store === "pemantauan") {
      if (localRow && localRow.id !== undefined && localRow.id !== null) payload.id = localRow.id;
      else delete payload.id;
      delete payload.sync_key;
    } else {
      payload[STORE_KEYS[store]] = key;
    }
    payload.status_data = "aktif";
    return payload;
  }

  function applyServerRows(rows, profile) {
    var summary = { inserted: 0, updated: 0, removed: 0, skipped: 0 };
    if (!Array.isArray(rows) || !rows.length) return Promise.resolve(summary);
    return Promise.all(SYNC_STORES.map(function (store) { return global.EHDWDB.all(store); })).then(function (results) {
      var maps = {};
      SYNC_STORES.forEach(function (store, index) {
        var map = {};
        (results[index] || []).forEach(function (row) {
          var key = keyOfRow(store, row);
          if (key) map[key] = row;
        });
        maps[store] = map;
      });
      return rows.reduce(function (chain, serverRow) {
        return chain.then(function () {
          if (!serverRow || !isSyncStore(serverRow.store)) return;
          var store = serverRow.store;
          var key = String(serverRow.key || keyOfRow(store, serverRow.payload) || "");
          if (!key) return;
          var localRow = maps[store][key] || null;
          var deleted = serverRow.deleted === true || (serverRow.payload && serverRow.payload.status_data === "hapus");
          if (deleted) {
            if (!localRow) { summary.skipped++; return; }
            var localKey = store === "pemantauan" ? localRow.id : STORE_KEYS[store] === "id" ? localRow.id : key;
            return global.EHDWDB.remove(store, localKey, { preserveTimestamps: true }).then(function () {
              delete maps[store][key];
              summary.removed++;
            });
          }
          var incomingTime = serverRowTime(serverRow);
          var localTime = localRow ? (Date.parse(localRow.updated_at || localRow.created_at || "") || 0) : -1;
          if (localRow && incomingTime <= localTime) {
            summary.skipped++;
            return;
          }
          var payload = payloadForLocal(store, key, serverRow, localRow);
          return global.EHDWDB.put(store, payload, { preserveTimestamps: true }).then(function (saved) {
            maps[store][key] = saved;
            if (localRow) summary.updated++;
            else summary.inserted++;
          });
        });
      }, Promise.resolve()).then(function () { return summary; });
    });
  }

  /* ---------------------------------------------------------------- operasi inti */

  function zeroSummary() { return { inserted: 0, updated: 0, removed: 0, skipped: 0 }; }

  function prepareState(config) {
    return Promise.all([metaGet("cursor"), metaGet("full_push")]).then(function (values) {
      var cursor = values[0];
      var fullFlag = values[1] === true;
      var endpoint = connectionId(config);
      var activeYear = getTahunPendataan().year;
      var reset = config.needs_reset === true || !cursor || cursor.endpoint !== endpoint;
      if (reset) {
        if (config.needs_reset === true) saveConfig({ needs_reset: false });
        return { fullPush: true, since: null, endpoint: endpoint, reset: true, year: activeYear };
      }
      // Tahun pendataan berganti (diatur manual atau tahun berjalan berganti):
      // tarik ulang seluruh data tahun aktif, tanpa memaksa kirim ulang semua
      // data lokal. Kursor tetap dicatat per tahun setelah pull selesai.
      var yearChanged = Number(cursor.year) !== activeYear;
      return {
        fullPush: fullFlag,
        since: yearChanged ? null : (cursor.since || null),
        endpoint: endpoint,
        reset: false,
        yearChanged: yearChanged,
        year: activeYear
      };
    });
  }

  function syncWithConfig(profile, config) {
    var state = null;
    return prepareState(config).then(function (prepared) {
      state = prepared;
      return buildChanges(profile, state.fullPush);
    }).then(function (built) {
      return pushChanges(profile, config, built.changes, state.fullPush).then(function (pushResult) {
        // Hapus penanda outbox yang sudah terkirim. Perubahan baru yang masuk
        // selama proses jaringan berlangsung memiliki seq baru dan tetap aman.
        return removeOutboxSeqs(built.outboxSeqs).then(function () {
          return applyServerRows(pushResult.skippedRows || [], profile);
        }).then(function () {
          return pushResult;
        });
      });
    }).then(function (pushResult) {
      if (!state.fullPush) return pushResult;
      return metaSet("full_push", false).then(function () { return pushResult; });
    }).then(function (pushResult) {
      return pullChanges(profile, config, state.since).then(function (pullResult) {
        var activeYear = state.year || getTahunPendataan().year;
        var allRows = pullResult.rows || [];
        // Batasi pengambilan cloud ke Tahun Pendataan aktif; data tahun lain
        // tetap aman di cloud dan tidak diambil ke perangkat ini.
        var rowsForYear = filterRowsByTahun(allRows, activeYear);
        return applyServerRows(rowsForYear, profile).then(function (applied) {
          var serverTime = pullResult.serverTime || nowIso();
          return metaSet("cursor", { endpoint: state.endpoint, since: serverTime, year: activeYear }).then(function () {
            return {
              push: pushResult,
              pull: applied,
              serverTime: serverTime,
              year: activeYear,
              skippedYear: allRows.length - rowsForYear.length
            };
          });
        });
      });
    }).then(function (outcome) {
      var sent = outcome.push.sent || 0;
      var received = (outcome.pull.inserted || 0) + (outcome.pull.updated || 0);
      var removed = outcome.pull.removed || 0;
      var message;
      if (!sent && !received && !removed) {
        message = "Sinkron selesai: tidak ada perubahan baru.";
      } else {
        var parts = [];
        if (sent) parts.push(sent + " perubahan dikirim");
        if (received) parts.push(received + " data diterima");
        if (removed) parts.push(removed + " data dihapus mengikuti cloud");
        message = "Sinkron selesai: " + parts.join(", ") + ".";
      }
      saveConfig({
        last_sync_at: nowIso(),
        last_sync_message: message,
        last_sync_status: "good"
      });
      failureCount = 0;
      return { message: message, push: outcome.push, pull: outcome.pull };
    }).catch(function (error) {
      failureCount++;
      saveConfig({
        last_sync_message: "Gagal sinkron: " + descriptiveError(error),
        last_sync_status: "error"
      });
      throw error;
    });
  }

  function syncNow(profile, options) {
    options = options || {};
    if (activeSync) return activeSync;
    var config = getConfig();
    if (!isConfigured(config)) {
      return Promise.reject(new Error("Koneksi cloud belum diatur. Buka Pengaturan > Koneksi Cloud."));
    }
    try {
      validateConfig(config);
    } catch (error) {
      return Promise.reject(error);
    }
    if (options.auto && !config.auto_sync) {
      return Promise.resolve({ skipped: true, message: "Sinkron otomatis nonaktif." });
    }
    if (options.auto && typeof global.navigator !== "undefined" && global.navigator.onLine === false) {
      emitStatus();
      return Promise.resolve({ offline: true, message: "Tidak ada koneksi internet." });
    }

    syncing = true;
    emitStatus();
    activeSync = resolveProfile(profile).then(function (resolved) {
      return syncWithConfig(resolved || {}, config);
    }).then(function (result) {
      syncing = false;
      activeSync = null;
      return refreshPending().then(function () {
        emitStatus();
        return result;
      });
    }, function (error) {
      syncing = false;
      activeSync = null;
      refreshPending();
      emitStatus();
      if (options.auto) scheduleRetry();
      throw error;
    });
    return activeSync;
  }

  function testConnection(profile) {
    var config = getConfig();
    var promise;
    try {
      validateConfig(config);
    } catch (error) {
      saveConfig({ last_sync_message: error.message, last_sync_status: "error" });
      emitStatus();
      return Promise.reject(error);
    }
    var provider = providerOf(config);
    if (provider === "supabase") {
      promise = supabaseRpc(config, "sync_ping", {}).then(function (res) {
        if (res.ok === false) throw new Error(res.error || "Server Supabase menolak permintaan.");
        return { message: "Terhubung ke Supabase. Fungsi sinkronisasi siap digunakan.", raw: res };
      });
    } else if (provider === "gas") {
      promise = gasPost(config, { action: "ping", auth: buildAuthPayload(profile || {}, config) }).then(function (res) {
        return { message: res.message || "Terhubung ke Google Sheets.", raw: res };
      });
    } else {
      promise = restPost(config, "/sync/ping", {
        kader_id: trim(profile && profile.kader_id) || "KDR-01",
        kader_name: trim(profile && profile.nama_kpm),
        kode_desa: config.kode_desa || trim(profile && profile.kampung) || ""
      }).then(function (res) {
        return { message: res.message || "Terhubung ke server REST kustom.", raw: res };
      });
    }
    return promise.then(function (result) {
      saveConfig({ last_sync_message: result.message, last_sync_status: "good" });
      emitStatus();
      return result;
    }).catch(function (error) {
      saveConfig({ last_sync_message: "Koneksi gagal: " + descriptiveError(error), last_sync_status: "error" });
      emitStatus();
      throw error;
    });
  }

  /* -------------------------------------------------------------- penjadwal */

  function retryDelay() {
    var steps = [5000, 30000, 120000, 300000];
    return steps[Math.min(Math.max(failureCount - 1, 0), steps.length - 1)];
  }

  function clearAutoTimer() {
    if (autoTimer) {
      global.clearTimeout(autoTimer);
      autoTimer = null;
    }
  }

  function scheduleAutoSync(delay) {
    clearAutoTimer();
    autoTimer = global.setTimeout(function () {
      autoTimer = null;
      runAutoSync("timer");
    }, Math.max(0, Number(delay) || 0));
  }

  function scheduleRetry() {
    var config = getConfig();
    if (config.auto_sync && isConfigured(config)) scheduleAutoSync(retryDelay());
  }

  function runAutoSync(reason) {
    var config = getConfig();
    if (!config.auto_sync || !isConfigured(config)) return Promise.resolve(null);
    if (syncing && activeSync) return activeSync.catch(function () { return null; });
    if (typeof global.navigator !== "undefined" && global.navigator.onLine === false) {
      emitStatus();
      return Promise.resolve(null);
    }
    var autoOptions = { auto: true };
    if (reason === "local-change") autoOptions.localChange = true;
    return resolveProfile(null).then(function (profile) {
      if (!profile || !trim(profile.nama_kpm)) return null;
      return syncNow(profile, autoOptions).catch(function (error) {
        if (global.console && global.console.warn) global.console.warn("Sinkron otomatis gagal:", error && error.message);
        return null;
      });
    });
  }

  function notifyLocalChange() {
    refreshPending();
    var config = getConfig();
    if (config.auto_sync && isConfigured(config)) scheduleAutoSync(2000);
  }

  function startScheduler() {
    if (schedulerStarted) return;
    schedulerStarted = true;
    refreshPending();
    if (typeof global.addEventListener === "function") {
      global.addEventListener("online", function () {
        failureCount = 0;
        emitStatus();
        scheduleAutoSync(1000);
      });
      global.addEventListener("offline", function () { emitStatus(); });
      if (global.document && typeof global.document.addEventListener === "function") {
        global.document.addEventListener("visibilitychange", function () {
          if (global.document.visibilityState === "visible") scheduleAutoSync(1500);
        });
      }
    }
    global.setInterval(function () {
      if (global.document && global.document.visibilityState && global.document.visibilityState !== "visible") return;
      runAutoSync("interval");
    }, 60000);
    scheduleAutoSync(1200);
  }

  /* --------------------------------------------------------- status untuk UI */

  function lastSyncText(config) {
    var formatted = formatSyncTime(config.last_sync_at);
    return formatted ? "Sinkron terakhir " + formatted : "Belum pernah sinkron.";
  }

  function getStatus() {
    var config = getConfig();
    var configured = isConfigured(config);
    var provider = providerOf(config);
    var label = PROVIDER_LABELS[provider];
    return pendingCount().then(function (pending) {
      lastKnownPending = pending;
      var online = typeof global.navigator === "undefined" || global.navigator.onLine !== false;
      var base = {
        configured: configured,
        provider: provider,
        providerLabel: label,
        pending: pending,
        syncing: syncing,
        online: online,
        lastSyncAt: config.last_sync_at || "",
        lastStatus: config.last_sync_status || "",
        lastMessage: config.last_sync_message || "",
        autoSync: config.auto_sync !== false
      };
      if (!configured) {
        return Object.assign(base, {
          state: "warn",
          title: "Cloud belum diatur",
          detail: "Buka Pengaturan Umum > Koneksi Cloud untuk menghubungkan Supabase atau Google Sheets."
        });
      }
      if (syncing) {
        return Object.assign(base, {
          state: "syncing",
          title: "Menyinkronkan...",
          detail: "Data sedang dikirim dan diambil dari " + label + "."
        });
      }
      if (!online) {
        return Object.assign(base, {
          state: "warn",
          title: "Offline" + (pending ? " · " + pending + " menunggu" : ""),
          detail: "Perubahan tetap tersimpan di perangkat dan dikirim otomatis saat internet tersedia."
        });
      }
      if (config.last_sync_status === "error" || failureCount > 0) {
        return Object.assign(base, {
          state: "error",
          title: "Sinkron gagal" + (pending ? " · " + pending + " menunggu" : ""),
          detail: config.last_sync_message || "Periksa koneksi internet dan pengaturan cloud.",
          lastMessage: config.last_sync_message || ""
        });
      }
      if (pending > 0) {
        return Object.assign(base, {
          state: "warn",
          title: pending + " perubahan menunggu",
          detail: "Akan dikirim otomatis ke " + label + ". " + lastSyncText(config)
        });
      }
      if (config.last_sync_status === "good") {
        return Object.assign(base, {
          state: "good",
          title: "Tersinkron · " + label,
          detail: lastSyncText(config)
        });
      }
      return Object.assign(base, {
        state: "warn",
        title: "Siap sinkron · " + label,
        detail: "Data lokal akan dikirim dan ditarik otomatis."
      });
    });
  }

  global.EHDWCloud = {
    providers: PROVIDERS.slice(),
    providerLabels: Object.assign({}, PROVIDER_LABELS),
    getConfig: getConfig,
    saveConfig: saveConfig,
    isConfigured: isConfigured,
    validateConfig: validateConfig,
    testConnection: testConnection,
    syncNow: syncNow,
    notifyLocalChange: notifyLocalChange,
    refreshPending: refreshPending,
    pendingCount: pendingCount,
    getStatus: getStatus,
    getAppScriptCode: function () { return global.EHDWAppsScriptCode || ""; },
    getTahunPendataan: getTahunPendataan,
    setTahunPendataan: setTahunPendataan,
    // Diekspor untuk pengujian logika (Node) tanpa memanggil jaringan.
    _internals: {
      rowDataYear: rowDataYear,
      filterRowsByTahun: filterRowsByTahun,
      yearFromValue: yearFromValue,
      monitoringSyncKey: monitoringSyncKey,
      coalesceOutbox: coalesceOutbox,
      gasPayload: gasPayload,
      gasRowsToServerRows: gasRowsToServerRows,
      buildChanges: buildChanges,
      applyServerRows: applyServerRows,
      prepareState: prepareState,
      connectionId: connectionId,
      resetRuntimeState: function () {
        activeSync = null;
        syncing = false;
        failureCount = 0;
        lastKnownPending = 0;
        clearAutoTimer();
      }
    }
  };

  // Mulai penjadwal setelah seluruh skrip (termasuk app.js) selesai dimuat.
  if (typeof global.setTimeout === "function") {
    global.setTimeout(startScheduler, 0);
  }
}(typeof window !== "undefined" ? window : globalThis));
