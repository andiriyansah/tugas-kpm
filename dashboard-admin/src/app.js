(function () {
  "use strict";

  const CONFIG_KEY = "ehdwdash_config";
  const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const CATS = [
    { code: "keluarga", label: "Keluarga Sasaran", color: "#3fa65a", view: "v_keluarga", keyCol: "nik_kk" },
    { code: "anak", label: "Anak 0-59 Bulan", color: "#4d8ee8", view: "v_anak", keyCol: "nik" },
    { code: "remaja", label: "Remaja Putri", color: "#e3a21a", view: "v_remaja", keyCol: "nik" },
    { code: "catin", label: "Calon Pengantin", color: "#9b6ee8", view: "v_catin", keyCol: "nik" },
    { code: "ibu", label: "Ibu Hamil & Nifas", color: "#e2685a", view: "v_ibu", keyCol: "nik" }
  ];
  const CAT_BY_CODE = {};
  CATS.forEach((c) => { CAT_BY_CODE[c.code] = c; });
  const LABEL_TO_CODE = {
    "keluarga sasaran": "keluarga", "anak 0-59 bulan": "anak", "remaja putri": "remaja",
    "calon pengantin": "catin", "ibu hamil & nifas": "ibu", "ibu hamil dan nifas": "ibu"
  };
  const FIELD_LABELS = {
    nik_kk: "Nomor KK", nik: "NIK", no_kk: "Nomor KK", nama: "Nama", nama_kk: "Nama Kepala Keluarga",
    tgl_lahir: "Tanggal Lahir", jenis_kelamin: "Jenis Kelamin", nama_ayah: "Nama Ayah", nama_ibu: "Nama Ibu",
    dusun: "Dusun", rt: "RT", alamat: "Alamat", no_hp: "No. HP", paud: "PAUD", posyandu: "Posyandu",
    pernikahan_ke: "Pernikahan ke-", tgl_pernikahan: "Tanggal Pernikahan", kehamilan_ke: "Kehamilan ke-",
    tph: "TPH", tpl: "TPL", nama_kpm: "Nama KPM", status_nikah: "Status Nikah",
    created_by_name: "Dibuat oleh", updated_by_name: "Diubah oleh", created_at: "Dibuat pada",
    updated_at: "Diperbarui pada", kategori: "Kategori", key: "Kunci data", deleted: "Dihapus",
    kondisi: "Kondisi", bulan_pemantauan: "Bulan pemantauan"
  };

  const state = {
    tab: "ikhtisar",
    config: null,
    loaded: false,
    loading: false,
    raw: { sasaran: [], pemantauan: [], status: [], audit: [] },
    filters: { tahun: "all", bulan: "all", kategori: "all", dusun: "all", rt: "all", posyandu: "all", kader: "all" },
    ui: { sasaranSearch: "", auditStore: "all", auditAction: "all", auditSearch: "" },
    charts: []
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = (v) => String(v === undefined || v === null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const safeArr = (v) => (Array.isArray(v) ? v : []);
  const fmtNum = (n) => Number(n || 0).toLocaleString("id-ID");
  const fmtDate = (v) => {
    if (!v) return "-";
    const d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  };
  const fmtDateTime = (v) => {
    if (!v) return "-";
    const d = new Date(v);
    if (isNaN(d.getTime())) return String(v);
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) + " " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };
  const monthOf = (v) => String(v || "").slice(0, 7);
  const nowMonth = () => {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  };
  const currentYear = () => String(new Date().getFullYear());

  function catCodeFromLabel(label) {
    const key = String(label || "").trim().toLowerCase();
    return LABEL_TO_CODE[key] || key;
  }
  function indicatorName(code, id) {
    const data = (window.EHDWIndicators && window.EHDWIndicators.data) || {};
    const conf = data[code];
    if (!conf || !Array.isArray(conf.sections)) return id;
    for (const section of conf.sections) {
      for (const item of (section.items || [])) {
        if (item.id === id) return item.name;
      }
    }
    return id;
  }

  /* -------------------------------------------------------------- toast/modal */
  let toastTimer = null;
  function toast(message, type) {
    const node = $("#toast");
    node.textContent = message;
    node.className = "toast show" + (type ? " " + type : "");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { node.className = "toast" + (type ? " " + type : ""); }, type === "error" ? 6000 : 3800);
  }
  function closeModal() {
    $("#modal-root").innerHTML = "";
  }
  function openModal(html, opts) {
    const root = $("#modal-root");
    root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop><section class="modal-card${opts && opts.wide ? " wide" : ""}" role="dialog" aria-modal="true">${html}</section></div>`;
    const backdrop = $("[data-modal-backdrop]", root);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
    $$("[data-modal-close]", root).forEach((b) => b.addEventListener("click", closeModal));
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  /* ------------------------------------------------------------- konfigurasi */
  function getConfig() {
    try {
      const parsed = JSON.parse(localStorage.getItem(CONFIG_KEY) || "null");
      if (parsed && parsed.url && parsed.key) return { url: String(parsed.url), key: String(parsed.key) };
    } catch (e) { /* abaikan */ }
    return null;
  }
  function saveConfig(cfg) {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    state.config = cfg;
  }
  function clearConfig() {
    localStorage.removeItem(CONFIG_KEY);
    state.config = null;
    state.raw = { sasaran: [], pemantauan: [], status: [], audit: [] };
    state.loaded = false;
  }
  function normalizeBase(url) {
    return String(url || "").trim().replace(/\/+$/, "");
  }
  function validUrl(url) {
    try {
      const u = new URL(url);
      if (u.protocol === "https:") return true;
      if (u.protocol === "http:" && (u.hostname === "127.0.0.1" || u.hostname === "localhost")) return true;
      return false;
    } catch (e) { return false; }
  }

  async function httpRequest(cfg, path, options) {
    const url = normalizeBase(cfg.url) + "/rest/v1/" + path;
    const headers = Object.assign({
      apikey: cfg.key,
      Authorization: "Bearer " + cfg.key,
      Accept: "application/json"
    }, (options && options.headers) || {});
    const method = (options && options.method) || "GET";
    const body = options && options.body;
    if (window.desktopBridge && typeof window.desktopBridge.request === "function") {
      const res = await window.desktopBridge.request({ url, method, headers, body });
      if (res.error) throw new Error(res.error);
      return { status: res.status, ok: res.ok, text: res.text || "" };
    }
    try {
      const res = await fetch(url, { method, headers, body });
      return { status: res.status, ok: res.ok, text: await res.text() };
    } catch (error) {
      throw new Error("Tidak dapat terhubung ke server. Periksa URL, koneksi internet, dan kunci.");
    }
  }
  function apiErrorText(res) {
    let detail = "";
    try {
      const body = JSON.parse(res.text || "{}");
      detail = body.message || body.hint || body.error_description || body.error || "";
    } catch (e) { detail = String(res.text || "").slice(0, 160); }
    return detail ? detail + " (HTTP " + res.status + ")" : "HTTP " + res.status;
  }
  async function testConnection(cfg) {
    const res = await httpRequest(cfg, "v_sasaran_pantau?select=nik&limit=1");
    if (res.ok) return { ok: true, message: "Terhubung ke Supabase. View dashboard tersedia." };
    if (res.status === 404) return { ok: false, message: "Terhubung, tetapi view dashboard belum ada. Jalankan ulang supabase/schema.sql di SQL Editor Supabase." };
    if (res.status === 401 || res.status === 403) return { ok: false, message: "Kunci ditolak server. Periksa anon/publishable key." };
    return { ok: false, message: apiErrorText(res) };
  }

  async function fetchAll(cfg, view, order, maxPages) {
    const pageSize = 1000;
    const pages = maxPages || 20;
    const all = [];
    for (let page = 0; page < pages; page++) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      const path = view + "?select=*" + (order ? "&order=" + order : "");
      const res = await httpRequest(cfg, path, { headers: { Range: from + "-" + to, "Range-Unit": "items" } });
      if (!res.ok) throw new Error(apiErrorText(res));
      let rows;
      try { rows = JSON.parse(res.text || "[]"); } catch (e) { throw new Error("Balasan server tidak dapat dibaca."); }
      rows = safeArr(rows);
      all.push.apply(all, rows);
      if (rows.length < pageSize) break;
    }
    return all;
  }

  /* ------------------------------------------------------------- pemuatan data */
  async function loadAll(silent) {
    if (!state.config) return;
    if (state.loading) return;
    state.loading = true;
    if (!silent) renderLoading();
    try {
      const cfg = state.config;
      const results = await Promise.all([
        fetchAll(cfg, "v_sasaran_pantau", "updated_at.desc"),
        fetchAll(cfg, "v_pemantauan", "updated_at.desc"),
        fetchAll(cfg, "v_status_sasaran", "updated_at.desc"),
        fetchAll(cfg, "v_audit_log", "received_at.desc", 3)
      ]);
      state.raw = { sasaran: results[0], pemantauan: results[1], status: results[2], audit: results[3] };
      state.loaded = true;
      state.loading = false;
      $("#filter-bar").hidden = state.tab === "koneksi";
      updateConnBadge("on", "Terhubung · " + fmtNum(state.raw.sasaran.length) + " sasaran");
      populateFilters();
      renderCurrent();
      if (!silent) toast("Data dimuat dari Supabase");
    } catch (error) {
      state.loading = false;
      state.loaded = false;
      updateConnBadge("err", "Gagal memuat");
      renderError(error.message || String(error));
    }
  }
  function renderLoading() {
    $("#content").innerHTML = '<div class="card loading"><div class="spinner"></div><span>Memuat data dari Supabase...</span></div>';
  }
  function renderError(message) {
    $("#content").innerHTML = `<div class="card"><span class="eyebrow">Gagal</span><h2>Data tidak dapat dimuat</h2><p class="muted">${esc(message)}</p><div class="form-actions"><button type="button" class="btn btn-primary" id="retry-load">Coba Lagi</button><button type="button" class="btn btn-secondary" data-goto-koneksi>Buka Koneksi Data</button></div></div>`;
    const retry = $("#retry-load");
    if (retry) retry.addEventListener("click", () => loadAll());
    const go = $("[data-goto-koneksi]");
    if (go) go.addEventListener("click", () => setTab("koneksi"));
  }

  function updateConnBadge(kind, text) {
    const badge = $("#conn-badge");
    badge.className = "conn-badge " + (kind || "off");
    badge.textContent = text || "Belum terhubung";
  }

  /* --------------------------------------------------------------- filter */
  function dataYears() {
    const years = new Set([currentYear()]);
    const push = (v) => { const y = String(v || "").slice(0, 4); if (/^\d{4}$/.test(y)) years.add(y); };
    state.raw.sasaran.forEach((r) => push(r.created_at));
    state.raw.pemantauan.forEach((r) => push(monthOf(r.bulan_pemantauan || r.tgl_pemantauan) + "-01"));
    state.raw.status.forEach((r) => push(r.bulan_pemantauan));
    state.raw.audit.forEach((r) => push(r.received_at));
    return Array.from(years).sort().reverse();
  }
  function distinct(values) {
    return Array.from(new Set(values.map((v) => String(v || "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "id"));
  }
  function fillSelect(sel, options, value) {
    sel.innerHTML = options.map((o) => `<option value="${esc(o.value)}"${String(o.value) === String(value) ? " selected" : ""}>${esc(o.label)}</option>`).join("");
  }
  function populateFilters() {
    const f = state.filters;
    const years = dataYears();
    if (f.tahun !== "all" && !years.includes(f.tahun)) f.tahun = currentYear();
    fillSelect($("#filter-tahun"), [{ value: "all", label: "Semua Tahun" }].concat(years.map((y) => ({ value: y, label: y }))), f.tahun);
    const monthOpts = [{ value: "all", label: "Semua Bulan" }].concat(MONTHS.map((m, i) => ({ value: String(i + 1).padStart(2, "0"), label: m })));
    fillSelect($("#filter-bulan"), monthOpts, f.bulan);
    $("#filter-bulan").disabled = f.tahun === "all";
    if (f.tahun === "all") f.bulan = "all";
    const catOpts = [{ value: "all", label: "Semua Kategori" }].concat(CATS.map((c) => ({ value: c.code, label: c.label })));
    fillSelect($("#filter-kategori"), catOpts, f.kategori);
    const sasaran = state.raw.sasaran;
    fillSelect($("#filter-dusun"), [{ value: "all", label: "Semua Dusun" }].concat(distinct(sasaran.map((r) => r.dusun)).map((v) => ({ value: v, label: v }))), f.dusun);
    fillSelect($("#filter-rt"), [{ value: "all", label: "Semua RT" }].concat(distinct(sasaran.map((r) => r.rt)).map((v) => ({ value: v, label: v }))), f.rt);
    fillSelect($("#filter-posyandu"), [{ value: "all", label: "Semua Posyandu" }].concat(distinct(sasaran.map((r) => r.posyandu)).map((v) => ({ value: v, label: v }))), f.posyandu);
    const kaderNames = distinct(
      sasaran.map((r) => r.created_by_name).concat(sasaran.map((r) => r.updated_by_name))
        .concat(state.raw.pemantauan.map((r) => r.created_by_name || r.nama_kpm))
        .concat(state.raw.status.map((r) => r.created_by_name || r.nama_kpm))
    );
    fillSelect($("#filter-kader"), [{ value: "all", label: "Semua Kader" }].concat(kaderNames.map((v) => ({ value: v, label: v }))), f.kader);
    $("#filter-reset").disabled = false;
  }

  function periodMatches(monthStr, ignoreMonth) {
    const f = state.filters;
    if (!monthStr) return f.tahun === "all";
    const y = monthStr.slice(0, 4);
    const m = monthStr.slice(5, 7);
    if (f.tahun !== "all" && y !== f.tahun) return false;
    if (!ignoreMonth && f.tahun !== "all" && f.bulan !== "all" && m !== f.bulan) return false;
    return true;
  }
  function kaderMatches(row) {
    const k = state.filters.kader;
    if (k === "all") return true;
    return row.created_by_name === k || row.updated_by_name === k || row.nama_kpm === k;
  }
  function targetDimMatches(row) {
    const f = state.filters;
    if (f.kategori !== "all" && catCodeFromLabel(row.kategori) !== f.kategori) return false;
    if (f.dusun !== "all" && String(row.dusun || "") !== f.dusun) return false;
    if (f.rt !== "all" && String(row.rt || "") !== f.rt) return false;
    if (f.posyandu !== "all" && String(row.posyandu || "") !== f.posyandu) return false;
    if (!kaderMatches(row)) return false;
    return true;
  }
  function targetKeySet() {
    const set = new Set();
    const useTargetFilters = state.filters.kategori !== "all" || state.filters.dusun !== "all" || state.filters.rt !== "all" || state.filters.posyandu !== "all" || state.filters.kader !== "all";
    if (!useTargetFilters) return null;
    state.raw.sasaran.forEach((row) => {
      if (targetDimMatches(row)) set.add(catCodeFromLabel(row.kategori) + "|" + String(row.nik));
    });
    return set;
  }
  function filteredSasaran(ignoreMonth) {
    return state.raw.sasaran.filter((r) => targetDimMatches(r) && periodMatches(monthOf(r.created_at), ignoreMonth));
  }
  function monitoringPeriod(row) {
    return monthOf(row.bulan_pemantauan || row.tgl_pemantauan || row.updated_at);
  }
  function filteredPemantauan(ignoreMonth, ignoreMonthForTrend) {
    const set = targetKeySet();
    const f = state.filters;
    return state.raw.pemantauan.filter((r) => {
      if (String(r.deleted) === "true") return false;
      if (f.kategori !== "all" && catCodeFromLabel(r.kategori) !== f.kategori) return false;
      if (!kaderMatches(r)) return false;
      if (set && !set.has(catCodeFromLabel(r.kategori) + "|" + String(r.nik_sasaran))) return false;
      return periodMatches(monitoringPeriod(r), ignoreMonth || ignoreMonthForTrend);
    });
  }
  function filteredStatus(ignoreMonth) {
    const set = targetKeySet();
    const f = state.filters;
    return state.raw.status.filter((r) => {
      if (String(r.deleted) === "true") return false;
      if (f.kategori !== "all" && catCodeFromLabel(r.kategori) !== f.kategori) return false;
      if (!kaderMatches(r)) return false;
      if (set && !set.has(catCodeFromLabel(r.kategori) + "|" + String(r.nik_sasaran))) return false;
      return periodMatches(monthOf(r.bulan_pemantauan), ignoreMonth);
    });
  }
  function filteredAudit() {
    const f = state.filters;
    return state.raw.audit.filter((r) => {
      if (!periodMatches(monthOf(r.received_at), false)) return false;
      if (f.kader !== "all" && r.kader_name !== f.kader) return false;
      if (state.ui.auditStore !== "all" && r.store !== state.ui.auditStore) return false;
      if (state.ui.auditAction !== "all" && r.action !== state.ui.auditAction) return false;
      if (state.ui.auditSearch) {
        const q = state.ui.auditSearch.toLowerCase();
        if (!String(r.row_key || "").toLowerCase().includes(q) && !String(r.kader_name || "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }

  /* ---------------------------------------------------------- perhitungan */
  function hasValidAnswer(r) { return r.jawaban === "ya" || r.jawaban === "tidak"; }
  function completeness(sasaran, pem, status) {
    const monitored = new Set();
    pem.filter(hasValidAnswer).forEach((r) => monitored.add(catCodeFromLabel(r.kategori) + "|" + String(r.nik_sasaran)));
    status.forEach((r) => monitored.add(catCodeFromLabel(r.kategori) + "|" + String(r.nik_sasaran)));
    return CATS.map((cat) => {
      const targets = sasaran.filter((r) => catCodeFromLabel(r.kategori) === cat.code);
      const covered = targets.filter((r) => monitored.has(cat.code + "|" + String(r.nik)));
      return {
        cat,
        total: targets.length,
        covered: covered.length,
        missing: targets.length - covered.length,
        percent: targets.length ? Math.round((covered.length / targets.length) * 100) : 0,
        layanan: pem.filter((r) => catCodeFromLabel(r.kategori) === cat.code && hasValidAnswer(r)).length
      };
    });
  }
  function kaderStats(sasaran, pem, status) {
    const map = new Map();
    function row(name) {
      const key = String(name || "-").trim() || "-";
      if (!map.has(key)) map.set(key, { name: key, baru: 0, diubah: 0, pemantauan: 0, status: 0, terakhir: "" });
      return map.get(key);
    }
    function touch(entry, iso) {
      if (iso && (!entry.terakhir || String(iso) > entry.terakhir)) entry.terakhir = iso;
    }
    sasaran.forEach((r) => {
      const creator = row(r.created_by_name || r.nama_kpm);
      creator.baru += 1; touch(creator, r.created_at || r.updated_at);
      if (r.updated_by_name && r.updated_by_name !== r.created_by_name) {
        const updater = row(r.updated_by_name); updater.diubah += 1; touch(updater, r.updated_at);
      }
    });
    pem.forEach((r) => {
      const entry = row(r.created_by_name || r.nama_kpm); entry.pemantauan += 1; touch(entry, r.updated_at);
    });
    status.forEach((r) => {
      const entry = row(r.created_by_name || r.nama_kpm); entry.status += 1; touch(entry, r.updated_at);
    });
    return Array.from(map.values()).sort((a, b) => (b.baru + b.pemantauan + b.status) - (a.baru + a.pemantauan + a.status));
  }
  function filterSummaryText() {
    const f = state.filters;
    const parts = [];
    parts.push(f.tahun === "all" ? "Semua Tahun" : "Tahun " + f.tahun);
    if (f.tahun !== "all" && f.bulan !== "all") parts.push(MONTHS[Number(f.bulan) - 1]);
    parts.push(f.kategori === "all" ? "Semua Kategori" : CAT_BY_CODE[f.kategori].label);
    if (f.dusun !== "all") parts.push("Dusun " + f.dusun);
    if (f.rt !== "all") parts.push("RT " + f.rt);
    if (f.posyandu !== "all") parts.push("Posyandu " + f.posyandu);
    if (f.kader !== "all") parts.push("Kader " + f.kader);
    return parts.join(" · ");
  }

  /* ------------------------------------------------------------- navigasi */
  const TAB_META = {
    ikhtisar: { title: "Ikhtisar", sub: "Ringkasan data sasaran dan pemantauan kader KPM di desa." },
    sasaran: { title: "Data Sasaran", sub: "Daftar sasaran dari seluruh kader. Klik baris untuk melihat detail dan riwayat." },
    pemantauan: { title: "Pemantauan", sub: "Kelengkapan pemantauan per kategori dan rekap jawaban indikator layanan." },
    kader: { title: "Kader & Audit", sub: "Kontribusi tiap kader dan riwayat perubahan data (audit log)." },
    ekspor: { title: "Ekspor", sub: "Unduh rekap dashboard ke Excel atau PDF sesuai filter aktif." },
    koneksi: { title: "Koneksi Data", sub: "Hubungkan dashboard ke project Supabase desa Anda. Data tidak dikirim ke mana pun selain project tersebut." }
  };
  function setTab(tab) {
    state.tab = tab;
    $$("#sidebar-nav .nav-item").forEach((b) => b.classList.toggle("active", b.getAttribute("data-tab") === tab));
    const meta = TAB_META[tab];
    $("#page-title").textContent = meta.title;
    $("#page-subtitle").textContent = meta.sub;
    $("#filter-bar").hidden = tab === "koneksi" || !state.config || !state.loaded;
    $("#refresh-btn").hidden = tab === "koneksi" || !state.config;
    renderCurrent();
  }
  function renderCurrent() {
    destroyCharts();
    const content = $("#content");
    if (state.tab === "koneksi") { renderKoneksi(); return; }
    if (!state.config) { renderWelcome(); return; }
    if (!state.loaded) { if (!state.loading) loadAll(); else renderLoading(); return; }
    if (state.tab === "ikhtisar") renderIkhtisar();
    else if (state.tab === "sasaran") renderSasaran();
    else if (state.tab === "pemantauan") renderPemantauan();
    else if (state.tab === "kader") renderKader();
    else if (state.tab === "ekspor") renderEkspor();
  }
  function renderWelcome() {
    $("#content").innerHTML = `<div class="card welcome-empty"><span class="big">🏢</span><h2>Hubungkan ke data desa Anda</h2><p>Dashboard ini belum terhubung ke Supabase. Buka menu <strong>Koneksi Data</strong>, masukkan <em>Project URL</em> dan <em>anon/publishable key</em> dari project Supabase desa Anda, lalu muat data.</p><button type="button" class="btn btn-primary" id="welcome-connect">Buka Koneksi Data</button></div>`;
    $("#welcome-connect").addEventListener("click", () => setTab("koneksi"));
  }
  function destroyCharts() {
    state.charts.forEach((c) => { try { c.destroy(); } catch (e) { /* abaikan */ } });
    state.charts = [];
  }
  function makeChart(id, config) {
    const canvas = document.getElementById(id);
    if (!canvas || !window.Chart) return null;
    const chart = new window.Chart(canvas, config);
    state.charts.push(chart);
    return chart;
  }

  /* -------------------------------------------------------------- ikhtisar */
  function renderIkhtisar() {
    const f = state.filters;
    const sasaran = filteredSasaran();
    const pem = filteredPemantauan();
    const status = filteredStatus();
    const totalLayanan = pem.filter(hasValidAnswer).length;
    const comp = completeness(sasaran, pem, status);
    const overall = comp.reduce((acc, c) => ({ total: acc.total + c.total, covered: acc.covered + c.covered }), { total: 0, covered: 0 });
    const overallPct = overall.total ? Math.round((overall.covered / overall.total) * 100) : 0;
    const kaderList = kaderStats(sasaran, pem, status);

    // Tren bulanan (bulan dalam setahun terpilih; atau per tahun bila Semua Tahun).
    const sasaranTrend = filteredSasaran(true);
    const pemTrend = filteredPemantauan(true);
    let trendLabels = [];
    let trendSasaran = [];
    let trendLayanan = [];
    if (f.tahun !== "all") {
      trendLabels = MONTHS_SHORT;
      for (let m = 1; m <= 12; m++) {
        const key = f.tahun + "-" + String(m).padStart(2, "0");
        trendSasaran.push(sasaranTrend.filter((r) => monthOf(r.created_at) === key).length);
        trendLayanan.push(pemTrend.filter((r) => monitoringPeriod(r) === key && hasValidAnswer(r)).length);
      }
    } else {
      const years = distinct(sasaranTrend.map((r) => String(r.created_at || "").slice(0, 4)).concat(pemTrend.map((r) => monitoringPeriod(r).slice(0, 4)))).sort();
      trendLabels = years;
      trendSasaran = years.map((y) => sasaranTrend.filter((r) => String(r.created_at || "").slice(0, 4) === y).length);
      trendLayanan = years.map((y) => pemTrend.filter((r) => monitoringPeriod(r).slice(0, 4) === y && hasValidAnswer(r)).length);
    }
    const byDusun = {};
    sasaran.forEach((r) => { const d = String(r.dusun || "Tidak diisi"); byDusun[d] = (byDusun[d] || 0) + 1; });
    const dusunSorted = Object.keys(byDusun).map((k) => ({ name: k, count: byDusun[k] })).sort((a, b) => b.count - a.count).slice(0, 10);

    const html = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Total sasaran</div><div class="kpi-value">${fmtNum(sasaran.length)}</div><div class="kpi-sub">${esc(f.tahun === "all" ? "semua tahun" : "tahun " + f.tahun)}${f.tahun !== "all" && f.bulan !== "all" ? " · " + MONTHS[Number(f.bulan) - 1] : ""}</div></div>
        <div class="kpi-card"><div class="kpi-label">Layanan terisi</div><div class="kpi-value">${fmtNum(totalLayanan)}</div><div class="kpi-sub">jawaban indikator pemantauan</div></div>
        <div class="kpi-card"><div class="kpi-label">Kelengkapan pemantauan</div><div class="kpi-value">${overallPct}%</div><div class="kpi-sub">${fmtNum(overall.covered)} dari ${fmtNum(overall.total)} sasaran terpantau</div></div>
        <div class="kpi-card"><div class="kpi-label">Kader aktif</div><div class="kpi-value">${fmtNum(kaderList.length)}</div><div class="kpi-sub">kader dengan aktivitas pada periode</div></div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><span class="eyebrow">TREN</span><h2>Sasaran &amp; layanan</h2><p>${f.tahun === "all" ? "Per tahun" : "Per bulan tahun " + esc(f.tahun)}</p></div></div>
          <div class="chart-wrap"><canvas id="chart-trend"></canvas></div>
        </div>
        <div class="card">
          <div class="card-head"><div><span class="eyebrow">WILAYAH</span><h2>Sebaran sasaran per dusun</h2><p>Sepuluh dusun dengan sasaran terbanyak</p></div></div>
          <div class="chart-wrap"><canvas id="chart-dusun"></canvas></div>
        </div>
      </div>
      <div class="grid-2">
        <div class="card">
          <div class="card-head"><div><span class="eyebrow">KATEGORI</span><h2>Ringkasan per kategori</h2></div></div>
          <div class="table-wrap"><table>
            <thead><tr><th>Kategori</th><th class="num">Sasaran</th><th class="num">Layanan</th><th>Terpantau</th><th>Kelengkapan</th></tr></thead>
            <tbody>${comp.map((c) => `<tr>
              <td><span class="badge" style="background:${c.cat.color}22;color:${c.cat.color}">${esc(c.cat.label)}</span></td>
              <td class="num">${fmtNum(c.total)}</td>
              <td class="num">${fmtNum(c.layanan)}</td>
              <td>${fmtNum(c.covered)}/${fmtNum(c.total)}</td>
              <td><div style="display:flex;align-items:center;gap:8px"><div class="progress ${c.percent < 50 ? "warn" : ""}"><span style="width:${c.percent}%"></span></div><strong>${c.percent}%</strong></div></td>
            </tr>`).join("")}</tbody>
          </table></div>
        </div>
        <div class="card">
          <div class="card-head"><div><span class="eyebrow">KADER</span><h2>Aktivitas kader teratas</h2></div></div>
          ${kaderList.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Kader</th><th class="num">Sasaran baru</th><th class="num">Pemantauan</th><th>Aktivitas terakhir</th></tr></thead>
            <tbody>${kaderList.slice(0, 8).map((k) => `<tr><td><strong>${esc(k.name)}</strong></td><td class="num">${fmtNum(k.baru)}</td><td class="num">${fmtNum(k.pemantauan)}</td><td>${esc(fmtDateTime(k.terakhir))}</td></tr>`).join("")}</tbody>
          </table></div>` : '<p class="helper">Belum ada aktivitas kader pada filter ini.</p>'}
        </div>
      </div>`;
    $("#content").innerHTML = html;

    makeChart("chart-trend", {
      type: "bar",
      data: {
        labels: trendLabels,
        datasets: [
          { label: "Sasaran baru", data: trendSasaran, backgroundColor: "#3fa65a", borderRadius: 5, maxBarThickness: 26 },
          { label: "Layanan terisi", data: trendLayanan, backgroundColor: "#4d8ee8", borderRadius: 5, maxBarThickness: 26 }
        ]
      },
      options: chartOptions()
    });
    makeChart("chart-dusun", {
      type: "bar",
      data: {
        labels: dusunSorted.map((d) => d.name),
        datasets: [{ label: "Sasaran", data: dusunSorted.map((d) => d.count), backgroundColor: "#6fcf77", borderRadius: 5, maxBarThickness: 20 }]
      },
      options: Object.assign(chartOptions(), { indexAxis: "y" })
    });
  }
  function chartOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: "#a7b9ad", boxWidth: 10, boxHeight: 10, font: { size: 11 } } },
        tooltip: { backgroundColor: "#1b2821", borderColor: "#3d5546", borderWidth: 1, titleColor: "#eef5f0", bodyColor: "#eef5f0" }
      },
      scales: {
        x: { ticks: { color: "#a7b9ad", font: { size: 11 } }, grid: { color: "#ffffff0d" } },
        y: { beginAtZero: true, ticks: { color: "#a7b9ad", precision: 0, font: { size: 11 } }, grid: { color: "#ffffff0d" } }
      }
    };
  }

  /* --------------------------------------------------------------- sasaran */
  function renderSasaran() {
    $("#content").innerHTML = `<div class="card">
      <div class="card-head"><div><span class="eyebrow">DATA SASARAN</span><h2>Daftar sasaran</h2><p>Klik salah satu baris untuk melihat detail lengkap dan riwayat pemantauan.</p></div></div>
      <div class="search-row">
        <input type="search" id="sasaran-search" placeholder="Cari nama, NIK, No. KK, dusun..." value="${esc(state.ui.sasaranSearch)}">
        <span class="count-note" id="sasaran-count"></span>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Nama</th><th>Kategori</th><th>NIK / No. KK</th><th>Dusun / RT</th><th>Posyandu</th><th>Kader</th><th>Dibuat</th></tr></thead>
        <tbody id="sasaran-tbody"></tbody>
      </table></div>
    </div>`;
    updateSasaranTable();
    $("#sasaran-search").addEventListener("input", (e) => {
      state.ui.sasaranSearch = e.target.value;
      updateSasaranTable();
    });
  }
  function sasaranSearchFiltered() {
    const q = state.ui.sasaranSearch.trim().toLowerCase();
    let rows = filteredSasaran();
    if (q) {
      rows = rows.filter((r) => [r.nama, r.nik, r.no_kk, r.dusun, r.rt, r.posyandu, r.paud, r.nama_kpm, r.created_by_name, r.updated_by_name]
        .some((v) => String(v || "").toLowerCase().includes(q)));
    }
    return rows.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  }
  function updateSasaranTable() {
    const rows = sasaranSearchFiltered();
    const shown = rows.slice(0, 250);
    $("#sasaran-count").textContent = rows.length ? `${fmtNum(rows.length)} sasaran${rows.length > shown.length ? " (menampilkan 250 teratas)" : ""}` : "";
    const tbody = $("#sasaran-tbody");
    if (!shown.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Tidak ada sasaran yang cocok dengan filter/pencarian.</td></tr>';
      return;
    }
    tbody.innerHTML = shown.map((r, index) => `<tr class="clickable" data-sasaran-index="${index}">
      <td><strong>${esc(r.nama || "-")}</strong></td>
      <td>${esc(r.kategori || "-")}</td>
      <td>${esc(r.kategori === "Keluarga Sasaran" ? r.no_kk : r.nik || "-")}</td>
      <td>${esc(r.dusun || "-")}${r.rt ? " / RT " + esc(r.rt) : ""}</td>
      <td>${esc(r.posyandu || "-")}${r.paud ? "<br><small class=\"muted\">" + esc(r.paud) + "</small>" : ""}</td>
      <td>${esc(r.created_by_name || r.nama_kpm || "-")}</td>
      <td>${esc(fmtDate(r.created_at))}</td>
    </tr>`).join("");
    $$("[data-sasaran-index]", tbody).forEach((tr) => tr.addEventListener("click", () => openSasaranDetail(shown[Number(tr.getAttribute("data-sasaran-index"))])));
  }
  async function openSasaranDetail(row) {
    const code = catCodeFromLabel(row.kategori);
    const cat = CAT_BY_CODE[code] || CATS[0];
    const keyField = code === "keluarga" ? "nik_kk" : "nik";
    openModal(`<div class="modal-head"><div><span class="eyebrow">${esc(cat.label)}</span><h2>${esc(row.nama || "-")}</h2></div><button type="button" class="modal-close" data-modal-close aria-label="Tutup">✕</button></div><div class="loading"><div class="spinner"></div><span>Memuat detail...</span></div>`, { wide: true });
    let detail = null;
    try {
      const res = await httpRequest(state.config, `${cat.view}?select=*&${cat.keyCol}=eq.${encodeURIComponent(row.nik)}&limit=1`);
      if (res.ok) { const arr = JSON.parse(res.text || "[]"); detail = Array.isArray(arr) ? arr[0] : null; }
    } catch (e) { /* tampilkan bagian yang ada */ }
    const pem = state.raw.pemantauan.filter((r) => catCodeFromLabel(r.kategori) === code && String(r.nik_sasaran) === String(row.nik)).sort((a, b) => String(monitoringPeriod(b)).localeCompare(String(monitoringPeriod(a))));
    const st = state.raw.status.filter((r) => catCodeFromLabel(r.kategori) === code && String(r.nik_sasaran) === String(row.nik)).sort((a, b) => String(b.bulan_pemantauan || "").localeCompare(String(a.bulan_pemantauan || "")));
    const fields = detail ? Object.keys(detail).filter((k) => detail[k] !== null && detail[k] !== "" && k !== "deleted") : Object.keys(row).filter((k) => row[k] !== null && row[k] !== "" && k !== "deleted");
    const fieldHtml = (detail || row);
    openModal(`<div class="modal-head"><div><span class="eyebrow">${esc(cat.label)}</span><h2>${esc(row.nama || "-")}</h2><p class="muted" style="margin:4px 0 0">${esc(row.dusun || "-")}${row.rt ? " · RT " + esc(row.rt) : ""}${row.posyandu ? " · " + esc(row.posyandu) : ""}</p></div><button type="button" class="modal-close" data-modal-close aria-label="Tutup">✕</button></div>
      <dl class="detail-grid">${fields.map((k) => `<div><dt>${esc(FIELD_LABELS[k] || k.replace(/_/g, " "))}</dt><dd>${esc(typeof fieldHtml[k] === "object" ? JSON.stringify(fieldHtml[k]) : (String(k).includes("_at") ? fmtDateTime(fieldHtml[k]) : fieldHtml[k]))}</dd></div>`).join("")}</dl>
      <div class="section-title" style="margin-bottom:8px"><h2>Riwayat pemantauan (${pem.length})</h2></div>
      ${pem.length ? `<div class="table-wrap" style="margin-bottom:14px"><table><thead><tr><th>Bulan</th><th>Indikator</th><th>Jawaban</th><th>Dicatat oleh</th><th>Diperbarui</th></tr></thead><tbody>${pem.slice(0, 100).map((r) => `<tr><td>${esc(r.bulan_pemantauan || r.tgl_pemantauan || "-")}</td><td>${esc(indicatorName(code, r.indikator_id))}</td><td>${r.jawaban === "ya" ? '<span class="badge green">Ya</span>' : r.jawaban === "tidak" ? '<span class="badge red">Tidak</span>' : esc(r.jawaban || "-")}</td><td>${esc(r.created_by_name || r.nama_kpm || "-")}</td><td>${esc(fmtDateTime(r.updated_at))}</td></tr>`).join("")}</tbody></table></div>` : '<p class="helper" style="margin-bottom:14px">Belum ada catatan pemantauan untuk sasaran ini.</p>'}
      <div class="section-title" style="margin-bottom:8px"><h2>Status kondisi (${st.length})</h2></div>
      ${st.length ? `<div class="table-wrap"><table><thead><tr><th>Bulan</th><th>Kondisi</th><th>Diperbarui</th></tr></thead><tbody>${st.slice(0, 60).map((r) => `<tr><td>${esc(r.bulan_pemantauan || "-")}</td><td>${esc(r.kondisi || "-")}</td><td>${esc(fmtDateTime(r.updated_at))}</td></tr>`).join("")}</tbody></table></div>` : '<p class="helper">Belum ada status kondisi tercatat.</p>'}`, { wide: true });
  }

  /* ------------------------------------------------------------ pemantauan */
  function renderPemantauan() {
    const sasaran = filteredSasaran();
    const pem = filteredPemantauan();
    const status = filteredStatus();
    const comp = completeness(sasaran, pem, status);
    const monitored = new Set();
    pem.filter(hasValidAnswer).forEach((r) => monitored.add(catCodeFromLabel(r.kategori) + "|" + String(r.nik_sasaran)));
    status.forEach((r) => monitored.add(catCodeFromLabel(r.kategori) + "|" + String(r.nik_sasaran)));
    const missing = sasaran.filter((r) => !monitored.has(catCodeFromLabel(r.kategori) + "|" + String(r.nik))).sort((a, b) => String(a.kategori).localeCompare(String(b.kategori)) || String(a.nama).localeCompare(String(b.nama)));

    const groups = new Map();
    pem.filter(hasValidAnswer).forEach((r) => {
      const code = catCodeFromLabel(r.kategori);
      const key = code + "|" + String(r.indikator_id || "");
      if (!groups.has(key)) groups.set(key, { code, id: r.indikator_id || "-", ya: 0, tidak: 0, sasaran: new Set() });
      const g = groups.get(key);
      if (r.jawaban === "ya") g.ya += 1; else g.tidak += 1;
      g.sasaran.add(String(r.nik_sasaran));
    });
    const indikatorRows = Array.from(groups.values()).sort((a, b) => a.code.localeCompare(b.code) || indicatorName(a.code, a.id).localeCompare(indicatorName(b.code, b.id), "id"));

    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">KELENGKAPAN</span><h2>Kelengkapan pemantauan per kategori</h2><p>Sasaran dianggap terpantau bila memiliki minimal satu jawaban indikator atau status kondisi pada periode filter.</p></div></div>
        <div class="table-wrap"><table>
          <thead><tr><th>Kategori</th><th class="num">Total sasaran</th><th class="num">Terpantau</th><th class="num">Belum</th><th class="num">Layanan terisi</th><th>Kelengkapan</th></tr></thead>
          <tbody>${comp.map((c) => `<tr>
            <td><span class="badge" style="background:${c.cat.color}22;color:${c.cat.color}">${esc(c.cat.label)}</span></td>
            <td class="num">${fmtNum(c.total)}</td><td class="num">${fmtNum(c.covered)}</td><td class="num">${fmtNum(c.missing)}</td><td class="num">${fmtNum(c.layanan)}</td>
            <td><div style="display:flex;align-items:center;gap:8px"><div class="progress ${c.percent < 50 ? "warn" : ""}"><span style="width:${c.percent}%"></span></div><strong>${c.percent}%</strong></div></td>
          </tr>`).join("")}</tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">BELUM LENGKAP</span><h2>Sasaran belum terpantau (${fmtNum(missing.length)})</h2><p>${missing.length > 150 ? "Menampilkan 150 teratas. Persempit filter atau ekspor untuk daftar lengkap." : "Sasaran yang belum memiliki catatan pemantauan/status pada periode filter."}</p></div></div>
        ${missing.length ? `<div class="table-wrap"><table><thead><tr><th>Nama</th><th>Kategori</th><th>NIK / No. KK</th><th>Dusun / RT</th><th>Kader</th></tr></thead><tbody>${missing.slice(0, 150).map((r) => `<tr><td><strong>${esc(r.nama || "-")}</strong></td><td>${esc(r.kategori || "-")}</td><td>${esc(r.kategori === "Keluarga Sasaran" ? r.no_kk : r.nik || "-")}</td><td>${esc(r.dusun || "-")}${r.rt ? " / RT " + esc(r.rt) : ""}</td><td>${esc(r.created_by_name || r.nama_kpm || "-")}</td></tr>`).join("")}</tbody></table></div>` : '<p class="helper">Semua sasaran pada filter ini sudah memiliki catatan pemantauan. 🎉</p>'}
      </div>
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">INDIKATOR</span><h2>Rekap jawaban indikator layanan</h2><p>Jumlah jawaban Ya/Tidak per indikator pada periode filter.</p></div></div>
        ${indikatorRows.length ? `<div class="table-wrap"><table><thead><tr><th>Kategori</th><th>Indikator</th><th class="num">Ya</th><th class="num">Tidak</th><th class="num">Sasaran</th><th>Persentase Ya</th></tr></thead><tbody>${indikatorRows.map((g) => {
          const total = g.ya + g.tidak; const pct = total ? Math.round((g.ya / total) * 100) : 0;
          return `<tr><td>${esc((CAT_BY_CODE[g.code] || {}).label || g.code)}</td><td>${esc(indicatorName(g.code, g.id))}</td><td class="num">${fmtNum(g.ya)}</td><td class="num">${fmtNum(g.tidak)}</td><td class="num">${fmtNum(g.sasaran.size)}</td><td><div style="display:flex;align-items:center;gap:8px"><div class="progress ${pct < 50 ? "warn" : ""}"><span style="width:${pct}%"></span></div><strong>${pct}%</strong></div></td></tr>`;
        }).join("")}</tbody></table></div>` : '<p class="helper">Belum ada jawaban indikator pada periode filter.</p>'}
      </div>`;
  }

  /* ------------------------------------------------------------ kader/audit */
  function renderKader() {
    const sasaran = filteredSasaran();
    const pem = filteredPemantauan();
    const status = filteredStatus();
    const stats = kaderStats(sasaran, pem, status);
    const audit = filteredAudit();
    const stores = distinct(state.raw.audit.map((r) => r.store));
    const storeOptions = [{ value: "all", label: "Semua data" }].concat(stores.map((s) => ({ value: s, label: s })));
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">KADER</span><h2>Kontribusi kader</h2><p>Dihitung dari jejak pembuat/pengubah data pada periode filter. "Diubah" = perubahan oleh kader selain pembuat awal.</p></div></div>
        ${stats.length ? `<div class="table-wrap"><table><thead><tr><th>Kader</th><th class="num">Sasaran baru</th><th class="num">Sasaran diubah</th><th class="num">Pemantauan</th><th class="num">Status</th><th>Aktivitas terakhir</th></tr></thead><tbody>${stats.map((k) => `<tr><td><strong>${esc(k.name)}</strong></td><td class="num">${fmtNum(k.baru)}</td><td class="num">${fmtNum(k.diubah)}</td><td class="num">${fmtNum(k.pemantauan)}</td><td class="num">${fmtNum(k.status)}</td><td>${esc(fmtDateTime(k.terakhir))}</td></tr>`).join("")}</tbody></table></div>` : '<p class="helper">Belum ada aktivitas kader pada filter ini.</p>'}
      </div>
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">AUDIT LOG</span><h2>Riwayat perubahan data</h2><p>Maksimal 1.000 aktivitas terbaru dari server (diambil 3.000 terakhir sebelum difilter).</p></div></div>
        <div class="search-row">
          <input type="search" id="audit-search" placeholder="Cari kunci data atau nama kader..." value="${esc(state.ui.auditSearch)}">
          <select id="audit-store">${storeOptions.map((o) => `<option value="${esc(o.value)}"${o.value === state.ui.auditStore ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
          <select id="audit-action">
            <option value="all"${state.ui.auditAction === "all" ? " selected" : ""}>Semua aksi</option>
            <option value="insert"${state.ui.auditAction === "insert" ? " selected" : ""}>Tambah (insert)</option>
            <option value="update"${state.ui.auditAction === "update" ? " selected" : ""}>Ubah (update)</option>
            <option value="delete"${state.ui.auditAction === "delete" ? " selected" : ""}>Hapus (delete)</option>
          </select>
          <span class="count-note" id="audit-count"></span>
        </div>
        <div class="table-wrap"><table>
          <thead><tr><th>Waktu diterima</th><th>Kader</th><th>Aksi</th><th>Jenis data</th><th>Kunci data</th><th>Waktu data</th></tr></thead>
          <tbody id="audit-tbody"></tbody>
        </table></div>
      </div>`;
    updateAuditTable();
    $("#audit-search").addEventListener("input", (e) => { state.ui.auditSearch = e.target.value; updateAuditTable(); });
    $("#audit-store").addEventListener("change", (e) => { state.ui.auditStore = e.target.value; updateAuditTable(); });
    $("#audit-action").addEventListener("change", (e) => { state.ui.auditAction = e.target.value; updateAuditTable(); });
  }
  function updateAuditTable() {
    const rows = filteredAudit().slice(0, 1000);
    $("#audit-count").textContent = rows.length ? fmtNum(rows.length) + " aktivitas" : "";
    const tbody = $("#audit-tbody");
    if (!rows.length) { tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">Tidak ada aktivitas audit yang cocok.</td></tr>'; return; }
    tbody.innerHTML = rows.map((r) => `<tr>
      <td>${esc(fmtDateTime(r.received_at))}</td>
      <td>${esc(r.kader_name || "-")}${r.kader_id ? ' <span class="muted">(' + esc(r.kader_id) + ")</span>" : ""}</td>
      <td><span class="audit-action ${esc(r.action)}">${esc(String(r.action || "").toUpperCase())}</span></td>
      <td>${esc(r.store || "-")}</td>
      <td><code>${esc(r.row_key || "-")}</code></td>
      <td>${esc(fmtDateTime(r.record_updated_at))}</td>
    </tr>`).join("");
  }

  /* ---------------------------------------------------------------- ekspor */
  function renderEkspor() {
    const sasaran = filteredSasaran();
    const pem = filteredPemantauan();
    const audit = filteredAudit();
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">EKSPOR DATA</span><h2>Unduh rekap dashboard</h2><p>Filter aktif: ${esc(filterSummaryText())}</p></div></div>
        <p class="helper">Isi ekspor: <strong>Ikhtisar</strong> (ringkasan &amp; kelengkapan per kategori), <strong>Sasaran</strong> (${fmtNum(sasaran.length)} baris), <strong>Pemantauan</strong> (${fmtNum(pem.length)} baris), <strong>Kader</strong>, dan <strong>Audit</strong> (${fmtNum(Math.min(audit.length, 2000))} aktivitas terbaru). Berkas disimpan ke komputer melalui dialog Simpan.</p>
        <div class="form-actions" style="margin-top:14px">
          <button type="button" class="btn btn-primary" id="export-xlsx-btn">Ekspor Excel (.xlsx)</button>
          <button type="button" class="btn btn-secondary" id="export-pdf-btn">Ekspor PDF (.pdf)</button>
        </div>
        <p class="helper" id="export-status" style="margin-top:12px"></p>
      </div>
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">CATATAN</span><h2>Tentang dashboard ini</h2></div></div>
        <p class="helper">Dashboard Pantau Admin adalah bagian <strong>TUGAS KPM</strong> — alat bantu lapangan offline untuk kader KPM (pendataan &amp; pemantauan program P3S). Dashboard ini <strong>bukan pengganti eHDW</strong>; data hasil dashboard tetap menjadi bahan input admin desa ke aplikasi resmi eHDW. Akses bersifat baca-saja memakai anon/publishable key Supabase desa Anda.</p>
      </div>`;
    $("#export-xlsx-btn").addEventListener("click", exportExcel);
    $("#export-pdf-btn").addEventListener("click", exportPdf);
  }
  function buildExportData() {
    const sasaran = filteredSasaran();
    const pem = filteredPemantauan();
    const status = filteredStatus();
    const audit = filteredAudit();
    return { sasaran, pem, status, audit, comp: completeness(sasaran, pem, status), kader: kaderStats(sasaran, pem, status) };
  }
  function buildExcelSheets(data) {
    const summary = [
      ["TUGAS KPM — Dashboard Pantau Admin"],
      ["Filter", filterSummaryText()],
      ["Diekspor", new Date().toLocaleString("id-ID")],
      [],
      ["Indikator", "Nilai"],
      ["Total sasaran", data.sasaran.length],
      ["Total jawaban layanan", data.pem.filter(hasValidAnswer).length],
      ["Jumlah kader aktif", data.kader.length],
      [],
      ["Kategori", "Sasaran", "Layanan terisi", "Terpantau", "Belum", "Kelengkapan (%)"]
    ].concat(data.comp.map((c) => [c.cat.label, c.total, c.layanan, c.covered, c.missing, c.percent]))
      .concat([[], ["Dusun", "Jumlah sasaran"]]);
    const byDusun = {};
    data.sasaran.forEach((r) => { const d = String(r.dusun || "Tidak diisi"); byDusun[d] = (byDusun[d] || 0) + 1; });
    Object.keys(byDusun).sort().forEach((d) => summary.push([d, byDusun[d]]));
    const sheets = [
      { name: "Ikhtisar", rows: summary },
      { name: "Sasaran", rows: [["Kategori", "NIK", "Nama", "No KK", "Dusun", "RT", "Posyandu", "PAUD", "Kader (Nama KPM)", "Dibuat Oleh", "Dibuat", "Diubah", "Diubah Oleh"]]
        .concat(data.sasaran.map((r) => [r.kategori, r.nik, r.nama, r.no_kk, r.dusun, r.rt, r.posyandu, r.paud, r.nama_kpm, r.created_by_name, r.created_at, r.updated_at, r.updated_by_name])) },
      { name: "Pemantauan", rows: [["Kategori", "NIK Sasaran", "Indikator", "Jawaban", "Periode", "Bulan", "Tanggal", "Nama KPM", "Dicatat Oleh", "Diperbarui"]]
        .concat(data.pem.map((r) => [(CAT_BY_CODE[catCodeFromLabel(r.kategori)] || {}).label || r.kategori, r.nik_sasaran, indicatorName(catCodeFromLabel(r.kategori), r.indikator_id), r.jawaban, r.periode, r.bulan_pemantauan, r.tgl_pemantauan, r.nama_kpm, r.created_by_name, r.updated_at])) },
      { name: "Kader", rows: [["Kader", "Sasaran Baru", "Sasaran Diubah", "Pemantauan", "Status", "Aktivitas Terakhir"]]
        .concat(data.kader.map((k) => [k.name, k.baru, k.diubah, k.pemantauan, k.status, k.terakhir])) },
      { name: "Audit", rows: [["Waktu Diterima", "Store", "Kunci Data", "Aksi", "Kader ID", "Kader", "Waktu Data"]]
        .concat(data.audit.slice(0, 2000).map((r) => [r.received_at, r.store, r.row_key, r.action, r.kader_id, r.kader_name, r.record_updated_at])) }
    ];
    return sheets;
  }
  function fileSuffix() {
    const f = state.filters;
    return (f.tahun === "all" ? "semua-tahun" : f.tahun + (f.bulan !== "all" ? "-" + MONTHS[Number(f.bulan) - 1].toLowerCase() : "")) + "_" + new Date().toISOString().slice(0, 10);
  }
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || "").split(",")[1] || "");
      reader.onerror = () => reject(new Error("Gagal membaca berkas."));
      reader.readAsDataURL(blob);
    });
  }
  async function saveBlob(name, blob) {
    if (window.desktopBridge && typeof window.desktopBridge.saveFile === "function") {
      const base64 = await blobToBase64(blob);
      const res = await window.desktopBridge.saveFile({ name, base64 });
      if (!res || !res.saved) return { saved: false, canceled: true };
      return { saved: true, path: res.path || name };
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { saved: true, path: name };
  }
  async function exportExcel() {
    const status = $("#export-status");
    try {
      status.textContent = "Membuat berkas Excel...";
      if (!window.EHDWXLSX || typeof window.EHDWXLSX.build !== "function") throw new Error("Modul Excel tidak tersedia.");
      const data = buildExportData();
      const bytes = window.EHDWXLSX.build(buildExcelSheets(data), {});
      const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const res = await saveBlob("Dashboard_KPM_" + fileSuffix() + ".xlsx", blob);
      if (res.saved) { status.textContent = "Excel tersimpan: " + res.path; toast("Excel berhasil disimpan"); } else { status.textContent = "Penyimpanan dibatalkan."; }
    } catch (error) {
      status.textContent = "Gagal: " + (error.message || error);
      toast("Gagal membuat Excel: " + (error.message || error), "error");
    }
  }
  function exportPdf() {
    const status = $("#export-status");
    try {
      status.textContent = "Membuat berkas PDF...";
      const jsPDFCtor = window.jspdf && window.jspdf.jsPDF;
      if (!jsPDFCtor) throw new Error("Modul PDF tidak tersedia.");
      const data = buildExportData();
      const doc = new jsPDFCtor({ unit: "pt", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      doc.setFontSize(16); doc.setTextColor(20, 60, 35); doc.text("TUGAS KPM — Dashboard Pantau Admin", 40, 44);
      doc.setFontSize(10); doc.setTextColor(70, 90, 80);
      doc.text("Filter: " + filterSummaryText(), 40, 60);
      doc.text("Diekspor: " + new Date().toLocaleString("id-ID"), 40, 74);
      doc.setFontSize(11); doc.setTextColor(20, 20, 20);
      const totalLayanan = data.pem.filter(hasValidAnswer).length;
      doc.text("Total sasaran: " + data.sasaran.length + "   |   Layanan terisi: " + totalLayanan + "   |   Kader aktif: " + data.kader.length, 40, 96);
      if (doc.autoTable) {
        doc.autoTable({
          startY: 110,
          head: [["Kategori", "Sasaran", "Layanan", "Terpantau", "Belum", "Kelengkapan"]],
          body: data.comp.map((c) => [c.cat.label, c.total, c.layanan, c.covered, c.missing, c.percent + "%"]),
          styles: { fontSize: 9, cellPadding: 5 },
          headStyles: { fillColor: [47, 110, 62], textColor: 255 },
          theme: "grid"
        });
        const afterComp = doc.lastAutoTable.finalY + 18;
        const byDusun = {};
        data.sasaran.forEach((r) => { const d = String(r.dusun || "Tidak diisi"); byDusun[d] = (byDusun[d] || 0) + 1; });
        doc.autoTable({
          startY: afterComp,
          head: [["Dusun", "Jumlah sasaran"]],
          body: Object.keys(byDusun).sort().map((d) => [d, byDusun[d]]),
          styles: { fontSize: 9, cellPadding: 5 },
          headStyles: { fillColor: [47, 110, 62], textColor: 255 },
          theme: "grid"
        });
        doc.autoTable({
          startY: doc.lastAutoTable.finalY + 18,
          head: [["Kader", "Sasaran baru", "Diubah", "Pemantauan", "Status"]],
          body: data.kader.slice(0, 25).map((k) => [k.name, k.baru, k.diubah, k.pemantauan, k.status]),
          styles: { fontSize: 9, cellPadding: 5 },
          headStyles: { fillColor: [47, 110, 62], textColor: 255 },
          theme: "grid"
        });
      }
      const blob = doc.output("blob");
      saveBlob("Dashboard_KPM_" + fileSuffix() + ".pdf", blob).then((res) => {
        if (res.saved) { status.textContent = "PDF tersimpan: " + res.path; toast("PDF berhasil disimpan"); } else { status.textContent = "Penyimpanan dibatalkan."; }
      }).catch((error) => { status.textContent = "Gagal: " + (error.message || error); toast("Gagal menyimpan PDF", "error"); });
    } catch (error) {
      status.textContent = "Gagal: " + (error.message || error);
      toast("Gagal membuat PDF: " + (error.message || error), "error");
    }
  }

  /* --------------------------------------------------------------- koneksi */
  function renderKoneksi() {
    const cfg = state.config || getConfig() || { url: "", key: "" };
    const isDesktop = !!(window.desktopBridge && window.desktopBridge.isDesktop);
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">INTEGRASI MANUAL</span><h2>Koneksi Data Supabase</h2><p>Setiap admin desa memasukkan URL dan kunci project Supabase desanya sendiri. Pengaturan disimpan di komputer ini saja.</p></div></div>
        <form id="conn-form" class="form-grid" novalidate>
          <div class="field">
            <label for="conn-url">URL Project Supabase</label>
            <input id="conn-url" type="url" inputmode="url" placeholder="https://xxxxx.supabase.co" value="${esc(cfg.url)}" autocomplete="off">
            <p class="helper">Salin dari Supabase: <em>Project Settings → API → Project URL</em>.</p>
          </div>
          <div class="field">
            <label for="conn-key">Anon / Publishable Key</label>
            <input id="conn-key" type="password" placeholder="eyJhbGciOi... atau sb_publishable_..." value="${esc(cfg.key)}" autocomplete="off">
            <p class="helper">Gunakan <strong>anon public key</strong> atau <strong>publishable key</strong> saja. Jangan pernah memakai <em>service_role key</em>.</p>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" id="conn-test-btn">Uji Koneksi</button>
            <button type="submit" class="btn btn-primary">Simpan &amp; Muat Data</button>
            <button type="button" class="btn btn-danger" id="conn-clear-btn"${state.config ? "" : " disabled"}>Putuskan Koneksi</button>
          </div>
          <div id="conn-status" class="conn-status">${state.config ? "Tersimpan di komputer ini. Klik Uji Koneksi atau Muat Ulang untuk memeriksa." : "Belum terhubung. Isi URL dan kunci lalu klik Uji Koneksi."}</div>
        </form>
        <p class="helper" style="margin-top:14px">Pertama kali memakai project Supabase baru: buka <strong>SQL Editor</strong> di Supabase, jalankan seluruh isi <code>supabase/schema.sql</code> dari repo TUGAS KPM (termasuk view <code>v_sasaran_pantau</code> dan <code>v_audit_log</code>), lalu kembali ke sini. ${isDesktop ? "Anda menjalankan aplikasi desktop." : "Mode peramban (pengembangan)."}</p>
      </div>`;
    const form = $("#conn-form");
    const urlInput = $("#conn-url");
    const keyInput = $("#conn-key");
    const status = $("#conn-status");
    function readForm() {
      return { url: normalizeBase(urlInput.value), key: keyInput.value.trim() };
    }
    function validate(cfg) {
      if (!cfg.url) return "URL project Supabase wajib diisi.";
      if (!validUrl(cfg.url)) return "URL harus diawali https:// (contoh: https://xxxxx.supabase.co).";
      if (!cfg.key) return "Anon/publishable key wajib diisi.";
      return "";
    }
    $("#conn-test-btn").addEventListener("click", async () => {
      const cfg = readForm();
      const err = validate(cfg);
      if (err) { status.className = "conn-status err"; status.textContent = err; return; }
      status.className = "conn-status warn"; status.textContent = "Menguji koneksi...";
      try {
        const res = await testConnection(cfg);
        status.className = "conn-status " + (res.ok ? "ok" : "err");
        status.textContent = res.message;
      } catch (error) {
        status.className = "conn-status err"; status.textContent = error.message || String(error);
      }
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const cfg = readForm();
      const err = validate(cfg);
      if (err) { status.className = "conn-status err"; status.textContent = err; return; }
      status.className = "conn-status warn"; status.textContent = "Menguji koneksi dan memuat data...";
      try {
        const res = await testConnection(cfg);
        if (!res.ok) { status.className = "conn-status err"; status.textContent = res.message; return; }
        saveConfig(cfg);
        $("#conn-clear-btn").disabled = false;
        status.className = "conn-status ok"; status.textContent = res.message;
        updateConnBadge("on", "Terhubung");
        setTab("ikhtisar");
        await loadAll();
      } catch (error) {
        status.className = "conn-status err"; status.textContent = error.message || String(error);
      }
    });
    $("#conn-clear-btn").addEventListener("click", () => {
      openModal(`<div class="modal-head"><div><h2>Putuskan koneksi?</h2></div><button type="button" class="modal-close" data-modal-close>✕</button></div><p class="muted">URL dan kunci Supabase akan dihapus dari komputer ini. Data di server tidak berubah.</p><div class="form-actions" style="margin-top:16px"><button type="button" class="btn btn-secondary" data-modal-close>Batal</button><button type="button" class="btn btn-danger" id="confirm-clear">Putuskan</button></div>`);
      $("#confirm-clear").addEventListener("click", () => {
        clearConfig(); closeModal(); updateConnBadge("off", "Belum terhubung"); toast("Koneksi diputuskan"); setTab("koneksi");
      });
    });
  }

  /* ------------------------------------------------------------------ init */
  function bindGlobal() {
    $$("#sidebar-nav .nav-item").forEach((btn) => btn.addEventListener("click", () => setTab(btn.getAttribute("data-tab"))));
    $("#refresh-btn").addEventListener("click", () => { if (state.config) loadAll(); });
    ["tahun", "bulan", "kategori", "dusun", "rt", "posyandu", "kader"].forEach((key) => {
      const sel = document.getElementById("filter-" + key);
      sel.addEventListener("change", () => {
        state.filters[key] = sel.value;
        if (key === "tahun") {
          if (sel.value === "all") { state.filters.bulan = "all"; populateFilters(); }
          else { $("#filter-bulan").disabled = false; }
        }
        renderCurrent();
      });
    });
    $("#filter-reset").addEventListener("click", () => {
      state.filters = { tahun: currentYear(), bulan: "all", kategori: "all", dusun: "all", rt: "all", posyandu: "all", kader: "all" };
      populateFilters();
      renderCurrent();
    });
    if (window.desktopBridge && typeof window.desktopBridge.appVersion === "function") {
      window.desktopBridge.appVersion().then((v) => { if (v) $("#app-version").textContent = "Dashboard Admin v" + v; }).catch(() => {});
    }
  }

  function init() {
    bindGlobal();
    state.config = getConfig();
    state.filters.tahun = currentYear();
    if (state.config) {
      updateConnBadge("on", "Terhubung");
      setTab("ikhtisar");
    } else {
      updateConnBadge("off", "Belum terhubung");
      setTab("ikhtisar");
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
