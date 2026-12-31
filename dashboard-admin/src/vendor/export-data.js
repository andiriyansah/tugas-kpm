/*
 * Penyiapan data laporan Excel dan PDF.
 *
 * Modul ini mengubah data sasaran, hasil pemantauan, dan status kondisi
 * menjadi struktur sheet/tabel yang siap dipakai js/xlsx.js atau js/pdf.js.
 * Semua pengetahuan tentang kategori, jadwal indikator, dan aturan kondisi
 * dikirim lewat objek konteks oleh js/app.js, sehingga modul tidak menyentuh
 * DOM maupun basis data dan dapat diuji langsung dengan Node.
 */
(function (global) {
  "use strict";

  // Data kelahiran adalah hasil pemantauan pasca salin, bukan identitas sasaran,
  // sehingga tidak ikut pada ekspor Data Sasaran.
  var DATA_KEYS = ["id", "created_at", "updated_at", "tpl_manual", "status_nikah", "asal_kategori", "kondisi", "tgl_lahir_anak", "status_anak", "status_ibu_post", "created_by_id", "created_by_name", "updated_by_id", "updated_by_name", "status_data", "deleted_at", "sync_status"];

  function create(context) {
    context = context || {};
    var categories = context.categories || {};
    var monthsShort = context.monthsShort || [];
    var targetKey = context.targetKey || function (kind, row) {
      var info = categories[kind] || {};
      return row[info.key];
    };
    var monthLabel = context.monthLabel || function (month) {
      var parts = String(month).split("-");
      return (monthsShort[Number(parts[1]) - 1] || "") + " " + parts[0];
    };
    var monitoringMonth = context.monitoringMonth || function (row) {
      return row.bulan_pemantauan || String(row.tgl_pemantauan || "").slice(0, 7);
    };
    var conditionForMonth = context.conditionForMonth || function () { return ""; };
    var conditionValues = context.conditionValues || function (value) {
      if (Array.isArray(value)) return value.filter(Boolean);
      return String(value || "").split(/ \+ | \| /).filter(Boolean);
    };
    var conditionFallback = context.conditionFallback || function (kind) {
      return kind === "ibu" ? "Normal" : "Belum dinilai";
    };
    var allIndicatorItems = context.allIndicatorItems || function () { return []; };
    var ibuMonitoringExpired = context.ibuMonitoringExpired || function () { return false; };
    var targetFinished = context.targetFinished || function (kind, target, month) {
      return kind === "ibu" && ibuMonitoringExpired(target, month);
    };

    function defaultQuarterMonths(month) {
      var match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
      if (!match) return [];
      var start = (Math.ceil(Number(match[2]) / 3) - 1) * 3 + 1;
      var list = [];
      for (var index = 0; index < 3; index++) {
        list.push(match[1] + "-" + String(start + index).padStart(2, "0"));
      }
      return list;
    }
    function defaultPeriodMonths(month) {
      var match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
      if (!match) return [];
      var start = Number(match[2]) <= 6 ? 1 : 7;
      var list = [];
      for (var index = 0; index < 6; index++) {
        list.push(match[1] + "-" + String(start + index).padStart(2, "0"));
      }
      return list;
    }
    var quarterMonths = context.quarterMonths || defaultQuarterMonths;
    var periodMonths = context.periodMonths || defaultPeriodMonths;

    function isCumulative(item) {
      if (!item) return false;
      if (item.schedule === "cumulative") return true;
      return !!item.startMonth && !item.monthly && !item.period && item.schedule !== "quarterly" && item.schedule !== "once";
    }

    // Meniru aturan formulir pemantauan: jawaban triwulan/periode berlaku untuk
    // seluruh slot, sedangkan jawaban kumulatif diwarisi dari bulan sebelumnya.
    function answerForItem(itemRows, item, month) {
      var exact = itemRows.filter(function (row) {
        return monitoringMonth(row) === month;
      })[0];
      if (exact) return exact;
      var slotMonths = item.period
        ? periodMonths(month)
        : item.schedule === "quarterly" ? quarterMonths(month) : [];
      if (slotMonths.length) {
        var slotSaved = itemRows.filter(function (row) {
          if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
          var rowMonth = monitoringMonth(row);
          return !!rowMonth && slotMonths.indexOf(rowMonth) >= 0;
        })[0];
        if (slotSaved) return slotSaved;
      }
      if (!isCumulative(item)) return null;
      var carried = itemRows.filter(function (row) {
        if (row.jawaban !== "ya" && row.jawaban !== "tidak") return false;
        var rowMonth = monitoringMonth(row);
        return !!rowMonth && rowMonth < month;
      }).sort(function (left, right) {
        return monitoringMonth(left) < monitoringMonth(right) ? 1 : -1;
      })[0];
      return carried || null;
    }

    function exportRows(data, kind, selectedMonths, allMonths) {
      return (data[kind] || []).filter(function (row) {
        return allMonths || selectedMonths.indexOf(String(row.created_at || "").slice(0, 7)) >= 0;
      }).map(function (row) {
        return Object.keys(row).filter(function (key) {
          return DATA_KEYS.indexOf(key) < 0;
        }).reduce(function (result, key) {
          result[key] = row[key];
          return result;
        }, {});
      });
    }

    function excelHeaderLabel(kind, key) {
      var labels = {
        nik: "NIK",
        nik_kk: "No KK",
        no_kk: "No KK",
        no_hp: "No HP",
        nama: "Nama Lengkap",
        tgl_lahir: "Tanggal Lahir",
        tgl_pernikahan: "Tanggal Pernikahan",
        jenis_kelamin: "Jenis Kelamin",
        pernikahan_ke: "Pernikahan Ke",
        kehamilan_ke: "Kehamilan Ke",
        nama_kk: "Nama KK",
        nama_kpm: "Nama KPM",
        nama_ayah: "Nama Ayah",
        nama_ibu: "Nama Ibu",
        dusun: "Dusun",
        alamat: "Alamat",
        rt: "RT",
        tph: "TPH",
        tpl: "TPL",
        posyandu: "Posyandu",
        paud: "PAUD"
      };
      if (kind === "keluarga" && key === "nik_kk") return "No KK";
      return labels[key] || String(key).replace(/_/g, " ").replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
    }

    function excelColumnWidth(key) {
      if (/^(nik|nik_kk|no_kk)$/.test(key)) return 20;
      if (/^(nama|nama_kk|nama_ayah|nama_ibu)$/.test(key)) return 24;
      if (/^(alamat|keterangan)$/.test(key)) return 30;
      if (/^(tanggal|tgl_)/.test(key)) return 16;
      if (/^dusun$/.test(key)) return 18;
      if (/^rt$/.test(key)) return 10;
      if (/^no_hp$/.test(key)) return 16;
      return 18;
    }

    function excelStatusColors() {
      return {
        "Normal": [226, 239, 218],
        "Rentan": [255, 192, 0],
        "Gizi Kurang": [255, 192, 0],
        "Gizi Buruk": [244, 177, 131],
        "Stunting": [255, 102, 102],
        "Anemia": [255, 192, 0],
        "Bumil KEK": [255, 192, 0],
        "Bumil RESTI": [255, 192, 0],
        "Nifas": [0, 176, 240],
        "Belum Dinilai": [237, 237, 237],
        "Tanpa Status Kondisi": [237, 237, 237]
      };
    }

    function exportCell(value) {
      if (value === undefined || value === null) return "";
      if (Array.isArray(value)) return value.map(exportCell).join(" + ");
      if (typeof value === "object") return JSON.stringify(value);
      var text = String(value);
      // Tanggal disimpan sebagai ISO (YYYY-MM-DD), tetapi laporan memakai
      // format Indonesia HH/BB/TTTT agar mudah dibaca di Excel dan PDF.
      var date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
      return date ? date[3] + "/" + date[2] + "/" + date[1] : text;
    }

    function pdfCell(value) {
      return exportCell(value).toUpperCase();
    }

    function fileNamePart(value) {
      return String(value || "").trim().replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").replace(/[. ]+$/g, "") || "KPM";
    }

    function monthFileLabel(selectedMonths, allMonths) {
      if (allMonths) return "Semua Bulan";
      var sorted = selectedMonths.slice().sort();
      if (!sorted.length) return "";
      var years = {};
      sorted.forEach(function (month) { years[month.slice(0, 4)] = true; });
      var multiYear = Object.keys(years).length > 1;
      var labels = sorted.map(function (month) {
        var parts = month.split("-");
        var label = monthsShort[Number(parts[1]) - 1] || "";
        return multiYear ? label + " " + parts[0] : label;
      });
      return labels.join("-") + (multiYear ? "" : " " + Object.keys(years)[0]);
    }

    function availableExportMonths(data, monitoring, statusRows) {
      var months = {};
      Object.keys(categories).forEach(function (kind) {
        (data[kind] || []).forEach(function (row) {
          var month = String(row.created_at || "").slice(0, 7);
          if (/^\d{4}-\d{2}$/.test(month)) months[month] = true;
        });
      });
      monitoring.concat(statusRows).forEach(function (row) {
        var month = monitoringMonth(row);
        if (/^\d{4}-\d{2}$/.test(month)) months[month] = true;
      });
      return Object.keys(months).sort().reverse();
    }

    function monitoringExport(data, monitoring, statusRows, selectedMonths, allMonths) {
      return Object.keys(categories).map(function (kind) {
        var info = categories[kind];
        var relevant = monitoring.filter(function (row) {
          return row.kategori === kind && (allMonths || selectedMonths.indexOf(monitoringMonth(row)) >= 0);
        });
        var relevantStatuses = statusRows.filter(function (row) {
          return row.kategori === kind && (allMonths || selectedMonths.indexOf(row.bulan_pemantauan) >= 0);
        });
        var months = allMonths
          ? Array.from(new Set(relevant.map(monitoringMonth).concat(relevantStatuses.map(function (row) { return row.bulan_pemantauan; }).filter(Boolean)))).filter(function (month) {
            return /^\d{4}-\d{2}$/.test(month);
          }).sort()
          : selectedMonths.slice().sort();
        var indicatorItems = allIndicatorItems(kind);
        var indicatorMap = {};
        var itemById = {};
        indicatorItems.forEach(function (item) {
          indicatorMap[item.id] = item.name;
          itemById[item.id] = item;
        });
        var indicatorIds = indicatorItems.map(function (item) { return item.id; });
        var header = (kind === "keluarga"
          ? ["Nama", "No KK", "Bulan Pemantauan", "Status Sasaran"]
          : ["Nama", "NIK", "No KK", "Bulan Pemantauan", "Status Sasaran"]).concat(indicatorIds.map(function (id) { return indicatorMap[id]; }));
        var rows = [];
        var kindRows = monitoring.filter(function (row) { return row.kategori === kind; });
        (data[kind] || []).forEach(function (target) {
          var targetKeyValue = String(targetKey(kind, target));
          var targetRows = kindRows.filter(function (row) { return String(row.nik_sasaran) === targetKeyValue; });
          var createdMonth = String(target.created_at || "").slice(0, 7);
          months.forEach(function (month) {
            // Sasaran yang belum dibuat pada bulan tersebut tidak ikut laporan.
            if (/^\d{4}-\d{2}$/.test(createdMonth) && createdMonth > month) return;
            // Samakan dengan rekap bulanan: sasaran yang sudah selesai masa
            // pemantauannya tidak lagi dihitung pada bulan tersebut.
            if (targetFinished(kind, target, month)) return;
            // Status triwulanan (mis. gizi anak) disimpan pada bulan awal
            // triwulan, jadi pencarian status memakai seluruh baris status.
            var status = conditionForMonth(kind, target, month, statusRows) || (kind === "catin" ? "Normal" : "Belum dinilai");
            var values = kind === "keluarga"
              ? [target[info.name], target.no_kk || target.nik_kk, monthLabel(month), status]
              : [target[info.name], target[info.key], target.no_kk || "", monthLabel(month), status];
            indicatorIds.forEach(function (id) {
              var itemRows = targetRows.filter(function (row) { return row.indikator_id === id; });
              var answer = answerForItem(itemRows, itemById[id], month);
              values.push(answer ? answer.jawaban === "ya" ? "Mendapat" : answer.jawaban === "tidak" ? "Tidak mendapat" : answer.jawaban : "");
            });
            if (allMonths && !relevant.length && !relevantStatuses.length) return;
            rows.push(values);
          });
        });
        return { kind: kind, title: info.title, header: header, rows: rows };
      });
    }

    function excelSheets(type, data, monitoring, statusRows, selectedMonths, allMonths, kinds) {
      var onlyKinds = kinds && kinds.length ? kinds : null;
      function includesKind(kind) { return !onlyKinds || onlyKinds.indexOf(kind) >= 0; }
      if (type === "monitoring") {
        return monitoringExport(data, monitoring, statusRows, selectedMonths, allMonths).filter(function (sheet) {
          return includesKind(sheet.kind);
        }).map(function (sheet) {
          var isFamily = sheet.kind === "keluarga";
          var statusColumnIndex = isFamily ? 4 : 5;
          var rows = [["Status Cek"].concat(sheet.header)].concat(sheet.rows.map(function (row) {
            return ["BELUM CEK"].concat(row.map(exportCell));
          }));
          return {
            name: sheet.title,
            rows: rows,
            indicatorStartColumn: isFamily ? 6 : 7,
            statusColumnIndex: statusColumnIndex,
            textColumnIndexes: isFamily ? [0, 1, 2] : [0, 1, 2, 3],
            columnWidths: isFamily ? [13, 26, 20, 18, 22] : [13, 26, 20, 20, 18, 22]
          };
        });
      }
      return Object.keys(categories).filter(includesKind).map(function (kind) {
        var rows = exportRows(data, kind, selectedMonths, allMonths);
        var columns = [];
        rows.forEach(function (row) {
          Object.keys(row).forEach(function (key) { if (columns.indexOf(key) < 0) columns.push(key); });
        });
        if (kind === "keluarga") columns = columns.filter(function (column) { return column !== "nik"; });
        if (!columns.length) columns = [categories[kind].key, categories[kind].name];
        return {
          name: categories[kind].title,
          rows: [["Status Cek"].concat(columns.map(function (column) { return excelHeaderLabel(kind, column); }))].concat(rows.map(function (row) { return ["BELUM CEK"].concat(columns.map(function (column) { return exportCell(row[column]); })); })),
          textColumnIndexes: columns.map(function (_, index) { return index + 1; }).concat([0]),
          columnWidths: [13].concat(columns.map(function (column) { return excelColumnWidth(column); }))
        };
      });
    }

    function pdfSheets(type, data, monitoring, statuses, selected, allMonths, kinds) {
      var onlyKinds = kinds && kinds.length ? kinds : null;
      function includesKind(kind) { return !onlyKinds || onlyKinds.indexOf(kind) >= 0; }
      function statusSummary(rows, statusIndex, identityIndexes) {
        var counts = {};
        var latestStatus = {};
        rows.forEach(function (row) {
          var status = exportCell(row[statusIndex]) || "Belum dinilai";
          var identity = identityIndexes.map(function (index) { return exportCell(row[index]); }).join("\u001f");
          latestStatus[identity] = status;
        });
        Object.keys(latestStatus).forEach(function (identity) {
          var status = latestStatus[identity];
          counts[status] = (counts[status] || 0) + 1;
        });
        return Object.keys(counts).map(function (status) { return [status, counts[status]]; });
      }
      if (type === "monitoring") {
        return monitoringExport(data, monitoring, statuses, selected, allMonths).filter(function (sheet) {
          return includesKind(sheet.kind);
        }).map(function (sheet) {
          var originalHeader = sheet.header;
          var monthIndex = originalHeader.indexOf("Bulan Pemantauan");
          var statusIndex = originalHeader.indexOf("Status Sasaran");
          if (monthIndex < 0) monthIndex = 3;
          if (statusIndex < 0) statusIndex = 4;
          var indicatorStartIndex = statusIndex + 1;
          var identityColumns = [];
          if (originalHeader[1] === "NIK") identityColumns.push(1);
          var noKkIndex = originalHeader.indexOf("No KK");
          if (noKkIndex > 0) identityColumns.push(noKkIndex);
          if (!identityColumns.length) identityColumns.push(0);
          var identityIndexes = [0].concat(identityColumns, [statusIndex]);
          var summaryIdentityIndexes = identityColumns.concat([monthIndex]);
          sheet.summaryRows = statusSummary(sheet.rows, statusIndex, summaryIdentityIndexes);
          var identityHeaders = ["No."].concat(identityIndexes.map(function (index) { return originalHeader[index]; }));
          var indicatorHeaders = originalHeader.slice(indicatorStartIndex).map(function (header) {
            return header.replace(/^Layanan\s+/i, "")
              .replace(/\s*\([^)]*\)/g, "")
              .replace(/Ketahanan Pangan untuk Tambahan Gizi Keluarga/i, "Ketahanan Pangan")
              .replace(/Pemeriksaan Kesehatan \/ Vaksin Pra-Nikah/i, "Pemeriksaan / Vaksin Pra-Nikah")
              .replace(/Bimbingan Perkawinan Pra-Nikah/i, "Bimbingan Pra-Nikah");
          });
          sheet.header = identityHeaders.concat(["Indikator Layanan", "Hasil"]);
          var rowsByMonth = {};
          sheet.rows.forEach(function (row) {
            var month = row[monthIndex] || "Periode tidak diketahui";
            if (!rowsByMonth[month]) rowsByMonth[month] = [];
            rowsByMonth[month].push(row);
          });
          var sectionMonths = allMonths
            ? Array.from(new Set(monitoring.concat(statuses).map(monitoringMonth).filter(function (month) {
              return /^\d{4}-\d{2}$/.test(month);
            }))).sort().map(monthLabel)
            : selected.slice().sort().map(monthLabel);
          Object.keys(rowsByMonth).forEach(function (month) {
            if (sectionMonths.indexOf(month) < 0) sectionMonths.push(month);
          });
          sheet.pdfSections = sectionMonths.map(function (month) {
            var body = [];
            (rowsByMonth[month] || []).forEach(function (row, rowIndex) {
              var serviceCount = Math.max(indicatorHeaders.length, 1);
              indicatorHeaders.forEach(function (indicator, indicatorIndex) {
                if (indicatorIndex === 0) {
                  var identityCells = [{ content: rowIndex + 1, rowSpan: serviceCount }].concat(identityIndexes.map(function (columnIndex) {
                    return { content: pdfCell(row[columnIndex]), rowSpan: serviceCount };
                  }));
                  body.push(identityCells.concat([indicator, pdfCell(row[indicatorStartIndex + indicatorIndex])]));
                } else {
                  body.push([indicator, pdfCell(row[indicatorStartIndex + indicatorIndex])]);
                }
              });
              if (!indicatorHeaders.length) {
                body.push([{ content: rowIndex + 1, rowSpan: 1 }].concat(identityIndexes.map(function (columnIndex) {
                  return { content: pdfCell(row[columnIndex]), rowSpan: 1 };
                })).concat(["-", ""]));
              }
            });
            return { month: month, body: body, summaryRows: statusSummary(rowsByMonth[month] || [], statusIndex, summaryIdentityIndexes) };
          });
          return sheet;
        });
      }
      return Object.keys(categories).filter(includesKind).map(function (kind) {
        var rawRows = (data[kind] || []).filter(function (row) {
          return allMonths || selected.indexOf(String(row.created_at || "").slice(0, 7)) >= 0;
        });
        var sourceRows = exportRows(data, kind, selected, allMonths);
        var columns = [];
        sourceRows.forEach(function (row) {
          Object.keys(row).forEach(function (key) { if (columns.indexOf(key) < 0) columns.push(key); });
        });
        if (!columns.length) columns = [categories[kind].key, categories[kind].name];
        columns = columns.filter(function (key) {
          var normalized = String(key).replace(/_/g, " ").toLowerCase().replace(/\s+/g, " ").trim();
          return !/^(?:(?:keluarga id|id keluarga|family id)(?: .*)?|nama kpm(?: .*)?|alamat(?: .*)?)$/.test(normalized);
        });
        var statusCounts = {};
        rawRows.forEach(function (row) {
          var targetStatuses = statuses.filter(function (statusRow) {
            return statusRow.kategori === kind &&
              String(statusRow.nik_sasaran) === String(targetKey(kind, row)) &&
              (allMonths || selected.indexOf(statusRow.bulan_pemantauan) >= 0);
          });
          targetStatuses.sort(function (left, right) {
            return String(left.bulan_pemantauan || "").localeCompare(String(right.bulan_pemantauan || ""));
          });
          var latestMonth = targetStatuses.length ? targetStatuses[targetStatuses.length - 1].bulan_pemantauan : "";
          var status = latestMonth ? conditionForMonth(kind, row, latestMonth, targetStatuses) : "";
          status = status || conditionValues(row.kondisi).join(" + ") || conditionFallback(kind);
          statusCounts[status] = (statusCounts[status] || 0) + 1;
        });
        var targetRowsByMonth = {};
        rawRows.forEach(function (row) {
          var monthKey = String(row.created_at || "").slice(0, 7);
          var month = /^\d{4}-\d{2}$/.test(monthKey) ? monthLabel(monthKey) : "Periode tidak diketahui";
          if (!targetRowsByMonth[month]) targetRowsByMonth[month] = [];
          targetRowsByMonth[month].push(row);
        });
        var targetSectionMonths = allMonths
          ? availableExportMonths(data, monitoring, statuses).map(monthLabel)
          : selected.slice().sort().map(monthLabel);
        Object.keys(targetRowsByMonth).forEach(function (month) {
          if (targetSectionMonths.indexOf(month) < 0) targetSectionMonths.push(month);
        });
        var targetSections = targetSectionMonths.map(function (month) {
          var rows = targetRowsByMonth[month] || [];
          var monthParts = month.split(" ");
          var monthIndex = monthsShort.map(function (value) { return value.toLowerCase(); }).indexOf((monthParts[0] || "").toLowerCase());
          var monthKey = monthIndex >= 0 ? monthParts[1] + "-" + String(monthIndex + 1).padStart(2, "0") : "";
          var monthStatusCounts = {};
          rows.forEach(function (row) {
            var targetStatuses = statuses.filter(function (statusRow) {
              return statusRow.kategori === kind &&
                String(statusRow.nik_sasaran) === String(targetKey(kind, row)) &&
                statusRow.bulan_pemantauan === monthKey;
            });
            var status = monthKey ? conditionForMonth(kind, row, monthKey, targetStatuses) : "";
            status = status || conditionValues(row.kondisi).join(" + ") || conditionFallback(kind);
            monthStatusCounts[status] = (monthStatusCounts[status] || 0) + 1;
          });
          return {
            month: month,
            body: rows.map(function (row, index) {
              return [index + 1].concat(columns.map(function (key) { return pdfCell(row[key]); }));
            }),
            summaryRows: Object.keys(monthStatusCounts).map(function (status) { return [status, monthStatusCounts[status]]; })
          };
        });
        return {
          kind: kind,
          title: categories[kind].title,
          header: columns.map(function (key) { return excelHeaderLabel(kind, key); }),
          rows: sourceRows.map(function (row) { return columns.map(function (key) { return row[key]; }); }),
          pdfSections: targetSections,
          summaryRows: Object.keys(statusCounts).map(function (status) { return [status, statusCounts[status]]; })
        };
      });
    }

    return {
      exportRows: exportRows,
      excelHeaderLabel: excelHeaderLabel,
      excelColumnWidth: excelColumnWidth,
      excelStatusColors: excelStatusColors,
      exportCell: exportCell,
      pdfCell: pdfCell,
      fileNamePart: fileNamePart,
      monthFileLabel: monthFileLabel,
      availableExportMonths: availableExportMonths,
      monitoringExport: monitoringExport,
      excelSheets: excelSheets,
      pdfSheets: pdfSheets
    };
  }

  global.EHDWExportData = { create: create };
}(window));
