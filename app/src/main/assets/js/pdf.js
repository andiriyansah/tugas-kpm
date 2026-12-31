/*
 * Penyusun laporan PDF (Data Sasaran & Hasil Pemantauan).
 *
 * Modul ini hanya menangani tata letak dokumen: kop laporan, metadata,
 * tabel per bulan, rekap status kondisi, dan blok tanda tangan. Data sheet
 * sudah disiapkan oleh js/app.js. Pustaka jsPDF dan jsPDF-AutoTable dibaca
 * dari window.jspdf saat build() dipanggil, sehingga modul tetap dapat diuji
 * dengan Node selama hanya helper murni yang dipakai.
 */
(function (global) {
  "use strict";

  function monthSortValue(label, monthsShort) {
    var match = String(label).match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (!match) return Number.MAX_SAFE_INTEGER;
    var monthIndex = (monthsShort || []).map(function (month) { return month.toLowerCase(); }).indexOf(match[1].toLowerCase());
    return Number(match[2]) * 12 + monthIndex;
  }

  function longMonthLabel(label, monthsShort, monthsLong) {
    var match = String(label).match(/^([A-Za-z]+)\s+(\d{4})$/);
    if (!match) return label;
    var monthIndex = (monthsShort || []).map(function (month) { return month.toLowerCase(); }).indexOf(match[1].toLowerCase());
    return monthIndex < 0 ? label : monthsLong[monthIndex] + " " + match[2];
  }

  // Lebar kolom tabel utama: kolom identitas memakai lebar tetap, sisanya
  // dibagi menurut bobot. Mengembalikan array lebar per kolom (mm).
  function columnWidths(headers, availableWidth) {
    var fixed = {};
    var weights = [];
    var fixedWidth = 0;
    headers.forEach(function (header, index) {
      var normalized = String(header).toLowerCase().replace(/\s+/g, " ").trim();
      var width = 0;
      if (/^no\.?$/.test(normalized)) width = 9;
      else if (/^nik(?: kk| sasaran)?$|^no\.?\s*kk$|^nomor kk$/.test(normalized)) width = 32;
      else if (/^nama(?: kk| sasaran| kpm)?$/.test(normalized)) width = 36;
      else if (/bulan/.test(normalized)) width = 24;
      else if (/^status/.test(normalized)) width = 30;
      if (width) {
        fixed[index] = width;
        fixedWidth += width;
        weights[index] = 0;
      } else {
        weights[index] = /layanan|indikator/.test(normalized) ? 0.8 : 1;
      }
    });
    var remainingWidth = Math.max(0, availableWidth - fixedWidth);
    var totalWeight = weights.reduce(function (total, weight) { return total + weight; }, 0) || 1;
    return headers.map(function (header, index) {
      return fixed[index] || remainingWidth * weights[index] / totalWeight;
    });
  }

  // Lebar kolom tabel rekap: kategori dan jumlah tetap, pasangan
  // status/angka membagi sisa lebar.
  function recapColumnStyles(statusCount, availableWidth) {
    var categoryWidth = 42;
    var totalWidth = 38;
    var pairWidth = (availableWidth - categoryWidth - totalWidth) / statusCount;
    var styles = {};
    styles[0] = { cellWidth: categoryWidth };
    styles[1 + statusCount * 2] = { cellWidth: totalWidth, halign: "center" };
    for (var index = 0; index < statusCount; index += 1) {
      styles[1 + index * 2] = { cellWidth: pairWidth - 10, halign: "center" };
      styles[2 + index * 2] = { cellWidth: 10, halign: "center" };
    }
    return styles;
  }

  function build(options) {
    options = options || {};
    var type = options.type === "monitoring" ? "monitoring" : "targets";
    var sheets = options.sheets || [];
    var profile = options.profile || {};
    var defaults = options.defaults || {};
    var monthsShort = options.monthsShort || [];
    var monthsLong = options.monthsLong || [];
    var statusColors = options.statusColors || {};
    var exportCell = options.exportCell || function (value) {
      if (value === undefined || value === null) return "";
      return Array.isArray(value) ? value.join(" + ") : typeof value === "object" ? JSON.stringify(value) : String(value);
    };
    var title = options.title || (type === "monitoring" ? "Hasil Pemantauan" : "Data Sasaran");
    var period = options.period || "";
    var kabupaten = profile.kabupaten || defaults.kabupaten || "";
    var kecamatan = profile.kecamatan || defaults.kecamatan || "";
    var kampung = profile.kampung || String(defaults.kampung || "").replace(/^KAMPUNG\s+/i, "");
    var printedAt = options.printedAt instanceof Date ? options.printedAt : new Date();

    if (!global.jspdf || !global.jspdf.jsPDF) throw new Error("Pustaka PDF offline tidak berhasil dimuat.");
    var doc = new global.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
    if (typeof doc.autoTable !== "function") throw new Error("Plugin tabel PDF offline tidak berhasil dimuat.");
    var pageWidth = doc.internal.pageSize.getWidth();
    var pageHeight = doc.internal.pageSize.getHeight();
    var margin = { left: 12, right: 12, top: 14, bottom: 14 };

    function drawHeader() {
      doc.setTextColor(0, 0, 0);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(("PEMERINTAH KABUPATEN " + kabupaten).toUpperCase(), pageWidth / 2, 8, { align: "center" });
      doc.setFontSize(11);
      doc.text(("KECAMATAN " + kecamatan).toUpperCase(), pageWidth / 2, 14, { align: "center" });
      doc.setFontSize(13);
      doc.text(("KAMPUNG " + kampung).toUpperCase(), pageWidth / 2, 21, { align: "center" });
      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.25);
      doc.line(margin.left, 25, pageWidth - margin.right, 25);
      doc.setLineWidth(1);
      doc.line(margin.left, 26.4, pageWidth - margin.right, 26.4);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(12);
      doc.text(("LAPORAN " + title).toUpperCase(), pageWidth / 2, 35, { align: "center" });
    }

    function drawMetadata(y) {
      var metadata = [
        ["Nama KPM", profile.nama_kpm],
        ["Periode", period],
        ["Tanggal Cetak", printedAt.toLocaleDateString("id-ID")]
      ];
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(8.5);
      metadata.forEach(function (item, index) {
        var rowY = y + index * 4.5;
        doc.setFont("helvetica", "bold");
        doc.text(item[0], margin.left, rowY);
        doc.text(":", margin.left + 28, rowY);
        doc.setFont("helvetica", "normal");
        doc.text(String(item[1] || "-"), margin.left + 31, rowY);
      });
    }

    function footer() {
      var pageNumber = doc.internal.getCurrentPageInfo().pageNumber;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      doc.text("Halaman " + pageNumber, pageWidth - margin.right, pageHeight - 6, { align: "right" });
    }

    function drawMonthHeading(label, y) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(0, 0, 0);
      doc.setFillColor(232, 242, 234);
      doc.rect(margin.left, y, pageWidth - margin.left - margin.right, 10, "F");
      doc.text(String(label).toUpperCase(), pageWidth / 2, y + 6.5, { align: "center" });
      doc.setDrawColor(0, 158, 75);
      doc.setLineWidth(0.2);
      doc.line(margin.left, y + 10, pageWidth - margin.right, y + 10);
    }

    function columnStyles(headers) {
      var widths = columnWidths(headers, pageWidth - margin.left - margin.right);
      var result = {};
      widths.forEach(function (width, index) { result[index] = { cellWidth: width }; });
      return result;
    }

    var currentY = margin.top;
    var monthSections = [];
    sheets.forEach(function (sheet) {
      (sheet.pdfSections || []).forEach(function (section) {
        if (monthSections.indexOf(section.month) < 0) monthSections.push(section.month);
      });
    });
    monthSections.sort(function (left, right) {
      return monthSortValue(left, monthsShort) - monthSortValue(right, monthsShort);
    });
    if (!monthSections.length) monthSections.push("Periode yang dipilih");

    function drawSignature(signatureY) {
      var signatureX = pageWidth - margin.right - 62;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(0, 0, 0);
      doc.text(kampung + ", " + printedAt.toLocaleDateString("id-ID"), signatureX + 31, signatureY, { align: "center" });
      doc.text("Kader Pembangunan Manusia", signatureX + 31, signatureY + 5, { align: "center" });
      doc.setFont("helvetica", "bold");
      doc.text(String(profile.nama_kpm || ""), signatureX + 31, signatureY + 28, { align: "center" });
      doc.setDrawColor(120, 132, 122);
      doc.line(signatureX + 5, signatureY + 31, signatureX + 57, signatureY + 31);
    }

    // Warna rekap mengikuti peta warna Excel, ditambah satu status gabungan
    // yang hanya muncul di ringkasan. Salinan dibuat agar peta asal tidak
    // ikut berubah.
    var recapColors = {};
    Object.keys(statusColors).forEach(function (key) { recapColors[key] = statusColors[key]; });
    recapColors["Bumil KEK + Bumil RESTI"] = [255, 192, 0];
    function recapFill(status) {
      var match = Object.keys(recapColors).filter(function (key) {
        return key.toLowerCase() === String(status || "").toLowerCase();
      })[0];
      return match ? recapColors[match] : [255, 255, 255];
    }

    function drawMonthlyRecap(month) {
      if (type !== "monitoring") {
        var signatureY = currentY + 12;
        if (signatureY + 31 > pageHeight - margin.bottom) {
          doc.addPage("a4", "landscape");
          signatureY = margin.top + 12;
        }
        drawSignature(signatureY);
        return;
      }
      var recapRows = [];
      var recapStatusCount = 0;
      var recapTotal = 0;
      sheets.forEach(function (sheet) {
        var section = (sheet.pdfSections || []).filter(function (item) { return item.month === month; })[0];
        var summary = section ? section.summaryRows || [] : [];
        recapStatusCount = Math.max(recapStatusCount, summary.length);
        var categoryTotal = summary.reduce(function (total, row) { return total + Number(row[1] || 0); }, 0);
        recapTotal += categoryTotal;
        recapRows.push({ title: sheet.title, summary: summary, total: categoryTotal });
      });
      recapStatusCount = Math.max(recapStatusCount, 1);
      var recapColumnCount = 2 + recapStatusCount * 2;
      var recapHeader = [
        { content: "Kategori" },
        { content: "Status Kondisi", colSpan: recapStatusCount * 2 },
        { content: "Jumlah Sasaran" }
      ];
      var recapBody = recapRows.map(function (category) {
        var row = [category.title];
        category.summary.forEach(function (statusRow) {
          var status = statusRow[0];
          var displayStatus = status.replace("Bumil KEK + Bumil RESTI", "Bumil KEK & RESTI").toUpperCase();
          var fillColor = recapFill(status);
          row.push({ content: displayStatus, styles: { fillColor: fillColor } });
          row.push({ content: String(statusRow[1]), styles: { fillColor: fillColor, halign: "center" } });
        });
        while (row.length < recapColumnCount - 1) row.push("");
        row.push({ content: String(category.total), styles: { halign: "center" } });
        return row;
      });
      recapBody.push([{
        content: "Total Jumlah Sasaran",
        colSpan: recapColumnCount - 1,
        styles: { fillColor: [0, 158, 75], textColor: [255, 255, 255], fontStyle: "bold", halign: "center" }
      }, {
        content: String(recapTotal),
        styles: { fillColor: [0, 158, 75], textColor: [255, 255, 255], fontStyle: "bold", halign: "center" }
      }]);
      var recapAvailableWidth = pageWidth - margin.left - margin.right;
      var recapTableOptions = {
        head: [recapHeader],
        body: recapBody,
        startY: margin.top,
        margin: margin,
        tableWidth: recapAvailableWidth,
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 7.5,
          cellPadding: 1.2,
          overflow: "linebreak",
          valign: "middle",
          textColor: [0, 0, 0],
          lineColor: [205, 215, 207],
          lineWidth: 0.15
        },
        headStyles: {
          fillColor: [31, 94, 55],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          halign: "center",
          valign: "middle",
          fontSize: 7.5
        },
        columnStyles: recapColumnStyles(recapStatusCount, recapAvailableWidth),
        rowPageBreak: "avoid"
      };
      var measureDoc = new global.jspdf.jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      measureDoc.autoTable(recapTableOptions);
      var recapTableHeight = measureDoc.lastAutoTable.finalY - margin.top;
      var recapY = currentY;
      if (recapY + 7 + recapTableHeight + 12 + 31 > pageHeight - margin.bottom) {
        doc.addPage("a4", "landscape");
        recapY = margin.top;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(0, 0, 0);
      doc.text("REKAP SASARAN MENURUT KATEGORI DAN STATUS KONDISI - " + String(longMonthLabel(month, monthsShort, monthsLong)).toUpperCase(), margin.left, recapY + 4);
      recapTableOptions.startY = recapY + 7;
      recapTableOptions.didDrawPage = footer;
      doc.autoTable(recapTableOptions);
      drawSignature(doc.lastAutoTable.finalY + 12);
    }

    monthSections.forEach(function (month, monthIndex) {
      if (monthIndex > 0) doc.addPage("a4", "landscape");
      drawHeader();
      drawMetadata(42);
      drawMonthHeading("BULAN " + longMonthLabel(month, monthsShort, monthsLong), 57);
      currentY = 72;
      sheets.forEach(function (sheet) {
        var compactMonitoring = type === "monitoring";
        var section = (sheet.pdfSections || []).filter(function (item) { return item.month === month; })[0];
        if (!section && monthSections.length > 1) return;
        if (currentY > pageHeight - margin.bottom - 28) {
          doc.addPage("a4", "landscape");
          currentY = margin.top;
        }
        var numberedHeaders = compactMonitoring ? sheet.header : ["No."].concat(sheet.header);
        var body = section && section.body.length ? section.body : [[{
          content: "Tidak ada data pada periode ini.",
          colSpan: numberedHeaders.length,
          styles: { halign: "center" }
        }]];
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(0, 0, 0);
        doc.text(String(sheet.title).toUpperCase(), margin.left, currentY + 4);
        doc.autoTable({
          head: [numberedHeaders.map(function (cell) { return exportCell(cell); })],
          body: body,
          startY: currentY + 7,
          margin: margin,
          tableWidth: pageWidth - margin.left - margin.right,
          showHead: "everyPage",
          rowPageBreak: "avoid",
          theme: "grid",
          styles: {
            font: "helvetica",
            fontSize: compactMonitoring ? 7.5 : 8,
            cellPadding: compactMonitoring ? 1.15 : 1.4,
            overflow: "linebreak",
            valign: "middle",
            textColor: [38, 50, 56],
            lineColor: [205, 215, 207],
            lineWidth: 0.15
          },
          headStyles: {
            fillColor: [31, 94, 55],
            textColor: [255, 255, 255],
            fontStyle: "bold",
            halign: "center",
            valign: "middle",
            fontSize: compactMonitoring ? 7 : 8
          },
          alternateRowStyles: { fillColor: [244, 248, 244] },
          columnStyles: columnStyles(numberedHeaders),
          didDrawPage: footer
        });
        currentY = doc.lastAutoTable.finalY + 8;
      });
      drawMonthlyRecap(month);
    });
    return doc.output("blob");
  }

  global.EHDWPDF = {
    build: build,
    columnWidths: columnWidths,
    recapColumnStyles: recapColumnStyles,
    monthSortValue: monthSortValue,
    longMonthLabel: longMonthLabel
  };
}(window));
