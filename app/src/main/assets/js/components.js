(function (global) {
  "use strict";

  var monthNames = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  var dropdownCounter = 0;

  var toastTimer = null;
  var SVG_ATTR = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var TOAST_ICONS = {
    success: '<svg ' + SVG_ATTR + '><circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.6-4.9"/></svg>',
    error: '<svg ' + SVG_ATTR + '><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/></svg>',
    warn: '<svg ' + SVG_ATTR + '><path d="M12 3.5 21 19.5H3L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".4" fill="currentColor"/></svg>'
  };


  function dismissToast() {
    var node = document.getElementById("toast");
    if (node) node.className = "toast";
    if (toastTimer) { global.clearTimeout(toastTimer); toastTimer = null; }
    document.removeEventListener("keydown", onToastKeydown, true);
  }

  function onToastKeydown(event) {
    if (event.key === "Escape") dismissToast();
  }

  function toast(message, type, options) {
    options = options || {};
    var node = document.getElementById("toast");
    if (!node) {
      node = document.createElement("div");
      node.id = "toast";
      node.className = "toast";
      node.setAttribute("aria-atomic", "true");
      document.body.appendChild(node);
    }
    node.innerHTML = "";
    var iconKind = type === "error" ? "error" : type === "warn" ? "warn" : "success";
    var iconWrap = document.createElement("span");
    iconWrap.className = "toast-icon " + iconKind;
    iconWrap.setAttribute("aria-hidden", "true");
    iconWrap.innerHTML = TOAST_ICONS[iconKind];
    node.appendChild(iconWrap);
    var text = document.createElement("span");
    text.className = "toast-text";
    text.textContent = message;
    node.appendChild(text);
    if (options.actionLabel && typeof options.onAction === "function") {
      var action = document.createElement("button");
      action.type = "button";
      action.className = "toast-action";
      action.textContent = options.actionLabel;
      action.addEventListener("click", function () {
        dismissToast();
        options.onAction();
      });
      node.appendChild(action);
    }
    var assertive = type === "error";
    node.setAttribute("role", assertive ? "alert" : "status");
    node.setAttribute("aria-live", assertive ? "assertive" : "polite");
    node.className = "toast show " + (type || "");
    if (toastTimer) global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(dismissToast, options.duration || (type === "error" || type === "warn" ? 6000 : 4000));
    document.removeEventListener("keydown", onToastKeydown, true);
    if (options.actionLabel) document.addEventListener("keydown", onToastKeydown, true);
  }

  function modal(options) {
    var overlay = document.createElement("div");
    overlay.className = "modal-backdrop";
    var titleId = "modal-title-" + Date.now();
    var messageId = "modal-message-" + Date.now();
    overlay.innerHTML = '<section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="' + titleId + '" aria-describedby="' + messageId + '"><span class="modal-icon" aria-hidden="true"><svg ' + SVG_ATTR + '><path d="M12 3.5 21 19.5H3L12 3.5Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".4" fill="currentColor"/></svg></span><h2 id="' + titleId + '"></h2><p id="' + messageId + '"></p><div class="modal-actions"><button class="button secondary cancel" type="button">' + (options.cancelText || "Batal") + '</button><button class="button danger confirm" type="button">' + (options.confirmText || "Ya") + '</button></div></section>';
    overlay.querySelector("h2").textContent = options.title || "Konfirmasi";
    overlay.querySelector("p").textContent = options.message || "";
    var previousFocus = document.activeElement;
    var appRoot = document.getElementById("app");
    // Latar belakang tidak dapat difokuskan/dibaca selama dialog terbuka.
    if (appRoot && "inert" in appRoot) appRoot.inert = true;
    var closed = false;
    function close(confirmed) {
      if (closed) return;
      closed = true;
      overlay.remove();
      document.removeEventListener("keydown", onKeydown, true);
      if (appRoot && "inert" in appRoot) appRoot.inert = false;
      if (previousFocus && previousFocus.focus && document.contains(previousFocus)) previousFocus.focus();
      if (confirmed && options.onConfirm) options.onConfirm();
      if (!confirmed && options.onCancel) options.onCancel();
    }
    function onKeydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        close(false);
        return;
      }
      if (event.key !== "Tab") return;
      var focusables = overlay.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])");
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onKeydown, true);
    overlay.querySelector(".cancel").addEventListener("click", function () { close(false); });
    overlay.querySelector(".confirm").addEventListener("click", function () { close(true); });
    overlay.addEventListener("click", function (event) { if (event.target === overlay) close(false); });
    var cancelButton = overlay.querySelector(".cancel");
    if (cancelButton && cancelButton.focus) cancelButton.focus();
  }

  function dropdown(container, options) {
    var selected = options.value || "";
    dropdownCounter += 1;
    var dropdownId = "dropdown-" + dropdownCounter;
    var button = document.createElement("button");
    button.type = "button";
    button.id = options.id || (dropdownId + "-button");
    button.className = "custom-select";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-controls", dropdownId + "-list");
    if (options.describedBy) button.setAttribute("aria-describedby", options.describedBy);
    var activeIndex = -1;
    var valueText = document.createElement("span");
    valueText.id = dropdownId + "-value";
    valueText.className = "custom-select-value";
    button.appendChild(valueText);
    if (options.labelledBy) button.setAttribute("aria-labelledby", options.labelledBy + " " + valueText.id);
    else if (options.label) button.setAttribute("aria-label", options.label);
    var list = document.createElement("div");
    list.id = dropdownId + "-list";
    list.className = "select-options";
    list.setAttribute("role", "listbox");
    if (options.labelledBy) list.setAttribute("aria-labelledby", options.labelledBy);
    list.tabIndex = -1;
    container.classList.add("dropdown-host");
    function choices() {
      return Array.prototype.slice.call(list.querySelectorAll(".select-option"));
    }
    function isOpen() { return list.classList.contains("open"); }
    function onDocumentClick(event) {
      if (!container.contains(event.target)) setOpen(false);
    }
    function setOpen(open) {
      list.classList.toggle("open", open);
      button.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) document.addEventListener("click", onDocumentClick);
      else document.removeEventListener("click", onDocumentClick);
      if (!open) {
        activeIndex = -1;
        button.removeAttribute("aria-activedescendant");
        choices().forEach(function (node) { node.classList.remove("keyboard-active"); });
      }
    }
    function highlight(index) {
      var items = choices();
      if (!items.length) return;
      activeIndex = (index + items.length) % items.length;
      items.forEach(function (node, position) {
        node.classList.toggle("keyboard-active", position === activeIndex);
      });
      var current = items[activeIndex];
      if (current) {
        current.scrollIntoView({ block: "nearest" });
        button.setAttribute("aria-activedescendant", current.id);
      }
    }
    function selectAt(index) {
      var items = choices();
      var node = items[index];
      if (!node) return;
      selected = node.getAttribute("data-value");
      render();
      setOpen(false);
      button.focus();
      if (options.onChange) options.onChange(selected);
    }
    function render() {
      var selectedItem = options.items.filter(function (item) {
        return (typeof item === "string" ? item : item.value) === selected;
      })[0];
      valueText.textContent = !selected ? options.placeholder || "Pilih..." : selectedItem && typeof selectedItem !== "string" ? selectedItem.label : selected;
      list.innerHTML = "";
      options.items.forEach(function (item, index) {
        var value = typeof item === "string" ? item : item.value;
        var label = typeof item === "string" ? item : item.label;
        var choice = document.createElement("button");
        choice.type = "button";
        choice.className = "select-option" + (value === selected ? " selected" : "");
        choice.id = dropdownId + "-opt-" + index;
        choice.setAttribute("data-value", value);
        choice.setAttribute("role", "option");
        choice.setAttribute("aria-selected", value === selected ? "true" : "false");
        var labelText = document.createElement("span");
        labelText.className = "select-option-label";
        labelText.textContent = label;
        choice.appendChild(labelText);
        choice.addEventListener("click", function () {
          selected = value;
          render();
          setOpen(false);
          button.focus();
          if (options.onChange) options.onChange(value);
        });
        list.appendChild(choice);
      });
    }
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", function (event) {
      event.stopPropagation();
      var opening = !isOpen();
      document.querySelectorAll(".select-options.open").forEach(function (node) {
        node.classList.remove("open");
        var owner = node.previousElementSibling;
        if (owner) owner.setAttribute("aria-expanded", "false");
      });
      setOpen(opening);
      if (opening) {
        var items = choices();
        var current = items.findIndex(function (node) { return node.getAttribute("data-value") === selected; });
        highlight(current >= 0 ? current : 0);
      }
    });
    button.addEventListener("keydown", function (event) {
      var key = event.key;
      if (key === "ArrowDown" || key === "ArrowUp") {
        event.preventDefault();
        if (!isOpen()) {
          setOpen(true);
          var items = choices();
          var current = items.findIndex(function (node) { return node.getAttribute("data-value") === selected; });
          highlight(current >= 0 ? current : 0);
        } else {
          highlight(activeIndex + (key === "ArrowDown" ? 1 : -1));
        }
        return;
      }
      if (key === "Home" || key === "End") {
        if (!isOpen()) return;
        event.preventDefault();
        highlight(key === "Home" ? 0 : choices().length - 1);
        return;
      }
      if ((key === "Enter" || key === " " || key === "Spacebar") && isOpen()) {
        event.preventDefault();
        if (activeIndex >= 0) selectAt(activeIndex);
        return;
      }
      if ((key === "Enter" || key === " " || key === "Spacebar") && !isOpen()) {
        event.preventDefault();
        setOpen(true);
        var openItems = choices();
        var found = openItems.findIndex(function (node) { return node.getAttribute("data-value") === selected; });
        highlight(found >= 0 ? found : 0);
        return;
      }
      if (key === "Escape" && isOpen()) {
        event.preventDefault();
        setOpen(false);
      }
    });
    list.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        button.focus();
        return;
      }
      if (!isOpen()) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        highlight(activeIndex + (event.key === "ArrowDown" ? 1 : -1));
        return;
      }
      if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        highlight(event.key === "Home" ? 0 : choices().length - 1);
        return;
      }
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (activeIndex >= 0) selectAt(activeIndex);
      }
    });
    container.addEventListener("focusout", function (event) {
      if (!container.contains(event.relatedTarget)) setOpen(false);
    });
    container.innerHTML = "";
    container.appendChild(button);
    container.appendChild(list);
    render();
    return {
      getValue: function () { return selected; },
      setValue: function (value) { selected = value || ""; render(); },
      setItems: function (items) { options.items = items; if (!items.some(function (item) { return (typeof item === "string" ? item : item.value) === selected; })) selected = ""; render(); }
    };
  }

  var datePickerCounter = 0;

  function datePicker(container, value, onChange, yearStart, yearEnd) {
    var input = document.createElement("input");
    input.type = "text";
    input.className = "text-input date-entry";
    input.inputMode = "numeric";
    input.placeholder = "DD/MM/YYYY";
    input.autocomplete = "off";
    datePickerCounter += 1;
    input.id = container.id ? container.id + "-input" : "date-picker-input-" + datePickerCounter;
    input.setAttribute("aria-label", "Tanggal, format hari/bulan/tahun");
    container.className = "date-picker";
    container.innerHTML = "";
    container.appendChild(input);

    var invalid = false;

    function pad(value) { return String(value).length < 2 ? "0" + value : String(value); }
    function canonicalDate(value) {
      var match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
      if (!match) return "";
      var day = Number(match[1]);
      var month = Number(match[2]);
      var year = Number(match[3]);
      if (year < 1900 || year > (yearEnd || 2100)) return "";
      var date = new Date(year, month - 1, day);
      if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
      return year + "-" + pad(month) + "-" + pad(day);
    }
    function displayDate(value) {
      var parts = (value || "").split("-");
      return parts.length === 3 ? parts[2] + "/" + parts[1] + "/" + parts[0] : "";
    }
    // Terima tempelan 2026-05-01 atau 1-5-2026, ubah ke DD/MM/YYYY.
    function normalizePasted(text) {
      var raw = String(text || "").trim();
      var iso = /^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})$/.exec(raw);
      if (iso) return pad(iso[3]) + "/" + pad(iso[2]) + "/" + iso[1];
      var local = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(raw);
      if (local) return pad(local[1]) + "/" + pad(local[2]) + "/" + local[3];
      return "";
    }
    function markValidity() {
      var digits = input.value.replace(/\D/g, "");
      invalid = digits.length === 8 && !canonicalDate(input.value.trim());
      if (invalid) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
      return invalid;
    }
    function commit() {
      var digits = input.value.replace(/\D/g, "").slice(0, 8);
      var formatted = digits;
      if (digits.length > 4) formatted = digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4);
      else if (digits.length > 2) formatted = digits.slice(0, 2) + "/" + digits.slice(2);
      input.value = formatted;
      markValidity();
      var canonical = canonicalDate(formatted);
      // Nilai tidak valid dikosongkan agar input tersembunyi tidak menyimpan
      // tanggal lama yang sudah tidak sesuai dengan yang terlihat pengguna.
      if (onChange && (canonical || formatted === "" || invalid)) onChange(canonical);
      return canonical;
    }
    input.addEventListener("input", commit);
    input.addEventListener("paste", function (event) {
      var clipboard = event.clipboardData || global.clipboardData;
      var text = clipboard ? clipboard.getData("text") : "";
      var normalized = normalizePasted(text);
      if (!normalized) return;
      event.preventDefault();
      input.value = normalized;
      commit();
    });
    input.value = displayDate(value);
    return {
      getValue: function () { return canonicalDate(input.value); },
      isInvalid: function () { return markValidity(); },
      setValue: function (v) {
        input.value = displayDate(v);
        invalid = false;
        input.removeAttribute("aria-invalid");
      },
      input: input
    };
  }

  function checkboxGroup(container, name, items, values, onChange) {
    var selected = Array.isArray(values) ? values.slice() : [];
    container.innerHTML = "";
    container.className = "checkbox-group";
    items.forEach(function (item, index) {
      var value = typeof item === "string" ? item : item.value;
      var labelText = typeof item === "string" ? item : item.label;
      var id = name + "-" + index;
      var label = document.createElement("label");
      label.className = "checkbox-choice";
      var input = document.createElement("input");
      input.type = "checkbox";
      input.name = name;
      input.value = value;
      input.id = id;
      input.checked = selected.indexOf(value) >= 0;
      var text = document.createElement("span");
      text.textContent = labelText;
      label.appendChild(input);
      label.appendChild(text);
      input.addEventListener("change", function () {
        selected = Array.prototype.slice.call(container.querySelectorAll('input[name="' + name + '"]:checked')).map(function (choice) { return choice.value; });
        if (onChange) onChange(selected.slice(), value, input.checked);
      });
      container.appendChild(label);
    });
    return {
      getValues: function () { return selected.slice(); },
      setValues: function (values) {
        selected = Array.isArray(values) ? values.slice() : [];
        Array.prototype.forEach.call(container.querySelectorAll('input[name="' + name + '"]'), function (input) {
          input.checked = selected.indexOf(input.value) >= 0;
        });
      }
    };
  }

  function radioGroup(container, name, items, value, onChange) {
    container.innerHTML = "";
    container.className = "radio-group";
    items.forEach(function (item, index) {
      var id = name + "-" + index;
      var label = document.createElement("label");
      label.className = "radio-choice";
      var input = document.createElement("input");
      input.type = "radio";
      input.name = name;
      input.value = item;
      input.id = id;
      input.checked = item === value;
      input.className = "visually-hidden";
      var mark = document.createElement("span");
      mark.className = "radio-mark";
      var text = document.createElement("span");
      text.textContent = item;
      label.appendChild(input);
      label.appendChild(mark);
      label.appendChild(text);
      input.addEventListener("change", function () { if (input.checked && onChange) onChange(item); });
      container.appendChild(label);
    });
  }

  // Seksi yang dapat dilipat. Judul menjadi tombol penuh dengan chevron;
  // isi disembunyikan dari urutan Tab saat tertutup. Tinggi dianimasikan
  // singkat agar perubahan terasa responsif tanpa membuat pengguna menunggu.
  function collapsibles(root, options) {
    var openKeys = (options && options.openKeys) || {};
    var scope = root || document;
    var reduced = !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var sections = [];
    if (scope.nodeType === 1 && scope.matches && scope.matches("[data-collapsible]")) sections.push(scope);
    Array.prototype.push.apply(sections, scope.querySelectorAll("[data-collapsible]"));
    Array.prototype.forEach.call(sections, function (section) {
      var toggle = section.querySelector(".collapsible-toggle");
      var body = section.querySelector(".collapsible-body");
      if (!toggle || !body || toggle.getAttribute("data-collapsible-ready") === "true") return;
      toggle.setAttribute("data-collapsible-ready", "true");
      var key = section.getAttribute("data-collapsible-key") || "";
      var timer = null;
      var animating = false;

      function settle(open) {
        animating = false;
        if (timer) { global.clearTimeout(timer); timer = null; }
        body.hidden = !open;
        body.style.height = "";
        body.style.transition = "";
        // Saat terbuka, daftar dropdown di dalam kartu harus bisa menjulur
        // keluar kartu tanpa terpotong (overflow hidden hanya saat animasi).
        body.style.overflow = open ? "visible" : "";
      }

      function animate(open) {
        if (animating) return;
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        if (reduced) { settle(open); return; }
        animating = true;
        body.style.overflow = "hidden";
        body.hidden = false;
        var start = open ? 0 : body.scrollHeight;
        var end = open ? body.scrollHeight : 0;
        body.style.transition = "none";
        body.style.height = start + "px";
        // Paksa perhitungan ulang agar transisi mulai dari tinggi awal.
        void body.offsetHeight;
        body.style.transition = "height " + (open ? 200 : 160) + "ms ease-out";
        body.style.height = end + "px";
        var finish = function () {
          body.removeEventListener("transitionend", finish);
          settle(open);
        };
        body.addEventListener("transitionend", finish);
        timer = global.setTimeout(finish, open ? 260 : 220);
      }

      toggle.addEventListener("click", function () {
        animate(toggle.getAttribute("aria-expanded") !== "true");
      });

      if (key && openKeys[key]) {
        toggle.setAttribute("aria-expanded", "true");
        body.hidden = false;
      } else {
        toggle.setAttribute("aria-expanded", "false");
        body.hidden = true;
      }
    });
  }

  global.EHDWUI = { toast: toast, modal: modal, dropdown: dropdown, datePicker: datePicker, radioGroup: radioGroup, checkboxGroup: checkboxGroup, collapsibles: collapsibles, months: monthNames };
}(window));
