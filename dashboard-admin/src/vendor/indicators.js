(function (global) {
  "use strict";

  // Konfigurasi Terpusat Indikator Layanan & Pengkondisian Sasaran - TUGAS KPM
  //
  // Acuan tunggal: Juknis "Daftar Indikator Layanan Pemantauan".
  // Typo pada Juknis (mis. "Pemeriksaaan") diperbaiki; struktur, nama layanan,
  // dan jadwal mengikuti Juknis.
  var indicatorsConfig = {
    keluarga: {
      title: "Keluarga Sasaran",
      conditions: ["Normal", "Rentan"],
      hasStatus: true,
      scheduleDefault: "once",
      sections: [
        {
          id: "dasar",
          title: "Layanan Dasar",
          items: [
            { id: "kk", name: "Layanan Kartu Keluarga", schedule: "once" },
            { id: "air", name: "Layanan Air Bersih", schedule: "once" },
            { id: "jamban", name: "Layanan Jamban Sehat", schedule: "once" },
            { id: "sanitasi", name: "Layanan Sanitasi Layak", schedule: "once" },
            { id: "kesehatan", name: "Layanan Jaminan Kesehatan (Subsidi/Mandiri)", schedule: "once" }
          ]
        },
        {
          id: "lainnya",
          title: "Layanan Lainnya",
          items: [
            { id: "tpk", name: "Layanan Pendampingan TPK", schedule: "quarterly" },
            { id: "bansos", name: "Layanan Bantuan Sosial (PKH/BLT/BLT-DD/Program Sejenis)", schedule: "quarterly" },
            { id: "pangan", name: "Layanan Ketahanan Pangan Untuk Tambahan Gizi Keluarga", schedule: "quarterly" }
          ]
        }
      ]
    },

    anak: {
      title: "Anak 0-59 Bulan",
      conditions: ["Normal", "Gizi Kurang", "Gizi Buruk", "Stunting"],
      hasStatus: true,
      maxAgeMonths: 59,
      sections: [
        {
          id: "imunisasi",
          title: "Layanan Imunisasi",
          items: [
            { id: "hb0", name: "Layanan Imunisasi HB0", schedule: "cumulative", startMonth: 1 },
            { id: "bcg-polio", name: "Layanan Imunisasi BCG & Polio", schedule: "cumulative", startMonth: 2 },
            { id: "dpt1-polio2", name: "Layanan Imunisasi DPT-HB1 & Polio 2", schedule: "cumulative", startMonth: 3 },
            { id: "dpt2-polio3", name: "Layanan Imunisasi DPT-HB2 & Polio 3", schedule: "cumulative", startMonth: 4 },
            { id: "dpt3-polio4", name: "Layanan Imunisasi DPT-HB3 & Polio 4", schedule: "cumulative", startMonth: 5 },
            { id: "campak", name: "Layanan Imunisasi Campak", schedule: "cumulative", startMonth: 10 }
          ]
        },
        {
          id: "lainnya",
          title: "Layanan Lainnya",
          items: [
            { id: "bkb-paud", name: "Layanan BKB/PAUD", schedule: "monthly", monthly: true },
            { id: "tumbuh-kembang", name: "Layanan Pemantauan Tumbuh Kembang", schedule: "monthly", monthly: true },
            { id: "gizi", name: "Layanan Tambahan Gizi", schedule: "monthly", monthly: true, conditional: ["Gizi Kurang", "Gizi Buruk", "Stunting"] }
          ]
        }
      ]
    },

    remaja: {
      title: "Remaja Putri",
      conditions: ["Normal", "Anemia"],
      hasStatus: true,
      minAgeYears: 10,
      maxAgeYears: 24,
      scheduleDefault: "period",
      sections: [
        {
          id: "lainnya",
          title: "Layanan Lainnya",
          items: [
            { id: "anemia", name: "Layanan Pemeriksaan Anemia", schedule: "period", period: true },
            { id: "tdd", name: "Layanan Pemberian Tablet Tambah Darah", schedule: "period", period: true }
          ]
        }
      ]
    },

    catin: {
      title: "Calon Pengantin",
      conditions: [],
      hasStatus: false,
      sections: [
        {
          id: "pranikah",
          title: "Layanan Pra-nikah",
          items: [
            { id: "tdd", name: "Layanan Pemberian Tablet Tambah Darah", schedule: "once" },
            { id: "kesehatan-pra-nikah", name: "Layanan Pemeriksaan Kesehatan / Vaksin Pra-nikah", schedule: "once" },
            { id: "bimbingan", name: "Layanan Bimbingan Perkawinan Pra-nikah", schedule: "once" }
          ]
        }
      ]
    },

    ibu: {
      title: "Ibu Hamil & Nifas",
      conditions: ["Bumil KEK", "Bumil RESTI", "Nifas"],
      hasStatus: true,
      maxExpiredMonthsAfterTPL: 13,
      sections: [
        {
          id: "kehamilan",
          title: "Masa Kehamilan",
          phase: "hamil",
          items: [
            { id: "trimester-1-1", name: "Layanan Pemeriksaan Kehamilan Pada Trimester I Ke 1", schedule: "cumulative", startMonth: 1 },
            { id: "trimester-1-2", name: "Layanan Pemeriksaan Kehamilan Pada Trimester I Ke 2", schedule: "cumulative", startMonth: 1 },
            { id: "trimester-2-1", name: "Layanan Pemeriksaan Kehamilan Pada Trimester II Ke 1", schedule: "cumulative", startMonth: 4 },
            { id: "trimester-3-1", name: "Layanan Pemeriksaan Kehamilan Pada Trimester III Ke 1", schedule: "cumulative", startMonth: 7 },
            { id: "trimester-3-2", name: "Layanan Pemeriksaan Kehamilan Pada Trimester III Ke 2", schedule: "cumulative", startMonth: 7 },
            { id: "trimester-3-3", name: "Layanan Pemeriksaan Kehamilan Pada Trimester III Ke 3", schedule: "cumulative", startMonth: 7 }
          ]
        },
        {
          id: "lainnya",
          title: "Layanan Lainnya",
          phase: "hamil",
          // Layanan ini tidak dipecah per trimester. Satu indikator dinilai
          // sekali per triwulan, dengan label bulan dan tahun triwulan berjalan.
          items: [
            { id: "tablet-tambah-darah", name: "Layanan Pemberian Tablet Tambah Darah", schedule: "quarterly" },
            { id: "imunisasi-tt", name: "Layanan Imunisasi TT", schedule: "quarterly" },
            { id: "kelas-ibu-hamil", name: "Layanan Kelas Ibu Hamil", schedule: "quarterly" },
            { id: "tp-pmt", name: "Layanan Tambahan Asupan Gizi (TP-PMT)", schedule: "quarterly", conditional: ["Bumil KEK", "Bumil RESTI"] }
          ]
        },
        {
          id: "nifas",
          title: "Masa Nifas",
          phase: "nifas",
          items: [
            { id: "periksa-nifas", name: "Layanan Pemeriksaan Nifas Pada Nifas Ke 1", schedule: "once" },
            { id: "nifas-k2", name: "Layanan Pemeriksaan Nifas Pada Nifas Ke 2", schedule: "once" },
            { id: "nifas-k3", name: "Layanan Pemeriksaan Nifas Pada Nifas Ke 3", schedule: "once" }
          ]
        }
      ]
    }
  };

  // Helper fungsi kalkulasi quarter/triwulan
  function getQuarterKey(monthStr) {
    // monthStr: YYYY-MM
    if (!monthStr || monthStr.length < 7) return "";
    var year = monthStr.slice(0, 4);
    var m = parseInt(monthStr.slice(5, 7), 10);
    var q = Math.ceil(m / 3);
    return year + "-Q" + q;
  }

  function getQuarterMonths(monthStr) {
    if (!monthStr || monthStr.length < 7) return [];
    var year = monthStr.slice(0, 4);
    var m = parseInt(monthStr.slice(5, 7), 10);
    var q = Math.ceil(m / 3);
    var startMonth = (q - 1) * 3 + 1;
    var months = [];
    for (var i = 0; i < 3; i++) {
      var num = startMonth + i;
      months.push(year + "-" + (num < 10 ? "0" + num : "" + num));
    }
    return months;
  }

  function getQuarterLabel(monthStr) {
    if (!monthStr || monthStr.length < 7) return "";
    var m = parseInt(monthStr.slice(5, 7), 10);
    var q = Math.ceil(m / 3);
    var labels = ["Triwulan I (Jan-Mar)", "Triwulan II (Apr-Jun)", "Triwulan III (Jul-Sep)", "Triwulan IV (Okt-Des)"];
    return labels[q - 1] || "";
  }

  // Bentuk ringkas yang dipakai formulir pemantauan: indikator dasar,
  // indikator bersyarat per kondisi, dan indikator fase nifas.
  function addConditional(result, kind, item) {
    if (kind === "ibu") {
      result.conditional.kekResti = (result.conditional.kekResti || []).concat(item);
      return;
    }
    (item.conditional || []).forEach(function (condition) {
      result.conditional[condition] = (result.conditional[condition] || []).concat(item);
    });
  }

  function groups(kind) {
    var config = indicatorsConfig[kind];
    var result = { items: [], conditional: {}, faseNifas: [] };
    if (!config) return result;
    (config.sections || []).forEach(function (section) {
      var items = section.items || [];
      if (section.phase === "nifas") {
        result.faseNifas = result.faseNifas.concat(items);
      } else if (section.conditional) {
        if (kind === "ibu") {
          result.conditional.kekResti = (result.conditional.kekResti || []).concat(items);
        } else {
          section.conditional.forEach(function (condition) {
            result.conditional[condition] = (result.conditional[condition] || []).concat(items);
          });
        }
      } else {
        items.forEach(function (item) {
          if (item.conditional) addConditional(result, kind, item);
          else result.items = result.items.concat(item);
        });
      }
    });
    return result;
  }

  function allItems(kind) {
    var grouped = groups(kind);
    var list = grouped.items.slice();
    Object.keys(grouped.conditional).forEach(function (key) {
      list = list.concat(grouped.conditional[key]);
    });
    list = list.concat(grouped.faseNifas);
    var seen = {};
    return list.filter(function (item) {
      if (!item || !item.id || seen[item.id]) return false;
      seen[item.id] = true;
      return true;
    });
  }

  global.EHDWIndicators = {
    data: indicatorsConfig,
    groups: groups,
    allItems: allItems,
    getQuarterKey: getQuarterKey,
    getQuarterMonths: getQuarterMonths,
    getQuarterLabel: getQuarterLabel
  };
})(window);
