(function (global) {
  "use strict";

  var DB_NAME = "ehdw_sinar_gading";
  var DB_VERSION = 3;
  var STORES = {
    profil: { keyPath: "id", autoIncrement: true },
    keluarga: { keyPath: "nik_kk" },
    anak: { keyPath: "nik" },
    remaja: { keyPath: "nik" },
    catin: { keyPath: "nik" },
    ibu: { keyPath: "nik" },
    pemantauan: { keyPath: "id", autoIncrement: true },
    status_sasaran: { keyPath: "id" },
    backup: { keyPath: "id", autoIncrement: true },
    // Antrean perubahan lokal yang belum terkirim ke cloud (outbox).
    outbox: { keyPath: "seq", autoIncrement: true },
    // Penanda sinkronisasi: kursor pull, full push, dan status bantuan.
    sync_meta: { keyPath: "key" }
  };
  var SYNC_DATA_STORES = ["keluarga", "anak", "remaja", "catin", "ibu", "pemantauan", "status_sasaran"];
  var databasePromise;
  var fallbackSequence = {};
  var restoring = false;
  var fallbackActive = false;

  function localKey(store) {
    return DB_NAME + ":" + store;
  }

  function fallbackRead(store) {
    var value = global.localStorage.getItem(localKey(store));
    if (!value) return [];
    var rows = JSON.parse(value);
    return Array.isArray(rows) ? rows : [];
  }

  function fallbackWrite(store, records) {
    global.localStorage.setItem(localKey(store), JSON.stringify(records));
  }

  // Kunci sinkronisasi harus sama dengan yang dipakai cloud-sync.js.
  // Pemantauan memakai kunci gabungan karena id lokal bersifat auto-increment.
  function monitoringSyncKey(row) {
    var month = row.bulan_pemantauan || String(row.tgl_pemantauan || "").slice(0, 7) || String(row.periode || "");
    return [row.kategori || "", row.nik_sasaran || "", row.indikator_id || "", month].join("|");
  }

  function syncKeyFor(store, row) {
    if (!row) return "";
    if (store === "pemantauan") return monitoringSyncKey(row);
    var keyPath = STORES[store] && STORES[store].keyPath;
    return keyPath && row[keyPath] !== undefined && row[keyPath] !== null ? String(row[keyPath]) : "";
  }

  function notifyCloud() {
    try {
      if (global.EHDWCloud && typeof global.EHDWCloud.notifyLocalChange === "function") {
        global.EHDWCloud.notifyLocalChange();
      }
    } catch (error) { /* modul cloud belum/tidak tersedia; data lokal tetap aman */ }
  }

  // Catat satu perubahan ke outbox. Pull, restore, dan impor dengan
  // preserveTimestamps tidak melewati jalur ini sehingga tidak memantul balik.
  function enqueueChange(store, key, op, updatedAt) {
    if (!key || restoring || SYNC_DATA_STORES.indexOf(store) < 0) return Promise.resolve(null);
    var entry = {
      store: store,
      key: String(key),
      op: op,
      updated_at: updatedAt || new Date().toISOString(),
      created_at: new Date().toISOString()
    };
    return run("outbox", "readwrite", function (objectStore, resolve, reject) {
      if (!objectStore) {
        try {
          var rows = fallbackRead("outbox");
          entry.seq = rows.reduce(function (max, row) { return Math.max(max, Number(row && row.seq) || 0); }, 0) + 1;
          rows.push(entry);
          fallbackWrite("outbox", rows);
          resolve(entry);
        } catch (error) { reject(error); }
        return;
      }
      var request = objectStore.add(entry);
      request.onsuccess = function () { entry.seq = request.result; resolve(entry); };
      request.onerror = function () { reject(request.error); };
    }).then(function (saved) {
      notifyCloud();
      return saved;
    });
  }

  function keyOf(store, record) {
    return record[STORES[store].keyPath];
  }

  // Kunci bisa berupa string (NIK) atau angka (id auto increment).
  // Perbandingan disamakan sebagai teks agar fallback localStorage tidak gagal cocok.
  function sameKey(left, right) {
    if (left === right) return true;
    if (left === undefined || left === null || right === undefined || right === null) return false;
    return String(left) === String(right);
  }

  function open() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        fallbackActive = true;
        resolve(null);
        return;
      }
      var request = global.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        var db = request.result;
        Object.keys(STORES).forEach(function (name) {
          if (!db.objectStoreNames.contains(name)) {
            db.createObjectStore(name, STORES[name]);
          }
        });
      };
      request.onsuccess = function () {
        request.result.onversionchange = function () {
          request.result.close();
          databasePromise = null;
        };
        resolve(request.result);
      };
      request.onerror = function () {
        // IndexedDB rusak/tidak dapat dibuka: pakai cadangan localStorage
        // agar aplikasi tetap dapat dipakai, bukan berhenti di halaman error.
        fallbackActive = true;
        if (global.console && global.console.warn) {
          global.console.warn("IndexedDB tidak dapat dibuka, memakai localStorage:", request.error);
        }
        resolve(null);
      };
      request.onblocked = function () { reject(new Error("Penyimpanan sedang digunakan tab lain. Tutup tab aplikasi lain lalu coba lagi.")); };
    });
    return databasePromise;
  }

  function run(store, mode, action) {
    return open().then(function (db) {
      if (!db) {
        return new Promise(function (resolve, reject) {
          try { action(null, resolve, reject); } catch (error) { reject(error); }
        });
      }
      return new Promise(function (resolve, reject) {
        var transaction;
        try {
          transaction = db.transaction(store, mode);
          action(transaction.objectStore(store), resolve, reject);
          transaction.onerror = function () { reject(transaction.error || new Error("Gagal mengakses data.")); };
        } catch (error) {
          reject(error);
        }
      });
    });
  }

  var AUTO_BACKUP_INTERVAL_MS = 86400000;
  var AUTO_BACKUP_MAX_KEEP = 14;
  var autoSnapshotRunning = false;

  function pruneOldBackups() {
    return getAll("backup").then(function (rows) {
      if (!rows || rows.length <= AUTO_BACKUP_MAX_KEEP) return;
      var sorted = rows.slice().sort(function (a, b) {
        return String(b.timestamp || "").localeCompare(String(a.timestamp || ""));
      });
      var toDelete = sorted.slice(AUTO_BACKUP_MAX_KEEP);
      return toDelete.reduce(function (chain, row) {
        return chain.then(function () {
          return remove("backup", row.id);
        });
      }, Promise.resolve());
    });
  }

  function runAutoSnapshotIfDue(force) {
    if (restoring || autoSnapshotRunning) return Promise.resolve(false);
    try {
      if (!force && global.localStorage.getItem("ehdw_auto_backup") !== "true") return Promise.resolve(false);
      var last = Number(global.localStorage.getItem("ehdw_last_auto_backup") || 0);
      if (!force && last && (Date.now() - last < AUTO_BACKUP_INTERVAL_MS)) return Promise.resolve(false);
    } catch (error) {
      return Promise.resolve(false);
    }
    autoSnapshotRunning = true;
    return snapshot().then(function (data) {
      var hasData = snapshotStores().some(function (store) {
        return Array.isArray(data.data[store]) && data.data[store].length > 0;
      });
      if (!hasData) return false;
      var json = JSON.stringify(data);
      return put("backup", { timestamp: data.exported_at, data: json, size: json.length, type: "auto" })
        .then(function () {
          try { global.localStorage.setItem("ehdw_last_auto_backup", String(Date.now())); } catch (e) {}
          return pruneOldBackups();
        })
        .then(function () { return true; });
    }).catch(function (error) {
      if (global.console && global.console.error) global.console.error("Cadangan otomatis gagal:", error);
      return false;
    }).then(function (created) {
      autoSnapshotRunning = false;
      return created;
    });
  }

  function scheduleAutoSnapshot(store) {
    if (store === "backup" || restoring) return;
    global.setTimeout(function () {
      runAutoSnapshotIfDue(false);
    }, 0);
  }

  function getAll(store) {
    return run(store, "readonly", function (objectStore, resolve, reject) {
      if (!objectStore) {
        try { resolve(fallbackRead(store)); } catch (error) { reject(error); }
        return;
      }
      var request = objectStore.getAll();
      request.onsuccess = function () { resolve(request.result || []); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function get(store, key) {
    return run(store, "readonly", function (objectStore, resolve, reject) {
      if (!objectStore) {
        try {
          resolve(fallbackRead(store).filter(function (row) { return sameKey(keyOf(store, row), key); })[0] || null);
        } catch (error) { reject(error); }
        return;
      }
      var request = objectStore.get(key);
      request.onsuccess = function () { resolve(request.result || null); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function put(store, record, options) {
    options = options || {};
    var copy = Object.assign({}, record);
    if (!options.preserveTimestamps) {
      copy.updated_at = new Date().toISOString();
      if (!copy.created_at) copy.created_at = copy.updated_at;
    }
    if (STORES[store].autoIncrement && copy[STORES[store].keyPath] === undefined) {
      delete copy[STORES[store].keyPath];
    }
    return run(store, "readwrite", function (objectStore, resolve, reject) {
      if (!objectStore) {
        try {
          var rows = fallbackRead(store);
          var key = keyOf(store, copy);
          if (STORES[store].autoIncrement && (key === undefined || key === null)) {
            var max = rows.reduce(function (current, row) {
              return Math.max(current, Number(keyOf(store, row)) || 0);
            }, fallbackSequence[store] || 0);
            copy[STORES[store].keyPath] = max + 1;
            fallbackSequence[store] = max + 1;
          }
          key = keyOf(store, copy);
          var found = -1;
          rows.forEach(function (row, index) {
            if (found < 0 && sameKey(keyOf(store, row), key)) found = index;
          });
          if (found < 0) rows.push(copy);
          else rows[found] = copy;
          fallbackWrite(store, rows);
          scheduleAutoSnapshot(store);
          if (options.preserveTimestamps || restoring || SYNC_DATA_STORES.indexOf(store) < 0) {
            resolve(copy);
          } else {
            enqueueChange(store, syncKeyFor(store, copy), "put", copy.updated_at).then(function () { resolve(copy); }, reject);
          }
        } catch (error) { reject(error); }
        return;
      }
      var request = objectStore.put(copy);
      request.onsuccess = function () {
        if (STORES[store].autoIncrement) copy[STORES[store].keyPath] = request.result;
        scheduleAutoSnapshot(store);
        if (options.preserveTimestamps || restoring || SYNC_DATA_STORES.indexOf(store) < 0) {
          resolve(copy);
        } else {
          enqueueChange(store, syncKeyFor(store, copy), "put", copy.updated_at).then(function () { resolve(copy); }, reject);
        }
      };
      request.onerror = function () { reject(request.error); };
    });
  }

  function remove(store, key, options) {
    options = options || {};
    var suppressQueue = restoring || options.preserveTimestamps === true || options.silent === true;
    var trackedKey = "";
    var lookup = !suppressQueue && SYNC_DATA_STORES.indexOf(store) >= 0
      ? get(store, key).then(function (row) { trackedKey = syncKeyFor(store, row); })
      : Promise.resolve();
    return lookup.then(function () {
      return run(store, "readwrite", function (objectStore, resolve, reject) {
        if (!objectStore) {
          try {
            fallbackWrite(store, fallbackRead(store).filter(function (row) { return !sameKey(keyOf(store, row), key); }));
            resolve();
            scheduleAutoSnapshot(store);
          } catch (error) { reject(error); }
          return;
        }
        var request = objectStore.delete(key);
        request.onsuccess = function () { resolve(); scheduleAutoSnapshot(store); };
        request.onerror = function () { reject(request.error); };
      });
    }).then(function () {
      if (!trackedKey) return null;
      return enqueueChange(store, trackedKey, "delete", new Date().toISOString());
    });
  }

  function clear(store) {
    return run(store, "readwrite", function (objectStore, resolve, reject) {
      if (!objectStore) {
        try { fallbackWrite(store, []); resolve(); } catch (error) { reject(error); }
        return;
      }
      var request = objectStore.clear();
      request.onsuccess = function () { resolve(); };
      request.onerror = function () { reject(request.error); };
    });
  }

  // Snapshot hanya berisi data sasaran. Store `backup` dikecualikan agar
  // snapshot tidak memuat snapshot sebelumnya (yang membuat ukuran file
  // tumbuh berlipat setiap kali backup dibuat).
  function snapshotStores() {
    return Object.keys(STORES).filter(function (store) {
      return store !== "backup" && store !== "outbox" && store !== "sync_meta";
    });
  }

  // Pengaturan aplikasi (localStorage) yang ikut dicadangkan: Tahun Pendataan,
  // pilihan Cadangan Otomatis, dan konfigurasi koneksi cloud (tanpa status
  // sinkron sementara seperti last_sync_* / needs_reset).
  var BACKUP_CLOUD_TEXT_FIELDS = ["provider", "supabase_url", "supabase_anon_key", "url", "token", "pin", "rest_url", "rest_token", "kode_desa"];
  function snapshotSettings() {
    var settings = {};
    try {
      var tahun = global.localStorage.getItem("ehdw_tahun_pendataan");
      settings.tahun_pendataan = tahun === null || tahun === "auto" ? "auto" : String(tahun);
      settings.auto_backup = global.localStorage.getItem("ehdw_auto_backup") === "true";
    } catch (error) { /* localStorage dibatasi */ }
    var cloud = global.EHDWCloud && typeof global.EHDWCloud.getConfig === "function" ? global.EHDWCloud.getConfig() : null;
    if (cloud) {
      var saved = {};
      BACKUP_CLOUD_TEXT_FIELDS.forEach(function (field) {
        if (cloud[field] !== undefined && cloud[field] !== null) saved[field] = String(cloud[field]);
      });
      saved.rest_auth_mode = cloud.rest_auth_mode || "bearer";
      saved.conflict_policy = cloud.conflict_policy || "latest_wins";
      saved.auto_sync = cloud.auto_sync !== false;
      settings.cloud = saved;
    }
    return settings;
  }
  function applyBackupSettings(settings) {
    if (!settings || typeof settings !== "object") return;
    try {
      if (settings.tahun_pendataan !== undefined) {
        var tahun = String(settings.tahun_pendataan || "auto");
        if (tahun !== "auto" && !/^\d{4}$/.test(tahun)) tahun = "auto";
        global.localStorage.setItem("ehdw_tahun_pendataan", tahun);
      }
      if (settings.auto_backup !== undefined) {
        global.localStorage.setItem("ehdw_auto_backup", settings.auto_backup === true || settings.auto_backup === "true" ? "true" : "false");
      }
    } catch (error) { /* localStorage dibatasi */ }
    var cloud = settings.cloud;
    if (!cloud || typeof cloud !== "object" || !global.EHDWCloud || typeof global.EHDWCloud.saveConfig !== "function") return;
    var patch = {};
    BACKUP_CLOUD_TEXT_FIELDS.forEach(function (field) {
      if (typeof cloud[field] === "string") patch[field] = cloud[field];
    });
    if (["bearer", "apikey", "none"].indexOf(cloud.rest_auth_mode) >= 0) patch.rest_auth_mode = cloud.rest_auth_mode;
    if (["latest_wins", "keep_first"].indexOf(cloud.conflict_policy) >= 0) patch.conflict_policy = cloud.conflict_policy;
    if (typeof cloud.auto_sync === "boolean") patch.auto_sync = cloud.auto_sync;
    if (Object.keys(patch).length) global.EHDWCloud.saveConfig(patch);
  }

  function snapshot() {
    return Promise.all(snapshotStores().map(function (store) {
      return getAll(store).then(function (rows) { return [store, rows]; });
    })).then(function (entries) {
      var result = {};
      entries.forEach(function (entry) { result[entry[0]] = entry[1]; });
      return { format: "ehdw-sinar-gading", version: DB_VERSION, exported_at: new Date().toISOString(), settings: snapshotSettings(), data: result };
    });
  }

  function restore(payload) {
    if (!payload || payload.format !== "ehdw-sinar-gading" || !payload.data) {
      return Promise.reject(new Error("Format file cadangan tidak dikenali."));
    }
    // Arsip snapshot (`backup`) sengaja dipertahankan sebagai jaring aman,
    // sedangkan seluruh store data diganti agar benar-benar sesuai file.
    var stores = snapshotStores();
    restoring = true;
    return stores.reduce(function (chain, store) {
      return chain.then(function () {
        var rows = payload.data[store];
        return clear(store).then(function () {
          var list = Array.isArray(rows) ? rows : [];
          return list.reduce(function (rowChain, row) {
            return rowChain.then(function () {
              return put(store, row, { preserveTimestamps: true });
            });
          }, Promise.resolve());
        });
      });
    }, Promise.resolve()).then(function () {
      // Data hasil restore adalah kondisi baru yang harus dikirim utuh ke
      // cloud; antrean lama dan kursor lama tidak berlaku lagi.
      return Promise.all([clear("outbox"), clear("sync_meta")]).then(function () {
        return put("sync_meta", { key: "full_push", value: true }, { preserveTimestamps: true });
      });
    }).then(function () {
      // Terapkan pengaturan yang tersimpan di cadangan (bila ada; file lama
      // tanpa `settings` tetap dipulihkan seperti biasa).
      applyBackupSettings(payload.settings);
      restoring = false;
      notifyCloud();
    }, function (error) {
      restoring = false;
      throw error;
    });
  }

  global.EHDWDB = {
    stores: Object.keys(STORES),
    open: open,
    all: getAll,
    get: get,
    put: put,
    remove: remove,
    clear: clear,
    snapshot: snapshot,
    restore: restore,
    runAutoSnapshotIfDue: runAutoSnapshotIfDue,
    usingFallback: function () { return fallbackActive; },
    syncKeyFor: syncKeyFor,
    monitoringSyncKey: monitoringSyncKey
  };
}(window));
