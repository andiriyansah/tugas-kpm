/**
 * ============================================================================
 * GOOGLE APPS SCRIPT - SINKRONISASI CLOUD TUGAS KPM (GOOGLE SHEETS)
 * ============================================================================
 *
 * CARA PASANG (cukup 1 kali di spreadsheet baru yang KOSONG):
 * 1. Buat Google Sheets baru yang benar-benar kosong.
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus semua isi bawaan, lalu copy-paste seluruh kode file ini.
 * 4. Ubah nilai KODE_DESA di bawah ini menjadi kode rahasia desa Anda.
 * 5. Klik tombol Deploy -> New deployment -> pilih jenis "Web app":
 *    - Execute as: Me (Saya)
 *    - Who has access: Anyone (Siapa saja)
 * 6. Salin "Web app URL" lalu tempel ke menu Pengaturan -> Koneksi Cloud
 *    di aplikasi Tugas KPM.
 *
 * CATATAN:
 * - Tidak perlu membuat tab atau judul kolom secara manual.
 * - Semua tab, header, dan format teks NIK/No.KK dibuat otomatis saat
 *   tombol "Cek Koneksi" atau "Kirim ke Cloud" pertama kali ditekan.
 * - Jika suatu saat pindah akun/spreadsheet baru, cukup ulangi langkah 1-6.
 */

const KODE_DESA = "GANTI-DENGAN-KODE-DESA-ANDA";

const SHEET_SPECS = {
  Kader: {
    key: "kader_id",
    headers: ["kader_id", "nama_kpm", "pin", "kampung", "status", "terakhir_sinkron"]
  },
  Keluarga: {
    key: "nik_kk",
    store: "keluarga",
    headers: [
      "nik_kk", "nama_kk", "no_hp", "dusun", "rt", "alamat",
      "nama_kpm", "posyandu", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Anak: {
    key: "nik",
    store: "anak",
    headers: [
      "nik", "no_kk", "keluarga_id", "nama", "jenis_kelamin", "tgl_lahir",
      "nama_ayah", "nama_ibu", "dusun", "rt", "alamat",
      "nama_kpm", "posyandu", "paud", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Remaja: {
    key: "nik",
    store: "remaja",
    headers: [
      "nik", "no_kk", "keluarga_id", "nama", "tgl_lahir", "no_hp",
      "dusun", "rt", "alamat", "status_nikah",
      "nama_kpm", "posyandu", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Catin: {
    key: "nik",
    store: "catin",
    headers: [
      "nik", "no_kk", "keluarga_id", "nama", "tgl_lahir", "tgl_pernikahan",
      "pernikahan_ke", "nama_pasangan", "no_hp", "dusun", "rt", "alamat",
      "asal_kategori", "nama_kpm", "posyandu", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Ibu: {
    key: "nik",
    store: "ibu",
    headers: [
      "nik", "no_kk", "keluarga_id", "nama", "tgl_lahir", "tph", "tpl",
      "tpl_manual", "kehamilan_ke", "no_hp", "dusun", "rt", "alamat",
      "tgl_lahir_anak", "status_anak", "status_ibu_post",
      "nama_kpm", "posyandu", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Pemantauan: {
    key: "sync_key",
    store: "pemantauan",
    headers: [
      "sync_key", "kategori", "nik_sasaran", "indikator_id", "jawaban",
      "periode", "bulan_pemantauan", "tgl_pemantauan", "nama_kpm", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Status_Sasaran: {
    key: "id",
    store: "status_sasaran",
    headers: [
      "id", "kategori", "nik_sasaran", "bulan_pemantauan", "kondisi",
      "nama_kpm", "status_data",
      "created_by_id", "created_by_name", "updated_by_id", "updated_by_name",
      "created_at", "updated_at"
    ]
  },
  Log_Sinkron: {
    key: null,
    headers: ["waktu", "aksi", "kader_id", "nama_kpm", "baru", "diperbarui", "dilewati", "bentrok", "catatan"]
  }
};

const TEXT_COLUMNS = {
  nik: true, nik_kk: true, no_kk: true, keluarga_id: true, nik_sasaran: true,
  no_hp: true, pin: true, kader_id: true, rt: true, sync_key: true, id: true,
  bulan_pemantauan: true, created_by_id: true, updated_by_id: true
};

function doGet() {
  return jsonOut({
    ok: true,
    message: "Web App Tugas KPM aktif. Gunakan permintaan POST dari aplikasi."
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = String(body.action || "").toLowerCase();
    const auth = body.auth || {};

    if (!auth.token || String(auth.token) !== String(KODE_DESA)) {
      return jsonOut({ ok: false, error: "Kode Desa / Token tidak cocok." });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    ensureAllSheets(ss);

    // Dashboard Pantau Admin (baca-saja): tidak memerlukan/registrasi kader,
    // cukup Kode Desa / Token yang sudah dicek di atas.
    if (action === "dashboard") {
      const dash = handleDashboard(ss);
      return jsonOut({
        ok: true,
        dashboard: true,
        sasaran: dash.sasaran,
        pemantauan: dash.pemantauan,
        status_sasaran: dash.status_sasaran,
        audit_log: dash.audit_log,
        synced_at: new Date().toISOString()
      });
    }

    const kaderCheck = verifyOrRegisterKader(ss, auth);
    if (!kaderCheck.ok) {
      return jsonOut({ ok: false, error: kaderCheck.error });
    }

    if (action === "ping") {
      appendLog(ss, "ping", auth, { inserted: 0, updated: 0, skipped: 0, conflicts: 0 }, "Cek koneksi berhasil");
      return jsonOut({
        ok: true,
        dashboard: true,
        message: "Terhubung ke spreadsheet \"" + ss.getName() + "\". Struktur tab siap digunakan.",
        synced_at: new Date().toISOString()
      });
    }

    if (action === "push") {
      const policy = auth.conflict_policy === "latest_wins" ? "latest_wins" : "keep_first";
      const summary = handlePush(ss, body.data || {}, auth, policy);
      appendLog(ss, "push", auth, summary, "Policy: " + policy);
      return jsonOut({
        ok: true,
        summary: summary,
        synced_at: new Date().toISOString()
      });
    }

    if (action === "pull") {
      const data = handlePull(ss);
      appendLog(ss, "pull", auth, { inserted: 0, updated: 0, skipped: 0, conflicts: 0 }, "Ambil data desa ke perangkat");
      return jsonOut({
        ok: true,
        data: data,
        synced_at: new Date().toISOString()
      });
    }

    return jsonOut({ ok: false, error: "Aksi tidak dikenali: " + action });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

function ensureAllSheets(ss) {
  Object.keys(SHEET_SPECS).forEach(function (name) {
    ensureSheet(ss, name, SHEET_SPECS[name].headers);
  });
}

function ensureSheet(ss, name, requiredHeaders) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  const lastCol = sheet.getLastColumn();
  if (lastCol === 0) {
    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
    styleHeader(sheet, requiredHeaders.length);
    sheet.setFrozenRows(1);
    return { sheet: sheet, headers: requiredHeaders.slice() };
  }
  const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = requiredHeaders.filter(function (h) { return existingHeaders.indexOf(h) < 0; });
  if (missing.length > 0) {
    const startCol = existingHeaders.length + 1;
    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);
    styleHeader(sheet, existingHeaders.length + missing.length);
  }
  return { sheet: sheet, headers: existingHeaders.concat(missing) };
}

function styleHeader(sheet, numCols) {
  const range = sheet.getRange(1, 1, 1, numCols);
  range.setBackground("#2e7d32").setFontColor("#ffffff").setFontWeight("bold");
}

function verifyOrRegisterKader(ss, auth) {
  const kaderId = String(auth.kader_id || "").trim();
  const namaKpm = String(auth.nama_kpm || "").trim();
  const pin = String(auth.pin || "").trim();
  if (!kaderId) return { ok: false, error: "ID Kader wajib diisi." };

  const info = ensureSheet(ss, "Kader", SHEET_SPECS.Kader.headers);
  const sheet = info.sheet;
  const headers = info.headers;
  const idIdx = headers.indexOf("kader_id");
  const pinIdx = headers.indexOf("pin");
  const statusIdx = headers.indexOf("status");
  const namaIdx = headers.indexOf("nama_kpm");
  const syncIdx = headers.indexOf("terakhir_sinkron");

  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues() : [];
  const now = new Date().toISOString();

  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][idIdx]) === kaderId) {
      const status = String(rows[i][statusIdx] || "aktif").toLowerCase();
      if (status === "nonaktif") {
        return { ok: false, error: "Akun kader " + kaderId + " dinonaktifkan oleh admin desa." };
      }
      const savedPin = String(rows[i][pinIdx] || "").trim();
      if (savedPin && savedPin !== pin) {
        return { ok: false, error: "PIN Kader salah untuk " + kaderId + "." };
      }
      sheet.getRange(i + 2, syncIdx + 1).setValue(now);
      if (namaKpm) sheet.getRange(i + 2, namaIdx + 1).setValue(namaKpm);
      return { ok: true };
    }
  }

  // Kader baru otomatis terdaftar pada tab Kader saat pertama kali terhubung
  const newRow = headers.map(function (h) {
    if (h === "kader_id") return kaderId;
    if (h === "nama_kpm") return namaKpm;
    if (h === "pin") return pin;
    if (h === "status") return "aktif";
    if (h === "kampung") return String(auth.kampung || "");
    if (h === "terakhir_sinkron") return now;
    return "";
  });
  appendFormattedRow(sheet, headers, newRow);
  return { ok: true };
}

function handlePush(ss, payload, auth, policy) {
  const summary = { inserted: 0, updated: 0, skipped: 0, conflicts: 0 };

  Object.keys(SHEET_SPECS).forEach(function (sheetName) {
    const spec = SHEET_SPECS[sheetName];
    if (!spec.store) return;
    const incoming = Array.isArray(payload[spec.store]) ? payload[spec.store] : [];
    if (!incoming.length) return;

    // Pastikan kolom dinamis baru dari aplikasi ikut ditambahkan otomatis
    const dynamicHeaders = spec.headers.slice();
    incoming.forEach(function (item) {
      if (!item || typeof item !== "object") return;
      Object.keys(item).forEach(function (k) {
        if (k === "id" && spec.store === "pemantauan") return;
        if (dynamicHeaders.indexOf(k) < 0) dynamicHeaders.push(k);
      });
    });

    const info = ensureSheet(ss, sheetName, dynamicHeaders);
    const sheet = info.sheet;
    const headers = info.headers;
    const keyIdx = headers.indexOf(spec.key);
    const updatedIdx = headers.indexOf("updated_at");
    const creatorIdx = headers.indexOf("created_by_id");

    const existingRows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues()
      : [];
    const indexByKey = {};
    existingRows.forEach(function (row, i) {
      const k = String(row[keyIdx] || "").trim();
      if (k) indexByKey[k] = { rowNumber: i + 2, values: row };
    });

    incoming.forEach(function (record) {
      if (!record || typeof record !== "object") return;
      const keyVal = String(record[spec.key] || "").trim();
      if (!keyVal) return;

      const existing = indexByKey[keyVal];
      if (!existing) {
        const newRow = headers.map(function (h) {
          return record[h] !== undefined && record[h] !== null ? serializeCell(record[h]) : "";
        });
        appendFormattedRow(sheet, headers, newRow);
        indexByKey[keyVal] = { rowNumber: sheet.getLastRow(), values: newRow };
        summary.inserted++;
        return;
      }

      const oldUpdated = Date.parse(String(existing.values[updatedIdx] || "")) || 0;
      const newUpdated = Date.parse(String(record.updated_at || record.created_at || "")) || 0;
      const oldCreator = String(existing.values[creatorIdx] || "");
      const newCreator = String(record.created_by_id || auth.kader_id || "");

      if (policy === "keep_first" && oldCreator && newCreator && oldCreator !== newCreator && newUpdated > oldUpdated) {
        summary.conflicts++;
        return;
      }
      if (newUpdated <= oldUpdated) {
        summary.skipped++;
        return;
      }

      const updatedRow = headers.map(function (h, colIdx) {
        if (h === "created_by_id" || h === "created_by_name" || h === "created_at") {
          const prev = existing.values[colIdx];
          if (prev !== "" && prev !== null && prev !== undefined) return prev;
        }
        return record[h] !== undefined && record[h] !== null ? serializeCell(record[h]) : existing.values[colIdx];
      });
      writeFormattedRow(sheet, existing.rowNumber, headers, updatedRow);
      existing.values = updatedRow;
      summary.updated++;
    });
  });

  return summary;
}

// Data untuk Dashboard Pantau Admin, dibentuk menyerupai view Supabase
// (v_sasaran_pantau, v_pemantauan, v_status_sasaran, v_audit_log).
function handleDashboard(ss) {
  const data = handlePull(ss);
  const categories = [
    { store: "keluarga", label: "Keluarga Sasaran", key: "nik_kk", name: "nama_kk" },
    { store: "anak", label: "Anak 0-59 Bulan", key: "nik", name: "nama" },
    { store: "remaja", label: "Remaja Putri", key: "nik", name: "nama" },
    { store: "catin", label: "Calon Pengantin", key: "nik", name: "nama" },
    { store: "ibu", label: "Ibu Hamil & Nifas", key: "nik", name: "nama" }
  ];
  const sasaran = [];
  categories.forEach(function (cat) {
    (data[cat.store] || []).forEach(function (row) {
      if (!row || String(row.status_data || "").toLowerCase() === "hapus") return;
      const key = String(row[cat.key] || "").trim();
      if (!key) return;
      sasaran.push({
        kategori: cat.label,
        nik: key,
        nama: String(row[cat.name] || ""),
        no_kk: cat.store === "keluarga" ? key : String(row.no_kk || ""),
        dusun: String(row.dusun || ""),
        rt: String(row.rt || ""),
        posyandu: String(row.posyandu || ""),
        paud: cat.store === "anak" ? String(row.paud || "") : "",
        nama_kpm: String(row.nama_kpm || ""),
        created_by_name: String(row.created_by_name || ""),
        updated_by_name: String(row.updated_by_name || ""),
        created_at: String(row.created_at || row.updated_at || ""),
        updated_at: String(row.updated_at || ""),
        deleted: false
      });
    });
  });
  const pemantauan = (data.pemantauan || []).filter(function (row) {
    return row && String(row.status_data || "").toLowerCase() !== "hapus";
  }).map(function (row) {
    return {
      key: String(row.sync_key || [row.kategori || "", row.nik_sasaran || "", row.indikator_id || "", row.bulan_pemantauan || row.tgl_pemantauan || ""].join("|")),
      kategori: String(row.kategori || ""),
      nik_sasaran: String(row.nik_sasaran || ""),
      indikator_id: String(row.indikator_id || ""),
      jawaban: String(row.jawaban || ""),
      periode: String(row.periode || ""),
      bulan_pemantauan: String(row.bulan_pemantauan || ""),
      tgl_pemantauan: String(row.tgl_pemantauan || ""),
      nama_kpm: String(row.nama_kpm || ""),
      created_by_name: String(row.created_by_name || ""),
      updated_by_name: String(row.updated_by_name || ""),
      updated_at: String(row.updated_at || ""),
      deleted: false
    };
  });
  const statusSasaran = (data.status_sasaran || []).filter(function (row) {
    return row && String(row.status_data || "").toLowerCase() !== "hapus";
  }).map(function (row) {
    const kondisi = Array.isArray(row.kondisi) ? row.kondisi.join(", ") : String(row.kondisi || "");
    return {
      key: String(row.id || ""),
      kategori: String(row.kategori || ""),
      nik_sasaran: String(row.nik_sasaran || ""),
      bulan_pemantauan: String(row.bulan_pemantauan || ""),
      kondisi: kondisi,
      nama_kpm: String(row.nama_kpm || ""),
      created_by_name: String(row.created_by_name || ""),
      updated_by_name: String(row.updated_by_name || ""),
      updated_at: String(row.updated_at || ""),
      deleted: false
    };
  });
  return {
    sasaran: sasaran,
    pemantauan: pemantauan,
    status_sasaran: statusSasaran,
    audit_log: readAuditLog(ss)
  };
}

// Audit log Google Sheets berupa ringkasan aktivitas sinkron (tab Log_Sinkron),
// bukan riwayat per record seperti audit_log Supabase.
function readAuditLog(ss) {
  const sheet = ss.getSheetByName("Log_Sinkron");
  if (!sheet || sheet.getLastRow() < 2) return [];
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
  const rows = [];
  values.forEach(function (row, index) {
    const obj = {};
    headers.forEach(function (h, i) { if (h) obj[h] = row[i]; });
    let waktu = obj.waktu;
    if (waktu instanceof Date) waktu = waktu.toISOString();
    else waktu = String(waktu || "");
    const aksi = String(obj.aksi || "log");
    const ringkas = "baru " + String(obj.baru || 0) + ", diperbarui " + String(obj.diperbarui || 0) + ", dilewati " + String(obj.dilewati || 0) + ", bentrok " + String(obj.bentrok || 0) + (obj.catatan ? " — " + obj.catatan : "");
    rows.push({
      id: index + 1,
      store: "Log_Sinkron",
      row_key: ringkas,
      action: aksi,
      kader_id: String(obj.kader_id || ""),
      kader_name: String(obj.nama_kpm || ""),
      record_updated_at: waktu,
      received_at: waktu
    });
  });
  return rows.reverse();
}

function handlePull(ss) {
  const result = {};
  Object.keys(SHEET_SPECS).forEach(function (sheetName) {
    const spec = SHEET_SPECS[sheetName];
    if (!spec.store) return;
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 2) {
      result[spec.store] = [];
      return;
    }
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
    result[spec.store] = values.map(function (row) {
      const obj = {};
      headers.forEach(function (h, idx) {
        if (h === "") return;
        const val = row[idx];
        obj[h] = deserializeCell(h, val);
      });
      return obj;
    });
  });
  return result;
}

function serializeCell(val) {
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === "boolean") return val ? "true" : "false";
  return val;
}

function deserializeCell(header, val) {
  if (val instanceof Date) {
    if (header === "created_at" || header === "updated_at") return val.toISOString();
    return Utilities.formatDate(val, Session.getScriptTimeZone() || "Asia/Jakarta", "yyyy-MM-dd");
  }
  const text = String(val === null || val === undefined ? "" : val);
  if (header === "tpl_manual") return text === "true";
  if (header === "kondisi" && text.indexOf("[") === 0) {
    try { return JSON.parse(text); } catch (e) { return text; }
  }
  return text;
}

function appendFormattedRow(sheet, headers, rowValues) {
  const rowNumber = sheet.getLastRow() + 1;
  writeFormattedRow(sheet, rowNumber, headers, rowValues);
}

function writeFormattedRow(sheet, rowNumber, headers, rowValues) {
  const range = sheet.getRange(rowNumber, 1, 1, headers.length);
  const formats = headers.map(function (h) {
    return TEXT_COLUMNS[h] ? "@" : "General";
  });
  range.setNumberFormats([formats]);
  range.setValues([rowValues.map(function (v, idx) {
    return TEXT_COLUMNS[headers[idx]] ? String(v === null || v === undefined ? "" : v) : v;
  })]);
}

function appendLog(ss, action, auth, summary, note) {
  const info = ensureSheet(ss, "Log_Sinkron", SHEET_SPECS.Log_Sinkron.headers);
  info.sheet.appendRow([
    new Date().toISOString(),
    action,
    String(auth.kader_id || ""),
    String(auth.nama_kpm || ""),
    summary.inserted || 0,
    summary.updated || 0,
    summary.skipped || 0,
    summary.conflicts || 0,
    String(note || "")
  ]);
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
