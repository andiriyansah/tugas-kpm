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
    ui: { sasaranSearch: "", sasaranKategori: "keluarga", pemantauanKategori: "keluarga", pemantauanSearch: "", pemantauanExpanded: "", auditStore: "all", auditAction: "all", auditSearch: "" },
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

  /* ------------------------------------------------- dropdown kustom */
  function closeAllSelects(except) {
    $$(".cselect-menu").forEach((menu) => {
      if (menu === except) return;
      menu.hidden = true;
      const btn = menu.previousElementSibling;
      if (btn && btn.setAttribute) btn.setAttribute("aria-expanded", "false");
    });
  }
  function enhanceSelect(select) {
    if (!select || select._cselectReady || select.closest("[data-cselect]")) return;
    select._cselectReady = true;
    const wrap = document.createElement("div");
    wrap.className = "cselect";
    wrap.setAttribute("data-cselect", "");
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add("cselect-native");
    select.setAttribute("tabindex", "-1");
    select.setAttribute("aria-hidden", "true");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cselect-btn";
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    const valueEl = document.createElement("span");
    valueEl.className = "cselect-value";
    btn.appendChild(valueEl);
    const menu = document.createElement("div");
    menu.className = "cselect-menu";
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    function close() { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    function sync() {
      const opt = select.options[select.selectedIndex];
      valueEl.textContent = opt ? opt.textContent : "";
      btn.disabled = !!select.disabled;
      btn.title = opt ? opt.textContent : "";
      renderMenu();
    }
    function renderMenu() {
      menu.innerHTML = Array.from(select.options).map((opt, index) =>
        `<button type="button" class="cselect-option${opt.value === select.value ? " selected" : ""}" role="option" aria-selected="${opt.value === select.value ? "true" : "false"}" data-index="${index}"${opt.disabled ? " disabled" : ""}>${esc(opt.textContent)}</button>`
      ).join("");
      Array.from(menu.querySelectorAll(".cselect-option")).forEach((optionBtn) => {
        optionBtn.addEventListener("click", function (event) {
          event.stopPropagation();
          const opt = select.options[Number(optionBtn.getAttribute("data-index"))];
          if (!opt || opt.disabled) return;
          if (select.value !== opt.value) {
            select.value = opt.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
          } else {
            sync();
          }
          close();
          btn.focus();
        });
      });
    }
    function open() {
      closeAllSelects(menu);
      renderMenu();
      menu.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      const selected = menu.querySelector(".cselect-option.selected:not([disabled])") || menu.querySelector(".cselect-option:not([disabled])");
      if (selected) selected.focus({ preventScroll: true });
    }
    btn.addEventListener("click", function (event) {
      event.stopPropagation();
      if (btn.disabled) return;
      if (menu.hidden) open(); else close();
    });
    btn.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (menu.hidden) open();
      } else if (event.key === "Escape") {
        close();
      }
    });
    menu.addEventListener("keydown", function (event) {
      const opts = Array.from(menu.querySelectorAll(".cselect-option:not([disabled])"));
      const index = opts.indexOf(document.activeElement);
      if (event.key === "ArrowDown") { event.preventDefault(); if (opts[Math.min(opts.length - 1, index + 1)]) opts[Math.min(opts.length - 1, index + 1)].focus(); }
      else if (event.key === "ArrowUp") { event.preventDefault(); if (opts[Math.max(0, index - 1)]) opts[Math.max(0, index - 1)].focus(); }
      else if (event.key === "Home") { event.preventDefault(); if (opts[0]) opts[0].focus(); }
      else if (event.key === "End") { event.preventDefault(); if (opts[opts.length - 1]) opts[opts.length - 1].focus(); }
      else if (event.key === "Escape") { event.preventDefault(); close(); btn.focus(); }
      else if (event.key === "Tab") { close(); }
    });
    select.addEventListener("change", sync);
    wrap.addEventListener("focusout", function (event) {
      if (!wrap.contains(event.relatedTarget)) close();
    });
    select._cselectSync = sync;
    sync();
  }
  function enhanceAllSelects(root) {
    const scope = root || document;
    if (scope.nodeType === 1 && scope.tagName === "SELECT") enhanceSelect(scope);
    $$("select", scope).forEach(enhanceSelect);
  }
  document.addEventListener("click", function (event) {
    if (!event.target || !event.target.closest || !event.target.closest(".cselect")) closeAllSelects();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeAllSelects();
  });
  let selectObserverStarted = false;
  function startSelectObserver() {
    if (selectObserverStarted || typeof MutationObserver === "undefined") return;
    selectObserverStarted = true;
    const observer = new MutationObserver(function (mutations) {
      mutations.forEach((mutation) => {
        if (mutation.type === "attributes" && mutation.target.tagName === "SELECT" && mutation.target._cselectSync) {
          mutation.target._cselectSync();
          return;
        }
        if (mutation.addedNodes) {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === 1) enhanceAllSelects(node);
          });
        }
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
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
    root.innerHTML = `<div class="modal-backdrop${opts && opts.top ? " modal-top" : ""}" data-modal-backdrop><section class="modal-card${opts && opts.wide ? " wide" : ""}${opts && opts.className ? " " + opts.className : ""}" role="dialog" aria-modal="true">${html}</section></div>`;
    const backdrop = $("[data-modal-backdrop]", root);
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) closeModal(); });
    $$("[data-modal-close]", root).forEach((b) => b.addEventListener("click", closeModal));
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  /* ------------------------------------------------------------- konfigurasi */
  const PROVIDER_LABELS = { supabase: "Supabase", gas: "Google Sheets", rest: "REST Kustom" };
  const CONN_FIELDS = ["supabase_url", "supabase_anon_key", "url", "token", "pin", "rest_url", "rest_auth_mode", "rest_token"];

  function normalizeConfig(raw) {
    if (!raw || typeof raw !== "object") return null;
    const cfg = { provider: String(raw.provider || "supabase").toLowerCase() };
    if (["supabase", "gas", "rest"].indexOf(cfg.provider) < 0) cfg.provider = "supabase";
    CONN_FIELDS.forEach((f) => { cfg[f] = String(raw[f] === undefined || raw[f] === null ? "" : raw[f]).trim(); });
    // Kompatibilitas konfigurasi lama dashboard: { url, key } = Supabase.
    if (!raw.provider && !cfg.supabase_url && !cfg.supabase_anon_key && raw.url && raw.key) {
      cfg.supabase_url = String(raw.url || "").trim();
      cfg.supabase_anon_key = String(raw.key || "").trim();
      cfg.provider = "supabase";
    }
    cfg.supabase_url = normalizeBase(cfg.supabase_url);
    cfg.rest_url = normalizeBase(cfg.rest_url);
    cfg.url = cfg.url.trim();
    cfg.rest_auth_mode = ["bearer", "apikey", "none"].indexOf(cfg.rest_auth_mode) >= 0 ? cfg.rest_auth_mode : "bearer";
    return isConfigured(cfg) ? cfg : null;
  }
  function isConfigured(cfg) {
    if (!cfg) return false;
    if (cfg.provider === "supabase") return !!cfg.supabase_url && !!cfg.supabase_anon_key;
    if (cfg.provider === "gas") return !!cfg.url && !!cfg.token;
    if (cfg.provider === "rest") return !!cfg.rest_url;
    return false;
  }
  function getConfig() {
    try {
      return normalizeConfig(JSON.parse(localStorage.getItem(CONFIG_KEY) || "null"));
    } catch (e) { return null; }
  }
  function saveConfig(cfg) {
    const clean = normalizeConfig(cfg) || cfg;
    localStorage.setItem(CONFIG_KEY, JSON.stringify(clean));
    state.config = clean;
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

  async function rawRequest(url, method, headers, body) {
    if (window.desktopBridge && typeof window.desktopBridge.request === "function") {
      const res = await window.desktopBridge.request({ url, method: method || "GET", headers: headers || {}, body });
      if (res.error) throw new Error(res.error);
      return { status: res.status, ok: res.ok, text: res.text || "" };
    }
    try {
      const res = await fetch(url, { method: method || "GET", headers: headers || {}, body });
      return { status: res.status, ok: res.ok, text: await res.text() };
    } catch (error) {
      throw new Error("Tidak dapat terhubung ke server. Periksa URL, koneksi internet, dan kunci.");
    }
  }
  async function supabaseRequest(cfg, path, options) {
    const url = normalizeBase(cfg.supabase_url) + "/rest/v1/" + path;
    const headers = Object.assign({
      apikey: cfg.supabase_anon_key,
      Authorization: "Bearer " + cfg.supabase_anon_key,
      Accept: "application/json"
    }, (options && options.headers) || {});
    return rawRequest(url, (options && options.method) || "GET", headers, options && options.body);
  }
  function apiErrorText(res) {
    let detail = "";
    try {
      const body = JSON.parse(res.text || "{}");
      detail = body.message || body.hint || body.error_description || body.error || "";
    } catch (e) { detail = String(res.text || "").slice(0, 160); }
    return detail ? detail + " (HTTP " + res.status + ")" : "HTTP " + res.status;
  }
  function parseJsonResponse(res, label) {
    let data;
    try { data = JSON.parse(res.text || "{}"); } catch (e) { throw new Error("Balasan " + label + " tidak dapat dibaca."); }
    if (!res.ok || data.ok === false) {
      const msg = data && (data.error || data.message) ? (data.error || data.message) : apiErrorText(res);
      throw new Error(msg);
    }
    return data;
  }
  function gasAuth(cfg) {
    return {
      token: cfg.token,
      pin: cfg.pin || "",
      kode_desa: cfg.url ? "" : cfg.kode_desa || "",
      kader_id: "ADMIN-DASHBOARD",
      nama_kpm: "Dashboard Admin"
    };
  }
  async function gasPost(cfg, payload) {
    const res = await rawRequest(cfg.url, "POST", { "Content-Type": "text/plain;charset=utf-8", Accept: "application/json" }, JSON.stringify(payload));
    return parseJsonResponse(res, "Google Sheets");
  }
  function restHeaders(cfg) {
    const headers = { "Content-Type": "application/json", Accept: "application/json" };
    if (cfg.rest_auth_mode === "bearer" && cfg.rest_token) headers.Authorization = "Bearer " + cfg.rest_token;
    if (cfg.rest_auth_mode === "apikey" && cfg.rest_token) headers.apikey = cfg.rest_token;
    return headers;
  }
  async function restPost(cfg, path, payload) {
    const res = await rawRequest(normalizeBase(cfg.rest_url) + path, "POST", restHeaders(cfg), JSON.stringify(payload || {}));
    return parseJsonResponse(res, "REST kustom");
  }

  async function fetchAll(cfg, view, order, maxPages) {
    const pageSize = 1000;
    const pages = maxPages || 20;
    const all = [];
    for (let page = 0; page < pages; page++) {
      const from = page * pageSize;
      const to = from + pageSize - 1;
      const path = view + "?select=*" + (order ? "&order=" + order : "");
      const res = await supabaseRequest(cfg, path, { headers: { Range: from + "-" + to, "Range-Unit": "items" } });
      if (!res.ok) throw new Error(apiErrorText(res));
      let rows;
      try { rows = JSON.parse(res.text || "[]"); } catch (e) { throw new Error("Balasan server tidak dapat dibaca."); }
      rows = safeArr(rows);
      all.push.apply(all, rows);
      if (rows.length < pageSize) break;
    }
    return all;
  }

  async function testConnection(cfg) {
    if (cfg.provider === "supabase") {
      const res = await supabaseRequest(cfg, "v_sasaran_pantau?select=nik&limit=1");
      if (res.ok) return { ok: true, message: "Terhubung ke Supabase. View dashboard tersedia." };
      if (res.status === 404) return { ok: false, message: "Terhubung, tetapi view dashboard belum ada. Jalankan ulang supabase/schema.sql di SQL Editor Supabase." };
      if (res.status === 401 || res.status === 403) return { ok: false, message: "Kunci ditolak server. Periksa anon/publishable key." };
      return { ok: false, message: apiErrorText(res) };
    }
    if (cfg.provider === "gas") {
      const data = await gasPost(cfg, { action: "ping", auth: gasAuth(cfg) });
      if (!data.dashboard) return { ok: false, message: "Terhubung ke Google Sheets, tetapi skrip Apps Script belum mendukung dashboard. Tempel ulang kode terbaru dari Pengaturan Aplikasi Kader → Lihat Skrip Apps Script (atau docs/google-apps-script/Code.gs), lalu Deploy ulang." };
      return { ok: true, message: "Terhubung ke Google Sheets (Apps Script). Data dashboard siap dibaca." };
    }
    await restPost(cfg, "/sync/ping", {});
    return { ok: true, message: "Terhubung ke server REST kustom. Pastikan endpoint POST /dashboard/data tersedia (lihat dokumen)." };
  }

  /* ------------------------------------------------------------- pemuatan data */
  async function fetchDashboardData(cfg) {
    if (cfg.provider === "supabase") {
      const results = await Promise.all([
        fetchAll(cfg, "v_sasaran_pantau", "updated_at.desc"),
        fetchAll(cfg, "v_pemantauan", "updated_at.desc"),
        fetchAll(cfg, "v_status_sasaran", "updated_at.desc"),
        fetchAll(cfg, "v_audit_log", "received_at.desc", 3)
      ]);
      return { sasaran: results[0], pemantauan: results[1], status: results[2], audit: results[3] };
    }
    if (cfg.provider === "gas") {
      const data = await gasPost(cfg, { action: "dashboard", auth: gasAuth(cfg) });
      if (!data.dashboard) throw new Error("Skrip Apps Script belum mendukung dashboard. Tempel ulang kode terbaru (docs/google-apps-script/Code.gs) lalu Deploy ulang.");
      return { sasaran: safeArr(data.sasaran), pemantauan: safeArr(data.pemantauan), status: safeArr(data.status_sasaran), audit: safeArr(data.audit_log) };
    }
    const data = await restPost(cfg, "/dashboard/data", {});
    return { sasaran: safeArr(data.sasaran), pemantauan: safeArr(data.pemantauan), status: safeArr(data.status_sasaran), audit: safeArr(data.audit_log) };
  }
  async function loadAll(silent) {
    if (!state.config) return;
    if (state.loading) return;
    state.loading = true;
    if (!silent) renderLoading();
    try {
      const cfg = state.config;
      state.raw = await fetchDashboardData(cfg);
      state.loaded = true;
      state.loading = false;
      $("#filter-bar").hidden = state.tab === "koneksi";
      updateConnBadge("on", (PROVIDER_LABELS[cfg.provider] || "Terhubung") + " · " + fmtNum(state.raw.sasaran.length) + " sasaran");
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
    $("#content").innerHTML = `<div class="card err-state"><span class="err-ico">!</span><h2>Data tidak dapat dimuat</h2><p class="muted">${esc(message)}</p><div class="form-actions"><button type="button" class="btn btn-primary" id="retry-load">Coba Lagi</button><button type="button" class="btn btn-secondary" data-goto-koneksi>Buka Koneksi Data</button></div></div>`;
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
    if (sel._cselectSync) sel._cselectSync();
  }
  function populateFilters() {
    const f = state.filters;
    const years = dataYears();
    if (f.tahun !== "all" && !years.includes(f.tahun)) f.tahun = currentYear();
    fillSelect($("#filter-tahun"), [{ value: "all", label: "Semua Tahun" }].concat(years.map((y) => ({ value: y, label: y }))), f.tahun);
    const monthOpts = [{ value: "all", label: "Semua" }].concat(MONTHS.map((m, i) => ({ value: String(i + 1).padStart(2, "0"), label: m })));
    fillSelect($("#filter-bulan"), monthOpts, f.bulan);
    $("#filter-bulan").disabled = f.tahun === "all";
    if ($("#filter-bulan")._cselectSync) $("#filter-bulan")._cselectSync();
    if (f.tahun === "all") f.bulan = "all";
    const catOpts = [{ value: "all", label: "Semua" }].concat(CATS.map((c) => ({ value: c.code, label: c.label })));
    fillSelect($("#filter-kategori"), catOpts, f.kategori);
    const sasaran = state.raw.sasaran;
    fillSelect($("#filter-dusun"), [{ value: "all", label: "Semua" }].concat(distinct(sasaran.map((r) => r.dusun)).map((v) => ({ value: v, label: v }))), f.dusun);
    fillSelect($("#filter-rt"), [{ value: "all", label: "Semua" }].concat(distinct(sasaran.map((r) => r.rt)).map((v) => ({ value: v, label: v }))), f.rt);
    fillSelect($("#filter-posyandu"), [{ value: "all", label: "Semua" }].concat(distinct(sasaran.map((r) => r.posyandu)).map((v) => ({ value: v, label: v }))), f.posyandu);
    const kaderNames = distinct(
      sasaran.map((r) => r.created_by_name).concat(sasaran.map((r) => r.updated_by_name))
        .concat(state.raw.pemantauan.map((r) => r.created_by_name || r.nama_kpm))
        .concat(state.raw.status.map((r) => r.created_by_name || r.nama_kpm))
    );
    fillSelect($("#filter-kader"), [{ value: "all", label: "Semua" }].concat(kaderNames.map((v) => ({ value: v, label: v }))), f.kader);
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
  function targetDimMatches(row, categoryOverride) {
    const f = state.filters;
    const kat = categoryOverride || f.kategori;
    if (kat !== "all" && catCodeFromLabel(row.kategori) !== kat) return false;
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
  function sasaranKategoriRows(code) {
    return state.raw.sasaran.filter((r) => targetDimMatches(r, code) && periodMatches(monthOf(r.created_at), false));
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
    ikhtisar: { title: "Ikhtisar", sub: "Ringkasan data sasaran & pemantauan kader." },
    sasaran: { title: "Data Sasaran", sub: "Daftar sasaran per kategori. Klik baris untuk detail & riwayat." },
    pemantauan: { title: "Pemantauan", sub: "Kelengkapan & indikator layanan tiap sasaran per kategori." },
    kader: { title: "Kader & Audit", sub: "Kontribusi kader dan riwayat perubahan data." },
    ekspor: { title: "Ekspor", sub: "Unduh laporan Excel/PDF dengan format aplikasi kader." },
    koneksi: { title: "Koneksi Data", sub: "Hubungkan ke Supabase, Google Sheets, atau REST kustom." }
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
    $("#content").innerHTML = `<div class="card welcome-empty"><div class="brand-mark big">KPM</div><h2>Hubungkan ke data desa Anda</h2><p>Pilih penyedia data di menu <strong>Koneksi Data</strong> (Supabase, Google Sheets, atau REST kustom), lalu muat data desa Anda.</p><button type="button" class="btn btn-primary" id="welcome-connect">Buka Koneksi Data</button></div>`;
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
          <div class="summary-list">${comp.map((c) => `<div class="cat-summary">
            <div class="cat-summary-top">
              <span class="badge" style="background:${c.cat.color}22;color:${c.cat.color}">${esc(c.cat.label)}</span>
              <div class="cat-progress"><div class="progress ${c.percent < 50 ? "warn" : ""}"><span style="width:${c.percent}%"></span></div><strong>${c.percent}%</strong></div>
            </div>
            <div class="cat-summary-sub"><span><strong>${fmtNum(c.total)}</strong> sasaran</span><span>·</span><span><strong>${fmtNum(c.layanan)}</strong> layanan</span><span>·</span><span><strong>${fmtNum(c.covered)}/${fmtNum(c.total)}</strong> terpantau</span></div>
          </div>`).join("")}</div>
        </div>
        <div class="card">
          <div class="card-head"><div><span class="eyebrow">KADER</span><h2>Aktivitas kader teratas</h2></div></div>
          ${kaderList.length ? `<div class="summary-list">${kaderList.slice(0, 8).map((k) => `<div class="kader-summary">
            <div class="kader-summary-top">
              <strong>${esc(k.name)}</strong>
              <span class="kader-stats"><span class="badge green">${fmtNum(k.baru)} sasaran baru</span><span class="badge blue">${fmtNum(k.pemantauan)} pemantauan</span></span>
            </div>
            <div class="kader-summary-sub">Aktivitas terakhir: ${esc(fmtDateTime(k.terakhir))}</div>
          </div>`).join("")}</div>` : '<p class="helper">Belum ada aktivitas kader pada filter ini.</p>'}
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
  function activeSasaranKategori() {
    if (state.filters.kategori !== "all") {
      state.ui.sasaranKategori = state.filters.kategori;
      return state.ui.sasaranKategori;
    }
    if (!CAT_BY_CODE[state.ui.sasaranKategori]) state.ui.sasaranKategori = "keluarga";
    return state.ui.sasaranKategori;
  }
  function renderSasaran() {
    const active = activeSasaranKategori();
    const tabs = CATS.map((cat) => {
      const count = sasaranKategoriRows(cat.code).length;
      return `<button type="button" class="subtab${cat.code === active ? " active" : ""}" data-sasaran-tab="${cat.code}"><span style="color:${cat.color}">●</span> ${esc(cat.label)} <span class="subtab-count">${fmtNum(count)}</span></button>`;
    }).join("");
    $("#content").innerHTML = `<div class="card">
      <div class="card-head"><div><span class="eyebrow">DATA SASARAN</span><h2>Daftar sasaran per kategori</h2><p>Pilih tab kategori sasaran. Klik salah satu baris untuk melihat detail lengkap dan riwayat pemantauan.</p></div></div>
      <div class="subtabs" role="tablist" aria-label="Kategori sasaran">${tabs}</div>
      <div class="search-row">
        <input type="search" id="sasaran-search" placeholder="Cari nama, NIK, No. KK, dusun..." value="${esc(state.ui.sasaranSearch)}">
        <span class="count-note" id="sasaran-count"></span>
      </div>
      <div class="table-wrap"><table>
        <thead id="sasaran-thead"></thead>
        <tbody id="sasaran-tbody"></tbody>
      </table></div>
    </div>`;
    $$("[data-sasaran-tab]").forEach((btn) => btn.addEventListener("click", () => {
      state.ui.sasaranKategori = btn.getAttribute("data-sasaran-tab");
      if (state.filters.kategori !== "all") {
        state.filters.kategori = "all";
        const sel = document.getElementById("filter-kategori");
        if (sel) sel.value = "all";
      }
      renderCurrent();
    }));
    updateSasaranTable();
    $("#sasaran-search").addEventListener("input", (e) => {
      state.ui.sasaranSearch = e.target.value;
      updateSasaranTable();
    });
  }
  function sasaranSearchFiltered(code) {
    const q = state.ui.sasaranSearch.trim().toLowerCase();
    let rows = sasaranKategoriRows(code);
    if (q) {
      rows = rows.filter((r) => [r.nama, r.nik, r.no_kk, r.dusun, r.rt, r.posyandu, r.paud, r.nama_kpm, r.created_by_name, r.updated_by_name]
        .some((v) => String(v || "").toLowerCase().includes(q)));
    }
    return rows.sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));
  }
  function updateSasaranTable() {
    const code = activeSasaranKategori();
    const cat = CAT_BY_CODE[code];
    const isFamily = code === "keluarga";
    const thead = $("#sasaran-thead");
    if (thead) {
      thead.innerHTML = isFamily
        ? '<tr><th>Nama Kepala Keluarga</th><th>Nomor KK</th><th>No. HP</th><th>Dusun / RT</th><th>Posyandu</th><th>Kader</th><th>Dibuat</th></tr>'
        : '<tr><th>Nama</th><th>NIK</th><th>No. KK</th><th>Dusun / RT</th><th>Posyandu' + (code === "anak" ? " / PAUD" : "") + '</th><th>Kader</th><th>Dibuat</th></tr>';
    }
    const rows = sasaranSearchFiltered(code);
    const shown = rows.slice(0, 100);
    $("#sasaran-count").textContent = rows.length ? `${fmtNum(rows.length)} sasaran ${cat.label}${rows.length > shown.length ? " (menampilkan 100 teratas)" : ""}` : "";
    const tbody = $("#sasaran-tbody");
    if (!shown.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Belum ada sasaran ${esc(cat.label)} yang cocok dengan filter/pencarian.</td></tr>`;
      return;
    }
    tbody.innerHTML = shown.map((r, index) => `<tr class="clickable" data-sasaran-index="${index}">
      <td><strong>${esc(r.nama || "-")}</strong></td>
      ${isFamily
        ? `<td>${esc(r.no_kk || "-")}</td><td>${esc(r.no_hp || "-")}</td>`
        : `<td>${esc(r.nik || "-")}</td><td>${esc(r.no_kk || "-")}</td>`}
      <td>${esc(r.dusun || "-")}${r.rt ? " / RT " + esc(r.rt) : ""}</td>
      <td>${esc(r.posyandu || "-")}${r.paud ? "<br><small class=\"muted\">" + esc(r.paud) + "</small>" : ""}</td>
      <td>${esc(r.created_by_name || r.nama_kpm || "-")}</td>
      <td>${esc(fmtDate(r.created_at))}</td>
    </tr>`).join("");
    $$("[data-sasaran-index]", tbody).forEach((tr) => tr.addEventListener("click", () => openSasaranDetail(shown[Number(tr.getAttribute("data-sasaran-index"))])));
  }
  function formatDateValue(value) {
    const text = String(value || "");
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (!m) return text;
    return m[3] + "/" + m[2] + "/" + m[1];
  }
  function monthText(month) {
    const parts = String(month || "").split("-");
    if (parts.length < 2) return month || "-";
    return (MONTHS_SHORT[Number(parts[1]) - 1] || parts[1]) + " " + parts[0];
  }
  async function openSasaranDetail(row) {
    const code = catCodeFromLabel(row.kategori);
    const cat = CAT_BY_CODE[code] || CATS[0];
    const keyField = code === "keluarga" ? "nik_kk" : "nik";
    openModal('<div class="modal-head"><div><span class="eyebrow">' + esc(cat.label) + '</span><h2>Memuat detail...</h2></div><button type="button" class="modal-close" data-modal-close aria-label="Tutup">✕</button></div><div class="loading"><div class="spinner"></div><span>Memuat detail sasaran...</span></div>', { wide: true, top: true, className: "detail-modal" });
    const detailCard = $("#modal-root .modal-card");
    let detail = null;
    if (state.config && state.config.provider === "supabase") {
      try {
        const res = await supabaseRequest(state.config, cat.view + "?select=*&" + cat.keyCol + "=eq." + encodeURIComponent(row.nik) + "&limit=1");
        if (res.ok) { const arr = JSON.parse(res.text || "[]"); detail = Array.isArray(arr) ? arr[0] : null; }
      } catch (e) { /* tampilkan bagian yang ada */ }
    }
    const source = detail || row;
    const pem = state.raw.pemantauan.filter((r) => catCodeFromLabel(r.kategori) === code && String(r.nik_sasaran) === String(row.nik) && String(r.deleted) !== "true")
      .sort((a, b) => String(monitoringPeriod(b)).localeCompare(String(monitoringPeriod(a))));
    const st = state.raw.status.filter((r) => catCodeFromLabel(r.kategori) === code && String(r.nik_sasaran) === String(row.nik) && String(r.deleted) !== "true")
      .sort((a, b) => String(b.bulan_pemantauan || "").localeCompare(String(a.bulan_pemantauan || "")));
    const skip = ["kategori", "nama", "nama_kk", "dusun", "rt", "posyandu", "paud", "deleted", "created_by_name", "updated_by_name", "created_at", "updated_at", "key"];
    const fieldKeys = Object.keys(source).filter((k) => skip.indexOf(k) < 0 && source[k] !== null && source[k] !== undefined && source[k] !== "");
    const metaParts = [row.dusun, row.rt ? "RT " + row.rt : "", row.posyandu, row.paud].filter(Boolean);
    const auditLine = "Dibuat oleh " + (source.created_by_name || source.nama_kpm || "-") + " · " + fmtDateTime(source.created_at) + "  |  Diubah oleh " + (source.updated_by_name || source.created_by_name || "-") + " · " + fmtDateTime(source.updated_at);
    const LIMIT = 8;
    const pemRows = pem.slice(0, LIMIT);
    const stRows = st.slice(0, LIMIT);
    function fieldValue(k, v) {
      if (/_at$/.test(k)) return fmtDateTime(v);
      if (/^tgl_|^tph$|^tpl$/.test(k)) return formatDateValue(v);
      return typeof v === "object" ? JSON.stringify(v) : String(v);
    }
    const riwayatHtml = pem.length
      ? '<table class="modal-table"><thead><tr><th>Bulan</th><th>Indikator</th><th>Jawaban</th><th>Dicatat Oleh</th><th>Diperbarui</th></tr></thead><tbody>' +
        pemRows.map((r) => '<tr><td>' + esc(monthText(r.bulan_pemantauan || monthOf(r.tgl_pemantauan))) + '</td><td>' + esc(indicatorName(code, r.indikator_id)) + '</td><td>' +
          (r.jawaban === "ya" ? '<span class="badge green">Ya</span>' : r.jawaban === "tidak" ? '<span class="badge red">Tidak</span>' : esc(r.jawaban || "-")) +
          '</td><td>' + esc(r.created_by_name || r.nama_kpm || "-") + '</td><td>' + esc(fmtDateTime(r.updated_at)) + '</td></tr>').join("") +
        '</tbody></table>' + (pem.length > LIMIT ? '<p class="detail-note">Menampilkan ' + LIMIT + ' terbaru dari ' + pem.length + ' catatan pemantauan.</p>' : "")
      : '<p class="helper">Belum ada catatan pemantauan untuk sasaran ini.</p>';
    const statusHtml = st.length
      ? '<table class="modal-table"><thead><tr><th>Bulan</th><th>Kondisi</th><th>Diperbarui</th></tr></thead><tbody>' +
        stRows.map((r) => '<tr><td>' + esc(monthText(r.bulan_pemantauan)) + '</td><td>' + esc(r.kondisi || "-") + '</td><td>' + esc(fmtDateTime(r.updated_at)) + '</td></tr>').join("") +
        '</tbody></table>' + (st.length > LIMIT ? '<p class="detail-note">Menampilkan ' + LIMIT + ' terbaru dari ' + st.length + ' status.</p>' : "")
      : '<p class="helper">Belum ada status kondisi tercatat.</p>';
    const detailHtml = '<div class="modal-head"><div><span class="eyebrow">' + esc(cat.label) + '</span><h2>' + esc(row.nama || "-") + '</h2><p class="detail-meta">' + esc(metaParts.join(" · ") || "-") + '</p></div><button type="button" class="modal-close" data-modal-close aria-label="Tutup">✕</button></div>' +
      '<div class="detail-info-grid">' + fieldKeys.map((k) => '<div class="detail-info-item"><span class="di-label">' + esc(FIELD_LABELS[k] || k.replace(/_/g, " ")) + '</span><span class="di-value">' + esc(fieldValue(k, source[k])) + '</span></div>').join("") + '</div>' +
      '<p class="detail-audit-line">' + esc(auditLine) + '</p>' +
      '<div class="detail-tabs" role="tablist"><button type="button" class="detail-tab active" data-detail-tab="riwayat">Riwayat Pemantauan <span class="subtab-count">' + pem.length + '</span></button><button type="button" class="detail-tab" data-detail-tab="status">Status Kondisi <span class="subtab-count">' + st.length + '</span></button></div>' +
      '<div class="detail-panes">' +
        '<div class="detail-pane" data-detail-pane="riwayat">' + riwayatHtml + '</div>' +
        '<div class="detail-pane" data-detail-pane="status" hidden>' + statusHtml + '</div>' +
      '</div>';
    // Perbarui isi kartu modal yang sudah terbuka (tanpa menutup/membuka ulang modal)
    // agar tidak ada kedipan animasi saat data selesai dimuat.
    if (detailCard && document.body.contains(detailCard)) {
      detailCard.classList.add("detail-modal");
      detailCard.innerHTML = detailHtml;
    } else {
      openModal(detailHtml, { wide: true, top: true, className: "detail-modal" });
    }
    const root = $("#modal-root");
    $$("[data-modal-close]", root).forEach((btn) => btn.addEventListener("click", closeModal));
    $$("[data-detail-tab]", root).forEach((tabBtn) => tabBtn.addEventListener("click", () => {
      const name = tabBtn.getAttribute("data-detail-tab");
      $$("[data-detail-tab]", root).forEach((b) => b.classList.toggle("active", b === tabBtn));
      $$("[data-detail-pane]", root).forEach((pane) => { pane.hidden = pane.getAttribute("data-detail-pane") !== name; });
    }));
  }

  /* ------------------------------------------------------------ pemantauan */
  function activePemantauanKategori() {
    if (state.filters.kategori !== "all") {
      state.ui.pemantauanKategori = state.filters.kategori;
      return state.ui.pemantauanKategori;
    }
    if (!CAT_BY_CODE[state.ui.pemantauanKategori]) state.ui.pemantauanKategori = "keluarga";
    return state.ui.pemantauanKategori;
  }
  function targetCondition(code, nik) {
    const rows = state.raw.status.filter((r) => String(r.deleted) !== "true" && catCodeFromLabel(r.kategori) === code && String(r.nik_sasaran) === String(nik));
    if (!rows.length) return "";
    rows.sort((a, b) => String(b.bulan_pemantauan || "").localeCompare(String(a.bulan_pemantauan || "")));
    return String(rows[0].kondisi || "");
  }
  function expectedIndicators(code, condition) {
    let items = [];
    if (window.EHDWIndicators && typeof window.EHDWIndicators.groups === "function") {
      const grouped = window.EHDWIndicators.groups(code) || { items: [], conditional: {}, faseNifas: [] };
      items = safeArr(grouped.items).slice();
      const cond = String(condition || "").toLowerCase();
      Object.keys(grouped.conditional || {}).forEach((key) => {
        const k = key.toLowerCase();
        const applicable = !!cond && (cond.includes(k) || ((k === "kekresti" || k === "resti") && /kek|resti/.test(cond)));
        if (applicable) items = items.concat(safeArr(grouped.conditional[key]));
      });
      if (/nifas/.test(cond)) items = items.concat(safeArr(grouped.faseNifas));
    }
    const seen = {};
    return items.filter((item) => {
      if (!item || !item.id || seen[item.id]) return false;
      seen[item.id] = true;
      return true;
    }).map((item) => ({ id: item.id, name: item.name || indicatorName(code, item.id), schedule: item.schedule || "" }));
  }
  function answersForTarget(code, nik, pemRows) {
    const map = {};
    pemRows.forEach((r) => {
      if (catCodeFromLabel(r.kategori) !== code || String(r.nik_sasaran) !== String(nik)) return;
      if (!hasValidAnswer(r)) return;
      const id = String(r.indikator_id || "");
      if (!id) return;
      const prev = map[id];
      if (!prev || String(r.updated_at || "") > String(prev.updated_at || "")) map[id] = r;
    });
    return map;
  }
  function targetIndicatorData(code, target, pemRows) {
    const condition = targetCondition(code, target.nik);
    const answers = answersForTarget(code, target.nik, pemRows);
    let items = expectedIndicators(code, condition);
    // Bila konfigurasi indikator tidak memuat id yang sudah dijawab, tetap tampilkan jawabannya.
    Object.keys(answers).forEach((id) => {
      if (!items.some((it) => it.id === id)) items.push({ id, name: indicatorName(code, id), schedule: "" });
    });
    const rows = items.map((item) => {
      const answer = answers[item.id];
      return { id: item.id, name: item.name, schedule: item.schedule, answer: answer ? answer.jawaban : "" };
    });
    const filled = rows.filter((r) => r.answer === "ya" || r.answer === "tidak").length;
    return { condition, rows, filled, total: rows.length };
  }
  function renderPemantauan() {
    const active = activePemantauanKategori();
    const comp = completeness(filteredSasaran(), filteredPemantauan(), filteredStatus());
    const tabs = CATS.map((cat) => {
      const rows = sasaranKategoriRows(cat.code).length;
      return `<button type="button" class="subtab${cat.code === active ? " active" : ""}" data-pemantauan-tab="${cat.code}"><span style="color:${cat.color}">●</span> ${esc(cat.label)} <span class="subtab-count">${fmtNum(rows)}</span></button>`;
    }).join("");
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">PEMANTAUAN</span><h2>Pilih kategori sasaran</h2><p>Setiap kategori menampilkan indikator layanan yang sudah terisi dan belum untuk tiap sasaran pada periode filter.</p></div></div>
        <div class="subtabs" role="tablist" aria-label="Kategori pemantauan">${tabs}</div>
        <div class="table-wrap"><table>
          <thead><tr><th>Kategori</th><th class="num">Total sasaran</th><th class="num">Terpantau</th><th class="num">Belum</th><th class="num">Layanan terisi</th><th>Kelengkapan</th></tr></thead>
          <tbody>${comp.map((c) => `<tr>
            <td><span class="badge" style="background:${c.cat.color}22;color:${c.cat.color}">${esc(c.cat.label)}</span></td>
            <td class="num">${fmtNum(c.total)}</td><td class="num">${fmtNum(c.covered)}</td><td class="num">${fmtNum(c.missing)}</td><td class="num">${fmtNum(c.layanan)}</td>
            <td><div style="display:flex;align-items:center;gap:8px"><div class="progress ${c.percent < 50 ? "warn" : ""}"><span style="width:${c.percent}%"></span></div><strong>${c.percent}%</strong></div></td>
          </tr>`).join("")}</tbody>
        </table></div>
      </div>
      <div id="pemantauan-detail"></div>`;
    $$("[data-pemantauan-tab]").forEach((btn) => btn.addEventListener("click", () => {
      state.ui.pemantauanKategori = btn.getAttribute("data-pemantauan-tab");
      state.ui.pemantauanExpanded = "";
      if (state.filters.kategori !== "all") {
        state.filters.kategori = "all";
        const sel = document.getElementById("filter-kategori");
        if (sel) sel.value = "all";
      }
      renderCurrent();
    }));
    renderPemantauanDetail(active);
  }
  function renderPemantauanDetail(code) {
    const host = document.getElementById("pemantauan-detail");
    if (!host) return;
    const cat = CAT_BY_CODE[code];
    const targets = sasaranKategoriRows(code).slice().sort((a, b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id"));
    const pem = filteredPemantauan().filter((r) => catCodeFromLabel(r.kategori) === code);
    const q = state.ui.pemantauanSearch.trim().toLowerCase();
    const shownTargets = q ? targets.filter((t) => [t.nama, t.nik, t.no_kk, t.dusun, t.rt, t.created_by_name].some((v) => String(v || "").toLowerCase().includes(q))) : targets;

    // Rekap per indikator untuk kategori aktif: berapa sasaran Ya / Tidak / belum diisi.
    const indicatorMap = new Map();
    const targetData = new Map();
    targets.forEach((t) => {
      const data = targetIndicatorData(code, t, pem);
      targetData.set(String(t.nik), data);
      data.rows.forEach((row) => {
        if (!indicatorMap.has(row.id)) indicatorMap.set(row.id, { id: row.id, name: row.name, ya: 0, tidak: 0, belum: 0, sasaran: 0 });
        const g = indicatorMap.get(row.id);
        g.sasaran += 1;
        if (row.answer === "ya") g.ya += 1;
        else if (row.answer === "tidak") g.tidak += 1;
        else g.belum += 1;
      });
    });
    const indicatorRows = Array.from(indicatorMap.values()).sort((a, b) => a.name.localeCompare(b.name, "id"));

    const totalInd = Array.from(targetData.values()).reduce((acc, d) => ({ filled: acc.filled + d.filled, total: acc.total + d.total }), { filled: 0, total: 0 });
    host.innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">${esc(cat.label.toUpperCase())}</span><h2>Indikator layanan tiap sasaran (${fmtNum(targets.length)} sasaran)</h2><p>Klik <strong>Lihat indikator</strong> pada baris sasaran untuk melihat indikator yang sudah terisi (Ya/Tidak) dan yang belum diisi pada periode filter. Total indikator terisi: ${fmtNum(totalInd.filled)}/${fmtNum(totalInd.total)}.</p></div></div>
        <div class="search-row">
          <input type="search" id="pemantauan-search" placeholder="Cari nama, NIK, No. KK, dusun..." value="${esc(state.ui.pemantauanSearch)}">
          <span class="count-note">${fmtNum(shownTargets.length)} sasaran ${esc(cat.label)}</span>
        </div>
        <div class="table-wrap"><table class="monitor-table">
          <colgroup><col style="width:22%"><col style="width:18%"><col style="width:18%"><col style="width:12%"><col style="width:16%"><col style="width:14%"></colgroup>
          <thead><tr><th>Nama</th><th>NIK / No. KK</th><th>Dusun / RT</th><th>Kondisi</th><th class="num">Indikator terisi</th><th>Aksi</th></tr></thead>
          <tbody>${shownTargets.length ? shownTargets.slice(0, 100).map((t) => {
            const data = targetData.get(String(t.nik));
            const key = code + "|" + String(t.nik);
            const expanded = state.ui.pemantauanExpanded === key;
            const pct = data.total ? Math.round((data.filled / data.total) * 100) : 0;
            const main = `<tr class="clickable" data-pem-toggle="${esc(key)}" aria-expanded="${expanded ? "true" : "false"}">
              <td><strong>${esc(t.nama || "-")}</strong></td>
              <td>${esc(t.nik || "-")}<br><small class="muted">${esc(code === "keluarga" ? "" : "KK " + (t.no_kk || "-"))}</small></td>
              <td>${esc(t.dusun || "-")}${t.rt ? " / RT " + esc(t.rt) : ""}</td>
              <td>${data.condition ? esc(data.condition) : '<span class="muted">Belum dinilai</span>'}</td>
              <td class="num"><div style="display:flex;align-items:center;justify-content:flex-end;gap:8px"><div class="progress ${pct < 50 ? "warn" : ""}" style="min-width:70px"><span style="width:${pct}%"></span></div><strong>${data.filled}/${data.total}</strong></div></td>
              <td><button type="button" class="btn btn-sm btn-secondary" data-pem-toggle="${esc(key)}">${expanded ? "Tutup" : "Lihat indikator"}</button></td>
            </tr>`;
            const detail = `<tr class="indikator-detail-row" data-pem-detail="${esc(key)}"${expanded ? "" : " hidden"}><td colspan="6"><div class="indikator-panel">
              ${data.rows.length ? `<div class="indikator-chips">${data.rows.map((r) => `<span class="ind-chip ${r.answer === "ya" ? "ya" : r.answer === "tidak" ? "tidak" : "belum"}">${r.answer === "ya" ? "✓ Ya" : r.answer === "tidak" ? "✕ Tidak" : "○ Belum diisi"} · ${esc(r.name)}</span>`).join("")}</div>` : '<p class="helper">Tidak ada indikator terkonfigurasi untuk sasaran ini.</p>'}
              <p class="helper" style="margin:8px 0 0">Terisi ${data.filled} dari ${data.total} indikator pada periode filter (${esc(filterSummaryText())}).</p>
            </div></td></tr>`;
            return main + detail;
          }).join("") : '<tr><td colspan="6" class="empty-cell">Belum ada sasaran pada kategori ini untuk filter/pencarian.</td></tr>'}</tbody>
        </table></div>
      </div>
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">REKAP INDIKATOR</span><h2>Indikator terisi &amp; belum — ${esc(cat.label)}</h2><p>Jumlah sasaran yang sudah dijawab Ya, Tidak, atau belum diisi untuk tiap indikator layanan pada periode filter.</p></div></div>
        ${indicatorRows.length ? `<div class="table-wrap"><table><thead><tr><th>Indikator</th><th class="num">Ya</th><th class="num">Tidak</th><th class="num">Belum diisi</th><th class="num">Sasaran</th><th>Terisi</th></tr></thead><tbody>${indicatorRows.map((g) => {
          const filled = g.ya + g.tidak; const pct = g.sasaran ? Math.round((filled / g.sasaran) * 100) : 0;
          return `<tr><td>${esc(g.name)}</td><td class="num">${fmtNum(g.ya)}</td><td class="num">${fmtNum(g.tidak)}</td><td class="num">${fmtNum(g.belum)}</td><td class="num">${fmtNum(g.sasaran)}</td><td><div style="display:flex;align-items:center;gap:8px"><div class="progress ${pct < 50 ? "warn" : ""}"><span style="width:${pct}%"></span></div><strong>${pct}%</strong></div></td></tr>`;
        }).join("")}</tbody></table></div>` : '<p class="helper">Belum ada indikator untuk kategori ini.</p>'}
      </div>`;
    const search = $("#pemantauan-search");
    if (search) search.addEventListener("input", (e) => {
      state.ui.pemantauanSearch = e.target.value;
      renderPemantauanDetail(code);
      const again = $("#pemantauan-search");
      if (again) { again.focus(); const v = again.value; again.value = ""; again.value = v; }
    });
    $$("[data-pem-toggle]", host).forEach((el) => el.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePemDetail(el.getAttribute("data-pem-toggle"));
    }));
  }
  // Buka/tutup panel indikator langsung di DOM (tanpa render ulang) agar halaman tidak bergeser.
  function togglePemDetail(key) {
    const host = document.getElementById("pemantauan-detail");
    if (!host) return;
    const nextOpen = state.ui.pemantauanExpanded !== key;
    state.ui.pemantauanExpanded = nextOpen ? key : "";
    const detailRow = Array.from(host.querySelectorAll(".indikator-detail-row")).find((row) => row.getAttribute("data-pem-detail") === key);
    if (detailRow) detailRow.hidden = !nextOpen;
    host.querySelectorAll("[data-pem-toggle]").forEach((el) => {
      if (el.getAttribute("data-pem-toggle") !== key) return;
      if (el.tagName === "TR") el.setAttribute("aria-expanded", nextOpen ? "true" : "false");
      else el.textContent = nextOpen ? "Tutup" : "Lihat indikator";
    });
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
    const ACT_LABELS = { insert: "Tambah (insert)", update: "Ubah (update)", delete: "Hapus (delete)", push: "Sinkron push", pull: "Tarik pull", ping: "Cek koneksi (ping)" };
    const actions = distinct(state.raw.audit.map((r) => r.action));
    if (state.ui.auditAction !== "all" && !actions.includes(state.ui.auditAction)) state.ui.auditAction = "all";
    const actionOptions = [{ value: "all", label: "Semua aksi" }].concat(actions.map((a) => ({ value: a, label: ACT_LABELS[a] || a })));
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">KADER</span><h2>Kontribusi kader</h2><p>Dihitung dari jejak pembuat/pengubah data pada periode filter. "Diubah" = perubahan oleh kader selain pembuat awal.</p></div></div>
        ${stats.length ? `<div class="table-wrap"><table><thead><tr><th>Kader</th><th class="num">Sasaran baru</th><th class="num">Sasaran diubah</th><th class="num">Pemantauan</th><th class="num">Status</th><th>Aktivitas terakhir</th></tr></thead><tbody>${stats.map((k) => `<tr><td><strong>${esc(k.name)}</strong></td><td class="num">${fmtNum(k.baru)}</td><td class="num">${fmtNum(k.diubah)}</td><td class="num">${fmtNum(k.pemantauan)}</td><td class="num">${fmtNum(k.status)}</td><td>${esc(fmtDateTime(k.terakhir))}</td></tr>`).join("")}</tbody></table></div>` : '<p class="helper">Belum ada aktivitas kader pada filter ini.</p>'}
      </div>
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">AUDIT LOG</span><h2>Riwayat perubahan data</h2><p>Menampilkan hingga 200 aktivitas terbaru sesuai filter.</p></div></div>
        <div class="search-row">
          <input type="search" id="audit-search" placeholder="Cari kunci data atau nama kader..." value="${esc(state.ui.auditSearch)}">
          <select id="audit-store">${storeOptions.map((o) => `<option value="${esc(o.value)}"${o.value === state.ui.auditStore ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
          <select id="audit-action">${actionOptions.map((o) => `<option value="${esc(o.value)}"${o.value === state.ui.auditAction ? " selected" : ""}>${esc(o.label)}</option>`).join("")}</select>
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
    const rows = filteredAudit().slice(0, 200);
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
  const EXPORT_CATEGORIES = {
    keluarga: { title: "Keluarga Sasaran", store: "keluarga", key: "nik_kk", name: "nama_kk", form: "keluarga", color: "#3fa65a" },
    anak: { title: "Anak 0-59 Bulan", store: "anak", key: "nik", name: "nama", form: "anak", color: "#4d8ee8" },
    remaja: { title: "Remaja Putri", store: "remaja", key: "nik", name: "nama", form: "remaja", color: "#e3a21a" },
    catin: { title: "Calon Pengantin", store: "catin", key: "nik", name: "nama", form: "catin", color: "#9b6ee8" },
    ibu: { title: "Ibu Hamil & Nifas", store: "ibu", key: "nik", name: "nama", form: "ibu", color: "#e2685a" }
  };
  const EXPORT_CATEGORY_VIEWS = { keluarga: "v_keluarga", anak: "v_anak", remaja: "v_remaja", catin: "v_catin", ibu: "v_ibu" };
  let exportApiCache = null;

  function exportConditionValues(value) {
    if (Array.isArray(value)) return value.filter(Boolean);
    return String(value || "").split(/ \+ | \| /).filter(Boolean);
  }
  function exportConditionForMonth(kind, target, month, statusRows) {
    const key = kind === "keluarga" ? (target.nik_kk || target.nik) : target.nik;
    const rows = safeArr(statusRows).filter((r) => String(r.deleted) !== "true" && catCodeFromLabel(r.kategori) === kind &&
      String(r.nik_sasaran) === String(key) && String(r.bulan_pemantauan || "") <= String(month || "9999-99"));
    rows.sort((a, b) => String(a.bulan_pemantauan || "").localeCompare(String(b.bulan_pemantauan || "")));
    if (rows.length) return String(rows[rows.length - 1].kondisi || "");
    if (kind === "catin") return "Normal";
    return target.kondisi ? String(target.kondisi) : "Belum dinilai";
  }
  function exportQuarterMonths(month) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
    if (!match) return [];
    const start = (Math.ceil(Number(match[2]) / 3) - 1) * 3 + 1;
    return [0, 1, 2].map((i) => match[1] + "-" + String(start + i).padStart(2, "0"));
  }
  function exportPeriodMonths(month) {
    const match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
    if (!match) return [];
    const start = Number(match[2]) <= 6 ? 1 : 7;
    return [0, 1, 2, 3, 4, 5].map((i) => match[1] + "-" + String(start + i).padStart(2, "0"));
  }
  // Memakai mesin ekspor yang sama dengan aplikasi kader (export-data.js + pdf.js + xlsx.js)
  // agar bentuk berkas Excel/PDF dashboard serupa dengan hasil ekspor kader.
  function exportApi() {
    if (exportApiCache) return exportApiCache;
    if (!window.EHDWExportData || typeof window.EHDWExportData.create !== "function") {
      throw new Error("Modul data laporan tidak ditemukan (vendor/export-data.js).");
    }
    exportApiCache = window.EHDWExportData.create({
      categories: EXPORT_CATEGORIES,
      monthsShort: MONTHS_SHORT,
      targetKey: (kind, row) => (kind === "keluarga" ? (row.nik_kk || row.nik) : row.nik),
      monthLabel: (month) => { const parts = String(month || "").split("-"); return (MONTHS_SHORT[Number(parts[1]) - 1] || "") + " " + parts[0]; },
      monitoringMonth: (row) => row.bulan_pemantauan || String(row.tgl_pemantauan || "").slice(0, 7),
      conditionForMonth: exportConditionForMonth,
      conditionValues: exportConditionValues,
      conditionFallback: (kind) => (kind === "ibu" || kind === "catin" ? "Normal" : "Belum dinilai"),
      allIndicatorItems: (kind) => (window.EHDWIndicators && typeof window.EHDWIndicators.allItems === "function" ? window.EHDWIndicators.allItems(kind) : []),
      ibuMonitoringExpired: () => false,
      targetFinished: () => false,
      quarterMonths: exportQuarterMonths,
      periodMonths: exportPeriodMonths
    });
    return exportApiCache;
  }
  async function loadExportSource() {
    const selected = filteredSasaran();
    const selectedKeys = new Set(selected.map((r) => catCodeFromLabel(r.kategori) + "|" + String(r.nik)));
    const data = { keluarga: [], anak: [], remaja: [], catin: [], ibu: [] };
    if (state.config.provider === "supabase") {
      // Ambil isian lengkap tiap kategori dari view Supabase agar kolom laporan sama dengan aplikasi kader.
      const results = await Promise.all(CATS.map((cat) => fetchAll(state.config, EXPORT_CATEGORY_VIEWS[cat.code], "updated_at.desc")));
      CATS.forEach((cat, idx) => {
        const keyField = cat.code === "keluarga" ? "nik_kk" : "nik";
        data[cat.code] = safeArr(results[idx]).filter((row) => String(row.deleted) !== "true" && selectedKeys.has(cat.code + "|" + String(row[keyField]))).map((row) => {
          const rec = Object.assign({}, row);
          rec[keyField] = row[keyField];
          return rec;
        });
      });
    } else {
      // Google Sheets / REST: gunakan kolom yang tersedia dari data dashboard.
      selected.forEach((r) => {
        const code = catCodeFromLabel(r.kategori);
        if (!data[code]) return;
        const common = { dusun: r.dusun || "", rt: r.rt || "", posyandu: r.posyandu || "", nama_kpm: r.nama_kpm || "",
          created_at: r.created_at || "", updated_at: r.updated_at || "", created_by_name: r.created_by_name || "", updated_by_name: r.updated_by_name || "" };
        if (code === "keluarga") data.keluarga.push(Object.assign({ nik_kk: r.nik, nama_kk: r.nama }, common));
        else data[code].push(Object.assign({ nik: r.nik, no_kk: r.no_kk || "", nama: r.nama, paud: code === "anak" ? (r.paud || "") : "" }, common));
      });
    }
    return { data, monitoring: filteredPemantauan().map((r) => Object.assign({}, r)), statusRows: filteredStatus().map((r) => Object.assign({}, r)) };
  }
  function exportPeriodParams() {
    const f = state.filters;
    const selectedMonths = f.tahun !== "all" && f.bulan !== "all" ? [f.tahun + "-" + f.bulan] : [];
    return { selectedMonths, allMonths: selectedMonths.length === 0, kinds: f.kategori !== "all" ? [f.kategori] : null };
  }
  function exportFileName(type, selectedMonths, allMonths, ext) {
    const api = exportApi();
    const reportName = type === "monitoring" ? "Hasil Pemantauan" : "Data Sasaran";
    const f = state.filters;
    const scopeName = f.kategori !== "all" && EXPORT_CATEGORIES[f.kategori] ? "_" + api.fileNamePart(EXPORT_CATEGORIES[f.kategori].title) : "";
    return "ADMIN DESA_" + reportName + scopeName + "_(" + api.monthFileLabel(selectedMonths, allMonths) + ")." + ext;
  }
  function renderEkspor() {
    const type = state.ui.exportType || "targets";
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">EKSPOR DATA</span><h2>Cetak Laporan</h2><p>Format Excel/PDF sama seperti ekspor aplikasi kader (lembar per kategori, kop laporan &amp; tanda tangan).</p></div></div>
        <div class="form-grid" style="max-width:none">
          <div class="field" style="max-width:420px">
            <label for="export-type">Jenis Laporan</label>
            <select id="export-type">
              <option value="targets"${type === "targets" ? " selected" : ""}>Data Sasaran</option>
              <option value="monitoring"${type === "monitoring" ? " selected" : ""}>Hasil Pemantauan</option>
            </select>
          </div>
        </div>
        <p class="helper" style="margin-top:8px">Filter aktif: <strong>${esc(filterSummaryText())}</strong>. Kategori &amp; periode mengikuti filter di atas.</p>
        <div class="form-actions" style="margin-top:14px">
          <button type="button" class="btn btn-primary" id="export-xlsx-btn">Buat Excel (.xlsx)</button>
          <button type="button" class="btn btn-secondary" id="export-pdf-btn">Buat PDF (.pdf)</button>
        </div>
        <p class="helper" id="export-status" style="margin-top:12px"></p>
      </div>`;
    const typeSel = $("#export-type");
    if (typeSel) typeSel.addEventListener("change", () => { state.ui.exportType = typeSel.value; });
    $("#export-xlsx-btn").addEventListener("click", exportExcel);
    $("#export-pdf-btn").addEventListener("click", exportPdf);
    const status = $("#export-status");
    if (status) status.textContent = "Pilih jenis laporan lalu klik Buat Excel / Buat PDF. Berkas disimpan melalui dialog Simpan Windows.";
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
  function exportType() {
    const sel = $("#export-type");
    return sel && sel.value === "monitoring" ? "monitoring" : "targets";
  }
  async function exportExcel() {
    const status = $("#export-status");
    try {
      status.textContent = "Membuat berkas Excel...";
      if (!window.EHDWXLSX || typeof window.EHDWXLSX.build !== "function") throw new Error("Modul Excel tidak tersedia.");
      const api = exportApi();
      const type = exportType();
      const source = await loadExportSource();
      const p = exportPeriodParams();
      const sheets = api.excelSheets(type, source.data, source.monitoring, source.statusRows, p.selectedMonths, p.allMonths, p.kinds);
      const bytes = window.EHDWXLSX.build(sheets, { statusColors: api.excelStatusColors() });
      const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const name = exportFileName(type, p.selectedMonths, p.allMonths, "xlsx");
      const res = await saveBlob(name, blob);
      if (res.saved) { status.textContent = "Excel tersimpan: " + res.path; toast("Excel berhasil disimpan"); } else { status.textContent = "Penyimpanan dibatalkan."; }
    } catch (error) {
      status.textContent = "Gagal: " + (error.message || error);
      toast("Gagal membuat Excel: " + (error.message || error), "error");
    }
  }
  async function exportPdf() {
    const status = $("#export-status");
    try {
      status.textContent = "Membuat berkas PDF...";
      if (!window.EHDWPDF || typeof window.EHDWPDF.build !== "function") throw new Error("Modul PDF tidak tersedia (vendor/pdf.js).");
      const api = exportApi();
      const type = exportType();
      const source = await loadExportSource();
      const p = exportPeriodParams();
      const sheets = api.pdfSheets(type, source.data, source.monitoring, source.statusRows, p.selectedMonths, p.allMonths, p.kinds);
      const blob = window.EHDWPDF.build({
        type,
        sheets,
        period: api.monthFileLabel(p.selectedMonths, p.allMonths),
        profile: { nama_kpm: "ADMIN DESA", kampung: "" },
        defaults: { kampung: "" },
        monthsShort: MONTHS_SHORT,
        monthsLong: MONTHS,
        statusColors: api.excelStatusColors(),
        exportCell: api.exportCell
      });
      const name = exportFileName(type, p.selectedMonths, p.allMonths, "pdf");
      const res = await saveBlob(name, blob);
      if (res.saved) { status.textContent = "PDF tersimpan: " + res.path; toast("PDF berhasil disimpan"); } else { status.textContent = "Penyimpanan dibatalkan."; }
    } catch (error) {
      status.textContent = "Gagal: " + (error.message || error);
      toast("Gagal membuat PDF: " + (error.message || error), "error");
    }
  }

  /* --------------------------------------------------------------- koneksi */
  function openDashboardSchemaModal() {
    const sql = window.EHDWDashboardSchema || "";
    openModal(`<div class="modal-head"><div><span class="eyebrow">SUPABASE</span><h2>SQL Dashboard (schema.sql)</h2></div><button type="button" class="modal-close" data-modal-close aria-label="Tutup">✕</button></div>
      <p class="muted" style="margin:0 0 10px">Salin seluruh SQL di bawah (tombol <strong>Salin SQL</strong>), tempel ke <strong>SQL Editor → New query</strong> di project Supabase Anda, lalu klik <strong>Run</strong>. SQL ini membuat tabel, fungsi sinkron, view dashboard <code>v_sasaran_pantau</code> &amp; <code>v_audit_log</code>, dan aman dijalankan ulang tanpa menghapus data.${sql ? "" : " Skema tidak ditemukan — jalankan <code>node tools/build-dashboard-schema.mjs</code> dari kode sumber."}</p>
      <textarea id="dashboard-schema-text" class="sql-box" readonly spellcheck="false" aria-label="SQL Dashboard"></textarea>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" data-modal-close>Tutup</button>
        <button type="button" class="btn btn-primary" id="copy-dashboard-schema">Salin SQL</button>
      </div>`, { wide: true });
    const textarea = $("#dashboard-schema-text");
    textarea.value = sql;
    $("#copy-dashboard-schema").addEventListener("click", () => {
      function done() { toast("SQL Dashboard berhasil disalin"); }
      function fallback() {
        textarea.focus(); textarea.select();
        try { document.execCommand("copy"); done(); } catch (e) { toast("Gagal menyalin. Pilih teks lalu Ctrl+C.", "error"); }
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sql).then(done).catch(fallback);
      } else fallback();
    });
  }

  function renderKoneksi() {
    const cfg = state.config || getConfig() || { provider: "supabase" };
    const isDesktop = !!(window.desktopBridge && window.desktopBridge.isDesktop);
    const provider = cfg.provider || "supabase";
    const hidden = (p) => (provider === p ? "" : " hidden");
    $("#content").innerHTML = `
      <div class="card">
        <div class="card-head"><div><span class="eyebrow">INTEGRASI MANUAL</span><h2>Koneksi Data</h2><p>Setiap admin desa memasukkan data koneksi miliknya sendiri. Pengaturan disimpan di komputer ini saja dan tidak dikirim ke mana pun selain penyedia yang dipilih.</p></div></div>
        <form id="conn-form" class="form-grid" novalidate>
          <div class="field">
            <label for="conn-provider">Penyedia Data</label>
            <select id="conn-provider">
              <option value="supabase"${provider === "supabase" ? " selected" : ""}>Supabase (disarankan)</option>
              <option value="gas"${provider === "gas" ? " selected" : ""}>Google Sheets (Apps Script)</option>
              <option value="rest"${provider === "rest" ? " selected" : ""}>REST Kustom (eksperimental)</option>
            </select>
            <p class="helper">Supabase memakai view SQL; Google Sheets memakai skrip Apps Script terbaru (aksi <code>dashboard</code>); REST kustom membutuhkan endpoint <code>/dashboard/data</code>.</p>
          </div>

          <div data-conn-provider="supabase"${hidden("supabase")}>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-supabase-url">URL Project Supabase</label>
              <input id="conn-supabase-url" type="url" inputmode="url" placeholder="https://xxxxx.supabase.co" value="${esc(cfg.supabase_url || "")}" autocomplete="off">
              <p class="helper">Salin dari Supabase: <em>Project Settings → API → Project URL</em>.</p>
            </div>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-supabase-key">Anon / Publishable Key</label>
              <input id="conn-supabase-key" type="password" placeholder="eyJhbGciOi... atau sb_publishable_..." value="${esc(cfg.supabase_anon_key || "")}" autocomplete="off">
              <p class="helper">Gunakan <strong>anon public key</strong> atau <strong>publishable key</strong> saja. Jangan pernah memakai <em>service_role key</em>.</p>
            </div>
            <div class="field" style="margin-bottom:6px">
              <button type="button" class="btn btn-secondary" id="open-dashboard-schema">Lihat SQL Dashboard (schema.sql)</button>
              <p class="helper">Tidak perlu mencari file: ketuk tombol di atas, tekan <strong>Salin SQL</strong>, tempel ke <strong>SQL Editor → New query</strong> di project Supabase Anda, lalu klik <strong>Run</strong>. SQL ini aman dijalankan ulang dan membuat view <code>v_sasaran_pantau</code> &amp; <code>v_audit_log</code>. Berkas aslinya ada di <code>supabase/schema.sql</code> pada folder aplikasi.</p>
            </div>
          </div>

          <div data-conn-provider="gas"${hidden("gas")}>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-url">URL Web App Apps Script</label>
              <input id="conn-url" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/.../exec" value="${esc(cfg.url || "")}" autocomplete="off">
            </div>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-token">Kode Desa / Token Keamanan</label>
              <input id="conn-token" type="text" maxlength="80" placeholder="Contoh: DESA-SINARGADING-2026" value="${esc(cfg.token || "")}" autocomplete="off">
            </div>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-pin">PIN Kader (opsional)</label>
              <input id="conn-pin" type="password" maxlength="32" placeholder="Kosongkan jika tidak memakai PIN" value="${esc(cfg.pin || "")}" autocomplete="off">
              <p class="helper">Gunakan URL Web App, Kode Desa, dan PIN yang sama dengan yang dipakai kader. Penting: tempel ulang skrip terbaru (docs/google-apps-script/Code.gs) di Apps Script lalu Deploy ulang agar aksi <code>dashboard</code> tersedia.</p>
            </div>
          </div>

          <div data-conn-provider="rest"${hidden("rest")}>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-rest-url">URL Dasar Server</label>
              <input id="conn-rest-url" type="url" inputmode="url" placeholder="https://server-anda.example" value="${esc(cfg.rest_url || "")}" autocomplete="off">
            </div>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-rest-mode">Mode Autentikasi</label>
              <select id="conn-rest-mode">
                <option value="bearer"${cfg.rest_auth_mode !== "apikey" && cfg.rest_auth_mode !== "none" ? " selected" : ""}>Authorization: Bearer token</option>
                <option value="apikey"${cfg.rest_auth_mode === "apikey" ? " selected" : ""}>Header apikey</option>
                <option value="none"${cfg.rest_auth_mode === "none" ? " selected" : ""}>Tanpa token</option>
              </select>
            </div>
            <div class="field" style="margin-bottom:14px">
              <label for="conn-rest-token">Token REST</label>
              <input id="conn-rest-token" type="password" placeholder="Token akses server" value="${esc(cfg.rest_token || "")}" autocomplete="off">
              <p class="helper">Server harus menyediakan <code>POST /sync/ping</code> dan <code>POST /dashboard/data</code> (lihat <code>docs/sinkronisasi-cloud.md</code>).</p>
            </div>
          </div>

          <div class="form-actions">
            <button type="button" class="btn btn-secondary" id="conn-test-btn">Uji Koneksi</button>
            <button type="submit" class="btn btn-primary">Simpan &amp; Muat Data</button>
            <button type="button" class="btn btn-danger" id="conn-clear-btn"${state.config ? "" : " disabled"}>Putuskan Koneksi</button>
          </div>
          <div id="conn-status" class="conn-status">${state.config ? "Tersimpan di komputer ini (" + esc(PROVIDER_LABELS[provider] || provider) + "). Klik Uji Koneksi atau Muat Ulang untuk memeriksa." : "Belum terhubung. Pilih penyedia, isi datanya, lalu klik Uji Koneksi."}</div>
        </form>
        <p class="helper" style="margin-top:14px">Supabase: pertama kali memakai project baru, buka <strong>SQL Editor</strong> dan jalankan seluruh isi <code>supabase/schema.sql</code> (termasuk view <code>v_sasaran_pantau</code> dan <code>v_audit_log</code>). Google Sheets: tempel skrip terbaru dari <code>docs/google-apps-script/Code.gs</code> lalu Deploy sebagai Web App. ${isDesktop ? "Anda menjalankan aplikasi desktop." : "Mode peramban (pengembangan)."}</p>
      </div>`;
    const form = $("#conn-form");
    const providerSel = $("#conn-provider");
    const status = $("#conn-status");
    function toggleProvider() {
      const p = providerSel.value;
      $$("[data-conn-provider]").forEach((block) => { block.hidden = block.getAttribute("data-conn-provider") !== p; });
    }
    function readForm() {
      const p = providerSel.value;
      const cfg = {
        provider: p,
        supabase_url: normalizeBase($("#conn-supabase-url").value),
        supabase_anon_key: $("#conn-supabase-key").value.trim(),
        url: $("#conn-url").value.trim(),
        token: $("#conn-token").value.trim(),
        pin: $("#conn-pin").value.trim(),
        rest_url: normalizeBase($("#conn-rest-url").value),
        rest_auth_mode: $("#conn-rest-mode").value,
        rest_token: $("#conn-rest-token").value.trim()
      };
      if (p === "supabase") cfg.url = "";
      return cfg;
    }
    function validate(cfg) {
      if (cfg.provider === "supabase") {
        if (!cfg.supabase_url) return "URL project Supabase wajib diisi.";
        if (!validUrl(cfg.supabase_url)) return "URL harus diawali https:// (contoh: https://xxxxx.supabase.co).";
        if (!cfg.supabase_anon_key) return "Anon/publishable key wajib diisi.";
        return "";
      }
      if (cfg.provider === "gas") {
        if (!cfg.url) return "URL Web App Apps Script wajib diisi.";
        if (!validUrl(cfg.url)) return "URL harus diawali https://.";
        if (!cfg.token) return "Kode Desa / Token keamanan wajib diisi.";
        return "";
      }
      if (!cfg.rest_url) return "URL dasar server REST wajib diisi.";
      if (!validUrl(cfg.rest_url)) return "URL harus diawali https://.";
      if (cfg.rest_auth_mode !== "none" && !cfg.rest_token) return "Isi token REST atau pilih mode Tanpa token.";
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
        updateConnBadge("on", PROVIDER_LABELS[cfg.provider] || "Terhubung");
        setTab("ikhtisar");
        await loadAll();
      } catch (error) {
        status.className = "conn-status err"; status.textContent = error.message || String(error);
      }
    });
    providerSel.addEventListener("change", toggleProvider);
    toggleProvider();
    const schemaBtn = $("#open-dashboard-schema");
    if (schemaBtn) schemaBtn.addEventListener("click", openDashboardSchemaModal);
    $("#conn-clear-btn").addEventListener("click", () => {
      openModal(`<div class="modal-head"><div><span class="modal-icon">!</span><h2>Putuskan koneksi?</h2></div><button type="button" class="modal-close" data-modal-close aria-label="Tutup">✕</button></div><p class="muted">Pengaturan koneksi akan dihapus dari komputer ini. Data di server tidak berubah.</p><div class="form-actions" style="margin-top:16px"><button type="button" class="btn btn-secondary" data-modal-close>Batal</button><button type="button" class="btn btn-danger" id="confirm-clear">Putuskan</button></div>`);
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
    startSelectObserver();
    enhanceAllSelects(document);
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
