(function () {
  "use strict";

  var app = document.getElementById("app");
  var page = document.body.getAttribute("data-page") || "index";
  var category = document.body.getAttribute("data-category") || "";
  var root = document.body.getAttribute("data-root") || "./";
  var activeChart = null;
  var profileDefaults = {
    kampung: "KAMPUNG SINAR GADING",
    kecamatan: "KASUI",
    kabupaten: "WAY KANAN",
    posyandu: "POSYANDU CEMPAKA",
    paud: "PAUD ANISHA"
  };
  var dusunRT = {
    "SINAR GADING": ["001", "002"],
    "SINAR OGAN": ["003"],
    "SUKA MERINDU": ["004"]
  };
  var categoryInfo = {
    keluarga: { title: "Keluarga Sasaran", store: "keluarga", key: "nik_kk", name: "nama_kk", form: "keluarga", color: "#2e7d32" },
    anak: { title: "Anak 0-59 Bulan", store: "anak", key: "nik", name: "nama", form: "anak", color: "#1565c0" },
    remaja: { title: "Remaja Putri", store: "remaja", key: "nik", name: "nama", form: "remaja", color: "#f59e0b" },
    catin: { title: "Calon Pengantin", store: "catin", key: "nik", name: "nama", form: "catin", color: "#8b5cf6" },
    ibu: { title: "Ibu Hamil & Nifas", store: "ibu", key: "nik", name: "nama", form: "ibu", color: "#e05d44" }
  };
  var indicatorConfig = (window.EHDWIndicators && window.EHDWIndicators.data) || {};
  var conditions = {};
  var indicators = {};
  Object.keys(categoryInfo).forEach(function (kind) {
    var config = indicatorConfig[kind] || {};
    // Judul kategori dan daftar kondisi berasal dari sumber konfigurasi yang sama.
    if (config.title) categoryInfo[kind].title = config.title;
    conditions[kind] = (config.conditions || []).slice();
    indicators[kind] = window.EHDWIndicators && typeof window.EHDWIndicators.groups === "function"
      ? window.EHDWIndicators.groups(kind)
      : { items: [], conditional: {}, faseNifas: [] };
  });
  var monthsShort = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  var monthsLong = window.EHDWUI && window.EHDWUI.months ? window.EHDWUI.months : [];
  var iconPaths = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    chart: '<path d="M4 19V5m0 14h17M8 15v-4m5 4V7m5 8v-6"/>',
    export: '<path d="M12 16V4m0 0L7 9m5-5 5 5M5 14v5h14v-5"/>',
    settings: '<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.42 1.42M7.06 16.94l-1.42 1.42m12.72 0-1.42-1.42M7.06 7.06 5.64 5.64"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    family: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm2 5a4 4 0 0 1 4 4v2m-2-15a4 4 0 0 1 0 8"/>',
    people: '<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3 1a3 3 0 0 1 0 6m2 6v-2a4 4 0 0 0-3-3.87"/>',
    baby: '<path d="M12 3a9 9 0 0 0-9 9v2a3 3 0 0 0 3 3h1a5 5 0 0 0 10 0h1a3 3 0 0 0 3-3v-2a9 9 0 0 0-9-9Zm-3 9h.01M15 12h.01M9 16h6"/>',
    heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
    pregnant: '<circle cx="12" cy="5" r="2"/><path d="M10 8c-2 2-3 4-2 6l2 3-1 4m3-12c3 0 5 2 5 5v3h-5l-2-4m3 4-1 4"/>',
    wedding: '<path d="M12 3v18m-6-8a6 6 0 0 1 12 0m-9 0a3 3 0 0 1 6 0M5 21h14"/>',
    download: '<path d="M12 3v12m0 0 5-5m-5 5-5-5M4 20h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    close: '<path d="M6 6 18 18M18 6 6 18"/>'
  };
  var fontAwesomeIcons = {
    home: "fa-house",
    add: "fa-plus",
    check: "fa-clipboard-check",
    chart: "fa-chart-line",
    export: "fa-file-export",
    settings: "fa-gear",
    back: "fa-chevron-left",
    chevron: "fa-chevron-right",
    family: "fa-people-roof",
    people: "fa-people-group",
    baby: "fa-baby",
    heart: "fa-heart",
    pregnant: "fa-person-pregnant",
    wedding: "fa-ring",
    download: "fa-download",
    logout: "fa-right-from-bracket",
    condition: "fa-shield-heart",
    info: "fa-circle-info",
    plus: "fa-plus",
    minus: "fa-minus",
    circleCheck: "fa-circle-check",
    circleX: "fa-circle-xmark",
    circleDot: "fa-circle-dot",
    lock: "fa-lock",
    cloudOff: "fa-plug-circle-xmark",
    cloudSync: "fa-cloud-arrow-up",
    warning: "fa-triangle-exclamation",
    search: "fa-magnifying-glass",
    close: "fa-xmark",
    inbox: "fa-inbox"
  };

  function icon(name, className) {
    if (fontAwesomeIcons[name]) {
      return '<i class="fa-solid ' + fontAwesomeIcons[name] + ' icon ' + (className || "") + '" aria-hidden="true"></i>';
    }
    return '<svg class="icon ' + (className || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (iconPaths[name] || iconPaths.chart) + "</svg>";
  }

  function esc(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function formatNumber(value) {
    var number = Number(value);
    if (!isFinite(number)) return "0";
    return number.toLocaleString("id-ID");
  }
  function formatDay(date) {
    if (!date) return "belum pernah";
    return new Date(date).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  }
  // Tanggal tersimpan dalam format ISO. Halaman detail menampilkan bentuk
  // DD/MM/YYYY agar mudah dibaca.
  var detailDateFields = ["tgl_lahir", "tgl_pernikahan", "tph", "tpl", "tgl_lahir_anak"];
  function formatShortDate(value) {
    var text = String(value || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return value;
    var parts = text.split("-");
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }
  function dateFieldValue(name, value) {
    return detailDateFields.indexOf(name) >= 0 ? formatShortDate(value) : value;
  }
  function formatTime(date) {
    if (!date) return "-";
    return new Date(date).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  }
  function displayDusun(value) {
    var text = String(value === undefined || value === null ? "" : value).trim();
    if (!text) return "";
    function titleCase(word) {
      if (/^[IVXLC]+$/.test(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }
    var lower = text.toLowerCase();
    if (lower.indexOf("dusun") === 0) {
      var rest = text.slice(5).trim();
      return "Dusun" + (rest ? " " + rest.split(/\s+/).map(titleCase).join(" ") : "");
    }
    return text.split(/\s+/).map(titleCase).join(" ");
  }
  function getProfileRegions(profile) {
    var source = profile && Array.isArray(profile.wilayah)
      ? profile.wilayah
      : Object.keys(dusunRT).map(function (dusun) { return { dusun: dusun, rt: dusunRT[dusun] }; });
    var regions = source.map(function (region) {
      return {
        dusun: String(region && region.dusun || "").trim(),
        rt: Array.isArray(region && region.rt) ? region.rt.map(function (rt) { return normalizeRtValue(rt); }).filter(Boolean) : []
      };
    }).filter(function (region) { return region.dusun && region.rt.length; });
    return regions.length ? regions : Object.keys(dusunRT).map(function (dusun) { return { dusun: dusun, rt: dusunRT[dusun].slice() }; });
  }
  function normalizeRtValue(value) {
    var digits = String(value === undefined || value === null ? "" : value).replace(/[^0-9]/g, "");
    return digits;
  }
  function rtKey(value) {
    return normalizeRtValue(value).replace(/^0+(?=\d)/, "");
  }
  function parseRtInput(value) {
    var seen = {};
    return String(value || "").split(/[,;]/).map(function (item) { return normalizeRtValue(item); }).filter(function (item) {
      if (!item) return false;
      var key = rtKey(item);
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }
  function parseProfileRegions(form) {
    var rows = Array.prototype.slice.call(form.querySelectorAll(".region-editor"));
    var regions = [];
    var seen = {};
    for (var index = 0; index < rows.length; index++) {
      var dusun = rows[index].querySelector(".region-dusun").value.trim();
      var rt = parseRtInput(rows[index].querySelector(".region-rt").value);
      var key = dusun.toLowerCase();
      if (!dusun || !rt.length) {
        return { regions: [], error: "Isi nama dusun dan minimal satu nomor RT (angka) pada setiap baris." };
      }
      if (seen[key]) {
        return { regions: [], error: "Nama dusun tidak boleh berulang." };
      }
      seen[key] = true;
      regions.push({ dusun: dusun, rt: rt });
    }
    return regions.length ? { regions: regions, error: "" } : { regions: [], error: "Tambahkan minimal satu dusun beserta RT-nya." };
  }
  function readProfileRegionInputs(form) {
    return Array.prototype.map.call(form.querySelectorAll(".region-editor"), function (row) {
      return {
        dusun: row.querySelector(".region-dusun").value.trim(),
        rt: parseRtInput(row.querySelector(".region-rt").value)
      };
    });
  }
  function regionByName(regions, name) {
    var key = normalizeRegionValue(name);
    if (!key) return null;
    return regions.filter(function (region) { return normalizeRegionValue(region.dusun) === key; })[0] || null;
  }
  function normalizeRegionValue(value) {
    return String(value || "").trim().replace(/\s+/g, " ").toUpperCase();
  }
  function conditionValues(value) {
    if (Array.isArray(value)) return value.filter(Boolean);
    return String(value || "").split(/ \+ | \| /).filter(Boolean);
  }
  // Nilai kondisi disimpan dengan ejaan lama "Bumil RESTI" agar data dan
  // cadangan yang sudah ada tetap terbaca. Tampilan memakai ejaan Juknis
  // "Bumil Resti" tanpa mengubah nilai tersimpan.
  function conditionLabel(value) {
    return String(value === undefined || value === null ? "" : value).replace(/Bumil RESTI/g, "Bumil Resti");
  }
  function conditionItems(kind) {
    return conditions[kind].map(function (value) { return { value: value, label: conditionLabel(value) }; });
  }
  var allRecordsCache = null;

  function quarterStartMonth(month) {
    if (!month || month.length < 7) return month;
    var year = month.slice(0, 4);
    var quarter = Math.ceil(Number(month.slice(5, 7)) / 3);
    var start = (quarter - 1) * 3 + 1;
    return year + "-" + String(start).padStart(2, "0");
  }

  function periodMonths(month) {
    if (!month || month.length < 7) return [];
    var year = Number(month.slice(0, 4));
    var start = Number(month.slice(5, 7)) <= 6 ? 1 : 7;
    var list = [];
    for (var index = 0; index < 6; index++) {
      list.push(year + "-" + String(start + index).padStart(2, "0"));
    }
    return list;
  }

  // Nifas otomatis: berlaku sejak bulan kelahiran anak tercatat.
  function autoNifas(target, month) {
    if (!target || !target.tgl_lahir_anak) return false;
    var born = EHDWUmur.parse(target.tgl_lahir_anak);
    if (!born) return false;
    return month >= monthKey(born);
  }

  // Status keluarga Rentan ditetapkan otomatis dari kondisi anggota keluarga.
  // Bila belum ada anggota yang tertaut, status yang tersimpan tetap dipakai.
  function familyCondition(target, month, statusRows, data) {
    var familyKey = String(target.nik_kk || target.no_kk || "");
    if (!data || !familyKey) return "";
    var hasMember = false;
    var rentan = false;
    ["anak", "remaja", "ibu"].forEach(function (kind) {
      (data[kind] || []).forEach(function (member) {
        var memberFamily = String(member.keluarga_id || member.no_kk || "");
        if (memberFamily !== familyKey) return;
        hasMember = true;
        var condition = conditionForMonth(kind, member, month, statusRows);
        var values = conditionValues(condition).concat(conditionValues(member.kondisi));
        if (kind === "anak" && condition && condition !== "Normal") rentan = true;
        if (kind === "remaja" && values.indexOf("Anemia") >= 0) rentan = true;
        if (kind === "ibu" && (values.indexOf("Bumil KEK") >= 0 || values.indexOf("Bumil RESTI") >= 0)) rentan = true;
      });
    });
    return hasMember ? (rentan ? "Rentan" : "Normal") : "";
  }

  // Status gizi anak dicatat per triwulan (setiap 3 bulan). Baris lama yang
  // tersimpan per bulan tetap terbaca sebagai cadangan.
  function conditionRecordForMonth(kind, target, month, statusRows) {
    var key = String(targetKey(kind, target));
    var rows = (statusRows || []).filter(function (row) {
      return row.kategori === kind && String(row.nik_sasaran) === key;
    });
    if (kind === "anak") {
      var start = quarterStartMonth(month);
      var exact = rows.filter(function (row) { return row.bulan_pemantauan === start; })[0];
      if (exact) return exact;
      var qMonths = quarterMonths(month);
      var inQuarter = rows.filter(function (row) { return qMonths.indexOf(row.bulan_pemantauan) >= 0; });
      inQuarter.sort(function (left, right) {
        return String(left.bulan_pemantauan) < String(right.bulan_pemantauan) ? 1 : -1;
      });
      return inQuarter[0] || null;
    }
    return rows.filter(function (row) { return row.bulan_pemantauan === month; })[0] || null;
  }

  function conditionForMonth(kind, target, month, statusRows) {
    if (!conditions[kind].length) return "Normal";
    if (kind === "ibu" && autoNifas(target, month)) return "Nifas";
    if (kind === "keluarga" && allRecordsCache) {
      var autoFamily = familyCondition(target, month, statusRows, allRecordsCache);
      if (autoFamily) return autoFamily;
    }
    var record = conditionRecordForMonth(kind, target, month, statusRows);
    var value = record ? record.kondisi : target.kondisi || "";
    if (kind === "ibu") {
      var values = conditionValues(value);
      return values.length ? values.join(" + ") : "Normal";
    }
    return conditionValues(value)[0] || "";
  }
  function conditionFallback(kind) {
    return kind === "ibu" || !conditions[kind].length ? "Normal" : "Belum dinilai";
  }
  var conditionClasses = {
    "Normal": "condition-normal",
    "Rentan": "condition-rentan",
    "Gizi Kurang": "condition-gizi-kurang",
    "Gizi Buruk": "condition-gizi-buruk",
    "Stunting": "condition-stunting",
    "Anemia": "condition-anemia",
    "Bumil KEK": "condition-bumil-kek",
    "Bumil RESTI": "condition-bumil-resti",
    "Nifas": "condition-nifas"
  };
  function conditionClass(value) {
    return conditionClasses[value] || "condition-other";
  }
  function statusRecordId(kind, target, month) {
    return kind + ":" + String(targetKey(kind, target)) + ":" + month;
  }
  function monitoringMonth(row) {
    return row.bulan_pemantauan || String(row.tgl_pemantauan || "").slice(0, 7);
  }
  function params() { return new URLSearchParams(window.location.search); }
  function link(path, query) { return root + path + (query ? "?" + query : ""); }
  // Aplikasi harus selalu dimulai dari index.html ketika dibuka kembali
  // setelah ditutup. sessionStorage dipakai sebagai penanda sesi berjalan
  // karena isinya otomatis hilang saat tab/jendela aplikasi ditutup.
  var sessionFlag = "ehdw_app_running";
  function appSessionActive() {
    try { return window.sessionStorage.getItem(sessionFlag) === "1"; }
    catch (error) { return true; }
  }
  function markAppSession() {
    try { window.sessionStorage.setItem(sessionFlag, "1"); }
    catch (error) { /* mode penyimpanan dibatasi, abaikan */ }
  }

  // Pemindahan Remaja → Catin baru diselesaikan setelah formulir Catin
  // disimpan. Penanda ini memberi tahu pengguna bila ia kembali sebelum
  // formulir selesai, sehingga data Remaja tidak hilang tanpa pemberitahuan.
  var transferPendingKey = "ehdw_catin_transfer_pending";
  function setTransferPending(nik) {
    try { window.sessionStorage.setItem(transferPendingKey, String(nik || "")); }
    catch (error) { /* abaikan */ }
  }
  function clearTransferPending() {
    try { window.sessionStorage.removeItem(transferPendingKey); }
    catch (error) { /* abaikan */ }
  }
  function pendingTransferNik() {
    try { return window.sessionStorage.getItem(transferPendingKey) || ""; }
    catch (error) { return ""; }
  }
  function notifyPendingTransfer(kind, key) {
    if (kind !== "remaja") return;
    var pending = pendingTransferNik();
    if (!pending || String(pending) !== String(key)) return;
    clearTransferPending();
    EHDWUI.toast("Pemindahan ke Calon Pengantin belum diselesaikan. Data tetap tersimpan di Remaja Putri.", "warn", { duration: 7000 });
  }
  var unsaved = { active: false };
  window.addEventListener("beforeunload", function (event) {
    if (!unsaved.active) return;
    event.preventDefault();
    event.returnValue = "";
    return "";
  });

  function hasUnsavedChanges() { return unsaved.active; }
  function setUnsavedChanges(value) { unsaved.active = !!value; }
  function askBeforeLeave(proceed) {
    if (!unsaved.active) { proceed(); return; }
    EHDWUI.modal({
      title: "Perubahan belum disimpan",
      message: "Isian pada formulir ini akan hilang jika Anda meninggalkan halaman. Lanjutkan?",
      cancelText: "Tetap di sini",
      confirmText: "Tinggalkan",
      onCancel: function () { unsaved.active = true; },
      onConfirm: function () {
        unsaved.active = false;
        proceed();
      }
    });
  }
  function guardUnsaved(form) {
    if (!form) return;
    var mark = function () { unsaved.active = true; };
    form.addEventListener("input", mark);
    form.addEventListener("change", mark);
  }

  function getAppParentUrl() {
    var currentParams = params();
    var kind = currentParams.get("kategori") || (document.body.dataset && document.body.dataset.category);

    // 1. Data Sasaran
    if (page === "data-edit" || page === "data-delete") {
      var nik = currentParams.get("nik");
      if (nik) {
        return link("data-sasaran/detail.html", "kategori=" + encodeURIComponent(kind || "") + "&nik=" + encodeURIComponent(nik));
      }
      return kind ? link("data-sasaran/" + kind + ".html") : link("data-sasaran/index.html");
    }
    if (page === "data-detail") {
      return kind ? link("data-sasaran/" + kind + ".html") : link("data-sasaran/index.html");
    }
    if (page === "data-list") {
      return link("data-sasaran/index.html");
    }
    if (page === "data-index") {
      return link("dashboard.html");
    }

    // 2. Pemantauan
    if (page === "monitor-list" && currentParams.get("nik")) {
      return link("pemantauan/" + kind + ".html");
    }
    if (page === "monitor-list") {
      return link("pemantauan/index.html");
    }
    if (page === "monitor-index") {
      return link("dashboard.html");
    }

    // 3. Tambah Data
    if (page === "tambah-form") {
      return link("tambah-data/index.html");
    }
    if (page === "tambah-index") {
      return link("dashboard.html");
    }

    // 4. Ekspor / Impor
    if (page === "export") {
      return link("dashboard.html");
    }

    // 5. Profil / Pengaturan
    if (page === "profile" || page === "edit-profile") {
      return link("dashboard.html");
    }

    // 6. Login
    if (page === "login") {
      return link("index.html");
    }

    return link("dashboard.html");
  }

  window.handleAppBack = function () {
    var modalBackdrop = document.querySelector(".modal-backdrop");
    if (modalBackdrop) {
      var cancelBtn = modalBackdrop.querySelector(".modal-cancel") || modalBackdrop.querySelector("button");
      if (cancelBtn) cancelBtn.click();
      else modalBackdrop.remove();
      return true;
    }
    if (page === "dashboard" || page === "index") {
      return false;
    }
    var backBtn = document.getElementById("back-button");
    if (backBtn) {
      backBtn.click();
      return true;
    }
    window.location.replace(link("dashboard.html"));
    return true;
  };

  function appVersion() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.appVersion === "function") {
        var fromApp = String(window.AndroidBridge.appVersion() || "").trim();
        if (fromApp) return fromApp;
      }
    } catch (error) { /* bukan di aplikasi Android */ }
    return "1.0";
  }
  function appVersionLabel() {
    var version = appVersion();
    return /^v/i.test(version) ? version : "v" + version;
  }
  function headerContextMarkup() {
    var activeYear = new Date().getFullYear();
    try {
      if (window.EHDWCloud && typeof window.EHDWCloud.getTahunPendataan === "function") activeYear = window.EHDWCloud.getTahunPendataan().year;
    } catch (error) { /* pakai tahun berjalan */ }
    // Versi aplikasi tidak ditampilkan di header Beranda (ada di kartu
    // "Tentang Aplikasi" pada Pengaturan Umum) agar kapsul tahun sejajar
    // dengan judul dan ikon pengaturan.
    return '<div class="header-context" role="group" aria-label="Tahun pendataan ' + esc(activeYear) + '">' +
      '<span class="header-year" id="header-year" title="Tahun Pendataan">' + esc(activeYear) + '</span>' +
      '</div>';
  }
  function setPage(title, content, nav, header) {
    var dashboardHeader = page === "dashboard";
    var hideSettingsAction = page === "edit-profile" || page === "profile" || page === "login";
    var leftAction = dashboardHeader
      ? headerContextMarkup()
      : '<button class="back-button" type="button" id="back-button" aria-label="Kembali">' + icon("back") + '</button>';
    var rightAction = hideSettingsAction
      ? '<span class="header-spacer" aria-hidden="true"></span>'
      : '<a class="header-action" href="' + link("edit-profil.html") + '" aria-label="Pengaturan Umum">' + icon("settings") + '</a>';
    var headerClass = "app-header" + (dashboardHeader ? " has-context" : "");
    var headerMarkup = header === false ? "" : '<header class="' + headerClass + '">' + leftAction + '<h1>' + esc(title) + '</h1>' + rightAction + '</header>';
    var skipLink = '<a class="skip-link" href="#main-content">Lewati ke konten utama</a>';
    app.innerHTML = '<div class="app-shell' + (page === "index" ? " landing-shell" : "") + '">' + skipLink + headerMarkup + '<main id="main-content" class="page-content' + (page === "index" ? " landing-content" : "") + '" tabindex="-1">' + content + '</main>' + (nav === false ? "" : bottomNav()) + "</div>";
    var backButton = document.getElementById("back-button");
    if (backButton) backButton.addEventListener("click", function () {
      askBeforeLeave(function () {
        var parentUrl = getAppParentUrl();
        window.location.replace(parentUrl);
      });
    });
    var shell = app.querySelector(".app-shell");
    if (shell && !shell.dataset.leaveGuard) {
      shell.dataset.leaveGuard = "1";
      shell.addEventListener("click", function (event) {
        if (!unsaved.active) return;
        var anchor = event.target.closest("a[href]");
        if (!anchor) return;
        var href = anchor.getAttribute("href");
        if (!href || href.charAt(0) === "#" || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
        event.preventDefault();
        askBeforeLeave(function () {
          unsaved.active = false;
          window.location.href = anchor.href;
        });
      });
    }
  }
  function bottomNav() {
    var destinations = [
      ["dashboard.html", "home", "Beranda", "dashboard"],
      ["tambah-data/index.html", "add", "Tambah", "tambah"],
      ["pemantauan/index.html", "check", "Pantau", "pemantauan"],
      ["data-sasaran/index.html", "chart", "Data", "data"],
      ["export.html", "export", "Ekspor", "export"]
    ];
    var active = page === "dashboard" ? "dashboard" : page.indexOf("tambah") === 0 ? "tambah" : page.indexOf("monitor") === 0 || page.indexOf("pantau") === 0 ? "pemantauan" : page.indexOf("data") === 0 ? "data" : page === "export" ? "export" : "";
    return '<nav class="bottom-nav" aria-label="Navigasi utama">' + destinations.map(function (item) {
      var current = active === item[3];
      return '<a href="' + link(item[0]) + '" class="' + (current ? "active" : "") + '"' + (current ? ' aria-current="page"' : "") + '>' + icon(item[1], "nav-icon") + '<span>' + item[2] + "</span></a>";
    }).join("") + "</nav>";
  }

  function monthKey(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
  }
  function tahunPendataanYear() {
    try {
      if (window.EHDWCloud && typeof window.EHDWCloud.getTahunPendataan === "function") return window.EHDWCloud.getTahunPendataan().year;
    } catch (error) { /* pakai tahun berjalan */ }
    return new Date().getFullYear();
  }
  // Pilihan bulan di semua pemilih (rekap Beranda, Data Sasaran, Pemantauan,
  // Detail) dibatasi ke Tahun Pendataan aktif. Tahun berjalan berhenti di bulan
  // sekarang; tahun lain menampilkan Januari–Desember tahun tersebut.
  function monthOptions() {
    var now = new Date();
    var year = tahunPendataanYear();
    var lastMonth = year === now.getFullYear() ? now.getMonth() + 1 : 12;
    var values = [];
    for (var month = 1; month <= lastMonth; month++) {
      values.push({ value: year + "-" + String(month).padStart(2, "0"), label: monthsShort[month - 1] + " " + year });
    }
    return values.reverse();
  }
  function defaultMonth() {
    var options = monthOptions();
    return options.length ? options[0].value : monthKey(new Date());
  }
  function shiftMonth(value, shift) {
    var parts = value.split("-");
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1 + shift, 1);
    return monthKey(date);
  }
  function monthLabel(value) {
    var parts = value.split("-");
    return monthsShort[Number(parts[1]) - 1] + " " + parts[0];
  }
  function quarterMonths(value) {
    return window.EHDWIndicators && typeof window.EHDWIndicators.getQuarterMonths === "function"
      ? window.EHDWIndicators.getQuarterMonths(value)
      : [];
  }
  function periodRangeLabel(month, span) {
    var parts = String(month || "").split("-");
    var year = Number(parts[0]);
    var monthNumber = Number(parts[1]);
    var startMonth = span === 6
      ? (monthNumber <= 6 ? 1 : 7)
      : (Math.ceil(monthNumber / 3) - 1) * 3 + 1;
    var endMonth = startMonth + span - 1;
    function label(number) { return monthsLong[number - 1] + " " + year; }
    return label(startMonth) + " - " + label(endMonth);
  }
  function indicatorPeriodLabel(item, month, period) {
    var parts = String(month || "").split("-");
    var year = parts[0];
    var monthNumber = Number(parts[1]);
    if (item.monthly) return " Pada Bulan " + monthsLong[monthNumber - 1] + " " + year;
    if (item.period) return " Pada Bulan " + periodRangeLabel(month, 6);
    if (item.schedule === "quarterly") return " Pada Bulan " + periodRangeLabel(month, 3);
    return "";
  }
  function renderTrendChart(canvas, labels, datasets, customOptions) {
    if (!window.Chart) throw new Error("Grafik belum dapat ditampilkan. Muat ulang aplikasi.");
    if (activeChart) {
      activeChart.destroy();
      activeChart = null;
    }
    customOptions = customOptions || {};
    var context = canvas.getContext("2d");
    activeChart = new Chart(context, {
      type: "line",
      data: {
        labels: labels,
        datasets: datasets.map(function (dataset, index) {
          var color = dataset.color || ["#2e7d32", "#1565c0", "#f59e0b", "#8b5cf6", "#e05d44"][index % 5];
          return {
            label: dataset.label,
            data: dataset.data,
            borderColor: color,
            backgroundColor: dataset.fill ? color + "22" : color,
            fill: !!dataset.fill,
            tension: 0.35,
            borderWidth: 2.5,
            pointRadius: dataset.data.length > 8 ? 0 : 3,
            pointHoverRadius: 5,
            pointBackgroundColor: "#fff",
            pointBorderWidth: 2
          };
        })
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: "index" },
        plugins: {
          legend: { display: datasets.length > 1, position: "bottom", labels: { usePointStyle: true, boxWidth: 7, boxHeight: 7, padding: 12, color: "#667085", font: { size: 10 } } },
          tooltip: {
            backgroundColor: "#1d3323",
            padding: 11,
            displayColors: true,
            usePointStyle: true,
            callbacks: {
              label: function (context) {
                var ds = datasets[context.datasetIndex] || {};
                var val = context.parsed.y;
                var suffix = customOptions.unit ? " " + customOptions.unit : "";
                var line = " " + ds.label + ": " + formatNumber(val) + suffix;
                if (ds.deltas && ds.deltas[context.dataIndex] > 0) {
                  line += " (+" + formatNumber(ds.deltas[context.dataIndex]) + " baru)";
                }
                return line;
              }
            }
          }
        },
        scales: {
          x: { grid: { display: false }, border: { display: false }, ticks: { color: "#829087", maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { size: 10 } } },
          y: { beginAtZero: true, suggestedMax: 4, grid: { color: "rgba(116,139,121,0.08)", drawTicks: false }, border: { display: false, dash: [3, 5] }, ticks: { color: "#829087", precision: 0, padding: 8, font: { size: 10 } } }
        }
      }
    });
  }
  function renderCategoryChart(canvas, labels, values, colors, onSelectCategory, tooltipExtra) {
    if (!window.Chart) throw new Error("Grafik belum dapat ditampilkan. Muat ulang aplikasi.");
    if (activeChart) {
      activeChart.destroy();
      activeChart = null;
    }
    activeChart = new Chart(canvas.getContext("2d"), {
      type: "bar",
      data: {
        labels: labels,
        datasets: [{
          label: "Total sasaran",
          data: values,
          backgroundColor: colors,
          borderColor: colors,
          borderWidth: 1,
          borderRadius: 6,
          maxBarThickness: 32,
          minBarLength: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        layout: {
          padding: { top: 14, bottom: 0, left: 0, right: 0 }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1d3323",
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: function (context) {
                var val = context.parsed.y;
                var extra = typeof tooltipExtra === "function" ? tooltipExtra(context.dataIndex) : "";
                return " " + formatNumber(val) + " sasaran" + (extra ? " " + extra : "");
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { display: false }
          },
          y: {
            beginAtZero: true,
            suggestedMax: 4,
            grid: { color: "rgba(116,139,121,0.08)", drawTicks: false },
            border: { display: false },
            ticks: { display: false }
          }
        },
        onClick: function (event, elements) {
          if (elements && elements.length > 0 && typeof onSelectCategory === "function") {
            onSelectCategory(elements[0].index);
          }
        }
      },
      plugins: [{
        id: "barValueTop",
        afterDatasetsDraw: function (chart) {
          var ctx = chart.ctx;
          chart.data.datasets.forEach(function (dataset, i) {
            var meta = chart.getDatasetMeta(i);
            meta.data.forEach(function (bar, index) {
              var val = dataset.data[index];
              if (val > 0) {
                ctx.save();
                ctx.fillStyle = colors[index] || "#829087";
                ctx.font = "bold 11px sans-serif";
                ctx.textAlign = "center";
                ctx.fillText(String(val), bar.x, bar.y - 4);
                ctx.restore();
              }
            });
          });
        }
      }]
    });
  }
  function normalizedMonth(value) {
    return monthOptions().some(function (option) { return option.value === value; }) ? value : defaultMonth();
  }
  function isInMonth(value, month) {
    return String(value || "").slice(0, 7) === month;
  }
  function createdByMonth(row, month) {
    var createdMonth = String(row && row.created_at || "").slice(0, 7);
    return !createdMonth || createdMonth <= month;
  }
  function readAllRecords() {
    return Promise.all(Object.keys(categoryInfo).map(function (key) {
      return EHDWDB.all(categoryInfo[key].store).then(function (rows) { return [key, rows]; });
    })).then(function (entries) {
      var result = {};
      entries.forEach(function (entry) { result[entry[0]] = entry[1]; });
      allRecordsCache = result;
      return result;
    });
  }
  function getProfile() {
    return EHDWDB.all("profil").then(function (profiles) { return profiles[0] || null; });
  }
  function ensureProfile() {
    return getProfile().then(function (profile) {
      if (!profile && page !== "profile" && page !== "index" && page !== "login") {
        window.location.href = link("profile.html");
        return null;
      }
      return profile;
    });
  }
  // Pesan mentah dari browser (mis. QuotaExceededError) tidak ditampilkan
  // langsung ke pengguna. Hanya pesan aplikasi yang sudah ramah yang dipakai.
  function friendlyError(error) {
    var message = error && error.message ? String(error.message) : "";
    if (!message) return "Terjadi kesalahan penyimpanan. Coba lagi.";
    if (/quota|storage|penyimpanan|kapasitas/i.test(message)) return "Penyimpanan perangkat penuh atau tidak dapat diakses. Kosongkan ruang lalu coba lagi.";
    if (/tab lain|blocked/i.test(message)) return message;
    if (/^[A-Za-z]+Error\b/.test(message)) return "Terjadi kesalahan saat membuka data. Coba lagi.";
    return message;
  }
  function pageError(error) {
    if (app) {
      app.innerHTML = '<main class="app-shell page-content"><div class="error-banner"><strong>Data belum dapat dibuka.</strong><p>' + esc(friendlyError(error)) + '</p><button class="button secondary" type="button" id="reload-button">Coba lagi</button></div></main>';
      var reload = document.getElementById("reload-button");
      if (reload) reload.addEventListener("click", function () { window.location.reload(); });
    }
  }

  function fieldMarkup(field, value) {
    var id = "field-" + field.name;
    var labelId = id + "-label";
    var required = field.required === false ? "" : ' <span class="required">*</span>';
    var labelTarget = field.type === "date" ? id + "-picker-input" : field.type === "dropdown" ? id + "-select" : id;
    // Radio dan field terkunci tidak punya satu kontrol teks untuk dituju label,
    // jadi judulnya dirender sebagai teks dan dihubungkan lewat aria-labelledby.
    var labelMarkup = field.type === "radio" || field.type === "readonly"
      ? '<span class="field-title" id="' + labelId + '">' + esc(field.label) + required + "</span>"
      : '<label for="' + labelTarget + '" id="' + labelId + '">' + esc(field.label) + required + "</label>";
    var markup = '<div class="form-field" data-field="' + esc(field.name) + '">' + labelMarkup;
    if (field.type === "readonly") {
      markup += '<div class="readonly-value locked-info"><span>' + esc(field.value) + "</span>" + icon("lock") + "</div>";
    } else if (field.type === "textarea") {
      markup += '<textarea class="text-input" id="' + id + '" name="' + esc(field.name) + '" rows="' + (field.rows || 4) + '">' + esc(value || "") + "</textarea>";
    } else if (field.type === "date") {
      markup += '<div class="date-picker-host" id="' + id + '-picker"></div><input type="hidden" id="' + id + '" name="' + esc(field.name) + '" value="' + esc(value || "") + '">';
      markup += '<div class="helper">Ketik tanggal dengan format DD/MM/YYYY.</div>';
      markup += '<div class="helper age-output" id="' + id + '-age"></div>';
    } else if (field.type === "dropdown") {
      markup += '<div class="choice-host" id="' + id + '-choice"></div><input type="hidden" id="' + id + '" name="' + esc(field.name) + '" value="' + esc(value || "") + '">';
    } else if (field.type === "radio") {
      markup += '<div class="choice-host" id="' + id + '-choice" role="radiogroup" aria-labelledby="' + labelId + '"></div><input type="hidden" id="' + id + '" name="' + esc(field.name) + '" value="' + esc(value || "") + '">';
    } else if (field.type === "number") {
      markup += '<div class="number-control"><button class="step-button" type="button" data-step="-1" aria-label="Kurangi">' + icon("minus") + '</button><input class="text-input" id="' + id + '" name="' + esc(field.name) + '" type="text" inputmode="numeric" pattern="[0-9]*" value="' + esc(value || "") + '" data-min="' + (field.min || 1) + '"><button class="step-button" type="button" data-step="1" aria-label="Tambah">' + icon("plus") + "</button></div>";
    } else {
      var inputType = field.inputType || "text";
      markup += '<input class="text-input" id="' + id + '" name="' + esc(field.name) + '" type="' + inputType + '" value="' + esc(value || "") + '" maxlength="' + (field.maxLength || 100) + '"' + (field.readonly ? " readonly" : "") + (field.inputmode ? ' inputmode="' + field.inputmode + '"' : "") + ">";
    }
    if (field.linkParent) markup += '<div class="helper">Anggota akan otomatis terhubung ke keluarga berdasarkan Nomor KK.</div><div class="family-link-note" id="family-link-note"></div>';
    if (field.helper) markup += '<div class="helper">' + esc(field.helper) + "</div>";
    return markup + '<div class="error-message" data-error="' + esc(field.name) + '" aria-live="polite"></div></div>';
  }

  var collapsibleSectionCount = 0;
  // Membuat seksi dengan judul yang dapat dibuka-tutup. Isi `body` sudah
  // berupa HTML jadi pemanggil bertanggung jawab meng-escape teks dinamis.
  function collapsibleSection(options) {
    var id = "collapsible-body-" + (++collapsibleSectionCount);
    var tag = options.tag || "section";
    var level = options.level || "h2";
    var badge = options.badge === undefined || options.badge === null || options.badge === ""
      ? ""
      : '<span class="badge' + (options.badgeClass ? " " + options.badgeClass : "") + '">' + options.badge + "</span>";
    return "<" + tag + ' class="' + esc(options.className || "") + '"' + (options.id ? ' id="' + esc(options.id) + '"' : "") +
      ' data-collapsible data-collapsible-key="' + esc(options.key || id) + '">' +
      "<" + level + ' class="collapsible-heading"><button class="collapsible-toggle" type="button" aria-expanded="false" aria-controls="' + id + '">' +
      '<span class="collapsible-label">' + (options.eyebrow ? '<span class="eyebrow">' + esc(options.eyebrow) + "</span>" : "") +
      '<span class="collapsible-title">' + esc(options.title) + "</span></span>" +
      '<span class="collapsible-side">' + badge + '<span class="collapsible-chevron" aria-hidden="true">' + icon("chevron") + "</span></span>" +
      "</button></" + level + '><div class="collapsible-body" id="' + id + '" hidden>' + options.body + "</div></" + tag + ">";
  }

  function suggestKaderId() {
    var suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    return "KDR-" + suffix;
  }

  function ensureKaderId(profile) {
    var id = profile && String(profile.kader_id || "").trim();
    return id || "KDR-01";
  }

  function applyKaderAudit(record, profile, existing) {
    var kaderId = ensureKaderId(profile);
    var kaderName = (profile && profile.nama_kpm) || "";
    record.created_by_id = (existing && existing.created_by_id) || record.created_by_id || kaderId;
    record.created_by_name = (existing && existing.created_by_name) || record.created_by_name || (existing && existing.nama_kpm) || kaderName;
    record.updated_by_id = kaderId;
    record.updated_by_name = kaderName;
    if (!record.status_data) record.status_data = "aktif";
    return record;
  }

  function createProfilePage(existing) {
    var editing = !!existing;
    var regions = getProfileRegions(existing);
    var defaultKaderId = editing ? (existing.kader_id || suggestKaderId()) : suggestKaderId();
    var fields = [
      { name: "nama_kpm", label: "Nama KPM", type: "text", maxLength: 50 },
      { name: "kader_id", label: "ID Kader", type: "text", value: defaultKaderId, maxLength: 24, required: false, helper: "Contoh: KDR-01" },
      { name: "kampung", label: "Nama Kampung", type: "text", value: profileDefaults.kampung, maxLength: 80 },
      { name: "posyandu", label: "Nama Posyandu", type: "text", value: profileDefaults.posyandu, maxLength: 80 },
      { name: "paud", label: "Nama PAUD", type: "text", value: profileDefaults.paud, maxLength: 80 }
    ];
    var fieldsMarkup = "";
    fields.forEach(function (field) { fieldsMarkup += fieldMarkup(field, existing && existing[field.name] !== undefined && existing[field.name] !== "" ? existing[field.name] : field.value || ""); });
    var saveRowMarkup = '<div class="button-row form-actions settings-save"><button class="button full" type="submit">' + (editing ? "Simpan Perubahan" : "Simpan Profil") + '</button>' + (editing ? '<a class="button secondary full" href="' + link("dashboard.html") + '">Batal</a>' : "") + "</div>";
    var regionBody = '<p class="helper">Nomor RT diisi angka dan dipisahkan koma, misalnya 001, 002.</p><div id="region-list"></div><button class="button secondary region-add" id="add-region" type="button">' + icon("plus") + ' Tambah dusun</button><div class="error-message" data-error="wilayah" aria-live="polite"></div>' + (editing ? saveRowMarkup : "");
    var markup = '<form id="profile-form" novalidate>';
    if (editing) {
      // Pengaturan Umum memakai kartu lipat seperti "Wilayah sasaran":
      // ringkas saat tertutup, isian baru terbuka setelah kartu diketuk.
      markup += collapsibleSection({
        tag: "section",
        className: "card settings-section profile-settings",
        level: "h2",
        eyebrow: "DATA KADER",
        title: "Profil KPM",
        key: "profil",
        badge: esc(existing.kader_id || defaultKaderId),
        body: '<p class="helper">' + esc(existing.nama_kpm || "-") + (existing.kampung ? " &middot; " + esc(existing.kampung) : "") + '</p>' + fieldsMarkup + saveRowMarkup
      });
    } else {
      markup += '<section class="card"><h2>Profil KPM</h2>' + fieldsMarkup + "</section>";
    }
    markup += collapsibleSection({
      tag: "section",
      className: "card region-settings settings-section",
      level: "h3",
      eyebrow: "PROFIL KPM",
      title: "Wilayah sasaran",
      key: "wilayah",
      badge: esc(regions.length + " dusun"),
      body: regionBody
    });
    if (!editing) markup += saveRowMarkup;
    markup += "</form>";
    var showCloud = editing;
    if (editing) {
      // Tahun Pendataan: membatasi pengambilan data cloud ke tahun aktif.
      var tahunInfo = window.EHDWCloud && window.EHDWCloud.getTahunPendataan ? window.EHDWCloud.getTahunPendataan() : { mode: "auto", year: new Date().getFullYear() };
      markup += collapsibleSection({
        tag: "section",
        className: "card settings-section year-settings",
        level: "h2",
        eyebrow: "CAKUPAN DATA",
        title: "Tahun Pendataan",
        key: "tahun",
        badge: '<span class="badge" id="tahun-badge">' + esc(tahunInfo.mode === "auto" ? tahunInfo.year + " · otomatis" : String(tahunInfo.year)) + '</span>',
        body: '<p class="muted" style="margin-bottom:12px;">Hanya data cloud dari tahun yang dipilih yang diambil ke perangkat ini. Data tahun lain tetap aman di cloud.</p>' +
          '<div class="form-field"><span class="field-title" id="tahun-pendataan-label">Tahun pengambilan data cloud</span><div id="tahun-pendataan"></div></div>' +
          '<p class="helper"><strong>Otomatis</strong> mengikuti tahun berjalan dan berganti sendiri saat tahun baru. Data lokal tidak dihapus saat tahun diubah.</p>'
      });
      // Pengingat bulanan di panel notifikasi HP (hanya Android).
      var reminderOn = localStorage.getItem("ehdw_reminder") === "true";
      markup += collapsibleSection({
        tag: "section",
        className: "card settings-section reminder-settings",
        level: "h2",
        eyebrow: "PENGINGAT",
        title: "Pengingat Bulanan",
        key: "pengingat",
        badge: '<span class="badge" id="reminder-badge">' + (reminderOn ? "Aktif" : "Nonaktif") + '</span>',
        body: '<p class="muted" style="margin-bottom:12px;">Pengingat muncul di panel notifikasi HP pada <strong>5 hari sebelum pergantian bulan</strong> (pukul 08.00) bila pendataan atau pemantauan bulan ini belum selesai.</p>' +
          '<div id="reminder-choice"></div>' +
          '<p class="helper" id="reminder-next"></p>'
      });
      // Seluruh sistem cadangan lokal (snapshot, file JSON, otomatis, riwayat)
      // ditempatkan di Pengaturan Umum, bukan di Beranda atau Ekspor & Impor.
      markup += collapsibleSection({
        tag: "section",
        id: "backup-settings-card",
        className: "card settings-section backup-settings",
        level: "h2",
        eyebrow: "CADANGAN LOKAL",
        title: "Cadangan & Pemulihan Data",
        key: "cadangan",
        badge: '<span class="badge" id="backup-badge">Memuat...</span>',
        body: '<p class="muted" style="margin-bottom:12px;">Cadangan lokal tersimpan di perangkat, bukan di cloud.</p>' +
          '<button id="backup-button" class="button full" type="button">Simpan Cadangan (JSON)</button>' +
          '<div class="form-field" style="margin-top:14px"><label class="button secondary full" for="restore-file">Pilih File Cadangan</label><input id="restore-file" class="file-input" type="file" accept=".json,application/json"></div>' +
          '<div class="form-field"><div id="auto-backup-choice"></div><div class="helper">Otomatis setiap 24 jam, maksimal 14 cadangan.</div></div>' +
          '<h3 style="margin:16px 0 8px; font-size:var(--font-body);">Riwayat Cadangan Otomatis</h3>' +
          '<div id="snapshot-list" class="snapshot-list"><p class="helper">Memuat cadangan...</p></div>'
      });
    }
    if (showCloud) {
      var cloudCfg = window.EHDWCloud.getConfig();
      markup += collapsibleSection({
        tag: "section",
        className: "card cloud-sync-card settings-section",
        level: "h2",
        eyebrow: "FITUR TAMBAHAN",
        title: "Koneksi Cloud (Opsional)",
        key: "cloud",
        badge: '<span class="badge" id="cloud-section-badge">Memuat...</span>',
        body: '<p class="muted" style="margin-bottom:12px;"><strong>Opsional.</strong> Aplikasi tetap berfungsi penuh tanpa cloud. Pilih satu penyedia untuk berbagi data antarkader.</p>' +
        '<div class="form-field"><span class="field-title" id="cloud-provider-label">Penyedia Aktif</span><div id="cloud-provider"></div></div>' +

        '<div data-provider-fields="supabase">' +
          '<div class="cloud-setup-note">' +
            '<strong>Persiapan Supabase (sekali saja):</strong><br>' +
            '1. Buat project gratis di supabase.com.<br>' +
            '2. Buka <em>SQL Editor</em> &rarr; <em>New query</em>.<br>' +
            '3. Ketuk <strong>Lihat SQL Supabase</strong> di bawah, salin SQL, tempel, lalu <em>Run</em>.<br>' +
            '4. Buka <em>Project Settings &gt; API</em>, salin <em>Project URL</em> dan <em>anon public key</em> ke kolom di bawah.<br>' +
            'Jangan memakai <em>service_role key</em> di aplikasi.' +
          '</div>' +
          '<button id="open-schema-modal" class="button secondary full" type="button" style="margin-bottom:6px;">' + icon("info") + ' Lihat SQL Supabase (schema.sql)</button>' +
          '<p class="helper" style="margin:8px 0 12px;">Tidak perlu mencari file — SQL sudah tersedia di tombol di atas.</p>' +
          '<div class="form-field"><label for="cloud-supabase-url">URL Project Supabase</label><input class="text-input" id="cloud-supabase-url" type="url" inputmode="url" placeholder="https://xxxxx.supabase.co" value="' + esc(cloudCfg.supabase_url || "") + '"></div>' +
          '<div class="form-field"><label for="cloud-supabase-key">Anon Public Key</label><input class="text-input" id="cloud-supabase-key" type="password" autocomplete="off" placeholder="eyJhbGciOi..." value="' + esc(cloudCfg.supabase_anon_key || "") + '"></div>' +
        '</div>' +

        '<div data-provider-fields="gas" hidden>' +
          '<div class="cloud-setup-note">' +
            '<strong>Cara Setup Google Sheets:</strong><br>' +
            '1. Buat Spreadsheet kosong &rarr; <em>Extensions &gt; Apps Script</em>.<br>' +
            '2. Tempel skrip dari tombol di bawah, lalu <em>Deploy</em> sebagai Web App (akses: <em>Anyone</em>).<br>' +
            '3. Salin URL Web App dan Kode Desa ke kolom di bawah.' +
          '</div>' +
          '<button id="open-script-modal" class="button secondary full" type="button" style="margin-bottom:12px;">' + icon("info") + ' Lihat Skrip Apps Script</button>' +
          '<div class="form-field"><label for="cloud-url">URL Web App Apps Script</label><input class="text-input" id="cloud-url" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec" value="' + esc(cloudCfg.url || "") + '"></div>' +
          '<div class="form-field"><label for="cloud-token">Kode Desa / Token Keamanan</label><input class="text-input" id="cloud-token" type="text" maxlength="80" placeholder="Contoh: DESA-SINARGADING-2026" value="' + esc(cloudCfg.token || "") + '"></div>' +
          '<div class="form-field"><label for="cloud-pin">PIN Kader (Opsional)</label><input class="text-input" id="cloud-pin" type="password" maxlength="32" placeholder="Kosongkan jika tidak memakai PIN" value="' + esc(cloudCfg.pin || "") + '"></div>' +
          '<div class="form-field"><span class="field-title" id="cloud-policy-label">Kebijakan Konflik NIK</span><div id="cloud-policy"></div></div>' +
        '</div>' +

        '<div data-provider-fields="rest" hidden>' +
          '<div class="cloud-setup-note">' +
            '<strong>REST Kustom (eksperimental):</strong><br>' +
            'Server harus menyediakan <code>/sync/ping</code>, <code>/sync/push</code>, dan <code>/sync/pull</code>.' +
          '</div>' +
          '<div class="form-field"><label for="cloud-rest-url">URL Dasar Server</label><input class="text-input" id="cloud-rest-url" type="url" inputmode="url" placeholder="https://server-anda.example" value="' + esc(cloudCfg.rest_url || "") + '"></div>' +
          '<div class="form-field"><span class="field-title" id="cloud-rest-mode-label">Mode Autentikasi</span><div id="cloud-rest-mode"></div></div>' +
          '<div class="form-field"><label for="cloud-rest-token">Token REST</label><input class="text-input" id="cloud-rest-token" type="password" autocomplete="off" placeholder="Token akses server" value="' + esc(cloudCfg.rest_token || "") + '"></div>' +
        '</div>' +

        '<div class="form-field"><label for="cloud-kode-desa">Kode Desa / Kampung (opsional)</label><input class="text-input" id="cloud-kode-desa" type="text" maxlength="80" placeholder="Otomatis memakai nama kampung di profil" value="' + esc(cloudCfg.kode_desa || "") + '"></div>' +
        '<label style="display:flex; gap:8px; align-items:flex-start; margin:10px 0 4px; font-size:14px;"><input type="checkbox" id="cloud-auto-sync" style="width:auto; margin-top:3px;"' + (cloudCfg.auto_sync !== false ? " checked" : "") + '><span>Sinkron otomatis saat ada perubahan, saat aplikasi dibuka, dan tiap 60 detik.</span></label>' +
        '<div id="cloud-status-box" class="cloud-status-box" role="status" aria-live="polite"></div>' +
        '<div class="cloud-sync-actions" style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:12px;">' +
          '<button id="cloud-test-btn" class="button secondary" type="button">Cek Koneksi</button>' +
          '<button id="cloud-sync-btn" class="button" type="button">' + icon("cloudSync") + ' Sinkronkan Sekarang</button>' +
        '</div>'
      });
    }
    if (editing) {
      // Informasi tentang aplikasi (versi & tahun pendataan aktif).
      var aboutTahun = tahunInfo.mode === "auto" ? tahunInfo.year + " (otomatis)" : String(tahunInfo.year);
      markup += '<section class="card settings-section about-settings-card">' +
        '<span class="eyebrow">INFORMASI</span>' +
        '<h2 style="margin:2px 0 10px;">Tentang Aplikasi</h2>' +
        '<dl class="about-list">' +
          '<div><dt>Nama aplikasi</dt><dd>TUGAS KPM</dd></div>' +
          '<div><dt>Versi</dt><dd id="about-app-version">' + esc(appVersionLabel()) + '</dd></div>' +
          '<div><dt>Tahun Pendataan</dt><dd id="about-tahun-pendataan">' + esc(aboutTahun) + '</dd></div>' +
        '</dl>' +
        '<p class="helper" style="margin-top:10px;">Alat bantu lapangan offline untuk kader KPM dalam pendataan dan pemantauan sasaran. Hasil laporan dilaporkan ke admin desa untuk diinput ke aplikasi eHDW.</p>' +
        '</section>';
      markup += '<section class="card settings-section exit-settings-card"><h2>Keluar Aplikasi</h2><button id="exit-app-button" class="button danger full" type="button">' + icon("logout") + ' <span>Keluar Aplikasi</span></button></section>';
    }
    setPage(editing ? "Pengaturan Umum" : "Buat Profil", markup, editing ? true : false);
    if (editing) {
      wireTahunPendataan();
      wireReminderControls();
      wireBackupControls();
      loadSnapshots();
    }
    if (showCloud) {
      var cloudProviderBlocks = Array.prototype.slice.call(document.querySelectorAll("[data-provider-fields]"));
      var cloudStatusBox = document.getElementById("cloud-status-box");
      var cloudTestBtn = document.getElementById("cloud-test-btn");
      var cloudSyncBtn = document.getElementById("cloud-sync-btn");
      var cloudAutoSync = document.getElementById("cloud-auto-sync");
      var openScriptBtn = document.getElementById("open-script-modal");
      function activeCloudProvider() { return cloudProviderControl.getValue() || "supabase"; }
      var cloudProviderControl = EHDWUI.dropdown(document.getElementById("cloud-provider"), {
        value: cloudCfg.provider || "supabase",
        labelledBy: "cloud-provider-label",
        items: [
          { value: "supabase", label: "Supabase (disarankan)" },
          { value: "gas", label: "Google Sheets (Apps Script)" },
          { value: "rest", label: "REST Kustom (eksperimental)" }
        ],
        onChange: function () { toggleCloudProviderFields(); renderCloudStatus(); }
      });
      var cloudPolicyControl = EHDWUI.dropdown(document.getElementById("cloud-policy"), {
        value: cloudCfg.conflict_policy === "keep_first" ? "keep_first" : "latest_wins",
        labelledBy: "cloud-policy-label",
        items: [
          { value: "latest_wins", label: "Data terbaru menimpa (disarankan)" },
          { value: "keep_first", label: "Pertahankan penginput pertama" }
        ]
      });
      var cloudRestModeControl = EHDWUI.dropdown(document.getElementById("cloud-rest-mode"), {
        value: ["bearer", "apikey", "none"].indexOf(cloudCfg.rest_auth_mode) >= 0 ? cloudCfg.rest_auth_mode : "bearer",
        labelledBy: "cloud-rest-mode-label",
        items: [
          { value: "bearer", label: "Authorization: Bearer token" },
          { value: "apikey", label: "Header apikey" },
          { value: "none", label: "Tanpa token" }
        ]
      });
      function toggleCloudProviderFields() {
        var provider = activeCloudProvider();
        cloudProviderBlocks.forEach(function (block) {
          block.hidden = block.getAttribute("data-provider-fields") !== provider;
        });
      }
      function activeCloudProfile() {
        var nameEl = document.getElementById("field-nama_kpm");
        var kaderEl = document.getElementById("field-kader_id");
        var kampungEl = document.getElementById("field-kampung");
        return Object.assign({}, existing || {}, {
          nama_kpm: (nameEl && nameEl.value.trim()) || (existing && existing.nama_kpm) || "",
          kader_id: ((kaderEl && kaderEl.value.trim()) || (existing && existing.kader_id) || "KDR-01").toUpperCase(),
          kampung: (kampungEl && kampungEl.value.trim()) || (existing && existing.kampung) || profileDefaults.kampung
        });
      }
      function collectCloudInputs() {
        var provider = activeCloudProvider();
        var patch = {
          provider: provider,
          kode_desa: document.getElementById("cloud-kode-desa").value,
          auto_sync: !!(cloudAutoSync && cloudAutoSync.checked)
        };
        if (provider === "supabase") {
          patch.supabase_url = document.getElementById("cloud-supabase-url").value;
          patch.supabase_anon_key = document.getElementById("cloud-supabase-key").value;
        } else if (provider === "gas") {
          patch.url = document.getElementById("cloud-url").value;
          patch.token = document.getElementById("cloud-token").value;
          patch.pin = document.getElementById("cloud-pin").value;
          patch.conflict_policy = cloudPolicyControl.getValue() || "latest_wins";
        } else {
          patch.rest_url = document.getElementById("cloud-rest-url").value;
          patch.rest_auth_mode = cloudRestModeControl.getValue() || "bearer";
          patch.rest_token = document.getElementById("cloud-rest-token").value;
        }
        return patch;
      }
      function renderCloudStatus() {
        var cfg = window.EHDWCloud.getConfig();
        var cloudBadge = document.getElementById("cloud-section-badge");
        if (cloudBadge) {
          if (!window.EHDWCloud.isConfigured(cfg)) cloudBadge.textContent = "Belum diatur";
          else if (cfg.last_sync_status === "error") cloudBadge.textContent = "Gagal sinkron";
          else cloudBadge.textContent = window.EHDWCloud.providerLabels[cfg.provider] || "Aktif";
        }
        cloudStatusBox.className = "cloud-status-box" + (cfg.last_sync_status ? " is-" + cfg.last_sync_status : "");
        var lastLine = cfg.last_sync_at
          ? "Sinkron terakhir: " + esc(formatDay(cfg.last_sync_at)) + " ? " + esc(formatTime(cfg.last_sync_at))
          : "Belum pernah sinkron.";
        var msgLine = cfg.last_sync_message ? "<br>" + esc(cfg.last_sync_message) : "";
        cloudStatusBox.innerHTML = "<strong>" + lastLine + "</strong>" + msgLine + '<span id="cloud-pending-line"></span>';
        window.EHDWCloud.getStatus().then(function (status) {
          var pendingLine = document.getElementById("cloud-pending-line");
          if (!pendingLine) return;
          pendingLine.textContent = status.pending > 0 && !status.syncing
            ? "\n" + status.pending + " perubahan menunggu dikirim."
            : "";
          pendingLine.style.whiteSpace = "pre-line";
        }).catch(function () { /* status bantuan bersifat opsional */ });
      }
      function persistCloudInputs() {
        var saved = window.EHDWCloud.saveConfig(collectCloudInputs());
        if (saved.urlChanged && window.EHDWCloud.isConfigured(saved.config)) {
          EHDWUI.toast("Koneksi cloud berubah. Data lokal akan dikirim ulang ke penyedia aktif.");
        }
        renderCloudStatus();
        return saved.config;
      }
      function setCloudBusy(busy, label) {
        [cloudTestBtn, cloudSyncBtn].forEach(function (btn) { if (btn) btn.disabled = busy; });
        if (busy && label) {
          cloudStatusBox.className = "cloud-status-box is-warn";
          cloudStatusBox.textContent = label;
        }
      }
      if (openScriptBtn) {
        openScriptBtn.addEventListener("click", function () {
          openCodeModal({
            title: "Skrip Google Apps Script (Code.gs)",
            description: '<p class="muted">Salin seluruh kode di bawah ini, lalu tempel ke editor Apps Script di Google Spreadsheet Anda.</p>',
            code: window.EHDWCloud.getAppScriptCode(),
            copyLabel: "Salin Kode",
            copyToast: "Kode Apps Script berhasil disalin!"
          });
        });
      }
      var openSchemaBtn = document.getElementById("open-schema-modal");
      if (openSchemaBtn) {
        openSchemaBtn.addEventListener("click", function () {
          openCodeModal({
            title: "SQL Supabase (schema.sql)",
            description: '<p class="muted"><strong>Cara pakai:</strong> salin seluruh SQL di bawah (tombol <em>Salin SQL</em>), tempel ke <em>SQL Editor &rarr; New query</em> di project Supabase Anda, lalu klik <em>Run</em>. Ini salinan lengkap berkas <code>supabase/schema.sql</code> dan aman dijalankan ulang.</p>',
            code: window.EHDWSupabaseSchema || "",
            copyLabel: "Salin SQL",
            copyToast: "SQL Supabase berhasil disalin!"
          });
        });
      }
      toggleCloudProviderFields();
      renderCloudStatus();
      window.addEventListener("ehdw-cloud-status", renderCloudStatus);
      cloudTestBtn.addEventListener("click", function () {
        persistCloudInputs();
        setCloudBusy(true, "Memeriksa koneksi ke " + (window.EHDWCloud.providerLabels[activeCloudProvider()] || "cloud") + "...");
        window.EHDWCloud.testConnection(activeCloudProfile()).then(function (res) {
          EHDWUI.toast(res.message || "Koneksi berhasil");
        }).catch(function (error) {
          EHDWUI.toast(error.message || "Gagal terhubung ke cloud", "error", { duration: 8000 });
        }).then(function () {
          setCloudBusy(false);
          renderCloudStatus();
        });
      });
      cloudSyncBtn.addEventListener("click", function () {
        persistCloudInputs();
        setCloudBusy(true, "Menyinkronkan data dengan " + (window.EHDWCloud.providerLabels[activeCloudProvider()] || "cloud") + "...");
        window.EHDWCloud.syncNow(activeCloudProfile()).then(function (res) {
          EHDWUI.toast(res.message || "Sinkronisasi selesai");
        }).catch(function (error) {
          EHDWUI.toast(error.message || "Sinkronisasi gagal", "error", { duration: 8000 });
        }).then(function () {
          setCloudBusy(false);
          renderCloudStatus();
        });
      });
    }
    var exitButton = document.getElementById("exit-app-button");
    if (exitButton) {
      exitButton.addEventListener("click", function () {
        EHDWUI.modal({
          title: "Keluar Aplikasi",
          message: unsaved.active
            ? "Perubahan pada pengaturan belum disimpan. Tetap keluar dan tutup aplikasi?"
            : "Apakah Anda yakin ingin keluar dan menutup aplikasi?",
          cancelText: "Batal",
          confirmText: "Keluar",
          onConfirm: function () {
            unsaved.active = false;
            try { window.sessionStorage.removeItem(sessionFlag); } catch (error) { /* abaikan */ }
            if (window.AndroidBridge && typeof window.AndroidBridge.exitApp === "function") {
              window.AndroidBridge.exitApp();
            } else {
              window.close();
              window.location.replace(link("index.html"));
            }
          }
        });
      });
    }
    EHDWUI.collapsibles(document.getElementById("app"));
    if (editing) {
      // Pengaturan Umum bersifat akordeon: membuka satu kartu menutup kartu lain
      // agar halaman tetap ringkas dan tidak menumpuk banyak formulir terbuka.
      var settingsSections = Array.prototype.slice.call(document.querySelectorAll("#app .page-content [data-collapsible]"));
      settingsSections.forEach(function (section) {
        var toggle = section.querySelector(".collapsible-toggle");
        if (!toggle) return;
        toggle.addEventListener("click", function () {
          if (toggle.getAttribute("aria-expanded") !== "true") return;
          settingsSections.forEach(function (other) {
            if (other === section) return;
            var otherToggle = other.querySelector(".collapsible-toggle");
            if (otherToggle && otherToggle.getAttribute("aria-expanded") === "true") otherToggle.click();
          });
        });
      });
    }
    var form = document.getElementById("profile-form");
    var regionList = form.querySelector("#region-list");
    guardUnsaved(form);
    function renderRegionRows() {
      regionList.innerHTML = regions.map(function (region, index) {
        return '<div class="region-editor" data-region-index="' + index + '"><div class="region-editor-fields"><label>Nama Dusun<input class="text-input region-dusun" type="text" maxlength="80" value="' + esc(region.dusun) + '" aria-label="Nama dusun"></label><label>RT pada dusun ini<input class="text-input region-rt" type="text" inputmode="numeric" pattern="[0-9,]*" maxlength="240" value="' + esc(region.rt.join(", ")) + '" placeholder="001, 002" aria-label="Daftar RT"></label></div><button class="button secondary region-remove" type="button" aria-label="Hapus dusun ' + esc(region.dusun) + '">' + icon("minus") + '</button></div>';
      }).join("");
      var badge = document.querySelector(".region-settings .collapsible-side .badge");
      if (badge) badge.textContent = regions.length + " dusun";
    }
    renderRegionRows();
    function revealRegionError() {
      var section = document.querySelector(".region-settings");
      var toggle = section && section.querySelector(".collapsible-toggle");
      if (toggle && toggle.getAttribute("aria-expanded") !== "true") toggle.click();
    }
    regionList.addEventListener("input", function (event) {
      var field = event.target.closest(".region-rt");
      if (!field) return;
      var cleaned = field.value.replace(/[^0-9,]/g, "").replace(/,{2,}/g, ",").replace(/^,/, "");
      if (cleaned !== field.value) field.value = cleaned;
    });
    regionList.addEventListener("change", function (event) {
      var field = event.target.closest(".region-rt");
      if (!field) return;
      field.value = parseRtInput(field.value).join(", ");
    });
    form.querySelector("#add-region").addEventListener("click", function () {
      regions = readProfileRegionInputs(form);
      regions.push({ dusun: "", rt: [] });
      renderRegionRows();
      var inputs = regionList.querySelectorAll(".region-dusun");
      inputs[inputs.length - 1].focus();
    });
    regionList.addEventListener("click", function (event) {
      var removeButton = event.target.closest(".region-remove");
      if (!removeButton) return;
      var row = removeButton.closest(".region-editor");
      var index = Number(row.getAttribute("data-region-index"));
      regions = readProfileRegionInputs(form);
      regions.splice(index, 1);
      renderRegionRows();
      setError(form, "wilayah", "");
    });
    regionList.addEventListener("input", function () {
      var parsed = parseProfileRegions(form);
      if (parsed.error) return;
      regions = parsed.regions;
      setError(form, "wilayah", "");
    });
    form.querySelector("#field-nama_kpm").addEventListener("blur", function () {
      setError(form, "nama_kpm", form.querySelector("#field-nama_kpm").value.trim().length < 3 ? "Nama KPM minimal 3 karakter." : "");
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var nama = form.querySelector("#field-nama_kpm").value.trim();
      var parsedRegions = parseProfileRegions(form);
      regions = parsedRegions.regions;
      setError(form, "wilayah", parsedRegions.error);
      setError(form, "nama_kpm", nama.length < 3 ? "Nama KPM minimal 3 karakter." : "");
      if (parsedRegions.error) revealRegionError();
      if (nama.length < 3 || parsedRegions.error) return;
      var rawKaderId = form.querySelector("#field-kader_id") ? form.querySelector("#field-kader_id").value.trim() : "";
      var profile = Object.assign({}, existing || {}, {
        nama_kpm: nama,
        kader_id: (rawKaderId || defaultKaderId || "KDR-01").toUpperCase(),
        kampung: form.querySelector("#field-kampung").value.trim(),
        wilayah: regions,
        posyandu: form.querySelector("#field-posyandu").value.trim(),
        paud: form.querySelector("#field-paud").value.trim()
      });
      delete profile.dusun;
      delete profile.rt;
      if (!profile.kampung || !profile.posyandu || !profile.paud) {
        ["kampung", "posyandu", "paud"].forEach(function (name) {
          if (!form.querySelector("#field-" + name).value.trim()) setError(form, name, "Bagian ini wajib diisi.");
        });
        return;
      }
      EHDWDB.put("profil", profile).then(function () {
        setUnsavedChanges(false);
        EHDWUI.toast(editing ? "Profil berhasil diperbarui" : "Profil berhasil disimpan");
        window.setTimeout(function () { window.location.replace(link("dashboard.html")); }, 800);
      }).catch(pageError);
    });
  }

  function setError(form, name, message) {
    var error = form.querySelector('[data-error="' + name + '"]');
    var errorId = "error-" + name;
    if (error) {
      error.textContent = message || "";
      if (message && !error.id) error.id = errorId;
      // Bila pesan kesalahan berada di kartu yang terlipat, buka kartunya.
      if (message && error.closest) {
        var hiddenSection = error.closest("[data-collapsible]");
        var hiddenToggle = hiddenSection && hiddenSection.querySelector(".collapsible-toggle");
        if (hiddenToggle && hiddenToggle.getAttribute("aria-expanded") !== "true") hiddenToggle.click();
      }
    }
    var field = form.querySelector('[data-field="' + name + '"]');
    if (field) {
      if (message) field.setAttribute("data-invalid", "true");
      else field.removeAttribute("data-invalid");
    }
    // Hubungkan pesan kesalahan ke kontrol yang terlihat agar pembaca layar
    // mengumumkan alasannya, bukan hanya menandai field merah.
    var group = field ? field.querySelector('[role="radiogroup"], .checkbox-group') : null;
    var control = group || (field ? field.querySelector(".date-picker input, .custom-select, input:not([type='hidden']), textarea, select") : null);
    if (!control) return;
    if (message) {
      control.setAttribute("aria-invalid", "true");
      var described = (control.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (described.indexOf(errorId) < 0) described.push(errorId);
      control.setAttribute("aria-describedby", described.join(" "));
    } else {
      control.removeAttribute("aria-invalid");
      var remaining = (control.getAttribute("aria-describedby") || "").split(/\s+/).filter(function (id) {
        return id && id !== errorId;
      });
      if (remaining.length) control.setAttribute("aria-describedby", remaining.join(" "));
      else control.removeAttribute("aria-describedby");
    }
  }
  function validateValue(field, value) {
    var trimmed = String(value || "").trim();
    if (field.required !== false && !trimmed) return "Bagian ini wajib diisi.";
    if (!trimmed) return "";
    if (field.rule === "nik" && !/^\d{16}$/.test(trimmed)) return "Harus tepat 16 digit angka.";
    if (field.rule === "name" && (trimmed.length < 3 || !/^[A-Za-z\u00C0-\u00FF .'-]+$/.test(trimmed))) return "Nama minimal 3 karakter dan hanya berisi huruf.";
    if (field.rule === "address" && trimmed.length < 5) return "Alamat minimal 5 karakter.";
    if (field.type === "date") {
      var date = EHDWUmur.parse(trimmed);
      if (!date) return "Pilih tanggal yang valid.";
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      if (field.rule === "birth" && date > today) return "Tanggal lahir tidak boleh di masa depan.";
      if (field.rule === "future" && date < today) return "Tanggal tidak boleh di masa lalu.";
    }
    return "";
  }

  // Pesan khusus input tanggal: membedakan isian belum lengkap dan tanggal mustahil
  // (mis. 31/02/2026) supaya pengguna tahu apa yang harus diperbaiki.
  function dateFieldError(control) {
    if (!control || !control.input) return "";
    var digits = String(control.input.value || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.length !== 8) return "Lengkapi tanggal dengan format DD/MM/YYYY.";
    if (control.isInvalid && control.isInvalid()) return "Tanggal tidak valid. Periksa hari, bulan, dan tahun.";
    return "";
  }

  function buildTargetFields(kind, profile) {
    var regions = getProfileRegions(profile);
    var initialDusun = profile.dusun || regions[0].dusun;
    var initialRegion = regionByName(regions, initialDusun);
    if (initialRegion) initialDusun = initialRegion.dusun;
    var initialRt = "";
    if (initialRegion && profile.rt) {
      initialRt = initialRegion.rt.filter(function (rt) { return rtKey(rt) === rtKey(profile.rt); })[0] || "";
    }
    var locationFields = [
      { name: "dusun", label: "Dusun sasaran", type: "dropdown", items: regions.map(function (region) { return region.dusun; }), value: initialDusun },
      { name: "rt", label: "RT sasaran", type: "dropdown", items: initialRegion ? initialRegion.rt : [], value: initialRt }
    ];
    var common = [
      { name: "nik", label: "NIK", rule: "nik", inputmode: "numeric", maxLength: 16 },
      { name: "no_kk", label: "Nomor KK", rule: "nik", inputmode: "numeric", maxLength: 16, linkParent: true },
      { name: "nama", label: "Nama Lengkap", rule: "name", maxLength: 100 },
      { name: "tgl_lahir", label: "Tanggal Lahir", type: "date", rule: "birth" }
    ];
    var byKind = {
      keluarga: [
        { name: "nik_kk", label: "Nomor KK", rule: "nik", inputmode: "numeric", maxLength: 16 },
        { name: "nama_kk", label: "Nama Lengkap Kepala Keluarga", rule: "name", maxLength: 100 },
        ...locationFields,
        { name: "alamat", label: "Detail alamat (opsional)", rule: "address", required: false, maxLength: 200 },
        { name: "no_hp", label: "No. HP (opsional)", required: false }
      ],
      anak: common.concat([
        ...locationFields,
        { name: "jenis_kelamin", label: "Jenis Kelamin", type: "radio", items: ["Laki-laki", "Perempuan"] },
        { name: "nama_ayah", label: "Nama Ayah", rule: "name" },
        { name: "nama_ibu", label: "Nama Ibu", rule: "name" },
        { name: "alamat", label: "Detail alamat (opsional)", rule: "address", required: false },
        { name: "paud", label: "PAUD", type: "readonly", value: profileDefaults.paud },
        { name: "posyandu", label: "Posyandu", type: "readonly", value: profileDefaults.posyandu }
      ]),
      remaja: common.concat([
        ...locationFields,
        { name: "alamat", label: "Detail alamat (opsional)", rule: "address", required: false },
        { name: "posyandu", label: "Posyandu", type: "readonly", value: profileDefaults.posyandu }
      ]),
      catin: common.concat([
        ...locationFields,
        { name: "pernikahan_ke", label: "Pernikahan ke-", type: "number", min: 1 },
        { name: "alamat", label: "Detail alamat (opsional)", rule: "address", required: false },
        { name: "tgl_pernikahan", label: "Tanggal Pernikahan", type: "date" },
        { name: "posyandu", label: "Posyandu", type: "readonly", value: profileDefaults.posyandu }
      ]),
      ibu: common.concat([
        ...locationFields,
        { name: "kehamilan_ke", label: "Kehamilan ke-", type: "number", min: 1 },
        { name: "alamat", label: "Detail alamat (opsional)", rule: "address", required: false },
        { name: "tph", label: "Tanggal Perkiraan Hamil (TPH)", type: "date" },
        { name: "tpl", label: "Tanggal Perkiraan Lahir (TPL)", type: "date", helper: "Dihitung otomatis dari TPH + 280 hari. Anda dapat mengubahnya manual bila perlu." },
        { name: "posyandu", label: "Posyandu", type: "readonly", value: profileDefaults.posyandu }
      ])
    };
    return byKind[kind];
  }

  function initFieldControls(form, fields, record) {
    var controls = {};
    fields.forEach(function (field) {
      var input = form.querySelector("#field-" + field.name);
      if (!input) return;
      if (field.type === "dropdown") {
        controls[field.name] = EHDWUI.dropdown(form.querySelector("#field-" + field.name + "-choice"), {
          id: "field-" + field.name + "-select",
          labelledBy: "field-" + field.name + "-label",
          items: field.items, value: record && record[field.name] !== undefined ? record[field.name] : field.value || "", placeholder: "Pilih...",
          onChange: field.onChange || null
        });
      } else if (field.type === "radio") {
        controls[field.name] = { getValue: function () { return input.value; } };
        EHDWUI.radioGroup(form.querySelector("#field-" + field.name + "-choice"), "radio-" + field.name, field.items, record ? record[field.name] : "", function (value) { input.value = value; });
      } else if (field.type === "date") {
        // TPL dianggap manual hanya bila nilainya berbeda dari TPH + 280 hari.
        // Data lama/impor yang selalu menandai tpl_manual tetap dapat
        // menghitung ulang TPL saat TPH diubah.
        var savedTpl = field.name === "tpl" && record ? String(record.tpl || "") : "";
        var expectedTpl = savedTpl && record.tph ? EHDWUmur.tambahHari(record.tph, 280) : "";
        var tplManual = !!savedTpl && (!expectedTpl || savedTpl !== expectedTpl);
        var datePicker = EHDWUI.datePicker(form.querySelector("#field-" + field.name + "-picker"), record ? record[field.name] : "", function (value) {
          input.value = value;
          updateAgeInfo(form, field.name, value);
          if (field.name === "tph" && !form.querySelector("#field-tpl").dataset.manual) {
            var tpl = EHDWUmur.tambahHari(value, 280);
            form.querySelector("#field-tpl")._picker.setValue(tpl);
            form.querySelector("#field-tpl").value = tpl;
          }
          if (field.name === "tpl") {
            var tphInput = form.querySelector("#field-tph");
            var expected = tphInput && tphInput.value ? EHDWUmur.tambahHari(tphInput.value, 280) : "";
            input.dataset.manual = value && value !== expected ? "true" : "";
          }
        }, 1950, 2035);
        input._picker = datePicker;
        if (field.name === "tpl" && tplManual) input.dataset.manual = "true";
        controls[field.name] = datePicker;
        updateAgeInfo(form, field.name, record ? record[field.name] : "");
      } else if (field.type === "number") {
        controls[field.name] = { getValue: function () { return input.value; } };
        input.addEventListener("input", function () { input.value = input.value.replace(/\D/g, ""); });
        input.parentElement.querySelectorAll("[data-step]").forEach(function (button) {
          button.addEventListener("click", function () {
            var value = Number(input.value || field.min || 1) + Number(button.getAttribute("data-step"));
            input.value = String(Math.max(field.min || 1, value));
            input.dispatchEvent(new Event("input", { bubbles: true }));
          });
        });
      } else {
        controls[field.name] = { getValue: function () { return input.value; } };
      }
      if (field.rule === "nik") {
        input.addEventListener("input", function () { input.value = input.value.replace(/\D/g, ""); });
      }
      input.addEventListener("blur", function () {
        if (field.type === "readonly") return;
        if (field.type === "date") {
          var dateMessage = dateFieldError(controls[field.name]);
          if (dateMessage) {
            setError(form, field.name, dateMessage);
            return;
          }
        }
        setError(form, field.name, validateValue(field, input.value));
      });
    });
    return controls;
  }

  function updateAgeInfo(form, name, value) {
    if (name !== "tgl_lahir") return;
    var output = form.querySelector("#field-tgl_lahir-age");
    if (!output) return;
    var age = EHDWUmur.hitung(value);
    output.textContent = age ? "Umur: " + EHDWUmur.format(age.tahun, age.bulan) : "";
  }

  function createTargetForm(kind, profile) {
    var info = categoryInfo[kind];
    var query = params();
    // Pemindahan Remaja → Catin: formulir Catin dibuka dengan data Remaja,
    // tetapi data Remaja baru dihapus setelah formulir ini disimpan. Pada
    // mode ini parameter nik adalah NIK sumber Remaja, bukan kunci data
    // Catin yang sedang diedit.
    var transferSource = kind === "catin" && query.get("asal") === "remaja" ? query.get("nik") || "" : "";
    var transferMode = !!transferSource;
    var editKey = transferMode ? "" : query.get("nik") || "";
    var editMode = !!editKey;
    var fields = buildTargetFields(kind, profile);
    fields.forEach(function (field) {
      if (field.name === "posyandu") field.value = profile.posyandu || profileDefaults.posyandu;
      if (field.name === "paud") field.value = profile.paud || profileDefaults.paud;
    });
    var loads = [EHDWDB.all(info.store)];
    if (transferMode) loads.push(EHDWDB.get("remaja", transferSource));
    Promise.all(loads).then(function (results) {
      var records = results[0];
      var source = transferMode ? results[1] : null;
      var record = editMode ? records.filter(function (row) { return String(row[info.key]) === editKey; })[0] : null;
      if (editMode && !record) {
        setPage("Data tidak ditemukan", '<section class="card"><p>Data sasaran tidak ditemukan.</p><a class="button" href="' + link("data-sasaran/" + kind + ".html") + '">Kembali ke daftar</a></section>');
        return;
      }
      if (transferMode && !source) {
        clearTransferPending();
        setPage("Data tidak ditemukan", '<section class="card"><p>Data Remaja Putri yang akan dipindahkan tidak ditemukan. Tidak ada data yang diubah.</p><a class="button" href="' + link("data-sasaran/remaja.html") + '">Kembali ke Remaja Putri</a></section>');
        return;
      }
      var prefill = record || (transferMode ? Object.assign({}, source, { pernikahan_ke: source.pernikahan_ke || 1 }) : null);
      if (record || transferMode) fields.forEach(function (field) {
        if (field.name === (kind === "keluarga" ? "nik_kk" : "nik")) field.readonly = true;
      });
      var selectedDusun = prefill && prefill.dusun || profile.dusun;
      var selectedRegion = regionByName(getProfileRegions(profile), selectedDusun);
      var dusunField = fields.filter(function (field) { return field.name === "dusun"; })[0];
      var rtField = fields.filter(function (field) { return field.name === "rt"; })[0];
      var controls;
      if (selectedRegion) {
        rtField.items = selectedRegion.rt;
        dusunField.value = selectedRegion.dusun;
        rtField.value = prefill && prefill.rt
          ? (selectedRegion.rt.filter(function (rt) { return rtKey(rt) === rtKey(prefill.rt); })[0] || "")
          : rtField.value;
      }
      dusunField.onChange = function (value) {
        var region = regionByName(getProfileRegions(profile), value);
        controls.rt.setItems(region ? region.rt : []);
        controls.rt.setValue("");
      };
      var transferNotice = transferMode
        ? '<div class="warning-box">Data ini diisi dari Remaja Putri. Lengkapi tanggal pernikahan untuk menyelesaikan pemindahan. Data Remaja Putri tetap tersimpan sampai formulir ini disimpan.</div>'
        : "";
      var markup = '<section class="card"><h2>' + (editMode ? "Edit Data " : transferMode ? "Pindahkan ke " : "Tambah Data ") + esc(info.title) + '</h2>' + transferNotice + '<form id="target-form" novalidate>';
      fields.forEach(function (field) {
        var value = prefill && prefill[field.name] !== undefined ? prefill[field.name] : field.value || "";
        markup += fieldMarkup(field, value);
      });
      markup += '<div class="form-actions"><button class="button full" type="submit">' + (editMode ? "Simpan Perubahan" : transferMode ? "Simpan & Pindahkan" : "Simpan Data") + "</button>";
      if (transferMode) markup += '<button class="button secondary full" type="button" id="cancel-transfer">Batalkan Pemindahan</button>';
      markup += "</div></form></section>";
      setPage(info.title, markup);
      var form = document.getElementById("target-form");
      controls = initFieldControls(form, fields, prefill);
      guardUnsaved(form);
      if (transferMode) {
        var cancelTransfer = document.getElementById("cancel-transfer");
        if (cancelTransfer) cancelTransfer.addEventListener("click", function () {
          EHDWUI.modal({
            title: "Batalkan pemindahan?",
            message: "Data Remaja Putri tetap tersimpan dan tidak dipindahkan ke Calon Pengantin.",
            cancelText: "Lanjutkan mengisi",
            confirmText: "Batalkan",
            onConfirm: function () {
              setUnsavedChanges(false);
              clearTransferPending();
              window.location.href = link("data-sasaran/detail.html", "kategori=remaja&nik=" + encodeURIComponent(transferSource) + "&batal=1");
            }
          });
        });
      }
      var linkedFamily = null;
      var parentInput = kind === "keluarga" ? null : form.querySelector("#field-no_kk");
      var parentNote = parentInput ? form.querySelector("#family-link-note") : null;
      var lookupTimer;
      function findFamily() {
        if (!parentInput) return Promise.resolve(null);
        var noKK = parentInput.value.trim();
        linkedFamily = null;
        if (!/^\d{16}$/.test(noKK)) {
          parentNote.innerHTML = noKK ? '<span class="text-danger">Nomor KK harus 16 digit.</span>' : "";
          return Promise.resolve(null);
        }
        parentNote.textContent = "Memeriksa keluarga...";
        return EHDWDB.get("keluarga", noKK).then(function (family) {
          if (parentInput.value.trim() !== noKK) return null;
          linkedFamily = family;
          if (family) {
            parentNote.innerHTML = '<span class="link-good">' + icon("family") + ' Terhubung ke keluarga ' + esc(family.nama_kk) + " · " + esc(displayDusun(family.dusun) || "-") + " · " + (family.rt ? "RT " + esc(family.rt) : "-") + "</span>";
          } else {
            parentNote.innerHTML = '<span class="text-danger">Keluarga dengan Nomor KK ini belum terdaftar.</span> <a href="' + link("tambah-data/keluarga.html") + '">Tambah keluarga</a>';
          }
          return family;
        });
      }
      if (parentInput) {
        parentInput.addEventListener("input", function () {
          window.clearTimeout(lookupTimer);
          linkedFamily = null;
          lookupTimer = window.setTimeout(function () { findFamily().catch(pageError); }, 250);
        });
        parentInput.addEventListener("blur", function () { findFamily().catch(pageError); });
        if (prefill && prefill.no_kk) findFamily().catch(pageError);
      }
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var values = {};
        var invalid = false;
        fields.forEach(function (field) {
          var input = form.querySelector("#field-" + field.name);
          var value = input ? input.value : "";
          if (field.type === "dropdown" && controls[field.name]) value = controls[field.name].getValue();
          if (field.type === "radio" && controls[field.name]) value = input.value;
          if (field.type === "readonly") value = field.value;
          var dateMessage = field.type === "date" ? dateFieldError(controls[field.name]) : "";
          if (dateMessage) value = "";
          values[field.name] = value;
          if (field.type !== "readonly") {
            var message = dateMessage || validateValue(field, value);
            setError(form, field.name, message);
            if (message) invalid = true;
          }
        });
        if (kind === "anak") {
          var childMonths = values.tgl_lahir ? EHDWUmur.totalBulan(values.tgl_lahir) : null;
          if (values.tgl_lahir && (childMonths === null || childMonths > 59)) {
            setError(form, "tgl_lahir", "Usia sasaran anak harus 0-59 bulan.");
            invalid = true;
          }
        }
        if (kind === "remaja") {
          var teenAge = values.tgl_lahir ? EHDWUmur.hitung(values.tgl_lahir) : null;
          if (values.tgl_lahir && (!teenAge || teenAge.tahun < 10 || teenAge.tahun > 24)) {
            setError(form, "tgl_lahir", "Usia remaja putri harus 10-24 tahun.");
            invalid = true;
          }
        }
        if (kind === "ibu" && values.tpl && values.tph && EHDWUmur.parse(values.tpl) <= EHDWUmur.parse(values.tph)) {
          setError(form, "tpl", "TPL harus setelah TPH.");
          invalid = true;
        }
        var targetRegion = regionByName(getProfileRegions(profile), values.dusun);
        if (!targetRegion) {
          setError(form, "dusun", "Pilih dusun yang tersedia pada profil.");
          invalid = true;
        } else if (!targetRegion.rt.some(function (rt) { return rtKey(rt) === rtKey(values.rt); })) {
          setError(form, "rt", "Pilih RT yang tersedia untuk dusun ini.");
          invalid = true;
        }
        if (kind === "catin") {
          var catinAge = EHDWUmur.hitung(values.tgl_lahir);
          if (catinAge && catinAge.tahun < 16) EHDWUI.toast("Perhatian: usia di bawah 16 tahun.", "error");
        }
        if (invalid) {
          var firstError = form.querySelector(".error-message:not(:empty)");
          if (firstError) firstError.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        if (kind !== "keluarga" && !linkedFamily) {
          return findFamily().then(function (family) {
            if (family) {
              linkedFamily = family;
              form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
              return;
            }
            setError(form, "no_kk", "Tambahkan atau pilih keluarga sasaran terlebih dahulu.");
            if (parentInput) parentInput.focus();
          }).catch(pageError);
        }
        var target = Object.assign({}, record || {}, values);
        target[info.key] = values[info.key] || values.nik;
        target.dusun = values.dusun;
        target.rt = values.rt;
        target.nama_kpm = profile.nama_kpm;
        applyKaderAudit(target, profile, record);
        target.posyandu = profile.posyandu || profileDefaults.posyandu;
        if (kind === "anak") target.paud = profile.paud || profileDefaults.paud;
        if (kind !== "keluarga") target.keluarga_id = linkedFamily.nik_kk;
        if (target.alamat) {
          var oldPrefix = prefill && prefill.dusun + ", " + prefill.rt + " · ";
          if (prefill && target.alamat.indexOf(oldPrefix) === 0) target.alamat = target.alamat.slice(oldPrefix.length);
        }
        if (kind === "catin") target.asal_kategori = transferMode ? "dari_remaja" : (target.asal_kategori || "manual");
        if (kind === "ibu") {
          var savedTph = values.tph || "";
          var savedTplValue = values.tpl || "";
          var expectedTplValue = savedTph ? EHDWUmur.tambahHari(savedTph, 280) : "";
          target.tpl_manual = !!savedTplValue && (!expectedTplValue || savedTplValue !== expectedTplValue);
        }
        // Keluarga memakai No. KK, bukan NIK, sehingga tidak perlu diperiksa
        // sebagai duplikat lintas kategori sasaran perorangan.
        var duplicateChecks = kind === "keluarga" ? [] : Object.keys(categoryInfo).filter(function (otherKind) {
          if (otherKind === kind || otherKind === "keluarga") return false;
          // Data Remaja sumber pemindahan memang masih ada sampai formulir ini
          // disimpan, jadi jangan dianggap duplikat lintas kategori.
          if (transferMode && otherKind === "remaja") return false;
          return true;
        }).map(function (otherKind) {
          return EHDWDB.get(categoryInfo[otherKind].store, target.nik);
        });
        Promise.all([EHDWDB.get(info.store, target[info.key])].concat(duplicateChecks)).then(function (matches) {
          var duplicate = matches[0];
          var crossCategoryDuplicate = matches.slice(1).some(function (match) { return !!match; });
          if (crossCategoryDuplicate) {
            setError(form, "nik", "NIK sudah terdaftar di kategori lain.");
            return;
          }
          if (duplicate && (!record || String(record[info.key]) !== String(target[info.key]))) {
            setError(form, kind === "keluarga" ? "nik_kk" : "nik", "NIK/Nomor KK sudah terdaftar.");
            return;
          }
          return EHDWDB.put(info.store, target).then(function (saved) {
            if (!transferMode) return saved;
            // Setelah data Catin tersimpan, baru data Remaja dihapus.
            return EHDWDB.remove("remaja", transferSource).then(function () { return saved; });
          }).then(function () {
            setUnsavedChanges(false);
            clearTransferPending();
            EHDWUI.toast(transferMode ? "Data dipindahkan ke kategori Calon Pengantin" : "Data berhasil disimpan");
            window.setTimeout(function () {
              window.location.replace(transferMode
                ? link("data-sasaran/detail.html", "kategori=catin&nik=" + encodeURIComponent(target[info.key]))
                : (record ? link("data-sasaran/detail.html", "kategori=" + encodeURIComponent(kind) + "&nik=" + encodeURIComponent(target[info.key])) : link("tambah-data/index.html")));
            }, 800);
          });
        }).catch(pageError);
      });
    }).catch(pageError);
  }

  function targetKey(kind, row) { return row[categoryInfo[kind].key]; }
  function ageLabel(date) {
    var age = EHDWUmur.hitung(date);
    return age ? EHDWUmur.format(age.tahun, age.bulan) : "-";
  }

  function renderIndex() {
    Promise.all([EHDWDB.all("profil"), EHDWDB.all("backup")]).then(function (results) {
      notifyFallbackStorage();
      // Nama kampung hanya tampil bila profil sudah diisi; jangan menampilkan
      // nama kampung bawaan pada pemasangan baru yang belum punya profil.
      var savedProfile = results[0][0];
      var kampung = savedProfile && String(savedProfile.kampung || "").trim();
      var content = '<div class="landing-brand"><div class="brand-mark">KPM</div><h1>Selamat Datang</h1><p>Catat, pantau, dan laporkan data sasaran.</p>' + (kampung ? '<span class="landing-location">' + esc(kampung) + '</span>' : "") + '</div><section class="landing-card"><button id="start-button" class="button full" type="button">Mulai</button><div class="landing-backup"><p>Sudah memiliki file cadangan?</p><label class="button secondary small" for="startup-backup">Impor Cadangan</label><input id="startup-backup" class="file-input" type="file" accept=".json,application/json">' + (results[1].length ? '<div class="helper">Cadangan lokal tersedia.</div>' : "") + '</div></section><p class="footer-note">Aplikasi dapat digunakan tanpa koneksi internet. Data tersimpan di perangkat ini.</p>';
      setPage("TUGAS KPM", content, false, false);
      document.getElementById("start-button").addEventListener("click", function (event) {
        var button = event.currentTarget;
        button.disabled = true;
        EHDWDB.all("profil").then(function (profiles) {
          window.location.href = link(profiles.length ? "login.html" : "profile.html");
        }).catch(function (error) {
          button.disabled = false;
          pageError(error);
        });
      });
      var input = document.getElementById("startup-backup");
      if (input) input.addEventListener("change", function () { importBackup(input.files[0], function () { window.location.href = link("login.html"); }); });
    }).catch(pageError);
  }

  function renderLogin() {
    getProfile().then(function (profile) {
      if (!profile) { window.location.href = link("profile.html"); return; }
      setPage("Pilih Profil KPM", '<section class="card profile-choice-card"><h2>' + esc(profile.nama_kpm) + '</h2><p class="profile-meta">' + esc(profile.kampung || profileDefaults.kampung) + '</p><a class="button full" href="' + link("dashboard.html") + '">Lanjutkan</a></section><a class="button secondary full" href="' + link("edit-profil.html") + '">Pengaturan</a>', false);
    }).catch(pageError);
  }

  function renderDashboard(profile) {
    function backupHealth(backups) {
      var latest = 0;
      (backups || []).forEach(function (row) {
        var time = Date.parse(row && row.timestamp || "") || Number(row && row.id || 0);
        if (time > latest) latest = time;
      });
      var manual = Number(window.localStorage.getItem("ehdw_last_backup") || 0);
      if (manual > latest) latest = manual;
      if (!latest) {
        // Belum pernah mencadangkan adalah kondisi normal pengguna baru, bukan
      // peringatan: tampilkan netral (tanpa warna kuning) di kartu sapaan.
      return { state: "neutral", title: "Belum pernah mencadangkan data", detail: "Buat file cadangan agar data tetap aman jika perangkat bermasalah.", label: "Belum ada cadangan" };
      }
      var days = Math.floor((Date.now() - latest) / 86400000);
      var dateText = new Date(latest).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
      if (days >= 2) {
        return { state: "warn", title: "Cadangan terakhir " + days + " hari lalu", detail: "Cadangan otomatis perlu diperiksa (" + dateText + ").", label: dateText };
      }
      return { state: "good", title: days <= 0 ? "Data sudah dicadangkan hari ini" : "Cadangan terakhir " + days + " hari lalu", detail: "Cadangan terakhir dibuat " + dateText + ".", label: dateText };
    }
    var autoBackupCheck = EHDWDB.runAutoSnapshotIfDue ? EHDWDB.runAutoSnapshotIfDue(false) : Promise.resolve(false);
    autoBackupCheck.then(function () {
      return Promise.all([readAllRecords(), EHDWDB.all("pemantauan"), EHDWDB.all("status_sasaran"), EHDWDB.all("backup")]);
    }).then(function (results) {
      var data = results[0];
      var monitoringData = results[1];
      var statusRows = results[2];
      var backups = results[3] || [];
      var total = Object.keys(data).reduce(function (sum, key) { return sum + data[key].length; }, 0);
      var selectedMonth = defaultMonth();
      var health = backupHealth(backups);
      var cards = [
        ["tambah-data/index.html", "add", "Tambah Data", "Catat sasaran baru"],
        ["pemantauan/index.html", "check", "Pemantauan", "Isi layanan sasaran"],
        ["data-sasaran/index.html", "chart", "Data Sasaran", total + " data tercatat"],
        ["export.html", "download", "Ekspor & Impor", "Impor data dan cetak laporan"]
      ];
      // Kartu cloud bersifat opsional: tersembunyi selama cloud belum diatur,
      // dan baru muncul di Beranda setelah admin menghubungkan penyedia.
      var cloudCardMarkup = '<section class="card cloud-summary-card" id="cloud-summary-card" hidden><div class="cloud-summary-head"><span id="cloud-summary-icon" class="cloud-summary-icon" aria-hidden="true"></span><div class="cloud-summary-copy"><span class="eyebrow">SINKRONISASI CLOUD</span><strong id="cloud-summary-title">Memuat status...</strong><small id="cloud-summary-detail" class="helper"></small></div></div><div id="cloud-summary-actions" class="cloud-summary-actions"></div></section>';
      var menuCardsMarkup = '<div class="menu-grid">' + cards.map(function (item) {
        return '<a class="menu-card" href="' + link(item[0]) + '"><span class="menu-icon">' + icon(item[1]) + '</span><span><strong>' + item[2] + "</strong><small>" + item[3] + "</small></span>" + icon("chevron", "menu-chevron") + "</a>";
      }).join("") + '</div>';
      // Urutan Beranda: sapaan & pencarian, rekap data sasaran (inti aplikasi),
      // aksi utama, lalu kartu cloud opsional. Cadangan diatur di Pengaturan Umum.
      var content = '<section class="welcome-card"><div class="welcome-text"><span class="eyebrow">' + esc(profile.kampung || profileDefaults.kampung) + '</span><h2>Halo, <span class="welcome-name">' + esc(profile.nama_kpm) + '</span></h2></div><div class="connection-pill ' + health.state + '" id="offline-status" role="status" aria-live="polite"></div></section>' + '<section class="card recap-card" id="dashboard-recap"><div class="section-heading"><div><span class="eyebrow">RINGKASAN</span><h2>Rekap data sasaran</h2></div><div id="dashboard-month"></div></div><div class="summary-grid summary-grid-3" id="monthly-total"></div><div class="completion-row" id="dashboard-completion"></div><div class="chart-heading"><div class="chart-heading-copy"><strong id="dashboard-chart-title">Total sasaran per kategori</strong><small id="dashboard-chart-period"></small></div><div class="chart-mode-switch" role="group" aria-label="Jenis grafik ringkasan"><button type="button" class="chart-mode-btn is-active" data-chart-mode="bar">Batang</button><button type="button" class="chart-mode-btn" data-chart-mode="trend">Garis</button></div></div><div class="trend-chart-wrap" id="dashboard-chart-wrap"><canvas id="dashboard-chart" role="img" aria-label="Grafik total dan kenaikan sasaran per kategori"></canvas></div><div id="dashboard-breakdown" class="month-breakdown"></div><div class="recap-empty" id="dashboard-empty" hidden><span class="recap-empty-icon">' + icon("inbox") + '</span><strong>Belum ada sasaran bulan ini</strong><p>Tambahkan data sasaran pertama agar rekap dan grafik terisi.</p></div></section>' + menuCardsMarkup + cloudCardMarkup + '<p class="footer-note">Data tersimpan di perangkat ini. Cadangan lokal dan koneksi cloud opsional diatur di menu Pengaturan Umum.</p>';
      setPage("Beranda", content);
      var status = document.getElementById("offline-status");
      function updateOnline() {
        var online = navigator.onLine;
        var text = health.label || "Belum ada cadangan";
        status.className = "connection-pill " + (online ? health.state : "warn");
        if (!online) {
          status.innerHTML = '<span class="pill-label">' + icon("cloudOff") + ' Mode offline</span>';
        } else {
          var iconName = health.state === "good" ? "circleCheck" : "circleDot";
          status.innerHTML = '<span class="pill-label">' + icon(iconName) + ' Cadangan lokal:</span><span class="pill-date">' + esc(text) + '</span>';
        }
      }
      updateOnline();
      window.addEventListener("online", updateOnline);
      window.addEventListener("offline", updateOnline);
      setupCloudSummary();
      setupGlobalSearch();
      function setupCloudSummary() {
        var card = document.getElementById("cloud-summary-card");
        if (!card || !window.EHDWCloud) return;
        var titleEl = document.getElementById("cloud-summary-title");
        var detailEl = document.getElementById("cloud-summary-detail");
        var iconEl = document.getElementById("cloud-summary-icon");
        var actionsEl = document.getElementById("cloud-summary-actions");
        function paint(status) {
          // Cloud fitur tambahan: tanpa konfigurasi, jangan tampilkan kartu di Beranda.
          if (!status.configured) {
            card.hidden = true;
            return;
          }
          card.hidden = false;
          card.dataset.state = status.state || "off";
          var iconName = status.state === "good" ? "circleCheck" : status.state === "error" ? "warning" : status.state === "syncing" ? "cloudSync" : "cloudOff";
          titleEl.textContent = status.title || "Status cloud";
          detailEl.textContent = status.detail || "";
          iconEl.innerHTML = icon(iconName);
          if (status.syncing) {
            actionsEl.innerHTML = '<button class="button secondary small" type="button" disabled>Menyinkronkan...</button>';
            return;
          }
          actionsEl.innerHTML = '<button class="button secondary small" id="cloud-dashboard-sync" type="button">' + icon("cloudSync") + ' Sinkronkan Sekarang</button>';
          var button = document.getElementById("cloud-dashboard-sync");
          if (button) {
            button.addEventListener("click", function () {
              button.disabled = true;
              button.textContent = "Menyinkronkan...";
              window.EHDWCloud.syncNow(profile).then(function (res) {
                EHDWUI.toast(res.message || "Sinkronisasi selesai");
                var changed = ((res.pull && (res.pull.inserted + res.pull.updated + res.pull.removed)) || 0) > 0;
                if (changed) {
                  window.setTimeout(function () { window.location.reload(); }, 900);
                } else {
                  loadCloudStatus();
                }
              }).catch(function (error) {
                EHDWUI.toast(error.message || "Sinkronisasi gagal", "error", { duration: 7000 });
                loadCloudStatus();
              });
            });
          }
        }
        function loadCloudStatus() {
          if (!document.body.contains(card)) return;
          window.EHDWCloud.getStatus().then(function (status) {
            if (document.body.contains(card)) paint(status);
          }).catch(function () { /* biarkan status terakhir tampil */ });
        }
        window.addEventListener("ehdw-cloud-status", loadCloudStatus);
        loadCloudStatus();
      }
      function setupGlobalSearch() {
        var welcome = document.querySelector("#app .welcome-card");
        if (!welcome || !welcome.parentNode) return;
        var section = document.createElement("section");
        section.className = "quick-search";
        section.innerHTML =
          '<button class="quick-search-trigger" type="button" id="quick-search-trigger" aria-expanded="false" aria-controls="quick-search-field">' +
            '<span class="quick-search-hint">' + icon("search") + '<span>Cari nama, NIK, atau Nomor KK</span></span>' +
          '</button>' +
          '<div class="quick-search-field" id="quick-search-field" hidden>' +
            icon("search", "quick-search-icon") +
            '<input id="global-search" class="quick-search-input" type="search" placeholder="Cari nama, NIK, atau Nomor KK" autocomplete="off" aria-label="Cari di seluruh kategori" aria-controls="global-search-results">' +
            '<button class="quick-search-close" type="button" id="quick-search-close" aria-label="Tutup pencarian">' + icon("close") + '</button>' +
          '</div>' +
          '<div id="global-search-results" class="quick-search-results" aria-live="polite"></div>';
        welcome.parentNode.insertBefore(section, welcome.nextSibling);
        var trigger = document.getElementById("quick-search-trigger");
        var field = document.getElementById("quick-search-field");
        var closeButton = document.getElementById("quick-search-close");
        var input = document.getElementById("global-search");
        var results = document.getElementById("global-search-results");
        var timer = null;

        function openSearch() {
          section.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
          field.hidden = false;
          input.focus();
          input.select();
        }
        function closeSearch() {
          window.clearTimeout(timer);
          section.classList.remove("is-open");
          trigger.setAttribute("aria-expanded", "false");
          field.hidden = true;
          input.value = "";
          results.innerHTML = "";
        }
        function collapseIfIdle() {
          // Tutup otomatis bila pengguna memindahkan fokus tanpa mengetik apa pun.
          if (!input.value.trim()) closeSearch();
        }

        trigger.addEventListener("click", openSearch);
        closeButton.addEventListener("click", function () {
          closeSearch();
          trigger.focus();
        });
        input.addEventListener("input", function () {
          window.clearTimeout(timer);
          timer = window.setTimeout(function () { runGlobalSearch(input.value.trim()); }, 140);
        });
        input.addEventListener("keydown", function (event) {
          if (event.key === "Escape") {
            event.preventDefault();
            var hasText = input.value.trim().length > 0;
            if (hasText) {
              input.value = "";
              results.innerHTML = "";
            } else {
              closeSearch();
              trigger.focus();
            }
            return;
          }
          if (event.key === "Enter") {
            var first = results.querySelector("a.list-row");
            if (first) {
              event.preventDefault();
              window.location.href = first.getAttribute("href");
            }
          }
        });
        input.addEventListener("blur", function () {
          // Beri jeda agar klik pada tombol tutup / hasil tetap terproses.
          window.setTimeout(collapseIfIdle, 120);
        });
        section.addEventListener("focusout", function (event) {
          if (!section.contains(event.relatedTarget)) window.setTimeout(collapseIfIdle, 120);
        });

        function runGlobalSearch(term) {
          if (term.length < 2) {
            results.innerHTML = "";
            return;
          }
          var needle = term.toLowerCase();
          var matches = [];
          Object.keys(categoryInfo).forEach(function (kind) {
            var info = categoryInfo[kind];
            (data[kind] || []).forEach(function (row) {
              var haystack = [
                row[info.name], row[info.key], row.nik_kk, row.no_kk, row.nama_kk,
                row.nama_ayah, row.nama_ibu, row.nama_pasangan, row.posyandu, row.paud,
                row.dusun, row.rt, row.alamat
              ].filter(Boolean).join(" ").toLowerCase();
              if (haystack.indexOf(needle) === -1) return;
              matches.push({ kind: kind, row: row });
            });
          });
          if (!matches.length) {
            results.innerHTML = '<p class="helper">Tidak ada data yang cocok dengan "' + esc(term) + '".</p>';
            return;
          }
          results.innerHTML = matches.slice(0, 25).map(function (match) {
            var info = categoryInfo[match.kind];
            return '<a class="list-row" href="' + link("data-sasaran/detail.html", "kategori=" + match.kind + "&nik=" + encodeURIComponent(match.row[info.key])) + '"><span class="category-row-icon">' + icon(categoryIcon(match.kind)) + '</span><span class="list-main"><strong>' + esc(match.row[info.name]) + '</strong><small>' + esc(info.title) + " &middot; " + esc(match.row[info.key]) + '</small></span>' + icon("chevron") + "</a>";
          }).join("") + (matches.length > 25 ? '<p class="helper">Menampilkan 25 dari ' + formatNumber(matches.length) + ' hasil. Persempit kata kunci.</p>' : "");
        }
      }
      var chartMode = "bar";
      var monthControl = EHDWUI.dropdown(document.getElementById("dashboard-month"), {
        items: monthOptions(), value: selectedMonth,
        onChange: function (value) { selectedMonth = value; paintMonthlySummary(); }
      });
      var modeButtons = Array.prototype.slice.call(document.querySelectorAll(".recap-card .chart-mode-btn"));
      modeButtons.forEach(function (button) {
        button.addEventListener("click", function () {
          var nextMode = button.getAttribute("data-chart-mode");
          if (!nextMode || nextMode === chartMode) return;
          chartMode = nextMode;
          modeButtons.forEach(function (btn) {
            btn.classList.toggle("is-active", btn.getAttribute("data-chart-mode") === chartMode);
          });
          paintMonthlySummary();
        });
      });
      function paintMonthlySummary() {
        var keys = Object.keys(categoryInfo);
        var counts = keys.map(function (kind) {
          var rows = data[kind] || [];
          return {
            kind: kind,
            total: rows.filter(function (row) { return createdByMonth(row, selectedMonth); }).length,
            newCount: rows.filter(function (row) { return isInMonth(row.created_at, selectedMonth); }).length
          };
        });
        var totalSum = counts.reduce(function (current, row) { return current + row.total; }, 0);
        var newSum = counts.reduce(function (current, row) { return current + row.newCount; }, 0);
        // Bulan tanpa sasaran: sembunyikan grafik kosong dan tampilkan ajakan menambah data.
        var recapCard = document.getElementById("dashboard-recap");
        var recapEmpty = document.getElementById("dashboard-empty");
        var isEmptyMonth = totalSum === 0 && newSum === 0;
        var wasEmptyMonth = recapCard ? recapCard.classList.contains("is-empty") : false;
        if (recapCard) recapCard.classList.toggle("is-empty", isEmptyMonth);
        if (recapEmpty) recapEmpty.hidden = !isEmptyMonth;
        var totalAnswers = totalAnsweredMonitoringRows(data, monitoringData, statusRows, selectedMonth).length;
        var answersThisMonth = answeredMonitoringRows(data, monitoringData, statusRows, selectedMonth).length;
        document.getElementById("monthly-total").innerHTML =
          '<div class="summary-item"><div class="summary-number">' + formatNumber(totalSum) + '</div><small>Total sasaran</small>' + (newSum ? '<span class="summary-sub">+' + formatNumber(newSum) + ' baru</span>' : '') + '</div>' +
          '<div class="summary-item"><div class="summary-number">' + formatNumber(totalAnswers) + '</div><small>Layanan</small></div>' +
          '<div class="summary-item"><div class="summary-number">' + formatNumber(answersThisMonth) + '</div><small>Layanan per bulan</small></div>';
        var coverage = monthCoverage(data, monitoringData, statusRows, selectedMonth);
        var completionHost = document.getElementById("dashboard-completion");
        if (completionHost) {
          completionHost.innerHTML = coverage.total
            ? '<div class="completion-heading"><span>Kelengkapan pemantauan ' + esc(monthLabel(selectedMonth)) + '</span><strong>' + Math.round(coverage.ratio * 100) + '%</strong></div><div class="coverage-stacked"><span class="coverage-yes" style="width:' + (coverage.ratio * 100) + '%"></span><span class="coverage-no" style="width:' + ((1 - coverage.ratio) * 100) + '%"></span></div><div class="coverage-legend"><span>' + formatNumber(coverage.done) + ' terisi</span><span>' + formatNumber(coverage.total - coverage.done) + ' belum terisi</span></div>'
            : "";
        }
        document.getElementById("dashboard-breakdown").innerHTML = counts.map(function (row) {
          var info = categoryInfo[row.kind];
          var shortTitle = {
            keluarga: "Keluarga<br>Sasaran",
            anak: "Anak 0-59<br>Bulan",
            remaja: "Remaja<br>Putri",
            catin: "Calon<br>Pengantin",
            ibu: "Ibu Hamil<br>&amp; Nifas"
          }[row.kind] || esc(info.title);
          return '<a class="breakdown-col" href="' + link("data-sasaran/" + row.kind + ".html", "bulan=all") + '" title="' + esc(info.title) + '" style="--category-color:' + info.color + '">' +
            '<strong class="breakdown-col-count">' + formatNumber(row.total) + '</strong>' +
            '<span class="breakdown-col-label">' + shortTitle + '</span>' +
          '</a>';
        }).join("");
        var chartWrap = document.getElementById("dashboard-chart-wrap");
        var chartTitle = document.getElementById("dashboard-chart-title");
        var chartPeriod = document.getElementById("dashboard-chart-period");
        var chartCanvas = document.getElementById("dashboard-chart");
        if (chartMode === "trend") {
          chartWrap.classList.add("is-trend");
          chartTitle.textContent = "Kenaikan sasaran per kategori";
          chartPeriod.textContent = "6 bulan terakhir (" + monthLabel(shiftMonth(selectedMonth, -5)) + " - " + monthLabel(selectedMonth) + ")";
          var trendMonths = Array.from({ length: 6 }, function (_, index) { return shiftMonth(selectedMonth, index - 5); });
          var datasets = keys.map(function (kind) {
            var rows = data[kind] || [];
            return {
              label: categoryInfo[kind].title,
              color: categoryInfo[kind].color,
              data: trendMonths.map(function (month) {
                return rows.filter(function (row) { return createdByMonth(row, month); }).length;
              }),
              deltas: trendMonths.map(function (month) {
                return rows.filter(function (row) { return isInMonth(row.created_at, month); }).length;
              })
            };
          });
          renderTrendChart(chartCanvas, trendMonths.map(monthLabel), datasets, { unit: "sasaran" });
        } else {
          chartWrap.classList.remove("is-trend");
          chartTitle.textContent = "Total sasaran per kategori";
          chartPeriod.textContent = "s.d. " + monthLabel(selectedMonth);
          renderCategoryChart(
            chartCanvas,
            counts.map(function (row) { return categoryInfo[row.kind].title; }),
            counts.map(function (row) { return row.total; }),
            counts.map(function (row) { return categoryInfo[row.kind].color; }),
            function (index) {
              var row = counts[index];
              if (row) {
                window.location.href = link("data-sasaran/" + row.kind + ".html", "bulan=all");
              }
            },
            function (index) {
              var row = counts[index];
              return row && row.newCount > 0 ? "(+" + formatNumber(row.newCount) + " baru)" : "";
            }
          );
        }
        // Grafik yang sempat dibuat saat wadahnya tersembunyi perlu diukur ulang.
        if (wasEmptyMonth && !isEmptyMonth && activeChart) {
          window.setTimeout(function () { if (activeChart) activeChart.resize(); }, 40);
        }
      }
      paintMonthlySummary();
    }).catch(pageError);
  }

  function categoryIcon(kind) {
    return { keluarga: "family", anak: "baby", remaja: "people", catin: "wedding", ibu: "pregnant" }[kind] || "family";
  }

  function renderCategoryChoices(profile) {
    var content = '<section class="card"><h2>Pilih kelompok sasaran</h2><p class="muted">Pilih kategori yang ingin dicatat.</p>' + Object.keys(categoryInfo).map(function (kind) {
      return '<a class="list-row" href="' + link("tambah-data/" + kind + ".html") + '"><span class="list-main"><strong>' + esc(categoryInfo[kind].title) + '</strong><small>Tambah data baru</small></span>' + icon("chevron") + "</a>";
    }).join("") + "</section>" + targetImportCard("add");
    setPage("Tambah Data", content);
    setupTargetImport("add", profile);
  }

  function monthEndDate(month) {
    var match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
    if (!match) return new Date();
    return new Date(Number(match[1]), Number(match[2]), 0);
  }
  function childAgeMonths(target, month) {
    if (!target || !target.tgl_lahir) return null;
    var age = EHDWUmur.totalBulan(target.tgl_lahir, monthEndDate(month));
    return age === null ? null : age;
  }
  function pregnancyMonth(target, month) {
    if (!target || !target.tph) return null;
    var elapsed = EHDWUmur.totalBulan(target.tph, monthEndDate(month));
    if (elapsed === null) return null;
    var value = elapsed + 1;
    return value < 1 ? 1 : value;
  }
  function addMonthsToDate(date, months) {
    var shifted = new Date(date.getTime());
    shifted.setMonth(shifted.getMonth() + months);
    return shifted;
  }
  function isCumulative(item) {
    if (!item) return false;
    if (item.schedule === "cumulative") return true;
    return !!item.startMonth && !item.monthly && !item.period && item.schedule !== "quarterly" && item.schedule !== "once";
  }

  function isTargetFinished(kind, target, month) {
    if (!target) return false;
    var refDate = monthEndDate(month);
    if (kind === "anak") {
      var ageMonths = childAgeMonths(target, month);
      return ageMonths !== null && ageMonths > 59;
    }
    if (kind === "remaja") {
      if (!target.tgl_lahir) return false;
      var teenAge = EHDWUmur.hitung(target.tgl_lahir, refDate);
      return teenAge && teenAge.tahun >= 25;
    }
    if (kind === "catin") {
      if (!target.tgl_pernikahan) return false;
      var tglNikah = EHDWUmur.parse(target.tgl_pernikahan);
      if (!tglNikah) return false;
      var monthStart = new Date(refDate.getFullYear(), refDate.getMonth(), 1);
      return tglNikah < monthStart;
    }
    if (kind === "ibu") {
      return ibuMonitoringExpired(target, month);
    }
    return false;
  }

  function ibuMonitoringExpired(target, month) {
    if (!target || (!target.tpl && !target.tgl_lahir_anak)) return false;
    var born = EHDWUmur.parse(target.tgl_lahir_anak || target.tpl);
    if (!born) return false;
    return monthEndDate(month).getTime() > addMonthsToDate(born, 13).getTime();
  }
  function allIndicatorItems(kind) {
    return window.EHDWIndicators && typeof window.EHDWIndicators.allItems === "function"
      ? window.EHDWIndicators.allItems(kind)
      : [];
  }
  function pregnancyItems() {
    var config = indicatorConfig.ibu || {};
    var list = [];
    (config.sections || []).forEach(function (section) {
      if (section.phase !== "nifas") list = list.concat(section.items || []);
    });
    return list;
  }

  function getIndicatorGroups(kind, target, month) {
    var config = indicators[kind];
    var base = (config.items || []).slice();
    var conditional = config.conditional || {};
    var additional = conditional[target.kondisi] ? conditional[target.kondisi].slice() : [];
    var explanation = "";
    var isDone = isTargetFinished(kind, target, month);

    if (kind === "keluarga") {
      explanation = target.kondisi === "Rentan"
        ? "Status Rentan terdeteksi otomatis dari kondisi anggota keluarga. Layanan Lainnya dinilai per triwulan."
        : "Status Normal terdeteksi otomatis dari kondisi anggota keluarga. Layanan Lainnya dinilai per triwulan.";
    } else if (kind === "anak") {
      var ageMonths = childAgeMonths(target, month);
      if (isDone) {
        return {
          base: [],
          additional: [],
          placeholder: "Usia anak sudah mencapai 60 bulan atau lebih. Sasaran ditandai selesai pemantauan.",
          explanation: "Usia anak " + Math.floor((ageMonths || 0) / 12) + " tahun " + ((ageMonths || 0) % 12) + " bulan (masa aktif 0-59 bulan selesai)."
        };
      }
      var anakAge = ageMonths === null ? 0 : ageMonths;
      base = base.filter(function (item) { return item.startMonth === undefined || anakAge >= item.startMonth; });
      explanation = additional.length
        ? "Status " + target.kondisi + " menampilkan imunisasi sesuai usia, layanan bulanan, dan Tambahan Gizi."
        : target.kondisi === "Normal"
          ? "Status Normal menampilkan imunisasi sesuai usia serta layanan bulanan BKB/PAUD dan Pemantauan Tumbuh Kembang."
          : "Pilih status gizi berdasarkan hasil Posyandu. Status gizi dicatat setiap 3 bulan dan bukan indikator layanan.";
    } else if (kind === "remaja") {
      if (isDone) {
        return {
          base: [],
          additional: [],
          placeholder: "Usia sasaran telah mencapai 25 tahun ke atas. Sasaran ditandai selesai masa pemantauan.",
          explanation: "Sasaran telah melewati batas usia remaja putri (10-24 tahun)."
        };
      }
      var teenAge = target && target.tgl_lahir ? EHDWUmur.hitung(target.tgl_lahir, monthEndDate(month)) : null;
      var teenYears = teenAge ? teenAge.tahun + (teenAge.bulan / 12) : null;
      if (teenYears !== null && teenYears < 10) {
        return {
          base: [],
          additional: [],
          placeholder: "Usia sasaran belum mencapai 10 tahun.",
          explanation: "Usia sasaran di bawah batas minimum remaja putri."
        };
      }
      explanation = "Status " + (target.kondisi || "Normal") + " dicatat; indikator kesehatan remaja dinilai per periode (Januari-Juni / Juli-Desember).";
    } else if (kind === "catin") {
      if (!target.tgl_pernikahan) {
        return {
          base: [],
          additional: [],
          placeholder: "Tanggal rencana pernikahan belum diisi. Indikator Calon Pengantin muncul setelah tanggal pernikahan dilengkapi.",
          explanation: "Lengkapi tanggal pernikahan pada data sasaran untuk membuka indikator layanan pra-nikah."
        };
      }
      if (isDone) {
        return {
          base: [],
          additional: [],
          placeholder: "Tanggal pernikahan telah terlewati. Masa pemantauan Calon Pengantin telah selesai.",
          explanation: "Sasaran telah melangsungkan pernikahan pada tanggal " + formatDay(target.tgl_pernikahan) + "."
        };
      }
      explanation = "Indikator layanan pra-nikah dinilai sekali sebelum pernikahan.";
    } else if (kind === "ibu") {
      var ibuConditions = conditionValues(target.kondisi);
      if (isDone) {
        return {
          base: [],
          additional: [],
          placeholder: "Masa pemantauan telah melewati HPL + 13 bulan. Sasaran ditandai selesai.",
          explanation: "Sasaran telah melewati masa nifas maksimal (HPL + 13 bulan)."
        };
      }
      if (ibuConditions.indexOf("Nifas") >= 0) {
        return {
          base: (config.faseNifas || []).slice(),
          additional: [],
          past: pregnancyItems(),
          explanation: "Status Nifas aktif. Indikator masa kehamilan ditampilkan sebagai riwayat dan tidak dapat diisi lagi."
        };
      }
      var currentMonth = pregnancyMonth(target, month);
      var safeMonth = currentMonth === null ? 1 : currentMonth;
      base = base.filter(function (item) { return item.startMonth === undefined || safeMonth >= item.startMonth; });
      var kekResti = ibuConditions.indexOf("Bumil KEK") >= 0 || ibuConditions.indexOf("Bumil RESTI") >= 0;
      // TP-PMT hanya muncul saat status KEK/RESTI; jadwalnya mengikuti triwulan.
      additional = kekResti && conditional.kekResti ? conditional.kekResti.slice() : [];
      explanation = currentMonth === null
        ? "TPH belum diisi, sehingga indikator trimester ditampilkan mulai Trimester I. Lengkapi TPH agar tampilan trimester menyesuaikan usia kehamilan."
        : "Usia kehamilan bulan ke-" + safeMonth + ": indikator trimester dan Layanan Lainnya muncul bertahap serta tetap dapat dikoreksi." + (kekResti ? " Status KEK/RESTI menambah Tambahan Asupan Gizi per trimester." : "");
    }
    return { base: base, additional: additional, explanation: explanation };
  }
  function getIndicators(kind, target, month) {
    var groups = getIndicatorGroups(kind, target, month);
    return groups.base.concat(groups.additional);
  }
  function answeredMonitoringRows(data, records, statusRows, month) {
    var targetMaps = {};
    Object.keys(categoryInfo).forEach(function (kind) {
      var map = {};
      (data[kind] || []).forEach(function (row) { map[String(targetKey(kind, row))] = row; });
      targetMaps[kind] = map;
    });
    var indicatorCache = {};
    return records.filter(function (record) {
      if (monitoringMonth(record) !== month || (record.jawaban !== "ya" && record.jawaban !== "tidak")) return false;
      var kind = record.kategori;
      if (!categoryInfo[kind]) return false;
      var identity = kind + "|" + String(record.nik_sasaran);
      if (!indicatorCache[identity]) {
        var target = targetMaps[kind][String(record.nik_sasaran)];
        if (!target) return false;
        var activeTarget = Object.assign({}, target, { kondisi: conditionForMonth(kind, target, month, statusRows) });
        indicatorCache[identity] = getIndicators(kind, activeTarget, month).map(function (item) { return item.id; });
      }
      return indicatorCache[identity].indexOf(record.indikator_id) >= 0;
    });
  }
  function totalAnsweredMonitoringRows(data, records, statusRows, upToMonth) {
    var targetMaps = {};
    Object.keys(categoryInfo).forEach(function (kind) {
      var map = {};
      (data[kind] || []).forEach(function (row) { map[String(targetKey(kind, row))] = row; });
      targetMaps[kind] = map;
    });
    var indicatorCache = {};
    return records.filter(function (record) {
      if (record.jawaban !== "ya" && record.jawaban !== "tidak") return false;
      var recordMonth = monitoringMonth(record);
      if (!recordMonth || (upToMonth && recordMonth > upToMonth)) return false;
      var kind = record.kategori;
      if (!categoryInfo[kind]) return false;
      var identity = kind + "|" + String(record.nik_sasaran) + "|" + recordMonth;
      if (!indicatorCache[identity]) {
        var target = targetMaps[kind][String(record.nik_sasaran)];
        if (!target) {
          indicatorCache[identity] = [];
          return false;
        }
        var activeTarget = Object.assign({}, target, { kondisi: conditionForMonth(kind, target, recordMonth, statusRows) });
        indicatorCache[identity] = getIndicators(kind, activeTarget, recordMonth).map(function (item) { return item.id; });
      }
      return indicatorCache[identity].indexOf(record.indikator_id) >= 0;
    });
  }

  function monthCoverage(data, records, statusRows, month) {
    var total = 0;
    var done = 0;
    var groups = groupMonitoringByTarget(records);
    Object.keys(categoryInfo).forEach(function (kind) {
      (data[kind] || []).forEach(function (target) {
        var active = Object.assign({}, target, { kondisi: conditionForMonth(kind, target, month, statusRows) });
        if (kind === "ibu" && ibuMonitoringExpired(target, month)) return;
        var tracked = recordsForTarget(groups, kind, target);
        var info = completion(kind, active, tracked, month);
        total += info.total;
        done += info.done;
      });
    });
    return { total: total, done: done, ratio: total ? done / total : 0 };
  }

  // Data pemantauan dikelompokkan sekali agar setiap sasaran tidak perlu
  // memindai seluruh isi store (menghindari pembacaan berulang / N+1).
  function targetStorageKey(kind, target) {
    return String(kind) + "|" + String(targetKey(kind, target));
  }
  function groupMonitoringByTarget(records) {
    var groups = {};
    (records || []).forEach(function (row) {
      var key = String(row.kategori || "") + "|" + String(row.nik_sasaran || "");
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    });
    return groups;
  }
  function recordsForTarget(groups, kind, target) {
    return groups[targetStorageKey(kind, target)] || [];
  }

  function monitoringRows(kind, target) {
    return EHDWDB.all("pemantauan").then(function (rows) {
      return rows.filter(function (row) { return row.kategori === kind && String(row.nik_sasaran) === String(targetKey(kind, target)); });
    });
  }
  function completion(kind, target, records, selectedMonth) {
    var items = getIndicators(kind, target, selectedMonth);
    var total = 0;
    var done = 0;
    items.forEach(function (item) {
      var slots = selectedMonth ? [selectedMonth] : item.monthly ? monthsShort : item.period ? ["Jan-Jun", "Jul-Des"] : [""];
      slots.forEach(function (slot) {
        total++;
        var answered = records.some(function (row) {
          if (row.indikator_id !== item.id) return false;
          if (selectedMonth) {
            var recordMonth = row.bulan_pemantauan || String(row.tgl_pemantauan || "").slice(0, 7);
            return recordMonth === selectedMonth || (!row.bulan_pemantauan && row.periode === monthsShort[Number(selectedMonth.slice(5, 7)) - 1]);
          }
          return (row.periode || "") === slot;
        });
        if (!answered && selectedMonth && isCumulative(item)) {
          answered = records.some(function (row) {
            if (row.indikator_id !== item.id) return false;
            if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
            var recordMonth = monitoringMonth(row);
            return !!recordMonth && recordMonth < selectedMonth;
          });
        }
        if (!answered && selectedMonth && (item.period || item.schedule === "quarterly")) {
          var slotMonths = item.period ? periodMonths(selectedMonth) : quarterMonths(selectedMonth);
          answered = records.some(function (row) {
            if (row.indikator_id !== item.id) return false;
            if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
            var recordMonth = monitoringMonth(row);
            return !!recordMonth && slotMonths.indexOf(recordMonth) >= 0;
          });
        }
        if (answered) done++;
      });
    });
    return { total: total, done: done, ratio: total ? done / total : 0, status: done === 0 ? "BELUM" : done === total ? "SUDAH" : "SEBAGIAN" };
  }
  function statusBadge(info) {
    if (!info.total) return '<span class="badge">–</span>';
    var className = info.status === "SUDAH" ? "good" : info.status === "BELUM" ? "bad" : "partial";
    return '<span class="badge ' + className + '">' + info.status + " · " + info.done + "/" + info.total + "</span>";
  }

  function renderTargetList(kind, mode, profile) {
    var info = categoryInfo[kind];
    Promise.all([EHDWDB.all(info.store), EHDWDB.all("status_sasaran"), EHDWDB.all("pemantauan"), readAllRecords()]).then(function (results) {
      var rows = results[0];
      var statusRows = results[1];
      var groups = groupMonitoringByTarget(results[2]);
      if (mode === "monitoring") {
        var items = rows.map(function (row) {
          var tracked = recordsForTarget(groups, kind, row);
          return { row: row, tracked: tracked, status: completion(kind, row, tracked) };
        });
        renderListContents(kind, "monitoring", items, profile, statusRows);
      } else {
        renderListContents(kind, "data", rows.map(function (row) { return { row: row }; }), profile, statusRows);
      }
    }).catch(pageError);
  }
  function renderListContents(kind, mode, items, profile, statusRows) {
    var info = categoryInfo[kind];
    var title = mode === "monitoring" ? "Pemantauan " + info.title : info.title;
    var monthItems = [{ value: "all", label: "Semua bulan" }].concat(monthOptions());
    var monthParam = params().get("bulan");
    var selectedMonth = mode !== "monitoring" && monthParam === "all" ? "all" : normalizedMonth(monthParam);
    var content = '<section class="card"><div class="section-heading"><h2>' + esc(mode === "monitoring" ? "Pilih bulan pemantauan" : "Filter bulan data masuk") + '</h2><div id="list-month"></div></div><input id="target-search" class="text-input search-input" type="search" placeholder="Cari nama atau NIK"><div id="target-filters" class="filter-row">' + (mode === "monitoring" ? ["Semua", "SUDAH", "BELUM", "SEBAGIAN"].map(function (value, index) {
      return '<button class="filter-chip' + (index === 0 ? " active" : "") + '" type="button" data-filter="' + value + '">' + value + "</button>";
    }).join("") : "") + '</div><div id="target-list"></div></section><a class="' + (mode === "monitoring" ? "button secondary full" : "button full list-cta") + '" href="' + link(mode === "monitoring" ? "pemantauan/index.html" : "tambah-data/" + kind + ".html") + '">' + (mode === "monitoring" ? "Kembali ke Kategori" : icon("plus") + " Tambah Sasaran") + "</a>";
    setPage(title, content);
    var list = document.getElementById("target-list");
    var search = document.getElementById("target-search");
    var selectedFilter = "Semua";
    var monthPicker = EHDWUI.dropdown(document.getElementById("list-month"), {
      items: mode === "monitoring" ? monthOptions() : monthItems,
      value: selectedMonth,
      onChange: function (value) {
        selectedMonth = value;
        updateMonthStatus();
        paint();
      }
    });
    function updateMonthStatus() {
      var refMonth = selectedMonth === "all" ? defaultMonth() : selectedMonth;
      items.forEach(function (item) {
        item.condition = conditionForMonth(kind, item.row, refMonth, statusRows);
        item.isDone = isTargetFinished(kind, item.row, refMonth);
        if (mode === "monitoring") {
          var activeTarget = Object.assign({}, item.row, { kondisi: item.condition });
          item.status = completion(kind, activeTarget, item.tracked, selectedMonth);
        }
      });
    }
    updateMonthStatus();
    function paint() {
      var term = search.value.trim().toLowerCase();
      var visible = items.filter(function (item) {
        var row = item.row;
        var identity = String(row[info.name] || "").toLowerCase() + " " + String(row[info.key] || "").toLowerCase();
        var matchesMonth = mode === "monitoring" || selectedMonth === "all" || isInMonth(item.row.created_at, selectedMonth);
        return identity.indexOf(term) >= 0 && matchesMonth && (mode !== "monitoring" || selectedFilter === "Semua" || item.status.status === selectedFilter);
      });
      if (!visible.length) {
        var noItemsAtAll = !items.length;
        list.innerHTML = '<div class="empty-state"><span class="empty-state-icon" aria-hidden="true">' + icon(noItemsAtAll ? "inbox" : "search") + '</span><strong>' + (noItemsAtAll ? "Belum ada data" : "Tidak ada hasil") + '</strong><p>' + (noItemsAtAll ? "Belum ada data untuk kategori ini. Tekan tombol Tambah Sasaran di bawah untuk mencatat yang pertama." : "Tidak ada data yang cocok dengan pencarian atau filter.") + "</p></div>";
        return;
      }
      var detailMonth = selectedMonth === "all" ? defaultMonth() : selectedMonth;
      list.innerHTML = visible.map(function (item) {
        var row = item.row;
        var shortKey = String(row[info.key] || "");
        var detailHref = link("data-sasaran/detail.html", "kategori=" + encodeURIComponent(kind) + "&nik=" + encodeURIComponent(row[info.key]));
        var actionHref = mode === "monitoring"
          ? link("pemantauan/" + kind + ".html", "nik=" + encodeURIComponent(row[info.key]) + "&bulan=" + encodeURIComponent(selectedMonth))
          : detailHref + "&bulan=" + encodeURIComponent(detailMonth);
        var doneBadge = item.isDone ? '<span class="badge selesai">Selesai</span>' : "";
        var condBadge = item.condition ? '<span class="badge ' + (item.condition === "Normal" ? "good" : "warn") + '">' + esc(conditionLabel(item.condition)) + "</span>" : (mode === "monitoring" && conditions[kind].length ? '<span class="badge">' + esc(conditionFallback(kind)) + "</span>" : "");
        var statusBadgeHtml = mode === "monitoring" && !item.isDone ? statusBadge(item.status) : "";
        return '<div class="list-row"><a class="list-main" href="' + actionHref + '"><strong>' + esc(row[info.name]) + '</strong><small>· ' + esc(shortKey.slice(-7)) + '</small><span class="list-badges">' + doneBadge + condBadge + statusBadgeHtml + '</span></a><a class="button small ' + (mode === "monitoring" && item.isDone ? "secondary" : "") + '" href="' + actionHref + '">' + (mode === "monitoring" ? (item.isDone ? "Lihat" : "Isi " + icon("chevron")) : "Lihat") + "</a></div>";
      }).join("");
    }
    var searchTimer;
    search.addEventListener("input", function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(paint, 140);
    });
    document.querySelectorAll("[data-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectedFilter = button.getAttribute("data-filter");
        document.querySelectorAll("[data-filter]").forEach(function (node) { node.classList.toggle("active", node === button); });
        paint();
      });
    });
    paint();
  }

  function renderMonitoringCategories(profile) {
    var content = '<section class="card"><h2>Pilih kategori pemantauan</h2>' + Object.keys(categoryInfo).map(function (kind) {
      return '<a class="list-row" href="' + link("pemantauan/" + kind + ".html") + '"><span class="list-main"><strong>' + esc(categoryInfo[kind].title) + '</strong><small>Lihat sasaran dan status layanan</small></span>' + icon("chevron") + "</a>";
    }).join("") + "</section>";
    setPage("Pemantauan", content);
  }

  function renderMonitoringForm(kind, profile) {
    var info = categoryInfo[kind];
    var key = params().get("nik");
    if (!key) { window.location.href = link("pemantauan/index.html"); return; }
    EHDWDB.get(info.store, key).then(function (target) {
      if (!target) { setPage("Data tidak ditemukan", '<section class="card"><p>Sasaran tidak ditemukan.</p></section>'); return; }
      notifyPendingTransfer(kind, key);
      return Promise.all([monitoringRows(kind, target), EHDWDB.all("status_sasaran"), readAllRecords()]).then(function (results) {
        var previous = results[0];
        var statusRows = results[1];
        var selectedMonth = normalizedMonth(params().get("bulan"));
        var selectedPeriod = Number(selectedMonth.slice(5, 7)) <= 6 ? "Jan-Jun" : "Jul-Des";
        var selectedCondition = conditionForMonth(kind, target, selectedMonth, statusRows);
        var selectedConditions = conditionValues(selectedCondition);
        var conditionPicker = null;
        var conditionGroup = null;
        var drafts = {};
        var conditionField = kind === "keluarga"
          ? '<div class="form-field"><span class="field-title">Status keluarga</span><div class="helper">Status Normal/Rentan ditetapkan otomatis dari kondisi anggota keluarga: gizi anak, anemia remaja, serta KEK/Resti ibu.</div></div>'
          : kind === "ibu"
            ? '<div class="form-field"><label class="field-title" for="monitor-condition">Kondisi terkait kehamilan (opsional)</label><div id="monitor-condition"></div><div class="helper" id="condition-helper">Pilih Bumil KEK, Bumil Resti, keduanya, Nifas, atau biarkan kosong. Nifas tidak dapat digabung dengan status Bumil. Kondisi tidak wajib untuk menyimpan pemantauan.</div></div>'
            : conditions[kind].length
              ? '<div class="form-field"><label class="field-title" for="monitor-condition">' + (kind === "anak" ? "Status gizi anak (dicatat setiap 3 bulan)" : "Kondisi sasaran yang dinilai KPM pada bulan ini") + '</label><div id="monitor-condition"></div><div class="helper">' + (kind === "anak" ? "Status gizi adalah data penetapan, bukan indikator layanan. Nilai berlaku untuk triwulan berjalan." : "Pilih kondisi berdasarkan data riil saat pemantauan. Perubahan hanya berlaku untuk bulan yang dipilih.") + '</div></div>'
              : "";
        var content = '<form id="monitor-form"><section class="card monitor-target-card"><h2>' + esc(info.title) + '</h2><p class="monitor-target-name"><strong>' + esc(target[info.name]) + '</strong></p><p class="profile-meta">NIK: ' + esc(target[info.key]) + " · " + esc(displayDusun(target.dusun) || "-") + " · " + (target.rt ? "RT " + esc(target.rt) : "-") + '</p><div class="form-field"><label class="field-title" for="monitor-month">Pilih Bulan yang Dipantau</label><div id="monitor-month"></div>' + (kind === "remaja" ? '<div class="helper" id="monitor-period-label"></div>' : "") + '</div>' + conditionField + '<div id="condition-panel" class="condition-panel"></div></section><div id="monitor-indicators"></div>';
        if (kind === "remaja") {
          content += '<section class="card"><h2>Rencana Pernikahan</h2><div class="form-field"><span class="field-title">Apakah sasaran akan menikah?</span><div id="marital-choice"></div><input id="marital-value" type="hidden" value="' + esc(target.status_nikah || "belum") + '"><div class="error-message"></div></div><div id="transfer-warning"></div></section>';
        }
        content += '<div class="button-row form-actions"><button class="button full" type="submit">Simpan Pemantauan</button><a class="button secondary full" href="' + link("pemantauan/index.html") + '">Batal</a></div></form>';
        setPage("Pemantauan " + info.title, content);
        guardUnsaved(document.getElementById("monitor-form"));
        function lockConditionGroup(locked) {
          var inputs = document.querySelectorAll("#monitor-condition input");
          Array.prototype.forEach.call(inputs, function (input) { input.disabled = locked; });
          var helper = document.getElementById("condition-helper");
          if (helper) helper.textContent = locked
            ? "Status Nifas ditetapkan otomatis dari tanggal kelahiran anak. Indikator masa kehamilan tidak dapat diisi lagi."
            : "Pilih Bumil KEK, Bumil Resti, keduanya, Nifas, atau biarkan kosong. Nifas tidak dapat digabung dengan status Bumil. Kondisi tidak wajib untuk menyimpan pemantauan.";
        }
        if (kind === "ibu") {
          conditionGroup = EHDWUI.checkboxGroup(document.getElementById("monitor-condition"), "ibu-condition", conditionItems(kind), selectedConditions, function (values, changedValue, checked) {
            if (checked && changedValue === "Nifas") selectedConditions = ["Nifas"];
            else if (checked) selectedConditions = values.filter(function (value) { return value !== "Nifas"; });
            else selectedConditions = values;
            conditionGroup.setValues(selectedConditions);
            paintIndicators();
          });
          lockConditionGroup(autoNifas(target, selectedMonth));
        } else if (kind !== "keluarga" && conditions[kind].length) {
          conditionPicker = EHDWUI.dropdown(document.getElementById("monitor-condition"), {
            items: conditionItems(kind), value: selectedCondition, placeholder: "Pilih kondisi",
            onChange: function (value) { selectedCondition = value; paintIndicators(); }
          });
        }
        EHDWUI.dropdown(document.getElementById("monitor-month"), {
          items: monthOptions(), value: selectedMonth,
          onChange: function (value) {
            selectedMonth = value;
            selectedPeriod = Number(value.slice(5, 7)) <= 6 ? "Jan-Jun" : "Jul-Des";
            selectedCondition = conditionForMonth(kind, target, selectedMonth, statusRows);
            selectedConditions = conditionValues(selectedCondition);
            drafts = {};
            if (conditionPicker) conditionPicker.setValue(selectedCondition);
            if (kind === "ibu") {
              var lockedNow = autoNifas(target, selectedMonth);
              if (lockedNow) selectedConditions = ["Nifas"];
              if (conditionGroup) conditionGroup.setValues(selectedConditions);
              lockConditionGroup(lockedNow);
            } else if (conditionGroup) {
              conditionGroup.setValues(selectedConditions);
            }
            if (kind === "remaja") document.getElementById("monitor-period-label").textContent = "Periode rekap: " + periodRangeLabel(selectedMonth, 6);
            paintIndicators();
          }
        });
        if (kind === "remaja") document.getElementById("monitor-period-label").textContent = "Periode rekap: " + periodRangeLabel(selectedMonth, 6);
        var items = [];
        var hosts = [];
        var postTglPicker = null;
        function periodFor(item) {
          return item.monthly ? monthsShort[Number(selectedMonth.slice(5, 7)) - 1] : item.period ? selectedPeriod : "";
        }
        function savedAnswer(item) {
          var period = periodFor(item);
          var saved = previous.filter(function (row) {
            if (row.indikator_id !== item.id) return false;
            var rowMonth = monitoringMonth(row);
            if (rowMonth) return rowMonth === selectedMonth;
            return (row.periode || "") === period;
          })[0];
          if (saved) return saved.jawaban;
          var slotMonths = item.period
            ? periodMonths(selectedMonth)
            : item.schedule === "quarterly" ? quarterMonths(selectedMonth) : [];
          if (slotMonths.length) {
            var slotSaved = previous.filter(function (row) {
              if (row.indikator_id !== item.id) return false;
              if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
              var rowMonth = monitoringMonth(row);
              return rowMonth && slotMonths.indexOf(rowMonth) >= 0;
            })[0];
            if (slotSaved) return slotSaved.jawaban;
          }
          if (!isCumulative(item)) return "";
          var carried = previous.filter(function (row) {
            if (row.indikator_id !== item.id) return false;
            if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
            var rowMonth = monitoringMonth(row);
            return !!rowMonth && rowMonth < selectedMonth;
          }).sort(function (a, b) { return monitoringMonth(a) < monitoringMonth(b) ? 1 : -1; })[0];
          return carried ? carried.jawaban : "";
        }
        function paintIndicators() {
          postTglPicker = null;
          var conditionValue = kind === "ibu" ? selectedConditions.join(" + ") : selectedCondition;
          var activeTarget = Object.assign({}, target, { kondisi: conditionValue });
          var groups = getIndicatorGroups(kind, activeTarget, selectedMonth);
          items = groups.base.concat(groups.additional);
          var isDone = isTargetFinished(kind, target, selectedMonth);
          var explanation = groups.explanation || groups.placeholder || "Kondisi ini menjadi patokan indikator pada bulan yang dipilih.";
          document.getElementById("condition-panel").innerHTML = '<span class="condition-icon">' + icon("condition") + '</span><div class="condition-copy"><span class="eyebrow">STATUS SASARAN &amp; PATOKAN INDIKATOR</span><strong>' + esc(isDone ? "Selesai pemantauan" : (kind === "ibu" ? conditionLabel(conditionValue) || "Normal" : conditionLabel(selectedCondition) || "Belum dinilai bulan ini")) + '</strong><small>' + esc(explanation) + "</small></div>";
          var isNifasPhase = kind === "ibu" && conditionValues(conditionValue).indexOf("Nifas") >= 0;
          var lockInfo = {};

          // Satu penanda indikator dipakai untuk bagian yang dapat diisi maupun
          // riwayat masa kehamilan saat Nifas (tanpa input, hanya tampilan).
          function indicatorMarkup(item, locked) {
            var quarterly = item.schedule === "quarterly";
            var slotMonths = item.period ? periodMonths(selectedMonth) : quarterly ? quarterMonths(selectedMonth) : [];
            var answeredElsewhere = slotMonths.length ? previous.filter(function (row) {
              if (row.indikator_id !== item.id) return false;
              if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
              var rowMonth = monitoringMonth(row);
              return rowMonth && rowMonth !== selectedMonth && slotMonths.indexOf(rowMonth) >= 0;
            })[0] : null;
            var answer = Object.prototype.hasOwnProperty.call(drafts, item.id) ? drafts[item.id] : savedAnswer(item);
            if (answer && !Object.prototype.hasOwnProperty.call(drafts, item.id)) drafts[item.id] = answer;
            lockInfo[item.id] = {
              answer: answer,
              note: answeredElsewhere
                ? "Telah dinilai pada " + monthLabel(monitoringMonth(answeredElsewhere))
                : locked ? "Masa kehamilan selesai" : ""
            };
            var scheduleNote = !locked && answeredElsewhere
              ? '<div class="helper text-xs" style="color:var(--blue);">' + icon("info") + ' Sudah dinilai pada ' + esc(monthLabel(monitoringMonth(answeredElsewhere))) + (item.period ? " untuk periode ini." : " untuk triwulan ini.") + '</div>'
              : "";
            var title = esc(item.name + indicatorPeriodLabel(item, selectedMonth, selectedPeriod));
            if (locked) {
              var display = answer === "ya" ? "Mendapat layanan" : answer === "tidak" ? "Tidak mendapat" : "Belum diisi";
              var badgeClass = answer === "ya" ? "good" : answer === "tidak" ? "warn" : "";
              return '<div class="indicator indicator-locked" data-schedule="' + esc(item.schedule || "") + '"><div class="indicator-title">' + title + '</div><div class="readonly-value"><span class="badge ' + badgeClass + '">' + esc(display) + '</span><small class="muted">Tidak dapat diisi pada masa nifas</small></div></div>';
            }
            return '<div class="indicator" data-schedule="' + esc(item.schedule || "") + '"><div class="indicator-title">' + title + scheduleNote + '</div><div class="choice-host" data-indicator="' + esc(item.id) + '"></div></div>';
          }

          // Pertahankan seksi yang sedang terbuka saat daftar digambar ulang
          // (misalnya setelah bulan atau kondisi diubah).
          var openSections = {};
          Array.prototype.forEach.call(document.querySelectorAll("#monitor-indicators [data-collapsible]"), function (section) {
            var existingToggle = section.querySelector(".collapsible-toggle");
            if (existingToggle && existingToggle.getAttribute("aria-expanded") === "true") {
              openSections[section.getAttribute("data-collapsible-key")] = true;
            }
          });

          var sections = "";
          // Gunakan pengelompokan seksi dari EHDWIndicators jika tersedia
          var catConfig = indicatorConfig[kind] || null;
          if (catConfig && catConfig.sections && !isDone) {
            catConfig.sections.forEach(function (sec) {
              if (sec.phase === "nifas" && !isNifasPhase) return;
              // Masa kehamilan tetap tampil saat Nifas, tetapi hanya sebagai riwayat.
              var lockedSection = sec.phase === "hamil" && isNifasPhase;
              if (sec.conditional) {
                var matched = false;
                if (kind === "ibu") {
                  matched = (conditionValues(conditionValue).indexOf("Bumil KEK") >= 0 || conditionValues(conditionValue).indexOf("Bumil RESTI") >= 0);
                } else {
                  matched = sec.conditional.indexOf(selectedCondition) >= 0;
                }
                if (!matched) return;
              }
              var visibleSecItems = lockedSection
                ? sec.items.filter(function (secItem) {
                    if (!secItem.conditional) return true;
                    return previous.some(function (row) { return row.indikator_id === secItem.id; });
                  })
                : sec.items.filter(function (secItem) {
                    return items.some(function (it) { return it.id === secItem.id; });
                  });
              if (!visibleSecItems.length) return;
              var eyebrow = lockedSection ? "RIWAYAT KEHAMILAN" : (sec.phase === "nifas" ? "FASE NIFAS" : "LAYANAN");
              var sectionTitle = lockedSection ? sec.title + " (selesai)" : sec.title;
              sections += collapsibleSection({
                className: "card indicator-section" + (lockedSection ? " past-services" : ""),
                key: "section:" + sec.title + (lockedSection ? ":past" : ""),
                eyebrow: eyebrow,
                title: sectionTitle,
                badge: String(visibleSecItems.length),
                badgeClass: lockedSection ? "warn" : "",
                body: visibleSecItems.map(function (item) {
                  return indicatorMarkup(item, lockedSection);
                }).join("")
              });
            });
          } else {
            // Fallback rendering
            var baseEyebrow = isNifasPhase ? "FASE NIFAS" : "LAYANAN WAJIB";
            var baseHeading = isNifasPhase ? "Indikator nifas" : "Indikator dasar";
            var additionalHeading = "Indikator tambahan";
            if (groups.base.length) {
              sections += collapsibleSection({
                className: "card indicator-section",
                key: "base",
                eyebrow: baseEyebrow,
                title: baseHeading,
                badge: String(groups.base.length),
                body: groups.base.map(function (item) {
                  return '<div class="indicator"><div class="indicator-title">' + esc(item.name + indicatorPeriodLabel(item, selectedMonth, selectedPeriod)) + '</div><div class="choice-host" data-indicator="' + esc(item.id) + '"></div></div>';
                }).join("")
              });
            }
            if (groups.additional.length) {
              sections += collapsibleSection({
                className: "card indicator-section additional-section",
                key: "additional",
                eyebrow: "SESUAI STATUS",
                title: additionalHeading,
                badge: esc(kind === "ibu" ? conditionValue : selectedCondition),
                badgeClass: "warn",
                body: groups.additional.map(function (item) {
                  return '<div class="indicator"><div class="indicator-title">' + esc(item.name + indicatorPeriodLabel(item, selectedMonth, selectedPeriod)) + '</div><div class="choice-host" data-indicator="' + esc(item.id) + '"></div></div>';
                }).join("")
              });
            }
          }
          if (groups.placeholder) sections += '<section class="card placeholder-card"><div class="condition-icon">' + icon("info") + '</div><div><h2>Informasi indikator</h2><p>' + esc(groups.placeholder) + "</p></div></section>";

          // Data kelahiran termasuk pemantauan pasca salin: tampil saat status
          // bulan terpilih adalah Nifas atau TPL sudah terlewati.
          var showPostHpl = kind === "ibu" && (selectedConditions.indexOf("Nifas") >= 0 || (target.tpl && monthEndDate(selectedMonth) >= EHDWUmur.parse(target.tpl)));
          if (showPostHpl) {
            sections += collapsibleSection({
              className: "card indicator-section",
              id: "post-hpl-card",
              key: "post-hpl",
              eyebrow: "PEMANTAUAN PASCA SALIN",
              title: "Data Kelahiran",
              badge: icon("baby"),
              badgeClass: "good",
              body: '<p class="helper">Diisi saat memantau masa nifas; nilainya tampil di halaman detail sasaran.</p>' +
                '<div class="form-field"><label for="post-tgl-picker-input">Tanggal Kelahiran Anak</label><div class="date-picker-host" id="post-tgl-picker"></div><input type="hidden" id="post-tgl-lahir-anak" value="' + esc(target.tgl_lahir_anak || "") + '"></div>' +
                '<div class="form-field"><label>Status Kehidupan Anak</label><div class="choice-host" id="post-status-anak-choice"></div><input type="hidden" id="post-status-anak" value="' + esc(target.status_anak || "") + '"></div>' +
                '<div class="form-field"><label>Status Kehidupan Ibu</label><div class="choice-host" id="post-status-ibu-choice"></div><input type="hidden" id="post-status-ibu" value="' + esc(target.status_ibu_post || "") + '"></div>'
            });
          }

          document.getElementById("monitor-indicators").innerHTML = sections;
          EHDWUI.collapsibles(document.getElementById("monitor-indicators"), { openKeys: openSections });

          if (showPostHpl) {
            var postTglInput = document.getElementById("post-tgl-lahir-anak");
            if (document.getElementById("post-tgl-picker") && !isDone) {
              postTglPicker = EHDWUI.datePicker(document.getElementById("post-tgl-picker"), postTglInput.value, function(val) {
                postTglInput.value = val;
                unsaved.active = true;
              }, 2020, 2030);
            } else if (document.getElementById("post-tgl-picker")) {
              document.getElementById("post-tgl-picker").innerHTML = '<div class="readonly-value"><span>' + esc(postTglInput.value || "Belum dicatat") + '</span></div>';
            }
            var postAnakInput = document.getElementById("post-status-anak");
            if (document.getElementById("post-status-anak-choice") && !isDone) {
              EHDWUI.radioGroup(document.getElementById("post-status-anak-choice"), "radio-post-anak", ["Hidup", "Meninggal"], postAnakInput.value, function(v) {
                postAnakInput.value = v;
                unsaved.active = true;
              });
            } else if (document.getElementById("post-status-anak-choice")) {
              document.getElementById("post-status-anak-choice").innerHTML = '<div class="readonly-value"><span>' + esc(postAnakInput.value || "-") + '</span></div>';
            }
            var postIbuInput = document.getElementById("post-status-ibu");
            if (document.getElementById("post-status-ibu-choice") && !isDone) {
              EHDWUI.radioGroup(document.getElementById("post-status-ibu-choice"), "radio-post-ibu", ["Hidup", "Meninggal"], postIbuInput.value, function(v) {
                postIbuInput.value = v;
                unsaved.active = true;
              });
            } else if (document.getElementById("post-status-ibu-choice")) {
              document.getElementById("post-status-ibu-choice").innerHTML = '<div class="readonly-value"><span>' + esc(postIbuInput.value || "-") + '</span></div>';
            }
          }

          hosts = Array.prototype.slice.call(document.querySelectorAll("#monitor-indicators [data-indicator]"));
          hosts.forEach(function (host) {
            var item = items.filter(function (candidate) { return candidate.id === host.getAttribute("data-indicator"); })[0];
            var info = lockInfo[item.id] || { answer: drafts[item.id] || "", note: "" };
            var answer = info.answer;
            if (isDone || info.note) {
              var displayText = answer === "ya" ? "Mendapat layanan" : answer === "tidak" ? "Tidak mendapat" : "Belum diisi";
              var lockNote = isDone ? " (Sasaran telah Selesai)" : " (" + info.note + ")";
              host.innerHTML = '<div class="readonly-value" style="display:flex;align-items:center;gap:6px;"><span class="badge ' + (answer === 'ya' ? 'good' : (answer === 'tidak' ? 'warn' : '')) + '">' + esc(displayText) + '</span><small class="muted">' + esc(lockNote) + '</small></div>';
            } else {
              EHDWUI.radioGroup(host, "answer-" + item.id, ["Mendapat", "Tidak mendapat"], answer === "ya" ? "Mendapat" : answer === "tidak" ? "Tidak mendapat" : "", function (value) {
                drafts[item.id] = value === "Mendapat" ? "ya" : "tidak";
              });
            }
          });
          var submit = document.querySelector('#monitor-form button[type="submit"]');
          if (isDone) {
            submit.textContent = "Sasaran Selesai (Hanya Lihat)";
            submit.disabled = true;
          } else {
            submit.textContent = items.length ? "Simpan Pemantauan" : conditions[kind].length ? "Simpan Status" : "Belum ada indikator";
            submit.disabled = !items.length && !conditions[kind].length;
          }
        }
        paintIndicators();
        if (kind === "remaja") {
          EHDWUI.radioGroup(document.getElementById("marital-choice"), "status-nikah", ["Belum Akan Menikah", "Akan Menikah"], target.status_nikah === "sudah" ? "Akan Menikah" : "Belum Akan Menikah", function (value) {
            var married = value === "Akan Menikah";
            document.getElementById("marital-value").value = married ? "sudah" : "belum";
            document.getElementById("transfer-warning").innerHTML = married ? '<div class="warning-box">Sasaran ini akan dipindahkan ke kategori Calon Pengantin. Pemindahan baru selesai setelah formulir Catin disimpan; data Remaja tetap tersimpan bila dibatalkan.</div>' : "";
            document.querySelector('#monitor-form button[type="submit"]').textContent = married ? "Simpan & Pindahkan ke Catin" : "Simpan Pemantauan";
          });
          document.getElementById("marital-value").value = target.status_nikah || "belum";
        }
        document.getElementById("monitor-form").addEventListener("submit", function (event) {
          event.preventDefault();
          if (!hosts.length && !conditions[kind].length) {
            EHDWUI.toast("Belum ada indikator layanan yang dapat disimpan untuk status ini.", "error");
            return;
          }
          if (conditions[kind].length && kind !== "ibu" && kind !== "keluarga" && !selectedCondition) {
            EHDWUI.toast("Pilih kondisi sasaran berdasarkan penilaian KPM.", "error");
            return;
          }
          if (hosts.some(function (host) { return !drafts[host.getAttribute("data-indicator")]; })) {
            EHDWUI.toast("Isi jawaban untuk semua indikator yang tampil.", "error");
            return;
          }
          var stamp = new Date().toISOString();
          var journal = [];
          function track(store, before, payload) {
            return EHDWDB.put(store, payload).then(function (saved) {
              journal.push({ store: store, before: before, after: saved });
              return saved;
            });
          }
          var saves = hosts.map(function (host) {
            var id = host.getAttribute("data-indicator");
            var item = items.filter(function (candidate) { return candidate.id === id; })[0];
            var period = periodFor(item);
            var slotMonths = item.period
              ? periodMonths(selectedMonth)
              : item.schedule === "quarterly" ? quarterMonths(selectedMonth) : [];
            var old = previous.filter(function (row) {
              if (row.indikator_id !== id) return false;
              var rowMonth = monitoringMonth(row);
              if (!rowMonth) return (row.periode || "") === period;
              if (rowMonth === selectedMonth) return true;
              return slotMonths.indexOf(rowMonth) >= 0;
            })[0];
            // Baris triwulan/periode yang sudah ada tetap memakai bulan aslinya
            // agar keterangan "sudah dinilai pada ..." tidak berubah.
            var savedMonth = old && old.bulan_pemantauan && slotMonths.length ? old.bulan_pemantauan : selectedMonth;
            return track("pemantauan", old ? Object.assign({}, old) : null, applyKaderAudit({
              id: old ? old.id : undefined,
              kategori: kind,
              nik_sasaran: targetKey(kind, target),
              indikator_id: id,
              jawaban: drafts[id],
              periode: period,
              bulan_pemantauan: savedMonth,
              tgl_pemantauan: stamp.slice(0, 10),
              nama_kpm: profile.nama_kpm,
              created_at: old ? old.created_at : stamp
            }, profile, old));
          });
          if (conditions[kind].length || kind === "catin") {
            // Status gizi anak dicatat per triwulan, bukan per bulan.
            var statusMonth = kind === "anak" ? quarterStartMonth(selectedMonth) : selectedMonth;
            var oldStatus = statusRows.filter(function (row) { return row.id === statusRecordId(kind, target, statusMonth); })[0];
            saves.push(track("status_sasaran", oldStatus ? Object.assign({}, oldStatus) : null, applyKaderAudit({
              id: statusRecordId(kind, target, statusMonth),
              kategori: kind,
              nik_sasaran: targetKey(kind, target),
              bulan_pemantauan: statusMonth,
              kondisi: kind === "ibu" ? (selectedConditions.length ? selectedConditions.slice() : ["Normal"]) : kind === "keluarga" ? (selectedCondition || "Normal") : selectedCondition,
              nama_kpm: profile.nama_kpm,
              created_at: oldStatus ? oldStatus.created_at : stamp
            }, profile, oldStatus)));
          }
          if (kind === "ibu") {
            var postTglVal = document.getElementById("post-tgl-lahir-anak") ? document.getElementById("post-tgl-lahir-anak").value : "";
            var postAnakVal = document.getElementById("post-status-anak") ? document.getElementById("post-status-anak").value : "";
            var postIbuVal = document.getElementById("post-status-ibu") ? document.getElementById("post-status-ibu").value : "";
            var postTglMessage = dateFieldError(postTglPicker);
            if (postTglMessage) {
              EHDWUI.toast(postTglMessage, "error");
              if (postTglPicker && postTglPicker.input && postTglPicker.input.focus) postTglPicker.input.focus();
              return;
            }
            if (postTglVal || postAnakVal || postIbuVal) {
              var updatedIbu = applyKaderAudit(Object.assign({}, target, {
                tgl_lahir_anak: postTglVal || target.tgl_lahir_anak || "",
                status_anak: postAnakVal || target.status_anak || "",
                status_ibu_post: postIbuVal || target.status_ibu_post || ""
              }), profile, target);
              saves.push(track("ibu", Object.assign({}, target), updatedIbu));
            }
          }
          function undoMonitoring() {
            var restores = journal.map(function (entry) {
              if (entry.before) return EHDWDB.put(entry.store, entry.before);
              return EHDWDB.remove(entry.store, entry.after.id);
            });
            return Promise.all(restores).then(function () {
              EHDWUI.toast("Perubahan pemantauan dibatalkan");
            }).catch(pageError);
          }
          Promise.all(saves).then(function () {
            setUnsavedChanges(false);
            var redirectTimer = null;
            function scheduleRedirect(url) {
              redirectTimer = window.setTimeout(function () { window.location.replace(url); }, 800);
            }
            function savedToast(text) {
              EHDWUI.toast(text, "", {
                actionLabel: "Urungkan",
                duration: 800,
                onAction: function () {
                  if (redirectTimer) window.clearTimeout(redirectTimer);
                  undoMonitoring();
                }
              });
            }
            if (kind !== "remaja" || document.getElementById("marital-value").value !== "sudah") {
              return (kind === "remaja" ? EHDWDB.put(info.store, Object.assign({}, target, { status_nikah: "belum" })) : Promise.resolve()).then(function () {
                savedToast("Pemantauan tersimpan");
                scheduleRedirect(link("pemantauan/index.html"));
              });
            }
            // Simpan niat menikah pada data Remaja, lalu buka formulir Catin.
            // Data Remaja tidak dihapus dan Catin belum dibuat sampai formulir
            // Catin disimpan, sehingga pembatalan tidak meninggalkan data
            // setengah jadi.
            return EHDWDB.put(info.store, Object.assign({}, target, { status_nikah: "sudah" })).then(function () {
              setTransferPending(target.nik);
              window.setTimeout(function () {
                window.location.replace(link("tambah-data/catin.html", "asal=remaja&nik=" + encodeURIComponent(target.nik)));
              }, 800);
            });
          }).catch(pageError);
        });
      });
    }).catch(pageError);
  }

  function renderDataSummary(profile) {
    Promise.all([readAllRecords(), EHDWDB.all("pemantauan"), EHDWDB.all("status_sasaran")]).then(function (results) {
      var data = results[0];
      var monitorRows = results[1];
      var statusRows = results[2];
      var keys = Object.keys(categoryInfo);
      var selectedMonth = normalizedMonth(params().get("bulan"));
      var dataChartMode = "services";
      var content = '<section class="welcome-card welcome-card-clean"><div class="welcome-text"><span class="eyebrow">ANALISIS KERJA</span><h2>Data Sasaran</h2><p class="profile-meta">' + esc(profile.kampung || profileDefaults.kampung) + '</p></div></section>' +
        '<section class="card"><div class="section-heading"><div><span class="eyebrow">REKAP BULANAN</span><h2>Periode laporan</h2></div><div id="data-month"></div></div><div class="summary-grid"><div id="registered-total"></div><div id="filled-total"></div></div><div class="chart-heading"><div class="chart-heading-copy"><strong id="data-chart-title">Indikator layanan terisi</strong><small>6 bulan terakhir</small></div><div class="chart-mode-switch" role="group" aria-label="Jenis grafik data sasaran"><button type="button" class="chart-mode-btn is-active" data-data-chart-mode="services">Layanan</button><button type="button" class="chart-mode-btn" data-data-chart-mode="targets">Sasaran</button></div></div><div class="trend-chart-wrap data-trend-chart-wrap"><canvas id="data-month-chart" role="img" aria-label="Grafik tren 6 bulan per kategori"></canvas></div></section>' +
        '<section class="card"><div class="section-heading"><div><span class="eyebrow">KATEGORI SASARAN</span><h2>Daftar &amp; Kondisi Sasaran</h2></div></div><div id="target-category-list" class="category-data-list"></div></section>';
      setPage("Data Sasaran", content);
      EHDWUI.dropdown(document.getElementById("data-month"), {
        items: monthOptions(), value: selectedMonth,
        onChange: function (value) { selectedMonth = value; paintMonth(); }
      });
      var dataModeButtons = Array.prototype.slice.call(document.querySelectorAll("[data-data-chart-mode]"));
      dataModeButtons.forEach(function (button) {
        button.addEventListener("click", function () {
          var nextMode = button.getAttribute("data-data-chart-mode");
          if (!nextMode || nextMode === dataChartMode) return;
          dataChartMode = nextMode;
          dataModeButtons.forEach(function (btn) {
            btn.classList.toggle("is-active", btn.getAttribute("data-data-chart-mode") === dataChartMode);
          });
          paintMonth();
        });
      });
      function paintMonth() {
        var registered = keys.reduce(function (sum, kind) {
          return sum + data[kind].filter(function (row) { return createdByMonth(row, selectedMonth); }).length;
        }, 0);
        var answered = answeredMonitoringRows(data, monitorRows, statusRows, selectedMonth);
        document.getElementById("registered-total").innerHTML = '<div class="summary-number">' + formatNumber(registered) + '</div><small>Sasaran terdaftar</small>';
        document.getElementById("filled-total").innerHTML = '<div class="summary-number">' + formatNumber(answered.length) + '</div><small>Layanan terisi</small>';
        var trendMonths = Array.from({ length: 6 }, function (_, index) { return shiftMonth(selectedMonth, index - 5); });
        var dataChartTitle = document.getElementById("data-chart-title");
        var datasets;
        if (dataChartMode === "targets") {
          dataChartTitle.textContent = "Kenaikan jumlah sasaran";
          datasets = keys.map(function (kind) {
            var rows = data[kind] || [];
            return {
              label: categoryInfo[kind].title,
              color: categoryInfo[kind].color,
              data: trendMonths.map(function (month) {
                return rows.filter(function (row) { return createdByMonth(row, month); }).length;
              }),
              deltas: trendMonths.map(function (month) {
                return rows.filter(function (row) { return isInMonth(row.created_at, month); }).length;
              })
            };
          });
          renderTrendChart(document.getElementById("data-month-chart"), trendMonths.map(monthLabel), datasets, { unit: "sasaran" });
        } else {
          dataChartTitle.textContent = "Indikator layanan terisi";
          var monthlyAnswers = {};
          trendMonths.forEach(function (month) {
            monthlyAnswers[month] = answeredMonitoringRows(data, monitorRows, statusRows, month);
          });
          datasets = keys.map(function (kind) {
            return {
              label: categoryInfo[kind].title,
              color: categoryInfo[kind].color,
              data: trendMonths.map(function (month) {
                return monthlyAnswers[month].filter(function (row) { return row.kategori === kind; }).length;
              })
            };
          });
          renderTrendChart(document.getElementById("data-month-chart"), trendMonths.map(monthLabel), datasets, { unit: "terisi" });
        }
        document.getElementById("target-category-list").innerHTML = keys.map(function (kind) {
          var targets = data[kind].filter(function (row) { return createdByMonth(row, selectedMonth); });
          var statusCounts = {};
          targets.forEach(function (row) {
            var status = conditionForMonth(kind, row, selectedMonth, statusRows);
            conditionValues(status).forEach(function (value) {
              statusCounts[value] = (statusCounts[value] || 0) + 1;
            });
          });
          var assessed = targets.filter(function (row) {
            return conditionValues(conditionForMonth(kind, row, selectedMonth, statusRows)).length > 0;
          }).length;
          var badges = Object.keys(statusCounts).map(function (status) {
            return '<span class="condition-count ' + conditionClass(status) + '">' + esc(conditionLabel(status)) + ": " + statusCounts[status] + "</span>";
          }).join("");
          if (targets.length > assessed) badges += '<span class="condition-count condition-unassessed">Belum dinilai: ' + (targets.length - assessed) + "</span>";
          if (!badges) badges = '<span class="muted">' + (targets.length ? conditionFallback(kind) : "Belum ada sasaran") + "</span>";
          return '<a class="category-data-row" href="' + link("data-sasaran/" + kind + ".html", "bulan=" + selectedMonth) + '">' +
            '<span class="category-row-icon" style="color:' + categoryInfo[kind].color + '">' + icon(categoryIcon(kind)) + '</span>' +
            '<div class="category-data-main">' +
              '<div class="category-data-header">' +
                '<strong>' + esc(categoryInfo[kind].title) + '</strong>' +
                '<span class="badge">' + targets.length + ' sasaran</span>' +
              '</div>' +
              '<div class="condition-counts">' + badges + '</div>' +
            '</div>' +
            icon("chevron", "category-chevron") +
          '</a>';
        }).join("");
      }
      paintMonth();
    }).catch(pageError);
  }

  // Data kelahiran dicatat saat pemantauan pasca salin, bukan pada formulir
  // identitas sasaran. Karena itu ditampilkan bersama hasil pemantauan.
  function birthSummaryHtml(kind, row) {
    if (kind !== "ibu") return "";
    return '<div class="birth-summary"><span class="eyebrow">PEMANTAUAN PASCA SALIN</span><dl class="detail-grid">' +
      '<div><dt>Tanggal kelahiran anak</dt><dd>' + esc(formatShortDate(row.tgl_lahir_anak) || "-") + "</dd></div>" +
      '<div><dt>Status kehidupan anak</dt><dd>' + esc(row.status_anak || "-") + "</dd></div>" +
      '<div><dt>Status kehidupan ibu</dt><dd>' + esc(row.status_ibu_post || "-") + "</dd></div>" +
      "</dl></div>";
  }

  function renderDetail(profile) {
    var kind = params().get("kategori");
    var key = params().get("nik");
    if (!categoryInfo[kind] || !key) { window.location.href = link("data-sasaran/index.html"); return; }
    EHDWDB.get(categoryInfo[kind].store, key).then(function (row) {
      if (!row) { setPage("Data tidak ditemukan", '<section class="card"><p>Data sasaran tidak ditemukan.</p></section>'); return; }
      if (kind === "remaja") {
        if (params().get("batal") === "1") {
          clearTransferPending();
          EHDWUI.toast("Pemindahan dibatalkan. Data tetap tersimpan di Remaja Putri.");
        } else {
          notifyPendingTransfer(kind, key);
        }
      }
      var info = categoryInfo[kind];
      return Promise.all([readAllRecords(), monitoringRows(kind, row), EHDWDB.all("keluarga"), EHDWDB.all("status_sasaran")]).then(function (results) {
        var allRecords = results[0];
        var tracked = results[1];
        var families = results[2];
        var statusRows = results[3];
        var familyKey = kind === "keluarga" ? row.nik_kk : row.keluarga_id || row.no_kk;
        var family = families.filter(function (candidate) { return candidate.nik_kk === familyKey; })[0] || null;
        var month = normalizedMonth(params().get("bulan"));
        var fields = Object.keys(row).filter(function (name) {
          return ["created_at", "updated_at", "id", "keluarga_id", "tpl_manual", "status_nikah", "kondisi", "tgl_lahir_anak", "status_anak", "status_ibu_post", "created_by_id", "updated_by_id", "status_data", "deleted_at", "sync_status"].indexOf(name) < 0;
        });
        var relationship = "";
        if (kind === "keluarga") {
          var members = [];
          Object.keys(categoryInfo).filter(function (memberKind) { return memberKind !== "keluarga"; }).forEach(function (memberKind) {
            allRecords[memberKind].filter(function (member) {
              return String(member.keluarga_id || member.no_kk || "") === String(row.nik_kk);
            }).forEach(function (member) { members.push({ kind: memberKind, row: member }); });
          });
          relationship = '<section class="card"><div class="section-heading"><h2>' + icon("people") + " Anggota keluarga</h2><span class=\"badge\">" + members.length + " anggota</span></div>" + (members.length ? members.map(function (member) {
            var memberInfo = categoryInfo[member.kind];
            var condition = conditionForMonth(member.kind, member.row, month, statusRows);
            return '<a class="member-row" href="' + link("data-sasaran/detail.html", "kategori=" + member.kind + "&nik=" + encodeURIComponent(member.row[memberInfo.key])) + '"><span class="category-row-icon">' + icon(categoryIcon(member.kind)) + '</span><span class="list-main"><strong>' + esc(member.row[memberInfo.name]) + '</strong><small>' + esc(memberInfo.title) + " · " + esc(conditionLabel(condition) || conditionFallback(member.kind)) + '</small></span>' + icon("chevron") + "</a>";
          }).join("") : '<div class="empty-state">Belum ada anggota yang terhubung. Tambahkan sasaran dengan Nomor KK yang sama.</div>') + "</section>";
        } else {
          var siblings = family ? Object.keys(categoryInfo).filter(function (memberKind) {
            return memberKind !== "keluarga";
          }).reduce(function (list, memberKind) {
            return list.concat(allRecords[memberKind].filter(function (member) {
              return String(member.keluarga_id || member.no_kk || "") === String(family.nik_kk) && String(member[categoryInfo[memberKind].key]) !== String(key);
            }).map(function (member) { return { kind: memberKind, row: member }; }));
          }, []) : [];
          relationship = '<section class="card"><div class="section-heading"><h2>' + icon("family") + " Keluarga terhubung</h2>" + (family ? '<span class="badge good">Terhubung</span>' : '<span class="badge bad">Belum terhubung</span>') + '</div>' + (family
            ? '<a class="family-summary" href="' + link("data-sasaran/detail.html", "kategori=keluarga&nik=" + encodeURIComponent(family.nik_kk)) + '"><strong>' + esc(family.nama_kk) + '</strong><span>Nomor KK ' + esc(family.nik_kk) + '</span><small>' + esc(displayDusun(family.dusun) || "-") + " · " + (family.rt ? "RT " + esc(family.rt) : "-") + "</small></a>" + (siblings.length ? '<h3>Anggota lain</h3>' + siblings.map(function (member) {
              var memberInfo = categoryInfo[member.kind];
              return '<a class="member-row" href="' + link("data-sasaran/detail.html", "kategori=" + member.kind + "&nik=" + encodeURIComponent(member.row[memberInfo.key])) + '"><span class="category-row-icon">' + icon(categoryIcon(member.kind)) + '</span><span class="list-main"><strong>' + esc(member.row[memberInfo.name]) + '</strong><small>' + esc(memberInfo.title) + '</small></span>' + icon("chevron") + "</a>";
            }).join("") : '<p class="muted">Belum ada anggota lain di keluarga ini.</p>')
            : '<p class="muted">Anggota ini belum terhubung dengan data keluarga. Periksa kembali Nomor KK.</p>') + "</section>";
        }
        var initialCondition = conditionForMonth(kind, row, month, statusRows);
        var content = '<section class="target-hero"><span class="category-row-icon">' + icon(categoryIcon(kind)) + '</span><div><span class="eyebrow">' + esc(info.title) + '</span><h2>' + esc(row[info.name]) + '</h2><span id="detail-condition" class="badge ' + (initialCondition === "Normal" ? "good" : initialCondition ? "warn" : "") + '">' + esc(conditionLabel(initialCondition) || conditionFallback(kind)) + '</span></div></section>' + relationship + '<section class="card"><h2>Informasi sasaran</h2><dl class="detail-grid">' + fields.map(function (name) {
          var labels = { nik: "NIK", nik_kk: "Nomor KK", no_kk: "Nomor KK", nama_kk: "Nama kepala keluarga", no_hp: "No. HP", nama_kpm: "Nama KPM", created_by_name: "Dicatat oleh", updated_by_name: "Diperbarui oleh", tgl_lahir: "Tanggal lahir", tgl_pernikahan: "Tanggal pernikahan", tph: "Tanggal Perkiraan Hamil (TPH)", tpl: "Tanggal Perkiraan Lahir (TPL)", pernikahan_ke: "Pernikahan ke-", kehamilan_ke: "Kehamilan ke-", jenis_kelamin: "Jenis kelamin", nama_ayah: "Nama ayah", nama_ibu: "Nama ibu", nama_pasangan: "Nama pasangan", posyandu: "Posyandu", paud: "PAUD", created_at: "Tanggal dicatat", updated_at: "Terakhir diperbarui", dusun: "Dusun", rt: "RT", nik_sasaran: "NIK sasaran", alamat: "Detail alamat" };
          var label = labels[name] || name.replace(/_/g, " ").replace(/^\w/, function (letter) { return letter.toUpperCase(); });
          var cellValue = name === "dusun" ? displayDusun(row[name]) : dateFieldValue(name, row[name]);
          if (name === "created_by_name" && row.created_by_id) {
            cellValue = (cellValue || "-") + " (" + row.created_by_id + ")";
          } else if (name === "updated_by_name" && row.updated_by_id) {
            cellValue = (cellValue || "-") + " (" + row.updated_by_id + ")";
          }
          return "<div><dt>" + esc(label) + "</dt><dd>" + esc(cellValue || "-") + "</dd></div>";
        }).join("") + '</dl></section><section class="card"><div class="section-heading"><div><span class="eyebrow">HASIL KERJA</span><h2>Analisis layanan</h2></div><div id="detail-month"></div></div><div id="detail-analysis"></div></section><div class="button-row form-actions detail-actions"><a class="button full" href="' + link("data-sasaran/edit.html", "kategori=" + kind + "&nik=" + encodeURIComponent(key)) + '">Edit Data</a><a class="button danger full" href="' + link("data-sasaran/hapus.html", "kategori=" + kind + "&nik=" + encodeURIComponent(key)) + '">Hapus</a></div>';
        setPage("Detail Sasaran", content);
        EHDWUI.dropdown(document.getElementById("detail-month"), {
          items: monthOptions(), value: month,
          onChange: function (value) { month = value; paintAnalysis(); }
        });
        function paintAnalysis() {
          var condition = conditionForMonth(kind, row, month, statusRows);
          var activeTarget = Object.assign({}, row, { kondisi: condition });
          var conditionBadge = document.getElementById("detail-condition");
          conditionBadge.className = "badge " + (condition === "Normal" ? "good" : condition ? "warn" : "");
          conditionBadge.textContent = conditionLabel(condition || conditionFallback(kind));
          var groups = getIndicatorGroups(kind, activeTarget, month);
          var items = groups.base.concat(groups.additional);
          var pastItems = (groups.past || []).filter(function (item) {
            if (!item.conditional) return true;
            return tracked.some(function (record) { return record.indikator_id === item.id; });
          });
          var birthBlock = birthSummaryHtml(kind, row);
          var monthlyRecords = tracked.filter(function (record) {
            return monitoringMonth(record) === month;
          });
          function answerFor(item) {
            var answer = monthlyRecords.filter(function (record) { return record.indikator_id === item.id; })[0];
            if (!answer && !monthlyRecords.length) {
              answer = tracked.filter(function (record) {
                if (record.indikator_id !== item.id || record.bulan_pemantauan) return false;
                var legacyMonth = monthsShort[Number(month.slice(5, 7)) - 1];
                return (record.periode || "") === legacyMonth || record.periode === "" || record.periode === (Number(month.slice(5, 7)) <= 6 ? "Jan-Jun" : "Jul-Des");
              })[0];
            }
            if (!answer && isCumulative(item)) {
              answer = tracked.filter(function (record) {
                if (record.indikator_id !== item.id) return false;
                if (record.jawaban !== "ya" && record.jawaban !== "tidak") return false;
                var recordMonth = monitoringMonth(record);
                return !!recordMonth && recordMonth < month;
              }).sort(function (a, b) { return monitoringMonth(a) < monitoringMonth(b) ? 1 : -1; })[0];
            }
            if (!answer && (item.period || item.schedule === "quarterly")) {
              var slotMonths = item.period ? periodMonths(month) : quarterMonths(month);
              answer = tracked.filter(function (record) {
                if (record.indikator_id !== item.id) return false;
                if (record.jawaban !== "ya" && record.jawaban !== "tidak") return false;
                var recordMonth = monitoringMonth(record);
                return !!recordMonth && slotMonths.indexOf(recordMonth) >= 0;
              })[0];
            }
            return answer;
          }
          function serviceRow(entry) {
            var answer = entry.answer;
            var statusClass = !answer ? "missing" : answer.jawaban === "ya" ? "service-yes" : "service-no";
            var status = !answer ? "Belum diisi" : answer.jawaban === "ya" ? "Mendapat layanan" : "Tidak mendapat";
            return '<div class="service-row"><span class="service-status ' + statusClass + '">' + icon(answer && answer.jawaban === "ya" ? "circleCheck" : answer ? "circleX" : "circleDot") + '</span><span class="list-main"><strong>' + esc(entry.item.name) + '</strong><small>' + esc(status) + (answer ? " · " + esc(answer.nama_kpm || row.nama_kpm || "") : "") + "</small></span></div>";
          }
          var pastAnswers = pastItems.map(function (item) { return { item: item, answer: answerFor(item) }; });
          var pastBlock = pastAnswers.length
            ? '<div class="past-services"><div class="section-heading"><div><span class="eyebrow">RIWAYAT KEHAMILAN</span><h2>Masa Kehamilan (selesai)</h2></div><span class="badge warn">' + pastAnswers.length + '</span></div><p class="helper">Status Nifas aktif. Indikator masa kehamilan hanya ditampilkan sebagai riwayat dan tidak dapat diisi lagi.</p><div class="service-list">' + pastAnswers.map(serviceRow).join("") + "</div></div>"
            : "";
          if (!items.length) {
            var emptyText = groups.placeholder || (conditionValues(condition).indexOf("Nifas") >= 0 ? "Layanan khusus nifas belum didefinisikan. Status Nifas tetap tercatat untuk bulan ini." : "Belum ada indikator layanan untuk status ini.");
            document.getElementById("detail-analysis").innerHTML = birthBlock + pastBlock + (pastBlock ? "" : '<div class="empty-state">' + esc(emptyText) + "</div>");
            return;
          }
          var answers = items.map(function (item) { return { item: item, answer: answerFor(item) }; });
          var done = answers.filter(function (entry) { return !!entry.answer; }).length;
          var percent = answers.length ? Math.round(done / answers.length * 100) : 0;
          document.getElementById("detail-analysis").innerHTML = birthBlock + pastBlock + '<div class="analysis-summary"><div class="analysis-ring" style="--progress:' + percent + '%"><strong>' + percent + '%</strong></div><div><strong>' + done + " dari " + answers.length + '</strong><small>indikator sudah diisi<br>' + esc(monthOptions().filter(function (option) { return option.value === month; })[0].label) + "</small></div></div><div class=\"service-list\">" + answers.map(serviceRow).join("") + "</div>";
        }
        paintAnalysis();
      });
    }).catch(pageError);
  }

  function renderDelete() {
    var kind = params().get("kategori");
    var key = params().get("nik");
    if (!categoryInfo[kind] || !key) { window.location.href = link("data-sasaran/index.html"); return; }
    var info = categoryInfo[kind];
    EHDWDB.get(info.store, key).then(function (row) {
      if (!row) { setPage("Data tidak ditemukan", '<section class="card"><p>Data sasaran tidak ditemukan.</p></section>'); return; }
      var deleteContent = function (members) {
        if (kind === "keluarga" && members.length) {
          setPage("Keluarga masih digunakan", '<section class="card"><h2>Keluarga masih memiliki anggota</h2><p>Hubungan keluarga tetap dijaga agar data anggota tidak kehilangan induknya. Pindahkan atau hapus anggota terlebih dahulu sebelum menghapus keluarga ini.</p>' + members.map(function (member) {
            var memberInfo = categoryInfo[member.kind];
            return '<a class="member-row" href="' + link("data-sasaran/detail.html", "kategori=" + member.kind + "&nik=" + encodeURIComponent(member.row[memberInfo.key])) + '"><span class="list-main"><strong>' + esc(member.row[memberInfo.name]) + '</strong><small>' + esc(memberInfo.title) + '</small></span>' + icon("chevron") + "</a>";
          }).join("") + '<a class="button secondary full" href="' + link("data-sasaran/detail.html", "kategori=" + kind + "&nik=" + encodeURIComponent(key)) + '">Kembali ke detail</a></section>');
          return;
        }
        setPage("Hapus Sasaran", '<section class="card"><h2>Hapus data sasaran?</h2><p>Data <strong>' + esc(row[info.name]) + '</strong> beserta catatan pemantauannya akan dihapus dari perangkat ini.</p><div class="button-row"><button class="button danger full" id="confirm-delete" type="button">Ya, Hapus</button><a class="button secondary full" href="' + link("data-sasaran/detail.html", "kategori=" + kind + "&nik=" + encodeURIComponent(key)) + '">Batal</a></div></section>');
        document.getElementById("confirm-delete").addEventListener("click", function () {
          EHDWUI.modal({ title: "Konfirmasi hapus", message: "Tindakan ini tidak dapat dibatalkan. Lanjutkan?", onConfirm: function () {
            Promise.all([EHDWDB.remove(info.store, key), EHDWDB.all("pemantauan"), EHDWDB.all("status_sasaran")]).then(function (results) {
              return results[1].filter(function (record) { return record.kategori === kind && String(record.nik_sasaran) === String(key); }).reduce(function (chain, record) {
                return chain.then(function () { return EHDWDB.remove("pemantauan", record.id); });
              }, Promise.resolve()).then(function () {
                return results[2].filter(function (record) { return record.kategori === kind && String(record.nik_sasaran) === String(key); }).reduce(function (chain, record) {
                  return chain.then(function () { return EHDWDB.remove("status_sasaran", record.id); });
                }, Promise.resolve());
              });
            }).then(function () {
              EHDWUI.toast("Data telah dihapus");
              window.setTimeout(function () { window.location.replace(link("data-sasaran/" + kind + ".html")); }, 800);
            }).catch(pageError);
          } });
        });
      };
      if (kind === "keluarga") {
        readAllRecords().then(function (data) {
          var members = Object.keys(categoryInfo).filter(function (memberKind) { return memberKind !== "keluarga"; }).reduce(function (list, memberKind) {
            return list.concat(data[memberKind].filter(function (member) { return String(member.keluarga_id || member.no_kk || "") === String(row.nik_kk); }).map(function (member) { return { kind: memberKind, row: member }; }));
          }, []);
          deleteContent(members);
        }).catch(pageError);
        return;
      }
      deleteContent([]);
    }).catch(pageError);
  }





  function blobToBase64(blob, callback) {
    var reader = new FileReader();
    reader.onloadend = function () {
      var result = reader.result || "";
      var base64data = result.indexOf(",") >= 0 ? result.split(",")[1] : result;
      callback(base64data);
    };
    reader.readAsDataURL(blob);
  }

  function download(name, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime || "application/octet-stream" });
    downloadBlob(name, blob);
  }

  function downloadBlob(name, blob) {
    var mime = blob.type || "application/octet-stream";
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === "function") {
      blobToBase64(blob, function (base64) {
        window.AndroidBridge.saveFile(base64, name, mime);
      });
      return;
    }
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function openBlob(name, blob, mime) {
    var fileMime = mime || blob.type || "application/octet-stream";
    if (window.AndroidBridge && typeof window.AndroidBridge.openFile === "function") {
      blobToBase64(blob, function (base64) {
        window.AndroidBridge.openFile(base64, name, fileMime);
      });
      return;
    }
    var url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  }

  function shareBlob(name, blob, mime) {
    var fileMime = mime || blob.type || "application/octet-stream";
    if (window.AndroidBridge && typeof window.AndroidBridge.shareFile === "function") {
      blobToBase64(blob, function (base64) {
        window.AndroidBridge.shareFile(base64, name, fileMime);
      });
      return;
    }
    if (navigator.share && typeof File === "function") {
      try {
        var file = new File([blob], name, { type: fileMime });
        navigator.share({ files: [file], title: name }).catch(function (error) {
          if (!error || error.name === "AbortError") return;
          EHDWUI.toast((error.message || "Laporan gagal dibagikan.") + " Silakan gunakan tombol Simpan.", "error");
        });
        return;
      } catch (e) {}
    }
    EHDWUI.toast("Perangkat ini tidak mendukung berbagi file. Gunakan tombol Simpan.", "error");
  }







  // Data laporan disiapkan di js/export-data.js; konteks aplikasi (kategori,
  // indikator, aturan kondisi) disuntikkan sekali melalui exportDataApi().
  var exportDataApiCache = null;
  function exportDataApi() {
    if (!exportDataApiCache) {
      if (!window.EHDWExportData || typeof window.EHDWExportData.create !== "function") {
        throw new Error("Modul data laporan tidak ditemukan. Muat ulang aplikasi atau pastikan js/export-data.js tersedia.");
      }
      exportDataApiCache = window.EHDWExportData.create({
        categories: categoryInfo,
        monthsShort: monthsShort,
        targetKey: targetKey,
        monthLabel: monthLabel,
        monitoringMonth: monitoringMonth,
        conditionForMonth: conditionForMonth,
        conditionValues: conditionValues,
        conditionFallback: conditionFallback,
        allIndicatorItems: allIndicatorItems,
        ibuMonitoringExpired: ibuMonitoringExpired,
        targetFinished: isTargetFinished,
        quarterMonths: quarterMonths,
        periodMonths: periodMonths
      });
    }
    return exportDataApiCache;
  }
  function excelHeaderLabel(kind, key) { return exportDataApi().excelHeaderLabel(kind, key); }
  function excelStatusColors() { return exportDataApi().excelStatusColors(); }
  function excelColumnWidth(key) { return exportDataApi().excelColumnWidth(key); }
  function exportCell(value) { return exportDataApi().exportCell(value); }
  function fileNamePart(value) { return exportDataApi().fileNamePart(value); }
  function monthFileLabel(selectedMonths, allMonths) { return exportDataApi().monthFileLabel(selectedMonths, allMonths); }
  function availableExportMonths(data, monitoring, statusRows) { return exportDataApi().availableExportMonths(data, monitoring, statusRows); }
  function excelSheets(type, data, monitoring, statusRows, selectedMonths, allMonths, kinds) {
    return exportDataApi().excelSheets(type, data, monitoring, statusRows, selectedMonths, allMonths, kinds);
  }
  var TEMPLATE_DATA_ROWS = 40;
  function templateColumnName(index) {
    var name = "";
    while (index > 0) {
      var remainder = (index - 1) % 26;
      name = String.fromCharCode(65 + remainder) + name;
      index = Math.floor((index - 1) / 26);
    }
    return name;
  }
  function templateListFormula(values) {
    var clean = [];
    var invalid = false;
    (values || []).forEach(function (value) {
      var text = String(value === undefined || value === null ? "" : value).trim();
      if (!text) return;
      if (/[",]/.test(text)) { invalid = true; return; }
      if (clean.indexOf(text) < 0) clean.push(text);
    });
    var formula = '"' + clean.join(",") + '"';
    return !invalid && clean.length && formula.length <= 255 ? formula : "";
  }
  function templateDefaultLocation(profile) {
    var regions = getProfileRegions(profile || {});
    var region = regionByName(regions, profile && profile.dusun) || regions[0] || { dusun: "", rt: [] };
    var wanted = profile && profile.rt ? rtKey(profile.rt) : "";
    var rt = wanted ? (region.rt || []).filter(function (value) { return rtKey(value) === wanted; })[0] || "" : "";
    if (!rt && region.rt && region.rt.length) rt = region.rt[0];
    return { regions: regions, dusun: region.dusun || "", rt: rt || "" };
  }
  function templateAgeColumn(kind) {
    if (kind === "anak") return { label: "Usia", unit: "M", suffix: "bulan", width: 14 };
    if (kind === "remaja") return { label: "Usia", unit: "Y", suffix: "tahun", width: 14 };
    return null;
  }
  function templateAgeFormula(birthReference, unit, suffix) {
    // Satuan ikut ditulis pada sel agar hasilnya terbaca, mis. "18 bulan".
    return 'IF(' + birthReference + '="","",IFERROR(DATEDIF(' + birthReference + ',TODAY(),"' + unit + '")&" ' + suffix + '",""))';
  }
  function targetTemplateSheets(profile) {
    profile = profile || {};
    var location = templateDefaultLocation(profile);
    var lastRow = TEMPLATE_DATA_ROWS + 1;
    return Object.keys(categoryInfo).map(function (kind) {
      var fields = buildTargetFields(kind, profile).filter(function (field) { return field.type !== "readonly"; });
      var age = templateAgeColumn(kind);
      var columns = [];
      fields.forEach(function (field) {
        columns.push({ key: field.name, label: excelHeaderLabel(kind, field.name), field: field });
        // Kolom usia hanya untuk kategori yang memiliki aturan usia. Nilainya
        // dihitung Excel dan tidak diimpor; aplikasi menghitung ulang saat impor.
        if (age && field.name === "tgl_lahir") columns.push({ key: "__usia__", label: age.label, age: age });
      });
      var birthIndex = -1;
      columns.forEach(function (column, index) {
        if (column.key === "tgl_lahir") birthIndex = index + 2;
      });
      var birthColumn = birthIndex > 0 ? templateColumnName(birthIndex) : "";
      var rows = [["Status Cek"].concat(columns.map(function (column) { return column.label; }))];
      var formulas = {};
      for (var rowIndex = 0; rowIndex < TEMPLATE_DATA_ROWS; rowIndex++) {
        var rowNumber = rowIndex + 2;
        var row = ["BELUM CEK"];
        columns.forEach(function (column, columnIndex) {
          if (column.age) {
            row.push("");
            if (birthColumn) formulas[rowNumber + ":" + (columnIndex + 2)] = templateAgeFormula("$" + birthColumn + rowNumber, column.age.unit, column.age.suffix);
          } else if (column.key === "dusun") {
            row.push(location.dusun);
          } else if (column.key === "rt") {
            row.push(location.rt);
          } else {
            row.push("");
          }
        });
        rows.push(row);
      }
      var dataValidations = [];
      var genderIndex = -1;
      var dusunIndex = -1;
      var rtIndex = -1;
      var dateIndexes = [];
      columns.forEach(function (column, index) {
        var columnNumber = index + 2;
        if (column.key === "jenis_kelamin") genderIndex = columnNumber;
        if (column.key === "dusun") dusunIndex = columnNumber;
        if (column.key === "rt") rtIndex = columnNumber;
        if (column.field && column.field.type === "date") dateIndexes.push(columnNumber);
      });
      if (genderIndex > 0) {
        dataValidations.push({
          type: "list", allowBlank: true,
          sqref: templateColumnName(genderIndex) + "2:" + templateColumnName(genderIndex) + lastRow,
          formula1: '"Laki-laki,Perempuan"',
          errorTitle: "Jenis kelamin", error: "Pilih Laki-laki atau Perempuan.",
          promptTitle: "Jenis kelamin", prompt: "Pilih Laki-laki atau Perempuan."
        });
      }
      if (dusunIndex > 0) {
        var dusunFormula = templateListFormula(location.regions.map(function (region) { return region.dusun; }));
        if (dusunFormula) dataValidations.push({
          type: "list", allowBlank: true,
          sqref: templateColumnName(dusunIndex) + "2:" + templateColumnName(dusunIndex) + lastRow,
          formula1: dusunFormula,
          errorTitle: "Dusun", error: "Pilih dusun yang tersedia pada profil.",
          promptTitle: "Dusun", prompt: "Pilih salah satu dusun pada daftar."
        });
      }
      if (rtIndex > 0) {
        var rtValues = [];
        location.regions.forEach(function (region) {
          (region.rt || []).forEach(function (rt) { if (rtValues.indexOf(rt) < 0) rtValues.push(rt); });
        });
        var rtFormula = templateListFormula(rtValues);
        if (rtFormula) dataValidations.push({
          type: "list", allowBlank: true,
          sqref: templateColumnName(rtIndex) + "2:" + templateColumnName(rtIndex) + lastRow,
          formula1: rtFormula,
          errorTitle: "RT", error: "Pilih RT yang tersedia pada profil.",
          promptTitle: "RT", prompt: "Pilih salah satu RT pada daftar."
        });
      }
      dateIndexes.forEach(function (columnNumber) {
        dataValidations.push({
          type: "none", allowBlank: true,
          sqref: templateColumnName(columnNumber) + "2:" + templateColumnName(columnNumber) + lastRow,
          promptTitle: "Format tanggal", prompt: "Isi dengan format HH/BB/TTTT."
        });
      });
      var textColumnIndexes = columns.reduce(function (indexes, column, index) {
        if (/^(?:nik|nik_kk|no_kk|no_hp)$/.test(column.key)) indexes.push(index + 1);
        return indexes;
      }, []);
      return {
        name: categoryInfo[kind].title,
        rows: rows,
        formulas: formulas,
        dataValidations: dataValidations,
        identityColumnCount: columns.length + 1,
        textColumnIndexes: textColumnIndexes,
        columnWidths: [13].concat(columns.map(function (column) {
          return column.age ? column.age.width : excelColumnWidth(column.key);
        }))
      };
    });
  }
  function validateImportedTargets(sheets, profile, data) {
    if (!window.EHDWImport || typeof window.EHDWImport.validate !== "function") {
      throw new Error("Fitur impor tidak tersedia. Muat ulang aplikasi.");
    }
    var fieldsByKind = {};
    Object.keys(categoryInfo).forEach(function (kind) {
      fieldsByKind[kind] = buildTargetFields(kind, profile);
    });
    return window.EHDWImport.validate(sheets, {
      data: data,
      categories: categoryInfo,
      fieldsByKind: fieldsByKind,
      regions: getProfileRegions(profile),
      validateField: validateValue,
      normalizeRegion: normalizeRegionValue,
      rtKey: rtKey,
      normalizeRt: normalizeRtValue,
      umur: window.EHDWUmur
    });
  }

  function importTargetWorkbook(file, profile) {
    if (!file || !/\.xlsx$/i.test(file.name)) return Promise.reject(new Error("Pilih file Excel (.xlsx) dari template atau hasil ekspor Data Sasaran."));
    return Promise.all([window.EHDWXLSX.read(file), readAllRecords()]).then(function (results) {
      var validation = validateImportedTargets(results[0], profile, results[1]);
      if (validation.errors.length) {
        var firstErrors = validation.errors.slice(0, 8).join("\n");
        var remaining = validation.errors.length - 8;
        throw new Error("Impor dibatalkan karena ada " + validation.errors.length + " masalah:\n" + firstErrors + (remaining > 0 ? "\nDan " + remaining + " masalah lainnya." : ""));
      }
      var ordered = validation.rows.sort(function (left, right) {
        return (left.kind === "keluarga" ? 0 : 1) - (right.kind === "keluarga" ? 0 : 1);
      });
      var profileRegionsChanged = JSON.stringify(validation.regions) !== JSON.stringify(getProfileRegions(profile));
      var profileSave = profileRegionsChanged
        ? EHDWDB.put("profil", Object.assign({}, profile, { wilayah: validation.regions }))
        : Promise.resolve();
      return profileSave.then(function () {
        return ordered.reduce(function (promise, item) {
          return promise.then(function () {
            var kind = item.kind;
            var target = item.target;
            var info = categoryInfo[kind];
            target[info.key] = target[info.key] || target.nik;
            target.nama_kpm = profile.nama_kpm;
            applyKaderAudit(target, profile, null);
            target.posyandu = profile.posyandu || profileDefaults.posyandu;
            if (kind === "anak") target.paud = profile.paud || profileDefaults.paud;
            if (kind !== "keluarga") {
              target.keluarga_id = target.no_kk;
            }
            if (kind === "catin") target.asal_kategori = "manual";
            if (kind === "ibu") {
              if (!String(target.tpl || "").trim() && String(target.tph || "").trim()) {
                target.tpl = EHDWUmur.tambahHari(target.tph, 280) || "";
              }
              var expectedImportedTpl = String(target.tph || "").trim() ? EHDWUmur.tambahHari(target.tph, 280) : "";
              target.tpl_manual = !!String(target.tpl || "").trim() && (!expectedImportedTpl || target.tpl !== expectedImportedTpl);
              // data pasca-salin opsional saat import; biarkan kosong jika belum ada
            }
            return EHDWDB.put(info.store, target);
          });
        }, Promise.resolve());
      }).then(function () { return validation.rows.length; });
    });
  }
  function targetImportCard(idPrefix) {
    return '<section class="card"><h2>Impor Data Sasaran</h2><p class="muted">Pilih file Excel (.xlsx) dari template atau hasil ekspor Data Sasaran. Data yang sudah ada tidak akan ditimpa.</p><div class="button-row"><button id="' + idPrefix + '-import-button" class="button full" type="button">Impor Data</button><button id="' + idPrefix + '-template-button" class="button secondary full" type="button">Ambil Template</button></div><input id="' + idPrefix + '-import-file" class="file-input" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"><div id="' + idPrefix + '-import-result" class="helper import-result" role="status" aria-live="polite"></div></section>';
  }
  function setupTargetImport(idPrefix, profile) {
    var fileInput = document.getElementById(idPrefix + "-import-file");
    var result = document.getElementById(idPrefix + "-import-result");
    var importButton = document.getElementById(idPrefix + "-import-button");
    importButton.addEventListener("click", function () { fileInput.click(); });
    document.getElementById(idPrefix + "-template-button").addEventListener("click", function () {
      try {
        download("Template_Impor_Data_Sasaran.xlsx", window.EHDWXLSX.build(targetTemplateSheets(profile), { statusColors: excelStatusColors() }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      } catch (error) {
        EHDWUI.toast(error.message || "Template gagal dibuat.", "error");
      }
    });
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      fileInput.value = "";
      if (!file) return;
      result.textContent = "Memeriksa file dan data...";
      importButton.disabled = true;
      importTargetWorkbook(file, profile).then(function (count) {
        result.textContent = count + " data sasaran berhasil ditambahkan.";
        EHDWUI.toast("Data sasaran berhasil diimpor");
        importButton.disabled = false;
        if (window.AndroidBridge && typeof window.AndroidBridge.showNotification === "function") {
          window.AndroidBridge.showNotification("Impor Data Berhasil", count + " data sasaran berhasil ditambahkan.");
        }
      }).catch(function (error) {
        result.textContent = error.message || "Data sasaran gagal diimpor.";
        EHDWUI.toast(error.message || "Data sasaran gagal diimpor.", "error");
        importButton.disabled = false;
      });
    });
  }
  var BACKUP_CLOUD_FIELDS = ["provider", "supabase_url", "supabase_anon_key", "url", "token", "pin", "rest_url", "rest_token", "kode_desa", "rest_auth_mode", "conflict_policy", "auto_sync"];
  function backupCloudPatch(cloud) {
    var patch = {};
    if (!cloud || typeof cloud !== "object") return patch;
    BACKUP_CLOUD_FIELDS.forEach(function (field) {
      if (typeof cloud[field] === "string" || typeof cloud[field] === "boolean") patch[field] = cloud[field];
    });
    return patch;
  }
  function backupCloudDiffers(cloud) {
    if (!cloud || typeof cloud !== "object" || !window.EHDWCloud) return false;
    var current = window.EHDWCloud.getConfig();
    var patch = backupCloudPatch(cloud);
    return Object.keys(patch).some(function (key) {
      return String(current[key] === undefined ? "" : current[key]) !== String(patch[key]);
    });
  }
  function backupCloudTargetLabel(cloud) {
    var labels = (window.EHDWCloud && window.EHDWCloud.providerLabels) || {};
    var provider = cloud.provider || "supabase";
    var target = labels[provider] || provider;
    var address = provider === "supabase" ? cloud.supabase_url : provider === "gas" ? cloud.url : provider === "rest" ? cloud.rest_url : "";
    return target + (address ? " (" + address + ")" : "");
  }
  // Pulihkan data + pengaturan dari payload cadangan. Bila cadangan membawa
  // koneksi cloud yang berbeda dari perangkat ini, minta konfirmasi tambahan.
  function restoreBackupPayload(payload, done, options) {
    options = options || {};
    function perform() {
      EHDWDB.restore(payload).then(function () {
        EHDWUI.toast("Cadangan berhasil dipulihkan");
        if (!options.silentNotification && window.AndroidBridge && typeof window.AndroidBridge.showNotification === "function") {
          window.AndroidBridge.showNotification("Pemulihan Cadangan Berhasil", "Data dan pengaturan berhasil dipulihkan dari cadangan.");
        }
        if (done) done();
      }).catch(function (error) { EHDWUI.toast(error.message || "Cadangan gagal dipulihkan.", "error"); });
    }
    var cloud = payload && payload.settings && payload.settings.cloud;
    if (cloud && typeof cloud === "object" && backupCloudDiffers(cloud)) {
      EHDWUI.modal({
        title: "Ganti koneksi cloud?",
        message: "Cadangan ini berisi pengaturan koneksi cloud: " + backupCloudTargetLabel(cloud) + ". Koneksi cloud di perangkat ini akan diganti dan data hasil pemulihan akan dikirim ke penyedia tersebut. Lanjutkan memulihkan?",
        confirmText: "Ganti & Pulihkan",
        cancelText: "Batal",
        onConfirm: perform
      });
      return;
    }
    perform();
  }
  function importBackup(file, done) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var payload = JSON.parse(reader.result);
        restoreBackupPayload(payload, done);
      } catch (error) {
        EHDWUI.toast("File cadangan tidak valid.", "error");
      }
    };
    reader.onerror = function () { EHDWUI.toast("File tidak dapat dibaca.", "error"); };
    reader.readAsText(file);
  }

  // Modal kode (SQL Supabase / Apps Script) dengan tombol salin.
  function openCodeModal(options) {
    var code = options.code || "";
    var overlay = document.createElement("div");
    overlay.className = "modal-backdrop";
    overlay.innerHTML = '<section class="modal-card code-modal-card" role="dialog" aria-modal="true" aria-label="' + esc(options.title) + '">' +
      '<h2>' + esc(options.title) + '</h2>' +
      '<div class="code-modal-desc">' + options.description + '</div>' +
      '<textarea class="code-modal-textarea" id="code-modal-textarea" readonly spellcheck="false" aria-label="' + esc(options.title) + '"></textarea>' +
      '<div class="modal-actions">' +
        '<button type="button" class="button secondary modal-close">Tutup</button>' +
        '<button type="button" class="button" id="copy-code-btn"><i class="fa-solid fa-copy" aria-hidden="true"></i> ' + esc(options.copyLabel || "Salin") + '</button>' +
      '</div>' +
      '</section>';
    document.body.appendChild(overlay);
    var textarea = overlay.querySelector("#code-modal-textarea");
    textarea.value = code;
    function close() { overlay.remove(); }
    overlay.querySelector(".modal-close").addEventListener("click", close);
    overlay.addEventListener("click", function (event) { if (event.target === overlay) close(); });
    overlay.querySelector("#copy-code-btn").addEventListener("click", function () {
      function fallbackCopy() {
        textarea.focus();
        textarea.select();
        try { document.execCommand("copy"); EHDWUI.toast(options.copyToast || "Berhasil disalin!"); }
        catch (error) { EHDWUI.toast("Gagal menyalin. Tekan lama teks lalu pilih Salin.", "error"); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(function () {
          EHDWUI.toast(options.copyToast || "Berhasil disalin!");
        }).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }
    });
  }

  function tahunPendataanItems() {
    var thisYear = new Date().getFullYear();
    var items = [{ value: "auto", label: "Otomatis — ikuti tahun berjalan (" + thisYear + ")" }];
    for (var year = thisYear - 2; year <= thisYear + 2; year++) items.push({ value: String(year), label: String(year) });
    return items;
  }
  function wireTahunPendataan() {
    var host = document.getElementById("tahun-pendataan");
    if (!host) return;
    var current = window.EHDWCloud.getTahunPendataan();
    EHDWUI.dropdown(host, {
      value: current.stored === "auto" ? "auto" : String(current.year),
      labelledBy: "tahun-pendataan-label",
      items: tahunPendataanItems(),
      onChange: function (value) {
        var info = window.EHDWCloud.setTahunPendataan(value);
        var badge = document.getElementById("tahun-badge");
        if (badge) badge.textContent = info.mode === "auto" ? info.year + " · otomatis" : String(info.year);
        var aboutTahun = document.getElementById("about-tahun-pendataan");
        if (aboutTahun) aboutTahun.textContent = info.mode === "auto" ? info.year + " (otomatis)" : String(info.year);
        EHDWUI.toast(info.mode === "auto" ? "Tahun pendataan: Otomatis (" + info.year + ")" : "Tahun pendataan: " + info.year);
      }
    });
  }

  // Pengingat bulanan: H-5 sebelum ganti bulan (tanggal 1 bulan berikutnya
  // dikurangi 5 hari), pukul 08.00 waktu perangkat.
  function nextReminderDate(now) {
    now = now || new Date();
    var trigger = new Date(now.getFullYear(), now.getMonth() + 1, 1, 8, 0, 0, 0);
    trigger.setDate(trigger.getDate() - 5);
    if (trigger.getTime() <= now.getTime()) {
      trigger = new Date(now.getFullYear(), now.getMonth() + 2, 1, 8, 0, 0, 0);
      trigger.setDate(trigger.getDate() - 5);
    }
    return trigger;
  }
  function formatReminderDate(date) {
    return date.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + ", pukul 08.00";
  }
  // Kirim status "belum selesai" bulan ini ke Android agar pengingat hanya
  // berbunyi bila pendataan/pemantauan memang belum selesai.
  function syncReminderIncompleteToNative() {
    if (!(window.AndroidBridge && typeof window.AndroidBridge.updateReminderState === "function")) return Promise.resolve();
    if (localStorage.getItem("ehdw_reminder") !== "true") return Promise.resolve();
    var month = monthKey(new Date());
    return Promise.all([readAllRecords(), EHDWDB.all("pemantauan"), EHDWDB.all("status_sasaran")]).then(function (results) {
      var coverage = monthCoverage(results[0], results[1], results[2], month);
      var incomplete = coverage.total === 0 || coverage.done < coverage.total;
      try { window.AndroidBridge.updateReminderState(month, incomplete); } catch (error) { /* abaikan */ }
    }).catch(function () { /* status pengingat bersifat bantuan */ });
  }
  function wireReminderControls() {
    var host = document.getElementById("reminder-choice");
    if (!host) return;
    var enabled = localStorage.getItem("ehdw_reminder") === "true";
    var labels = ["Pengingat Aktif", "Pengingat Nonaktif"];
    EHDWUI.radioGroup(host, "reminder-bulanan", labels, enabled ? labels[0] : labels[1], function (value) {
      var on = value === labels[0];
      localStorage.setItem("ehdw_reminder", on ? "true" : "false");
      if (window.AndroidBridge && typeof window.AndroidBridge.setReminder === "function") {
        try { window.AndroidBridge.setReminder(on); } catch (error) { /* abaikan */ }
      }
      var badge = document.getElementById("reminder-badge");
      if (badge) badge.textContent = on ? "Aktif" : "Nonaktif";
      var next = document.getElementById("reminder-next");
      if (next) next.textContent = on ? "Pengingat berikutnya: " + formatReminderDate(nextReminderDate()) : "Pengingat bulanan nonaktif.";
      EHDWUI.toast(on ? "Pengingat bulanan aktif" : "Pengingat bulanan dinonaktifkan");
      if (on) syncReminderIncompleteToNative();
    });
    var nextEl = document.getElementById("reminder-next");
    if (nextEl) nextEl.textContent = enabled ? "Pengingat berikutnya: " + formatReminderDate(nextReminderDate()) : "Pengingat bulanan nonaktif.";
  }

  /* Sistem cadangan lokal seluruhnya berada di halaman Pengaturan Umum. */
  function wireBackupControls() {
    var autoChoice = document.getElementById("auto-backup-choice");
    if (autoChoice) {
      EHDWUI.radioGroup(autoChoice, "auto-backup", ["Cadangan Otomatis Aktif", "Cadangan Otomatis Nonaktif"], localStorage.getItem("ehdw_auto_backup") === "true" ? "Cadangan Otomatis Aktif" : "Cadangan Otomatis Nonaktif", function (value) {
        localStorage.setItem("ehdw_auto_backup", value === "Cadangan Otomatis Aktif" ? "true" : "false");
        EHDWUI.toast(value);
      });
    }
    var backupButton = document.getElementById("backup-button");
    if (backupButton) {
      backupButton.addEventListener("click", function () {
        EHDWDB.snapshot().then(function (snapshot) {
          var json = JSON.stringify(snapshot);
          return EHDWDB.put("backup", { timestamp: snapshot.exported_at, data: json, size: json.length }).then(function () {
            window.localStorage.setItem("ehdw_last_backup", String(Date.now()));
            download("backup-ehdw-sinar-gading.json", JSON.stringify(snapshot, null, 2), "application/json");
            EHDWUI.toast("Cadangan berhasil dibuat");
            loadSnapshots();
          });
        }).catch(pageError);
      });
    }
    var restoreInput = document.getElementById("restore-file");
    if (restoreInput) {
      restoreInput.addEventListener("change", function (event) {
        var file = event.target.files[0];
        if (!file) return;
        EHDWUI.modal({ title: "Pulihkan data?", message: "Data yang ada saat ini akan diganti dengan isi file cadangan. Pengaturan di dalam cadangan (termasuk koneksi cloud bila ada) juga akan diterapkan.", onConfirm: function () {
          importBackup(file, function () { window.setTimeout(function () { window.location.reload(); }, 600); });
        } });
        event.target.value = "";
      });
    }
  }
  function loadSnapshots() {
    var list = document.getElementById("snapshot-list");
    if (!list) return;
    var autoCheck = EHDWDB.runAutoSnapshotIfDue ? EHDWDB.runAutoSnapshotIfDue(false) : Promise.resolve(false);
    autoCheck.then(function () { return EHDWDB.all("backup"); }).then(function (rows) {
      var sorted = (rows || []).slice().sort(function (a, b) {
        return String(b.timestamp || "").localeCompare(String(a.timestamp || ""));
      });
      var lastAuto = Number(localStorage.getItem("ehdw_last_auto_backup") || 0);
      var backupBadge = document.getElementById("backup-badge");
      if (backupBadge) backupBadge.textContent = sorted.length ? sorted.length + " cadangan" : "Belum ada";
      var head = lastAuto
        ? '<p class="helper">Cadangan otomatis terakhir: ' + esc(formatDay(new Date(lastAuto))) + "</p>"
        : '<p class="helper">Belum ada cadangan otomatis yang tercatat.</p>';
      if (!sorted.length) {
        list.innerHTML = '<p class="helper">Belum ada cadangan tersimpan.</p>';
        return;
      }
      list.innerHTML = head + sorted.map(function (row, index) {
        var size = Number(row.size || 0);
        var sizeText = size >= 1024 ? (size / 1024).toFixed(1).replace(".", ",") + " KB" : size + " B";
        var typeLabel = row.type === "auto" ? " &middot; Otomatis" : "";
        return '<div class="snapshot-row"><div class="snapshot-copy"><strong>' + esc(formatDay(row.timestamp)) + '</strong><small>' + esc(sizeText) + " &middot; " + esc(formatTime(row.timestamp)) + typeLabel + '</small></div><div class="snapshot-actions"><button class="button secondary small" type="button" data-snapshot-restore="' + index + '">Pulihkan</button><button class="button secondary small" type="button" data-snapshot-remove="' + index + '">Hapus</button></div></div>';
      }).join("");
      Array.prototype.forEach.call(list.querySelectorAll("[data-snapshot-restore]"), function (button) {
        button.addEventListener("click", function () {
          var row = sorted[Number(button.getAttribute("data-snapshot-restore"))];
          if (!row) return;
          EHDWUI.modal({
            title: "Pulihkan cadangan?",
            message: "Seluruh data saat ini akan diganti dengan cadangan tanggal " + formatDay(row.timestamp) + ". Pengaturan di dalam cadangan juga akan diterapkan. Tindakan ini tidak bisa dibatalkan.",
            confirmText: "Pulihkan",
            cancelText: "Batal",
            onConfirm: function () {
              var payload;
              try { payload = JSON.parse(row.data); } catch (error) { payload = null; }
              if (!payload) {
                EHDWUI.toast("Cadangan rusak dan tidak dapat dipulihkan.", "error");
                return;
              }
              restoreBackupPayload(payload, function () {
                window.setTimeout(function () { window.location.reload(); }, 700);
              }, { silentNotification: true });
            }
          });
        });
      });
      Array.prototype.forEach.call(list.querySelectorAll("[data-snapshot-remove]"), function (button) {
        button.addEventListener("click", function () {
          var row = sorted[Number(button.getAttribute("data-snapshot-remove"))];
          if (!row) return;
          EHDWUI.modal({
            title: "Hapus cadangan?",
            message: "Cadangan tanggal " + formatDay(row.timestamp) + " akan dihapus dari perangkat.",
            confirmText: "Hapus",
            cancelText: "Batal",
            onConfirm: function () {
              EHDWDB.remove("backup", row.id).then(function () {
                EHDWUI.toast("Cadangan dihapus");
                loadSnapshots();
              }).catch(pageError);
            }
          });
        });
      });
    }).catch(pageError);
  }
  function renderExport(profile) {
    var reports = [
      {
        id: "targets",
        title: "Data Sasaran",
        helper: "Isian formulir sasaran, dipisahkan per kategori pada lembar Excel.",
        scope: { key: "kategori", label: "Kategori", allLabel: "Semua Kategori" }
      },
      {
        id: "monitoring",
        title: "Hasil Pemantauan",
        helper: "Nama, NIK, Nomor KK, status, dan jawaban indikator layanan per sasaran dan bulan.",
        scope: { key: "kategori", label: "Kategori", allLabel: "Semua Kategori" }
      }
    ];
    var content = '<section class="card export-card"><h2>Cetak Laporan</h2><p class="muted">Pilih jenis laporan dan bulan yang tersedia, lalu unduh sebagai Excel atau PDF.</p><div id="export-report-list" class="report-list"></div><p id="export-report-helper" class="helper"></p><div class="export-period"><label class="checkbox-choice export-all-months"><input id="export-all-months" type="checkbox" checked><span>Semua Bulan</span></label><div id="export-months" class="export-months"></div><p id="export-month-help" class="helper"></p></div><div class="button-row export-buttons"><button id="export-xlsx" class="button full" type="button" disabled>Buat Excel</button><button id="export-pdf" class="button blue full" type="button" disabled>Buat PDF</button></div><div id="export-current-file" class="export-file" hidden aria-live="polite"></div></section>' +
      targetImportCard("export");
    setPage("Ekspor & Impor", content);
    setupTargetImport("export", profile);

    var pendingExports = {};
    var selectedReport = "targets";
    var scopeValue = "all";
    var allMonthsSelected = true;
    var selectedMonths = [];
    var exportData = null;
    var exportMonitoring = [];
    var exportStatuses = [];
    var monthPicker = null;
    var busyFormat = "";

    function monthOf(value) { return String(value || "").slice(0, 7); }
    function monthLabel(month) {
      var parts = String(month || "").split("-");
      if (parts.length < 2) return month;
      return (monthsShort[Number(parts[1]) - 1] || parts[1]) + " " + parts[0];
    }
    function reportById(id) {
      return reports.filter(function (report) { return report.id === id; })[0] || reports[0];
    }
    function selectedReportInfo() { return reportById(selectedReport); }
    function selectedKinds() {
      return scopeValue === "all" ? null : [scopeValue];
    }
    function isAllMonths() { return allMonthsSelected; }
    function monthInSelection(month) {
      return isAllMonths() || selectedMonths.indexOf(month) >= 0;
    }
    function targetRowsFor(kind) {
      return (exportData && exportData[kind]) || [];
    }
    function hasTargetData(kind) {
      return targetRowsFor(kind).some(function (row) { return monthInSelection(monthOf(row.created_at)); });
    }
    function hasMonitoringData(kind) {
      return exportMonitoring.some(function (row) {
        return row.kategori === kind && monthInSelection(monthOf(monitoringMonth(row)));
      }) || exportStatuses.some(function (row) {
        return row.kategori === kind && monthInSelection(monthOf(row.bulan_pemantauan));
      });
    }
    function monthsForReport(reportId) {
      var found = {};
      if (reportId === "targets") {
        Object.keys(categoryInfo).forEach(function (kind) {
          targetRowsFor(kind).forEach(function (row) {
            var month = monthOf(row.created_at);
            if (month) found[month] = true;
          });
        });
      } else {
        exportMonitoring.forEach(function (row) {
          var month = monthOf(monitoringMonth(row));
          if (month) found[month] = true;
        });
        exportStatuses.forEach(function (row) {
          var month = monthOf(row.bulan_pemantauan);
          if (month) found[month] = true;
        });
      }
      return Object.keys(found).sort();
    }
    function reportHasData(reportId) {
      return Object.keys(categoryInfo).some(function (kind) {
        return reportId === "targets" ? hasTargetData(kind) : hasMonitoringData(kind);
      });
    }
    function availableCategories(reportId) {
      return Object.keys(categoryInfo).filter(function (kind) {
        return reportId === "targets" ? hasTargetData(kind) : hasMonitoringData(kind);
      });
    }
    function periodReady() {
      return selectedMonths.length > 0;
    }
    function exportReady() {
      return !!exportData && periodReady() && reportHasData(selectedReport);
    }
    function clearResult() {
      var result = document.getElementById("export-current-file");
      if (result) {
        result.hidden = true;
        result.innerHTML = "";
      }
      if (pendingExports["export-current"] && pendingExports["export-current"].url) {
        try { URL.revokeObjectURL(pendingExports["export-current"].url); } catch (error) {}
      }
      pendingExports["export-current"] = null;
    }
    function refreshButtons() {
      var ready = exportReady() && !busyFormat;
      var xlsx = document.getElementById("export-xlsx");
      var pdf = document.getElementById("export-pdf");
      if (xlsx) xlsx.disabled = !ready;
      if (pdf) pdf.disabled = !ready;
    }
    function setBusy(format, busy) {
      busyFormat = busy ? format : "";
      var xlsx = document.getElementById("export-xlsx");
      var pdf = document.getElementById("export-pdf");
      if (!xlsx || !pdf) return;
      if (busy) {
        xlsx.disabled = true;
        pdf.disabled = true;
        var active = format === "pdf" ? pdf : xlsx;
        active.setAttribute("aria-busy", "true");
        active.textContent = "Membuat…";
      } else {
        xlsx.removeAttribute("aria-busy");
        pdf.removeAttribute("aria-busy");
        xlsx.textContent = "Buat Excel";
        pdf.textContent = "Buat PDF";
        refreshButtons();
      }
    }
    function syncMasterCheckbox() {
      var master = document.getElementById("export-all-months");
      if (!master) return;
      var months = monthsForReport(selectedReport);
      master.disabled = !months.length;
      master.checked = !!months.length && allMonthsSelected;
    }
    function refreshMonthHelp() {
      var help = document.getElementById("export-month-help");
      if (!help) return;
      var months = monthsForReport(selectedReport);
      if (!exportData) help.textContent = "";
      else if (!months.length) help.textContent = "Belum ada data untuk laporan ini.";
      else if (!selectedMonths.length) help.textContent = "Pilih minimal satu bulan.";
      else help.textContent = months.length + " bulan tersedia.";
    }
    function renderMonthOptions() {
      var host = document.getElementById("export-months");
      if (!host) return;
      var months = monthsForReport(selectedReport);
      var items = months.map(function (month) {
        return { value: month, label: monthLabel(month) };
      });
      host.innerHTML = "";
      if (!items.length) {
        monthPicker = null;
        syncMasterCheckbox();
        refreshMonthHelp();
        return;
      }
      monthPicker = EHDWUI.checkboxGroup(host, "export-month", items, selectedMonths, function (values) {
        selectedMonths = values.slice().sort();
        allMonthsSelected = months.length > 0 && selectedMonths.length === months.length;
        syncMasterCheckbox();
        clearResult();
        renderScopeDropdown();
        refreshMonthHelp();
        refreshButtons();
      });
      host.classList.add("export-months");
      monthPicker.setValues(selectedMonths);
      syncMasterCheckbox();
      refreshMonthHelp();
    }
    function renderScopeDropdown() {
      var host = document.getElementById("export-scope");
      var info = selectedReportInfo();
      if (!host || !info || !info.scope) return;
      var options = [{ value: "all", label: info.scope.allLabel }].concat(availableCategories(selectedReport).map(function (kind) {
        return { value: kind, label: categoryInfo[kind].title };
      }));
      if (!options.some(function (option) { return option.value === scopeValue; })) scopeValue = "all";
      host.innerHTML = "";
      EHDWUI.dropdown(host, {
        items: options,
        value: scopeValue,
        label: info.scope.label + " untuk " + info.title,
        onChange: function (value) {
          scopeValue = value;
          clearResult();
          refreshButtons();
        }
      });
    }
    function refreshReportHelper() {
      var helper = document.getElementById("export-report-helper");
      var info = selectedReportInfo();
      if (!helper) return;
      if (!exportData) helper.textContent = "";
      else if (!monthsForReport(selectedReport).length) helper.textContent = "Belum ada data untuk laporan ini.";
      else helper.textContent = info && info.helper ? info.helper : "";
    }
    function renderReportList(focusSelected) {
      var host = document.getElementById("export-report-list");
      if (!host) return;
      host.innerHTML = reports.map(function (report) {
        var checked = report.id === selectedReport;
        var available = monthsForReport(report.id).length > 0;
        return '<div class="report-choice' + (checked ? " selected" : "") + (available ? "" : " unavailable") + '">' +
          '<label class="report-main">' +
            '<input class="visually-hidden" type="radio" name="export-report" value="' + report.id + '"' + (checked ? " checked" : "") + (available ? "" : " disabled") + '>' +
            '<span class="radio-mark" aria-hidden="true"></span>' +
            '<span class="report-copy"><strong>' + esc(report.title) + "</strong></span>" +
          "</label>" +
          (report.scope ? '<span class="report-scope"' + (checked ? ' id="export-scope"' : ' aria-hidden="true"') + "></span>" : "") +
          "</div>";
      }).join("");
      Array.prototype.forEach.call(host.querySelectorAll('input[name="export-report"]'), function (input) {
        input.addEventListener("change", function () {
          if (!input.checked) return;
          var previousAll = allMonthsSelected;
          selectedReport = input.value;
          scopeValue = "all";
          var months = monthsForReport(selectedReport);
          if (previousAll) {
            selectedMonths = months.slice();
          } else {
            selectedMonths = selectedMonths.filter(function (month) { return months.indexOf(month) >= 0; });
          }
          allMonthsSelected = months.length > 0 && selectedMonths.length === months.length;
          clearResult();
          renderReportList(true);
          renderMonthOptions();
          refreshReportHelper();
          refreshButtons();
        });
      });
      if (focusSelected) {
        var checkedInput = host.querySelector('input[name="export-report"]:checked');
        if (checkedInput) checkedInput.focus();
      }
      renderScopeDropdown();
    }
    function stageExport(actionId, name, content, mime) {
      var file = content instanceof Blob ? content : new Blob([content], { type: mime });
      if (pendingExports[actionId] && pendingExports[actionId].url) {
        try { URL.revokeObjectURL(pendingExports[actionId].url); } catch (error) {}
      }
      var url = URL.createObjectURL(file);
      pendingExports[actionId] = { name: name, file: file, url: url, mime: mime };
      var result = document.getElementById(actionId + "-file");
      result.innerHTML = '<div class="export-file-head"><strong>Laporan Siap</strong></div>' +
        '<span class="export-file-name">' + esc(name) + '</span>' +
        '<div class="button-row">' +
        '<button class="button secondary small" type="button" data-export-action="share">Bagikan</button>' +
        '<button class="button small" type="button" data-export-action="save">Simpan</button>' +
        '</div>';
      result.hidden = false;
      try { result.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (error) { result.scrollIntoView(); }
      Array.prototype.forEach.call(result.querySelectorAll("[data-export-action]"), function (button) {
        button.addEventListener("click", function () {
          var pending = pendingExports[actionId];
          if (!pending) {
            EHDWUI.toast("Berkas laporan tidak tersedia. Buat laporan kembali.", "error");
            return;
          }
          var action = button.getAttribute("data-export-action");
          if (action === "save") {
            downloadBlob(pending.name, pending.file);
          } else if (action === "share") {
            shareBlob(pending.name, pending.file, pending.mime);
          }
        });
      });
    }    document.getElementById("export-all-months").addEventListener("change", function () {
      allMonthsSelected = this.checked;
      selectedMonths = allMonthsSelected ? monthsForReport(selectedReport).slice() : [];
      clearResult();
      renderMonthOptions();
      renderScopeDropdown();
      refreshButtons();
    });
    Promise.all([readAllRecords(), EHDWDB.all("pemantauan"), EHDWDB.all("status_sasaran")]).then(function (results) {
      exportData = results[0];
      exportMonitoring = results[1];
      exportStatuses = results[2];
      var months = monthsForReport(selectedReport);
      selectedMonths = months.slice();
      allMonthsSelected = months.length > 0;
      renderReportList(false);
      renderMonthOptions();
      refreshReportHelper();
      refreshButtons();
    }).catch(pageError);
    function withExportData(callback) {
      if (!exportData) {
        EHDWUI.toast("Data ekspor masih dimuat. Coba lagi sebentar.", "error");
        return;
      }
      if (!periodReady()) {
        EHDWUI.toast("Pilih minimal satu bulan laporan.", "error");
        return;
      }
      if (!reportHasData(selectedReport)) {
        EHDWUI.toast("Tidak ada data pada bulan yang dipilih.", "error");
        return;
      }
      callback(selectedMonths.slice(), isAllMonths());
    }
    function exportFileName(type, selected, allMonths, extension) {
      var reportName = type === "monitoring" ? "Hasil Pemantauan" : "Data Sasaran";
      var scopeName = scopeValue !== "all" && categoryInfo[scopeValue] ? "_" + fileNamePart(categoryInfo[scopeValue].title) : "";
      return fileNamePart(profile.nama_kpm) + "_" + reportName + scopeName + "_(" + monthFileLabel(selected, allMonths) + ")." + extension;
    }
    function pdfSheets(type, selected, allMonths) {
      return exportDataApi().pdfSheets(type, exportData, exportMonitoring, exportStatuses, selected, allMonths, selectedKinds());
    }
    function downloadPdf(type, sheets, selected, allMonths) {
      if (!window.EHDWPDF || typeof window.EHDWPDF.build !== "function") {
        throw new Error("Modul PDF tidak ditemukan. Muat ulang aplikasi atau pastikan js/pdf.js tersedia.");
      }
      var blob = window.EHDWPDF.build({
        type: type,
        sheets: sheets,
        period: monthFileLabel(selected, allMonths),
        profile: profile,
        defaults: profileDefaults,
        monthsShort: monthsShort,
        monthsLong: monthsLong,
        statusColors: excelStatusColors(),
        exportCell: exportCell
      });
      stageExport("export-current", exportFileName(type, selected, allMonths, "pdf"), blob, "application/pdf");
    }
    function runExport(format) {
      withExportData(function (selected, allMonths) {
        setBusy(format, true);
        window.setTimeout(function () {
          try {
            if (format === "pdf") {
              downloadPdf(selectedReport, pdfSheets(selectedReport, selected, allMonths), selected, allMonths);
            } else {
              var sheets = excelSheets(selectedReport, exportData, exportMonitoring, exportStatuses, selected, allMonths, selectedKinds());
              stageExport("export-current", exportFileName(selectedReport, selected, allMonths, "xlsx"), window.EHDWXLSX.build(sheets, { statusColors: excelStatusColors() }), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            }
          } catch (error) {
            EHDWUI.toast(error.message || ("Laporan " + (format === "pdf" ? "PDF" : "Excel") + " gagal dibuat."), "error");
          } finally {
            setBusy(format, false);
          }
        }, 0);
      });
    }    document.getElementById("export-xlsx").addEventListener("click", function () { runExport("xlsx"); });
    document.getElementById("export-pdf").addEventListener("click", function () { runExport("pdf"); });
  }

  function renderEdit(profile) {
    var kind = params().get("kategori");
    var key = params().get("nik");
    if (!categoryInfo[kind] || !key) { window.location.href = link("data-sasaran/index.html"); return; }
    createTargetForm(kind, profile);
  }

  function notifyFallbackStorage() {
    if (!window.EHDWDB || typeof EHDWDB.usingFallback !== "function" || !EHDWDB.usingFallback()) return;
    if (!window.EHDWUI || typeof EHDWUI.toast !== "function") return;
    try {
      if (window.sessionStorage.getItem("ehdw_fallback_notice") === "1") return;
      window.sessionStorage.setItem("ehdw_fallback_notice", "1");
    } catch (error) { /* sessionStorage dapat diblokir; abaikan */ }
    EHDWUI.toast("Penyimpanan utama tidak tersedia. Aplikasi memakai penyimpanan cadangan yang kapasitasnya lebih kecil — segera buat cadangan data.", "warn", { duration: 9000 });
  }

  var APPS_SCRIPT_CODE = "/**\r\n * ============================================================================\r\n * GOOGLE APPS SCRIPT - SINKRONISASI CLOUD TUGAS KPM (GOOGLE SHEETS)\r\n * ============================================================================\r\n *\r\n * CARA PASANG (cukup 1 kali di spreadsheet baru yang KOSONG):\r\n * 1. Buat Google Sheets baru yang benar-benar kosong.\r\n * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.\r\n * 3. Hapus semua isi bawaan, lalu copy-paste seluruh kode file ini.\r\n * 4. Ubah nilai KODE_DESA di bawah ini menjadi kode rahasia desa Anda.\r\n * 5. Klik tombol Deploy -> New deployment -> pilih jenis \"Web app\":\r\n *    - Execute as: Me (Saya)\r\n *    - Who has access: Anyone (Siapa saja)\r\n * 6. Salin \"Web app URL\" lalu tempel ke menu Pengaturan -> Koneksi Cloud\r\n *    di aplikasi Tugas KPM.\r\n *\r\n * CATATAN:\r\n * - Tidak perlu membuat tab atau judul kolom secara manual.\r\n * - Semua tab, header, dan format teks NIK/No.KK dibuat otomatis saat\r\n *   tombol \"Cek Koneksi\" atau \"Kirim ke Cloud\" pertama kali ditekan.\r\n * - Jika suatu saat pindah akun/spreadsheet baru, cukup ulangi langkah 1-6.\r\n */\r\n\r\nconst KODE_DESA = \"GANTI-DENGAN-KODE-DESA-ANDA\";\r\n\r\nconst SHEET_SPECS = {\r\n  Kader: {\r\n    key: \"kader_id\",\r\n    headers: [\"kader_id\", \"nama_kpm\", \"pin\", \"kampung\", \"status\", \"terakhir_sinkron\"]\r\n  },\r\n  Keluarga: {\r\n    key: \"nik_kk\",\r\n    store: \"keluarga\",\r\n    headers: [\r\n      \"nik_kk\", \"nama_kk\", \"no_hp\", \"dusun\", \"rt\", \"alamat\",\r\n      \"nama_kpm\", \"posyandu\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Anak: {\r\n    key: \"nik\",\r\n    store: \"anak\",\r\n    headers: [\r\n      \"nik\", \"no_kk\", \"keluarga_id\", \"nama\", \"jenis_kelamin\", \"tgl_lahir\",\r\n      \"nama_ayah\", \"nama_ibu\", \"dusun\", \"rt\", \"alamat\",\r\n      \"nama_kpm\", \"posyandu\", \"paud\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Remaja: {\r\n    key: \"nik\",\r\n    store: \"remaja\",\r\n    headers: [\r\n      \"nik\", \"no_kk\", \"keluarga_id\", \"nama\", \"tgl_lahir\", \"no_hp\",\r\n      \"dusun\", \"rt\", \"alamat\", \"status_nikah\",\r\n      \"nama_kpm\", \"posyandu\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Catin: {\r\n    key: \"nik\",\r\n    store: \"catin\",\r\n    headers: [\r\n      \"nik\", \"no_kk\", \"keluarga_id\", \"nama\", \"tgl_lahir\", \"tgl_pernikahan\",\r\n      \"pernikahan_ke\", \"nama_pasangan\", \"no_hp\", \"dusun\", \"rt\", \"alamat\",\r\n      \"asal_kategori\", \"nama_kpm\", \"posyandu\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Ibu: {\r\n    key: \"nik\",\r\n    store: \"ibu\",\r\n    headers: [\r\n      \"nik\", \"no_kk\", \"keluarga_id\", \"nama\", \"tgl_lahir\", \"tph\", \"tpl\",\r\n      \"tpl_manual\", \"kehamilan_ke\", \"no_hp\", \"dusun\", \"rt\", \"alamat\",\r\n      \"tgl_lahir_anak\", \"status_anak\", \"status_ibu_post\",\r\n      \"nama_kpm\", \"posyandu\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Pemantauan: {\r\n    key: \"sync_key\",\r\n    store: \"pemantauan\",\r\n    headers: [\r\n      \"sync_key\", \"kategori\", \"nik_sasaran\", \"indikator_id\", \"jawaban\",\r\n      \"periode\", \"bulan_pemantauan\", \"tgl_pemantauan\", \"nama_kpm\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Status_Sasaran: {\r\n    key: \"id\",\r\n    store: \"status_sasaran\",\r\n    headers: [\r\n      \"id\", \"kategori\", \"nik_sasaran\", \"bulan_pemantauan\", \"kondisi\",\r\n      \"nama_kpm\", \"status_data\",\r\n      \"created_by_id\", \"created_by_name\", \"updated_by_id\", \"updated_by_name\",\r\n      \"created_at\", \"updated_at\"\r\n    ]\r\n  },\r\n  Log_Sinkron: {\r\n    key: null,\r\n    headers: [\"waktu\", \"aksi\", \"kader_id\", \"nama_kpm\", \"baru\", \"diperbarui\", \"dilewati\", \"bentrok\", \"catatan\"]\r\n  }\r\n};\r\n\r\nconst TEXT_COLUMNS = {\r\n  nik: true, nik_kk: true, no_kk: true, keluarga_id: true, nik_sasaran: true,\r\n  no_hp: true, pin: true, kader_id: true, rt: true, sync_key: true, id: true,\r\n  bulan_pemantauan: true, created_by_id: true, updated_by_id: true\r\n};\r\n\r\nfunction doGet() {\r\n  return jsonOut({\r\n    ok: true,\r\n    message: \"Web App Tugas KPM aktif. Gunakan permintaan POST dari aplikasi.\"\r\n  });\r\n}\r\n\r\nfunction doPost(e) {\r\n  const lock = LockService.getScriptLock();\r\n  try {\r\n    lock.waitLock(20000);\r\n    const body = JSON.parse((e && e.postData && e.postData.contents) || \"{}\");\r\n    const action = String(body.action || \"\").toLowerCase();\r\n    const auth = body.auth || {};\r\n\r\n    if (!auth.token || String(auth.token) !== String(KODE_DESA)) {\r\n      return jsonOut({ ok: false, error: \"Kode Desa / Token tidak cocok.\" });\r\n    }\r\n\r\n    const ss = SpreadsheetApp.getActiveSpreadsheet();\r\n    ensureAllSheets(ss);\r\n\r\n    // Dashboard Pantau Admin (baca-saja): tidak memerlukan/registrasi kader,\r\n    // cukup Kode Desa / Token yang sudah dicek di atas.\r\n    if (action === \"dashboard\") {\r\n      const dash = handleDashboard(ss);\r\n      return jsonOut({\r\n        ok: true,\r\n        dashboard: true,\r\n        sasaran: dash.sasaran,\r\n        pemantauan: dash.pemantauan,\r\n        status_sasaran: dash.status_sasaran,\r\n        audit_log: dash.audit_log,\r\n        synced_at: new Date().toISOString()\r\n      });\r\n    }\r\n\r\n    const kaderCheck = verifyOrRegisterKader(ss, auth);\r\n    if (!kaderCheck.ok) {\r\n      return jsonOut({ ok: false, error: kaderCheck.error });\r\n    }\r\n\r\n    if (action === \"ping\") {\r\n      appendLog(ss, \"ping\", auth, { inserted: 0, updated: 0, skipped: 0, conflicts: 0 }, \"Cek koneksi berhasil\");\r\n      return jsonOut({\r\n        ok: true,\r\n        dashboard: true,\r\n        message: \"Terhubung ke spreadsheet \\\"\" + ss.getName() + \"\\\". Struktur tab siap digunakan.\",\r\n        synced_at: new Date().toISOString()\r\n      });\r\n    }\r\n\r\n    if (action === \"push\") {\r\n      const policy = auth.conflict_policy === \"latest_wins\" ? \"latest_wins\" : \"keep_first\";\r\n      const summary = handlePush(ss, body.data || {}, auth, policy);\r\n      appendLog(ss, \"push\", auth, summary, \"Policy: \" + policy);\r\n      return jsonOut({\r\n        ok: true,\r\n        summary: summary,\r\n        synced_at: new Date().toISOString()\r\n      });\r\n    }\r\n\r\n    if (action === \"pull\") {\r\n      const data = handlePull(ss);\r\n      appendLog(ss, \"pull\", auth, { inserted: 0, updated: 0, skipped: 0, conflicts: 0 }, \"Ambil data desa ke perangkat\");\r\n      return jsonOut({\r\n        ok: true,\r\n        data: data,\r\n        synced_at: new Date().toISOString()\r\n      });\r\n    }\r\n\r\n    return jsonOut({ ok: false, error: \"Aksi tidak dikenali: \" + action });\r\n  } catch (err) {\r\n    return jsonOut({ ok: false, error: String(err && err.message || err) });\r\n  } finally {\r\n    try { lock.releaseLock(); } catch (ignore) {}\r\n  }\r\n}\r\n\r\nfunction ensureAllSheets(ss) {\r\n  Object.keys(SHEET_SPECS).forEach(function (name) {\r\n    ensureSheet(ss, name, SHEET_SPECS[name].headers);\r\n  });\r\n}\r\n\r\nfunction ensureSheet(ss, name, requiredHeaders) {\r\n  let sheet = ss.getSheetByName(name);\r\n  if (!sheet) {\r\n    sheet = ss.insertSheet(name);\r\n  }\r\n  const lastCol = sheet.getLastColumn();\r\n  if (lastCol === 0) {\r\n    sheet.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);\r\n    styleHeader(sheet, requiredHeaders.length);\r\n    sheet.setFrozenRows(1);\r\n    return { sheet: sheet, headers: requiredHeaders.slice() };\r\n  }\r\n  const existingHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);\r\n  const missing = requiredHeaders.filter(function (h) { return existingHeaders.indexOf(h) < 0; });\r\n  if (missing.length > 0) {\r\n    const startCol = existingHeaders.length + 1;\r\n    sheet.getRange(1, startCol, 1, missing.length).setValues([missing]);\r\n    styleHeader(sheet, existingHeaders.length + missing.length);\r\n  }\r\n  return { sheet: sheet, headers: existingHeaders.concat(missing) };\r\n}\r\n\r\nfunction styleHeader(sheet, numCols) {\r\n  const range = sheet.getRange(1, 1, 1, numCols);\r\n  range.setBackground(\"#2e7d32\").setFontColor(\"#ffffff\").setFontWeight(\"bold\");\r\n}\r\n\r\nfunction verifyOrRegisterKader(ss, auth) {\r\n  const kaderId = String(auth.kader_id || \"\").trim();\r\n  const namaKpm = String(auth.nama_kpm || \"\").trim();\r\n  const pin = String(auth.pin || \"\").trim();\r\n  if (!kaderId) return { ok: false, error: \"ID Kader wajib diisi.\" };\r\n\r\n  const info = ensureSheet(ss, \"Kader\", SHEET_SPECS.Kader.headers);\r\n  const sheet = info.sheet;\r\n  const headers = info.headers;\r\n  const idIdx = headers.indexOf(\"kader_id\");\r\n  const pinIdx = headers.indexOf(\"pin\");\r\n  const statusIdx = headers.indexOf(\"status\");\r\n  const namaIdx = headers.indexOf(\"nama_kpm\");\r\n  const syncIdx = headers.indexOf(\"terakhir_sinkron\");\r\n\r\n  const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues() : [];\r\n  const now = new Date().toISOString();\r\n\r\n  for (let i = 0; i < rows.length; i++) {\r\n    if (String(rows[i][idIdx]) === kaderId) {\r\n      const status = String(rows[i][statusIdx] || \"aktif\").toLowerCase();\r\n      if (status === \"nonaktif\") {\r\n        return { ok: false, error: \"Akun kader \" + kaderId + \" dinonaktifkan oleh admin desa.\" };\r\n      }\r\n      const savedPin = String(rows[i][pinIdx] || \"\").trim();\r\n      if (savedPin && savedPin !== pin) {\r\n        return { ok: false, error: \"PIN Kader salah untuk \" + kaderId + \".\" };\r\n      }\r\n      sheet.getRange(i + 2, syncIdx + 1).setValue(now);\r\n      if (namaKpm) sheet.getRange(i + 2, namaIdx + 1).setValue(namaKpm);\r\n      return { ok: true };\r\n    }\r\n  }\r\n\r\n  // Kader baru otomatis terdaftar pada tab Kader saat pertama kali terhubung\r\n  const newRow = headers.map(function (h) {\r\n    if (h === \"kader_id\") return kaderId;\r\n    if (h === \"nama_kpm\") return namaKpm;\r\n    if (h === \"pin\") return pin;\r\n    if (h === \"status\") return \"aktif\";\r\n    if (h === \"kampung\") return String(auth.kampung || \"\");\r\n    if (h === \"terakhir_sinkron\") return now;\r\n    return \"\";\r\n  });\r\n  appendFormattedRow(sheet, headers, newRow);\r\n  return { ok: true };\r\n}\r\n\r\nfunction handlePush(ss, payload, auth, policy) {\r\n  const summary = { inserted: 0, updated: 0, skipped: 0, conflicts: 0 };\r\n\r\n  Object.keys(SHEET_SPECS).forEach(function (sheetName) {\r\n    const spec = SHEET_SPECS[sheetName];\r\n    if (!spec.store) return;\r\n    const incoming = Array.isArray(payload[spec.store]) ? payload[spec.store] : [];\r\n    if (!incoming.length) return;\r\n\r\n    // Pastikan kolom dinamis baru dari aplikasi ikut ditambahkan otomatis\r\n    const dynamicHeaders = spec.headers.slice();\r\n    incoming.forEach(function (item) {\r\n      if (!item || typeof item !== \"object\") return;\r\n      Object.keys(item).forEach(function (k) {\r\n        if (k === \"id\" && spec.store === \"pemantauan\") return;\r\n        if (dynamicHeaders.indexOf(k) < 0) dynamicHeaders.push(k);\r\n      });\r\n    });\r\n\r\n    const info = ensureSheet(ss, sheetName, dynamicHeaders);\r\n    const sheet = info.sheet;\r\n    const headers = info.headers;\r\n    const keyIdx = headers.indexOf(spec.key);\r\n    const updatedIdx = headers.indexOf(\"updated_at\");\r\n    const creatorIdx = headers.indexOf(\"created_by_id\");\r\n\r\n    const existingRows = sheet.getLastRow() > 1\r\n      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues()\r\n      : [];\r\n    const indexByKey = {};\r\n    existingRows.forEach(function (row, i) {\r\n      const k = String(row[keyIdx] || \"\").trim();\r\n      if (k) indexByKey[k] = { rowNumber: i + 2, values: row };\r\n    });\r\n\r\n    incoming.forEach(function (record) {\r\n      if (!record || typeof record !== \"object\") return;\r\n      const keyVal = String(record[spec.key] || \"\").trim();\r\n      if (!keyVal) return;\r\n\r\n      const existing = indexByKey[keyVal];\r\n      if (!existing) {\r\n        const newRow = headers.map(function (h) {\r\n          return record[h] !== undefined && record[h] !== null ? serializeCell(record[h]) : \"\";\r\n        });\r\n        appendFormattedRow(sheet, headers, newRow);\r\n        indexByKey[keyVal] = { rowNumber: sheet.getLastRow(), values: newRow };\r\n        summary.inserted++;\r\n        return;\r\n      }\r\n\r\n      const oldUpdated = Date.parse(String(existing.values[updatedIdx] || \"\")) || 0;\r\n      const newUpdated = Date.parse(String(record.updated_at || record.created_at || \"\")) || 0;\r\n      const oldCreator = String(existing.values[creatorIdx] || \"\");\r\n      const newCreator = String(record.created_by_id || auth.kader_id || \"\");\r\n\r\n      if (policy === \"keep_first\" && oldCreator && newCreator && oldCreator !== newCreator && newUpdated > oldUpdated) {\r\n        summary.conflicts++;\r\n        return;\r\n      }\r\n      if (newUpdated <= oldUpdated) {\r\n        summary.skipped++;\r\n        return;\r\n      }\r\n\r\n      const updatedRow = headers.map(function (h, colIdx) {\r\n        if (h === \"created_by_id\" || h === \"created_by_name\" || h === \"created_at\") {\r\n          const prev = existing.values[colIdx];\r\n          if (prev !== \"\" && prev !== null && prev !== undefined) return prev;\r\n        }\r\n        return record[h] !== undefined && record[h] !== null ? serializeCell(record[h]) : existing.values[colIdx];\r\n      });\r\n      writeFormattedRow(sheet, existing.rowNumber, headers, updatedRow);\r\n      existing.values = updatedRow;\r\n      summary.updated++;\r\n    });\r\n  });\r\n\r\n  return summary;\r\n}\r\n\r\n// Data untuk Dashboard Pantau Admin, dibentuk menyerupai view Supabase\r\n// (v_sasaran_pantau, v_pemantauan, v_status_sasaran, v_audit_log).\r\nfunction handleDashboard(ss) {\r\n  const data = handlePull(ss);\r\n  const categories = [\r\n    { store: \"keluarga\", label: \"Keluarga Sasaran\", key: \"nik_kk\", name: \"nama_kk\" },\r\n    { store: \"anak\", label: \"Anak 0-59 Bulan\", key: \"nik\", name: \"nama\" },\r\n    { store: \"remaja\", label: \"Remaja Putri\", key: \"nik\", name: \"nama\" },\r\n    { store: \"catin\", label: \"Calon Pengantin\", key: \"nik\", name: \"nama\" },\r\n    { store: \"ibu\", label: \"Ibu Hamil & Nifas\", key: \"nik\", name: \"nama\" }\r\n  ];\r\n  const sasaran = [];\r\n  categories.forEach(function (cat) {\r\n    (data[cat.store] || []).forEach(function (row) {\r\n      if (!row || String(row.status_data || \"\").toLowerCase() === \"hapus\") return;\r\n      const key = String(row[cat.key] || \"\").trim();\r\n      if (!key) return;\r\n      sasaran.push({\r\n        kategori: cat.label,\r\n        nik: key,\r\n        nama: String(row[cat.name] || \"\"),\r\n        no_kk: cat.store === \"keluarga\" ? key : String(row.no_kk || \"\"),\r\n        dusun: String(row.dusun || \"\"),\r\n        rt: String(row.rt || \"\"),\r\n        posyandu: String(row.posyandu || \"\"),\r\n        paud: cat.store === \"anak\" ? String(row.paud || \"\") : \"\",\r\n        nama_kpm: String(row.nama_kpm || \"\"),\r\n        created_by_name: String(row.created_by_name || \"\"),\r\n        updated_by_name: String(row.updated_by_name || \"\"),\r\n        created_at: String(row.created_at || row.updated_at || \"\"),\r\n        updated_at: String(row.updated_at || \"\"),\r\n        deleted: false\r\n      });\r\n    });\r\n  });\r\n  const pemantauan = (data.pemantauan || []).filter(function (row) {\r\n    return row && String(row.status_data || \"\").toLowerCase() !== \"hapus\";\r\n  }).map(function (row) {\r\n    return {\r\n      key: String(row.sync_key || [row.kategori || \"\", row.nik_sasaran || \"\", row.indikator_id || \"\", row.bulan_pemantauan || row.tgl_pemantauan || \"\"].join(\"|\")),\r\n      kategori: String(row.kategori || \"\"),\r\n      nik_sasaran: String(row.nik_sasaran || \"\"),\r\n      indikator_id: String(row.indikator_id || \"\"),\r\n      jawaban: String(row.jawaban || \"\"),\r\n      periode: String(row.periode || \"\"),\r\n      bulan_pemantauan: String(row.bulan_pemantauan || \"\"),\r\n      tgl_pemantauan: String(row.tgl_pemantauan || \"\"),\r\n      nama_kpm: String(row.nama_kpm || \"\"),\r\n      created_by_name: String(row.created_by_name || \"\"),\r\n      updated_by_name: String(row.updated_by_name || \"\"),\r\n      updated_at: String(row.updated_at || \"\"),\r\n      deleted: false\r\n    };\r\n  });\r\n  const statusSasaran = (data.status_sasaran || []).filter(function (row) {\r\n    return row && String(row.status_data || \"\").toLowerCase() !== \"hapus\";\r\n  }).map(function (row) {\r\n    const kondisi = Array.isArray(row.kondisi) ? row.kondisi.join(\", \") : String(row.kondisi || \"\");\r\n    return {\r\n      key: String(row.id || \"\"),\r\n      kategori: String(row.kategori || \"\"),\r\n      nik_sasaran: String(row.nik_sasaran || \"\"),\r\n      bulan_pemantauan: String(row.bulan_pemantauan || \"\"),\r\n      kondisi: kondisi,\r\n      nama_kpm: String(row.nama_kpm || \"\"),\r\n      created_by_name: String(row.created_by_name || \"\"),\r\n      updated_by_name: String(row.updated_by_name || \"\"),\r\n      updated_at: String(row.updated_at || \"\"),\r\n      deleted: false\r\n    };\r\n  });\r\n  return {\r\n    sasaran: sasaran,\r\n    pemantauan: pemantauan,\r\n    status_sasaran: statusSasaran,\r\n    audit_log: readAuditLog(ss)\r\n  };\r\n}\r\n\r\n// Audit log Google Sheets berupa ringkasan aktivitas sinkron (tab Log_Sinkron),\r\n// bukan riwayat per record seperti audit_log Supabase.\r\nfunction readAuditLog(ss) {\r\n  const sheet = ss.getSheetByName(\"Log_Sinkron\");\r\n  if (!sheet || sheet.getLastRow() < 2) return [];\r\n  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);\r\n  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();\r\n  const rows = [];\r\n  values.forEach(function (row, index) {\r\n    const obj = {};\r\n    headers.forEach(function (h, i) { if (h) obj[h] = row[i]; });\r\n    let waktu = obj.waktu;\r\n    if (waktu instanceof Date) waktu = waktu.toISOString();\r\n    else waktu = String(waktu || \"\");\r\n    const aksi = String(obj.aksi || \"log\");\r\n    const ringkas = \"baru \" + String(obj.baru || 0) + \", diperbarui \" + String(obj.diperbarui || 0) + \", dilewati \" + String(obj.dilewati || 0) + \", bentrok \" + String(obj.bentrok || 0) + (obj.catatan ? \" — \" + obj.catatan : \"\");\r\n    rows.push({\r\n      id: index + 1,\r\n      store: \"Log_Sinkron\",\r\n      row_key: ringkas,\r\n      action: aksi,\r\n      kader_id: String(obj.kader_id || \"\"),\r\n      kader_name: String(obj.nama_kpm || \"\"),\r\n      record_updated_at: waktu,\r\n      received_at: waktu\r\n    });\r\n  });\r\n  return rows.reverse();\r\n}\r\n\r\nfunction handlePull(ss) {\r\n  const result = {};\r\n  Object.keys(SHEET_SPECS).forEach(function (sheetName) {\r\n    const spec = SHEET_SPECS[sheetName];\r\n    if (!spec.store) return;\r\n    const sheet = ss.getSheetByName(sheetName);\r\n    if (!sheet || sheet.getLastRow() < 2) {\r\n      result[spec.store] = [];\r\n      return;\r\n    }\r\n    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);\r\n    const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();\r\n    result[spec.store] = values.map(function (row) {\r\n      const obj = {};\r\n      headers.forEach(function (h, idx) {\r\n        if (h === \"\") return;\r\n        const val = row[idx];\r\n        obj[h] = deserializeCell(h, val);\r\n      });\r\n      return obj;\r\n    });\r\n  });\r\n  return result;\r\n}\r\n\r\nfunction serializeCell(val) {\r\n  if (Array.isArray(val)) return JSON.stringify(val);\r\n  if (typeof val === \"boolean\") return val ? \"true\" : \"false\";\r\n  return val;\r\n}\r\n\r\nfunction deserializeCell(header, val) {\r\n  if (val instanceof Date) {\r\n    if (header === \"created_at\" || header === \"updated_at\") return val.toISOString();\r\n    return Utilities.formatDate(val, Session.getScriptTimeZone() || \"Asia/Jakarta\", \"yyyy-MM-dd\");\r\n  }\r\n  const text = String(val === null || val === undefined ? \"\" : val);\r\n  if (header === \"tpl_manual\") return text === \"true\";\r\n  if (header === \"kondisi\" && text.indexOf(\"[\") === 0) {\r\n    try { return JSON.parse(text); } catch (e) { return text; }\r\n  }\r\n  return text;\r\n}\r\n\r\nfunction appendFormattedRow(sheet, headers, rowValues) {\r\n  const rowNumber = sheet.getLastRow() + 1;\r\n  writeFormattedRow(sheet, rowNumber, headers, rowValues);\r\n}\r\n\r\nfunction writeFormattedRow(sheet, rowNumber, headers, rowValues) {\r\n  const range = sheet.getRange(rowNumber, 1, 1, headers.length);\r\n  const formats = headers.map(function (h) {\r\n    return TEXT_COLUMNS[h] ? \"@\" : \"General\";\r\n  });\r\n  range.setNumberFormats([formats]);\r\n  range.setValues([rowValues.map(function (v, idx) {\r\n    return TEXT_COLUMNS[headers[idx]] ? String(v === null || v === undefined ? \"\" : v) : v;\r\n  })]);\r\n}\r\n\r\nfunction appendLog(ss, action, auth, summary, note) {\r\n  const info = ensureSheet(ss, \"Log_Sinkron\", SHEET_SPECS.Log_Sinkron.headers);\r\n  info.sheet.appendRow([\r\n    new Date().toISOString(),\r\n    action,\r\n    String(auth.kader_id || \"\"),\r\n    String(auth.nama_kpm || \"\"),\r\n    summary.inserted || 0,\r\n    summary.updated || 0,\r\n    summary.skipped || 0,\r\n    summary.conflicts || 0,\r\n    String(note || \"\")\r\n  ]);\r\n}\r\n\r\nfunction jsonOut(obj) {\r\n  return ContentService\r\n    .createTextOutput(JSON.stringify(obj))\r\n    .setMimeType(ContentService.MimeType.JSON);\r\n}\r\n";

  window.EHDWAppsScriptCode = APPS_SCRIPT_CODE;

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (window.location.protocol === "file:") return;
    navigator.serviceWorker.register(root + "sw.js", { scope: root }).catch(function (error) {
      if (window.console && window.console.warn) window.console.warn("Service worker gagal didaftarkan:", error);
    });
  }

  function start() {
    registerServiceWorker();
    // Setiap peluncuran aplikasi wajib melewati index.html sebagai tampilan awal.
    // Bila halaman selain index dibuka tanpa sesi berjalan (misalnya pengguna
    // membuka aplikasi lagi setelah menutupnya), arahkan kembali ke index.html.
    if (page !== "index" && !appSessionActive()) {
      window.location.replace(link("index.html"));
      return;
    }
    markAppSession();
    syncReminderIncompleteToNative();
    // Halaman yang memakai data indikator tidak boleh tampil kosong bila
    // js/indicators.js gagal dimuat (misalnya cache rusak).
    if (page !== "index" && page !== "profile" && page !== "login" && page !== "edit-profile" &&
        (!window.EHDWIndicators || typeof window.EHDWIndicators.groups !== "function" || !Object.keys(indicatorConfig).length)) {
      pageError(new Error("Konfigurasi indikator tidak ditemukan. Muat ulang aplikasi atau pastikan js/indicators.js tersedia."));
      return;
    }
    if (page === "index") { renderIndex(); return; }
    if (page === "profile") { createProfilePage(null); return; }
    if (page === "login") { renderLogin(); return; }
    ensureProfile().then(function (profile) {
      notifyFallbackStorage();
      if (!profile) return;
      if (page === "edit-profile") { createProfilePage(profile); return; }
      if (page === "dashboard") { renderDashboard(profile); return; }
      if (page === "tambah-index") { renderCategoryChoices(profile); return; }
      if (page === "tambah-form") { createTargetForm(category, profile); return; }
      if (page === "monitor-index") { renderMonitoringCategories(profile); return; }
      if (page === "monitor-list") {
        if (params().get("nik")) renderMonitoringForm(category, profile);
        else renderTargetList(category, "monitoring", profile);
        return;
      }
      if (page === "monitor-form") { renderMonitoringForm(category, profile); return; }
      if (page === "data-index") { renderDataSummary(profile); return; }
      if (page === "data-list") { renderTargetList(category, "data", profile); return; }
      if (page === "data-detail") { renderDetail(profile); return; }
      if (page === "data-edit") { renderEdit(profile); return; }
      if (page === "data-delete") { renderDelete(); return; }
      if (page === "export") { renderExport(profile); return; }
      setPage("Halaman tidak ditemukan", '<section class="card"><p>Halaman tidak dikenali.</p></section>');
    }).catch(pageError);
  }

  start();
}());
