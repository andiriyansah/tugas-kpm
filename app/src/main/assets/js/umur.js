(function (global) {
  "use strict";

  // Menerima tanggal ISO (YYYY-MM-DD), format Indonesia (DD/MM/YYYY,
  // DD-MM-YYYY, DD.MM.YYYY), dan variasi tahun di depan. Pemisah harus sama.
  function parseDate(value) {
    if (!value) return null;
    if (value instanceof Date) {
      return isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
    var text = String(value).trim();
    if (!text) return null;
    var year, month, day;
    var match = /^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})$/.exec(text);
    if (match) {
      year = Number(match[1]);
      month = Number(match[3]);
      day = Number(match[4]);
    } else {
      match = /^(\d{1,2})([-/.])(\d{1,2})\2(\d{4})$/.exec(text);
      if (!match) return null;
      day = Number(match[1]);
      month = Number(match[3]);
      year = Number(match[4]);
    }
    if (year < 1000 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    var date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date;
  }

  function hitungUmur(tanggalLahir, tanggalAcuan) {
    var lahir = typeof tanggalLahir === "string" ? parseDate(tanggalLahir) : tanggalLahir;
    var sekarang = tanggalAcuan || new Date();
    if (!lahir || lahir > sekarang) return null;
    var tahun = sekarang.getFullYear() - lahir.getFullYear();
    var bulan = sekarang.getMonth() - lahir.getMonth();
    if (sekarang.getDate() < lahir.getDate()) bulan--;
    if (bulan < 0) { tahun--; bulan += 12; }
    return { tahun: tahun, bulan: bulan };
  }

  function totalBulan(tanggalLahir, tanggalAcuan) {
    var umur = hitungUmur(tanggalLahir, tanggalAcuan);
    return umur ? umur.tahun * 12 + umur.bulan : null;
  }

  function tambahHari(value, days) {
    var date = parseDate(value);
    if (!date) return "";
    date.setDate(date.getDate() + days);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  global.EHDWUmur = {
    hitung: hitungUmur,
    totalBulan: totalBulan,
    format: function (tahun, bulan) { return tahun + " Tahun " + bulan + " Bulan"; },
    parse: parseDate,
    tambahHari: tambahHari
  };
}(window));
