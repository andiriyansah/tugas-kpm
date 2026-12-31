/*
 * Pemetaan dan validasi impor Data Sasaran dari workbook XLSX.
 *
 * Modul ini tidak menyentuh DOM maupun basis data. Semua aturan yang
 * bergantung pada profil (daftar field, wilayah, validasi nilai) dikirim
 * lewat objek options oleh js/app.js, sehingga logika yang sama dapat diuji
 * langsung dengan Node.
 */
(function (global) {
  "use strict";

  function headerKey(value) {
    var key = String(value || "").trim().toLowerCase().replace(/[()]/g, "").replace(/[\s-]+/g, "_");
    var aliases = {
      "no_kk": "no_kk",
      "nomor_kk": "no_kk",
      "nik_kk": "nik_kk",
      "no_hp": "no_hp",
      "jenis_kelamin": "jenis_kelamin",
      "tgl_lahir": "tgl_lahir",
      "tanggal_lahir": "tgl_lahir",
      "tgl_pernikahan": "tgl_pernikahan",
      "tanggal_pernikahan": "tgl_pernikahan",
      "pernikahan_ke": "pernikahan_ke",
      "kehamilan_ke": "kehamilan_ke",
      "nama_lengkap": "nama"
    };
    return aliases[key] || key;
  }

  // Kolom bantu pada template tidak disimpan. Usia dihitung ulang oleh
  // aplikasi dari tanggal lahir agar hasilnya selalu mengikuti aturan usia.
  function ignoredHeader(key) {
    return key === "status_cek" || key === "umur" || /^usia(?:_|$)/.test(key) ||
      ["id", "created_at", "updated_at", "keluarga_id", "nama_kpm", "posyandu", "paud", "tpl_manual", "status_nikah", "asal_kategori", "kondisi", "created_by_id", "created_by_name", "updated_by_id", "updated_by_name", "status_data", "deleted_at", "sync_status"].indexOf(key) >= 0;
  }

  function choiceKey(value) {
    return String(value || "").trim().toUpperCase().replace(/[\s_-]+/g, " ");
  }

  // Singkatan yang sering diketik manual tetap diterima agar kesalahan kecil
  // pada kolom jenis kelamin tidak menggagalkan seluruh impor.
  function genderAlias(value) {
    var key = choiceKey(value);
    if (key === "L" || key === "LAKI LAKI" || key === "PRIA" || key === "MALE") return "Laki-laki";
    if (key === "P" || key === "PEREMPUAN" || key === "WANITA" || key === "FEMALE") return "Perempuan";
    return "";
  }

  function spreadsheetDate(value, umur) {
    var api = umur || global.EHDWUmur;
    var text = String(value || "").trim();
    if (/^\d+(?:\.\d+)?$/.test(text)) {
      var date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(text) * 86400000));
      return date.toISOString().slice(0, 10);
    }
    var parsed = api && api.parse ? api.parse(text) : null;
    return parsed ? [parsed.getFullYear(), String(parsed.getMonth() + 1).padStart(2, "0"), String(parsed.getDate()).padStart(2, "0")].join("-") : text;
  }

  function restoreNameCase(value) {
    var text = String(value || "");
    if (text !== text.toUpperCase() || !/[A-Z]/.test(text)) return text;
    return text.toLowerCase().replace(/(^|[^a-z\u00e0-\u00ff])([a-z\u00e0-\u00ff])/g, function (match, separator, letter) {
      return separator + letter.toUpperCase();
    });
  }

  function sheetCategory(name, categories) {
    var normalized = String(name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    var byTitle = {
      keluargasasaran: "keluarga",
      anak059bulan: "anak",
      remajaputri: "remaja",
      calonpengantin: "catin",
      ibuhamilnifas: "ibu"
    };
    if (byTitle[normalized]) return byTitle[normalized];
    return categories && Object.prototype.hasOwnProperty.call(categories, normalized) ? normalized : "";
  }

  function normalizeRt(value) {
    return String(value === undefined || value === null ? "" : value).replace(/[^0-9]/g, "");
  }

  function rtKey(value) {
    return normalizeRt(value).replace(/^0+(?=\d)/, "");
  }

  function normalizeRegion(value) {
    return String(value || "").trim().replace(/\s+/g, " ").toUpperCase();
  }

  function validate(sheets, options) {
    options = options || {};
    var data = options.data || {};
    var categories = options.categories || {};
    var fieldsByKind = options.fieldsByKind || {};
    var regions = options.regions || [];
    var validateField = options.validateField || function () { return ""; };
    var normalizeRegionValue = options.normalizeRegion || normalizeRegion;
    var normalizeRtValue = options.normalizeRt || normalizeRt;
    var regionRtKey = options.rtKey || rtKey;
    var umur = options.umur || global.EHDWUmur;

    var allowedKeys = {};
    var imported = [];
    var errors = [];

    Object.keys(categories).forEach(function (kind) {
      allowedKeys[kind] = {};
      (fieldsByKind[kind] || []).forEach(function (field) {
        allowedKeys[kind][field.name] = field;
      });
    });

    sheets.forEach(function (sheet) {
      var kind = sheetCategory(sheet.name, categories);
      if (!kind) return;
      var rows = sheet.rows.filter(function (row) {
        return row.some(function (cell) { return String(cell || "").trim(); });
      });
      if (!rows.length) return;
      var headers = rows[0].map(function (header) {
        var key = headerKey(header);
        return kind === "keluarga" && key === "no_kk" ? "nik_kk" : key;
      });
      var fieldIndexes = {};
      headers.forEach(function (key, index) {
        if (ignoredHeader(key)) return;
        if (allowedKeys[kind][key]) fieldIndexes[key] = index;
        else if (key) errors.push(sheet.name + ": kolom tidak dikenal \"" + rows[0][index] + "\".");
      });
      var fields = Object.keys(allowedKeys[kind]).filter(function (key) {
        return allowedKeys[kind][key].type !== "readonly";
      });
      rows.slice(1).forEach(function (row, index) {
        var sourceRow = index + 2;
        var target = {};
        fields.forEach(function (key) {
          var field = allowedKeys[kind][key];
          var cell = fieldIndexes[key] === undefined ? "" : row[fieldIndexes[key]];
          var value = field.type === "date" && cell !== undefined && cell !== "" ? spreadsheetDate(cell, umur) : String(cell === undefined ? "" : cell).trim();
          if (/^nama/.test(key)) value = restoreNameCase(value);
          target[key] = value;
        });
        if (!fields.some(function (key) {
          // Dusun/RT sudah terisi otomatis pada baris template. Baris yang
          // hanya berisi kolom lokasi (atau pilihan jenis kelamin yang
          // tersentuh) dianggap baris kosong.
          if (key === "dusun" || key === "rt" || key === "jenis_kelamin") return false;
          return String(target[key] || "").trim();
        })) return;
        if (kind === "ibu") {
          if (!String(target.tpl || "").trim() && String(target.tph || "").trim()) {
            target.tpl = umur ? umur.tambahHari(target.tph, 280) || "" : "";
            target.tpl_manual = false;
          } else if (String(target.tpl || "").trim()) {
            var expectedTpl = String(target.tph || "").trim() && umur ? umur.tambahHari(target.tph, 280) : "";
            target.tpl_manual = !expectedTpl || String(target.tpl).trim() !== expectedTpl;
          } else {
            target.tpl_manual = false;
          }
        }
        fields.forEach(function (key) {
          var field = allowedKeys[kind][key];
          var isOptionalImport = kind === "ibu" && (key === "tpl" || key === "tgl_lahir_anak" || key === "status_anak" || key === "status_ibu_post");
          var message = isOptionalImport ? "" : validateField(field, target[key]);
          if (!message && isOptionalImport && String(target[key] || "").trim()) {
            if (field.type === "date") {
              var date = umur ? umur.parse(String(target[key]).trim()) : null;
              if (!date) message = "Pilih tanggal yang valid.";
            } else if (field.items && field.items.indexOf(target[key]) < 0) {
              // pilihan akan divalidasi/normalisasi di bawah
            }
          }
          if (message) errors.push(sheet.name + " baris " + sourceRow + " (" + key + "): " + message);
          if (field.items && key === "jenis_kelamin" && target[key]) {
            var gender = genderAlias(target[key]);
            if (gender) target[key] = gender;
          }
          if (field.items && key !== "dusun" && key !== "rt" && target[key]) {
            var matchedItem = field.items.filter(function (item) {
              return choiceKey(item) === choiceKey(target[key]);
            })[0];
            if (matchedItem === undefined) errors.push(sheet.name + " baris " + sourceRow + " (" + key + "): nilai tidak tersedia pada pilihan profil.");
            else target[key] = matchedItem;
          }
          if (field.type === "number" && target[key] && (!/^\d+$/.test(target[key]) || Number(target[key]) < (field.min || 1))) errors.push(sheet.name + " baris " + sourceRow + " (" + key + "): isi dengan bilangan bulat minimal " + (field.min || 1) + ".");
          if (field.maxLength && target[key].length > field.maxLength) errors.push(sheet.name + " baris " + sourceRow + " (" + key + "): melebihi batas " + field.maxLength + " karakter.");
        });
        if (kind === "anak") {
          var childMonths = umur ? umur.totalBulan(target.tgl_lahir) : null;
          if (childMonths === null || childMonths > 59) errors.push(sheet.name + " baris " + sourceRow + ": usia anak harus 0-59 bulan.");
        }
        if (kind === "remaja") {
          var teenAge = umur ? umur.hitung(target.tgl_lahir) : null;
          if (!teenAge || teenAge.tahun < 10 || teenAge.tahun > 24) errors.push(sheet.name + " baris " + sourceRow + ": usia remaja putri harus 10-24 tahun.");
        }
        if (kind === "ibu" && target.tpl && target.tph && umur && umur.parse(target.tpl) <= umur.parse(target.tph)) errors.push(sheet.name + " baris " + sourceRow + ": TPL harus setelah TPH.");
        var region = regions.filter(function (item) {
          return normalizeRegionValue(item.dusun) === normalizeRegionValue(target.dusun);
        })[0];
        if (!region) {
          errors.push(sheet.name + " baris " + sourceRow + ": nama dusun tidak tersedia pada profil KPM.");
        } else {
          target.dusun = region.dusun;
          var matchedRT = region.rt.filter(function (rt) {
            return regionRtKey(rt) === regionRtKey(target.rt);
          })[0];
          if (matchedRT) target.rt = matchedRT;
          else if (normalizeRtValue(target.rt)) {
            region.rt.push(normalizeRtValue(target.rt));
            target.rt = normalizeRtValue(target.rt);
          }
        }
        imported.push({ kind: kind, row: sourceRow, target: target });
      });
    });

    if (!imported.length && !errors.length) errors.push("Tidak ditemukan baris data sasaran pada file.");

    var familyKeys = {};
    (data.keluarga || []).forEach(function (row) { familyKeys[String(row.nik_kk)] = true; });
    imported.filter(function (item) { return item.kind === "keluarga"; }).forEach(function (item) {
      familyKeys[String(item.target.nik_kk)] = true;
    });
    var seenKeys = {};
    imported.forEach(function (item) {
      var info = categories[item.kind];
      var key = String(item.target[info.key] || "");
      var identityKey = item.kind === "keluarga" ? "keluarga:" + key : "nik:" + key;
      if ((data[item.kind] || []).some(function (row) { return String(row[info.key]) === key; }) || seenKeys[identityKey]) {
        errors.push(info.title + " baris " + item.row + ": NIK/Nomor KK sudah terdaftar.");
      }
      if (item.kind !== "keluarga") {
        var crossDuplicate = Object.keys(categories).some(function (otherKind) {
          return otherKind !== "keluarga" && otherKind !== item.kind && (data[otherKind] || []).some(function (row) {
            return String(row.nik) === key;
          });
        });
        if (crossDuplicate || (seenKeys["nik:" + key] && seenKeys["nik:" + key] !== item.kind)) {
          errors.push(info.title + " baris " + item.row + ": NIK sudah terdaftar di kategori lain.");
        }
        if (!familyKeys[String(item.target.no_kk || "")]) errors.push(info.title + " baris " + item.row + ": keluarga dengan Nomor KK tersebut belum terdaftar atau tidak ada pada file.");
      }
      seenKeys[identityKey] = item.kind;
      if (item.kind !== "keluarga") seenKeys["nik:" + key] = item.kind;
    });

    var updatedRegions = regions.map(function (region) {
      return { dusun: region.dusun, rt: region.rt.slice() };
    });
    imported.forEach(function (item) {
      var target = item.target;
      var region = updatedRegions.filter(function (candidate) {
        return normalizeRegionValue(candidate.dusun) === normalizeRegionValue(target.dusun);
      })[0];
      if (region && target.rt && !region.rt.some(function (rt) {
        return regionRtKey(rt) === regionRtKey(target.rt);
      })) region.rt.push(target.rt);
    });

    return { rows: imported, errors: errors, regions: updatedRegions };
  }

  global.EHDWImport = {
    headerKey: headerKey,
    spreadsheetDate: spreadsheetDate,
    restoreNameCase: restoreNameCase,
    sheetCategory: sheetCategory,
    validate: validate
  };
}(window));
