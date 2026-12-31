(function (global) {
  "use strict";

  // Mesin pembuat dan pembaca workbook XLSX (ZIP + SpreadsheetML).
  // Aplikasi hanya menyuplai data lembar dan peta warna status.

  function esc(value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function excelStatusKey(value, colors) {
    var text = String(value || "").trim().toUpperCase();
    if (!text) return "";
    var keys = Object.keys(colors || {});
    var exact = keys.filter(function (key) { return key.toUpperCase() === text; })[0];
    if (exact) return exact;
    var status = text.split(" + ")[0].trim();
    return keys.filter(function (key) { return key.toUpperCase() === status; })[0] || "";
  }

  function escapeXml(value) {
    return esc(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&quot;/g, "&quot;").replace(/&#39;/g, "&apos;");
  }
  function exportCell(value) {
    if (value === undefined || value === null) return "";
    return Array.isArray(value) ? value.join(" + ") : typeof value === "object" ? JSON.stringify(value) : String(value);
  }
  function columnName(index) {
    var name = "";
    while (index > 0) {
      var remainder = (index - 1) % 26;
      name = String.fromCharCode(65 + remainder) + name;
      index = Math.floor((index - 1) / 26);
    }
    return name;
  }
  function utf8(value) {
    var encoded = unescape(encodeURIComponent(value));
    var bytes = new Uint8Array(encoded.length);
    for (var index = 0; index < encoded.length; index++) bytes[index] = encoded.charCodeAt(index);
    return bytes;
  }
  function joinBytes(parts) {
    var length = parts.reduce(function (sum, part) { return sum + part.length; }, 0);
    var result = new Uint8Array(length);
    var offset = 0;
    parts.forEach(function (part) { result.set(part, offset); offset += part.length; });
    return result;
  }
  function littleEndian(size, values) {
    var bytes = new Uint8Array(size);
    var view = new DataView(bytes.buffer);
    values.forEach(function (entry) {
      if (entry.size === 2) view.setUint16(entry.offset, entry.value, true);
      else view.setUint32(entry.offset, entry.value, true);
    });
    return bytes;
  }
  function crc32(bytes) {
    var crc = -1;
    for (var index = 0; index < bytes.length; index++) {
      crc ^= bytes[index];
      for (var bit = 0; bit < 8; bit++) crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ -1) >>> 0;
  }
  function zipFiles(files) {
    var localParts = [];
    var centralParts = [];
    var offset = 0;
    var now = new Date();
    var dosTime = now.getHours() << 11 | now.getMinutes() << 5 | Math.floor(now.getSeconds() / 2);
    var dosDate = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
    files.forEach(function (file) {
      var name = utf8(file.name);
      var content = utf8(file.content);
      var checksum = crc32(content);
      var local = littleEndian(30, [
        { offset: 0, size: 4, value: 0x04034b50 }, { offset: 4, size: 2, value: 20 },
        { offset: 6, size: 2, value: 0x0800 }, { offset: 8, size: 2, value: 0 },
        { offset: 10, size: 2, value: dosTime }, { offset: 12, size: 2, value: dosDate },
        { offset: 14, size: 4, value: checksum }, { offset: 18, size: 4, value: content.length },
        { offset: 22, size: 4, value: content.length }, { offset: 26, size: 2, value: name.length },
        { offset: 28, size: 2, value: 0 }
      ]);
      localParts.push(local, name, content);
      var central = littleEndian(46, [
        { offset: 0, size: 4, value: 0x02014b50 }, { offset: 4, size: 2, value: 20 },
        { offset: 6, size: 2, value: 20 }, { offset: 8, size: 2, value: 0x0800 },
        { offset: 10, size: 2, value: 0 }, { offset: 12, size: 2, value: dosTime },
        { offset: 14, size: 2, value: dosDate }, { offset: 16, size: 4, value: checksum },
        { offset: 20, size: 4, value: content.length }, { offset: 24, size: 4, value: content.length },
        { offset: 28, size: 2, value: name.length }, { offset: 30, size: 2, value: 0 },
        { offset: 32, size: 2, value: 0 }, { offset: 34, size: 2, value: 0 },
        { offset: 36, size: 2, value: 0 }, { offset: 38, size: 4, value: 0 },
        { offset: 42, size: 4, value: offset }
      ]);
      centralParts.push(central, name);
      offset += local.length + name.length + content.length;
    });
    var centralDirectory = joinBytes(centralParts);
    var end = littleEndian(22, [
      { offset: 0, size: 4, value: 0x06054b50 }, { offset: 4, size: 2, value: 0 },
      { offset: 6, size: 2, value: 0 }, { offset: 8, size: 2, value: files.length },
      { offset: 10, size: 2, value: files.length }, { offset: 12, size: 4, value: centralDirectory.length },
      { offset: 16, size: 4, value: offset }, { offset: 20, size: 2, value: 0 }
    ]);
    return joinBytes(localParts.concat([centralDirectory, end]));
  }
  function build(sheets, options) {
    var files = [];
    var sheetOverrides = sheets.map(function (_, index) {
      return '<Override PartName="/xl/worksheets/sheet' + (index + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
    }).join("");
    files.push({ name: "[Content_Types].xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheetOverrides + "</Types>" });
    files.push({ name: "_rels/.rels", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ name: "xl/workbook.xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (sheet, index) {
      return '<sheet name="' + escapeXml(sheet.name.slice(0, 31)) + '" sheetId="' + (index + 1) + '" r:id="rId' + (index + 1) + '"/>';
    }).join("") + '</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>' });
    files.push({ name: "xl/_rels/workbook.xml.rels", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (_, index) {
      return '<Relationship Id="rId' + (index + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (index + 1) + '.xml"/>';
    }).join("") + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
    files.push({ name: "xl/styles.xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="11"/><color rgb="FF263238"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font><font><sz val="11"/><color rgb="FF263238"/><name val="Segoe UI Symbol"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FF263238"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF166534"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F5E9"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDECEC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD7E1D8"/></left><right style="thin"><color rgb="FFD7E1D8"/></right><top style="thin"><color rgb="FFD7E1D8"/></top><bottom style="thin"><color rgb="FFD7E1D8"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0"><alignment horizontal="justify" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="1"><dxf><font><b/><color rgb="FF1B5E20"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFEAF8EC"/><bgColor indexed="64"/></patternFill></fill></dxf></dxfs><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>' });
    var statusColors = (options && options.statusColors) || {};
    var statusStyles = {};
    var statusFills = "";
    var statusCellStyles = "";
    Object.keys(statusColors).forEach(function (status, index) {
      var rgb = statusColors[status].map(function (value) { return value.toString(16).padStart(2, "0"); }).join("").toUpperCase();
      statusStyles[status] = 6 + index;
      statusFills += '<fill><patternFill patternType="solid"><fgColor rgb="FF' + rgb + '"/><bgColor rgb="FF' + rgb + '"/></patternFill></fill>';
      statusCellStyles += '<xf numFmtId="49" fontId="0" fillId="' + (5 + index) + '" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>';
    });
    files[files.length - 1].content = files[files.length - 1].content
      .replace('<fills count="5">', '<fills count="' + (5 + Object.keys(statusColors).length) + '">')
      .replace('</fills>', statusFills + '</fills>')
      .replace('<cellXfs count="5">', '<cellXfs count="' + (6 + Object.keys(statusColors).length) + '">')
      .replace('</cellXfs>', '<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' + statusCellStyles + '</cellXfs>');
    files[files.length - 1].content = files[files.length - 1].content.replace(
      /<dxfs count="1">[\s\S]*?<\/dxfs>/,
      '<dxfs count="1"><dxf><fill><patternFill patternType="solid"><fgColor rgb="FF6FD45E"/><bgColor rgb="FF6FD45E"/></patternFill></fill></dxf></dxfs>'
    ).replace(/<bgColor indexed="64"\/>/g, "");
    sheets.forEach(function (sheet, sheetIndex) {
      var rowCount = sheet.rows.length;
      var columnCount = sheet.rows.reduce(function (maximum, row) { return Math.max(maximum, row.length); }, 1);
      var lastColumn = columnName(columnCount);
      var lastRow = Math.max(rowCount, 1);
      var columnWidths = [];
      for (var columnIndex = 0; columnIndex < columnCount; columnIndex++) {
        var maximumLength = 0;
        sheet.rows.forEach(function (row) {
          maximumLength = Math.max(maximumLength, exportCell(row[columnIndex]).split(/\r?\n/).reduce(function (maximum, line) { return Math.max(maximum, line.length); }, 0));
        });
        var configuredWidth = sheet.columnWidths && sheet.columnWidths[columnIndex];
        var calculatedWidth = Math.ceil(maximumLength * 1.05 + 3);
        columnWidths.push(configuredWidth || Math.max(columnIndex === 0 ? 15 : 12, Math.min(36, calculatedWidth)));
      }
      var columns = columnWidths.map(function (width, index) {
        return '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + width + '" customWidth="1"/>';
      }).join("");
      var rows = sheet.rows.map(function (row, rowIndex) {
        var baseHeight = rowIndex === 0 ? 22 : 19;
        var rowHeight = baseHeight;
        row.forEach(function (cell, cellIndex) {
          var width = columnWidths[cellIndex] || 12;
          var lines = exportCell(cell).split(/\r?\n/).reduce(function (sum, line) { return sum + Math.max(1, Math.ceil(line.length / Math.max(8, width - 2))); }, 0);
          rowHeight = Math.max(rowHeight, Math.min(48, lines * 13 + 6));
        });
        return '<row r="' + (rowIndex + 1) + '" ht="' + rowHeight + '" customHeight="1">' + row.map(function (cell, cellIndex) {
          var text = escapeXml(exportCell(cell));
          var formula = sheet.formulas && sheet.formulas[(rowIndex + 1) + ":" + (cellIndex + 1)];
          var statusStyle = sheet.statusColumnIndex === cellIndex ? statusStyles[excelStatusKey(cell, statusColors)] : 0;
          var bodyValue = exportCell(cell).toUpperCase();
          var style = rowIndex === 0 ? 1 : statusStyle || (sheet.indicatorStartColumn && cellIndex + 1 >= sheet.indicatorStartColumn
            ? bodyValue === "MENDAPAT" ? 3 : bodyValue === "TIDAK MENDAPAT" ? 4 : 5
            : 5);
          if (formula) return '<c r="' + columnName(cellIndex + 1) + (rowIndex + 1) + '" s="' + (style || 5) + '"><f>' + escapeXml(formula) + "</f></c>";
          var value = rowIndex === 0 ? cellIndex === 0 ? "Status Cek" : text : cellIndex === 0 ? "BELUM CEK" : escapeXml(bodyValue);
          return '<c r="' + columnName(cellIndex + 1) + (rowIndex + 1) + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + value + "</t></is></c>";
        }).join("") + "</row>";
      }).join("");
      var validations = [];
      if (rowCount > 1) {
        validations.push({ type: "list", allowBlank: false, sqref: "A2:A" + lastRow, formula1: '"BELUM CEK,CEK"' });
      }
      (sheet.dataValidations || []).forEach(function (item) {
        if (item && item.sqref) validations.push(item);
      });
      var validation = validations.length
        ? '<dataValidations count="' + validations.length + '">' + validations.map(function (item) {
          var attributes = ' type="' + escapeXml(item.type || "list") + '"';
          if (item.operator) attributes += ' operator="' + escapeXml(item.operator) + '"';
          attributes += ' allowBlank="' + (item.allowBlank === false ? "0" : "1") + '"';
          attributes += ' showInputMessage="' + (item.showInputMessage === false ? "0" : "1") + '"';
          attributes += ' showErrorMessage="' + (item.showErrorMessage === false ? "0" : "1") + '"';
          if (item.errorTitle) attributes += ' errorTitle="' + escapeXml(item.errorTitle) + '"';
          if (item.error) attributes += ' error="' + escapeXml(item.error) + '"';
          if (item.promptTitle) attributes += ' promptTitle="' + escapeXml(item.promptTitle) + '"';
          if (item.prompt) attributes += ' prompt="' + escapeXml(item.prompt) + '"';
          var body = "";
          if (item.formula1 !== undefined && item.formula1 !== "") body += '<formula1>' + escapeXml(item.formula1) + "</formula1>";
          if (item.formula2 !== undefined && item.formula2 !== "") body += '<formula2>' + escapeXml(item.formula2) + "</formula2>";
          return '<dataValidation' + attributes + ' sqref="' + escapeXml(item.sqref) + '">' + body + "</dataValidation>";
        }).join("") + "</dataValidations>"
        : "";
      var formatting = rowCount > 1
        ? '<conditionalFormatting sqref="A2:' + lastColumn + lastRow + '"><cfRule type="expression" dxfId="0" priority="1"><formula>$A2="CEK"</formula></cfRule></conditionalFormatting>'
        : "";
      var autoFilter = '<autoFilter ref="A1:' + lastColumn + lastRow + '"/>';
      files.push({ name: "xl/worksheets/sheet" + (sheetIndex + 1) + ".xml", content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="19"/><cols>' + columns + '</cols><sheetData>' + rows + "</sheetData>" + autoFilter + formatting + validation + "</worksheet>" });
    });
    return zipFiles(files);
  }
  function xmlDocument(text, label) {
    var documentNode = new DOMParser().parseFromString(text, "application/xml");
    if (documentNode.getElementsByTagName("parsererror").length) throw new Error("Struktur " + label + " tidak valid.");
    return documentNode;
  }
  function spreadsheetColumnIndex(reference) {
    var letters = String(reference || "").match(/^[A-Z]+/i);
    if (!letters) throw new Error("File Excel memiliki alamat sel yang tidak valid.");
    return letters[0].toUpperCase().split("").reduce(function (index, letter) {
      return index * 26 + letter.charCodeAt(0) - 64;
    }, 0) - 1;
  }
  function unzipSpreadsheet(file) {
    if (file.size > 25 * 1024 * 1024) return Promise.reject(new Error("Ukuran file maksimal 25 MB."));
    var fileBuffer;
    if (typeof file.arrayBuffer === "function") fileBuffer = file.arrayBuffer();
    else fileBuffer = new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = function () { reject(reader.error || new Error("File Excel tidak dapat dibaca.")); };
      reader.readAsArrayBuffer(file);
    });
    return fileBuffer.then(function (buffer) {
      var bytes = new Uint8Array(buffer);
      var view = new DataView(buffer);
      var minimumOffset = Math.max(0, bytes.length - 65557);
      var endOffset = -1;
      for (var index = bytes.length - 22; index >= minimumOffset; index--) {
        if (view.getUint32(index, true) === 0x06054b50 && index + 22 + view.getUint16(index + 20, true) === bytes.length) { endOffset = index; break; }
      }
      if (endOffset < 0) throw new Error("File bukan Excel (.xlsx) yang valid.");
      if (view.getUint16(endOffset + 4, true) || view.getUint16(endOffset + 6, true)) throw new Error("File Excel multi-disk tidak didukung.");
      var entries = view.getUint16(endOffset + 10, true);
      var directoryOffset = view.getUint32(endOffset + 16, true);
      if (entries === 0xffff || directoryOffset === 0xffffffff) throw new Error("File Excel ini terlalu besar untuk diimpor.");
      var decoder = new TextDecoder("utf-8");
      var files = {};
      var cursor = directoryOffset;
      var expandedSize = 0;
      var tasks = [];
      for (var entryIndex = 0; entryIndex < entries; entryIndex++) {
        if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Struktur file Excel rusak.");
        var flags = view.getUint16(cursor + 8, true);
        var method = view.getUint16(cursor + 10, true);
        var compressedSize = view.getUint32(cursor + 20, true);
        var uncompressedSize = view.getUint32(cursor + 24, true);
        var nameLength = view.getUint16(cursor + 28, true);
        var extraLength = view.getUint16(cursor + 30, true);
        var commentLength = view.getUint16(cursor + 32, true);
        var localOffset = view.getUint32(cursor + 42, true);
        var name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
        if (flags & 1) throw new Error("File Excel terenkripsi tidak dapat diimpor.");
        if (method !== 0 && method !== 8) throw new Error("Metode kompresi file Excel tidak didukung.");
        expandedSize += uncompressedSize;
        if (expandedSize > 100 * 1024 * 1024) throw new Error("Ukuran isi file Excel terlalu besar.");
        if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error("Isi file Excel rusak.");
        var localNameLength = view.getUint16(localOffset + 26, true);
        var localExtraLength = view.getUint16(localOffset + 28, true);
        var dataOffset = localOffset + 30 + localNameLength + localExtraLength;
        if (dataOffset + compressedSize > bytes.length) throw new Error("Isi file Excel terpotong.");
        var compressed = bytes.slice(dataOffset, dataOffset + compressedSize);
        var task;
        if (method === 0) task = Promise.resolve(compressed);
        else if (typeof DecompressionStream === "function") {
          task = new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer()
            .then(function (result) { return new Uint8Array(result); });
        } else {
          throw new Error("Perangkat ini belum mendukung pembacaan file Excel terkompresi.");
        }
        (function (entryName, expectedSize, entryTask) {
          tasks.push(entryTask.then(function (content) {
            if (content.length !== expectedSize) throw new Error("Isi file Excel tidak sesuai ukuran.");
            files[entryName] = decoder.decode(content);
          }));
        }(name, uncompressedSize, task));
        cursor += 46 + nameLength + extraLength + commentLength;
      }
      return Promise.all(tasks).then(function () { return files; });
    });
  }
  function parseSpreadsheetRows(xml, sharedStrings) {
    var documentNode = xmlDocument(xml, "lembar Excel");
    return Array.prototype.map.call(documentNode.getElementsByTagNameNS("*", "row"), function (rowNode) {
      var row = [];
      Array.prototype.forEach.call(rowNode.getElementsByTagNameNS("*", "c"), function (cell) {
        var column = spreadsheetColumnIndex(cell.getAttribute("r"));
        var type = cell.getAttribute("t");
        var valueNode = cell.getElementsByTagNameNS("*", "v")[0];
        var value = valueNode ? valueNode.textContent : "";
        if (type === "inlineStr") {
          var textNodes = cell.getElementsByTagNameNS("*", "t");
          value = Array.prototype.map.call(textNodes, function (textNode) { return textNode.textContent; }).join("");
        } else if (type === "s") {
          value = sharedStrings[Number(value)] || "";
        } else if (type === "b") {
          value = value === "1" ? "TRUE" : "FALSE";
        }
        row[column] = value;
      });
      return row;
    });
  }
  function readSpreadsheet(file) {
    return unzipSpreadsheet(file).then(function (files) {
      if (!files["xl/workbook.xml"]) throw new Error("File Excel tidak memiliki daftar lembar.");
      var workbook = xmlDocument(files["xl/workbook.xml"], "daftar lembar");
      var relationships = {};
      if (files["xl/_rels/workbook.xml.rels"]) {
        var relDoc = xmlDocument(files["xl/_rels/workbook.xml.rels"], "relasi lembar");
        Array.prototype.forEach.call(relDoc.getElementsByTagNameNS("*", "Relationship"), function (relation) {
          relationships[relation.getAttribute("Id")] = relation.getAttribute("Target");
        });
      }
      var sharedStrings = [];
      if (files["xl/sharedStrings.xml"]) {
        var strings = xmlDocument(files["xl/sharedStrings.xml"], "teks bersama");
        sharedStrings = Array.prototype.map.call(strings.getElementsByTagNameNS("*", "si"), function (item) {
          return Array.prototype.map.call(item.getElementsByTagNameNS("*", "t"), function (textNode) { return textNode.textContent; }).join("");
        });
      }
      var sheets = Array.prototype.map.call(workbook.getElementsByTagNameNS("*", "sheet"), function (sheet, index) {
        var relationId = sheet.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || sheet.getAttribute("r:id");
        var target = relationships[relationId] || ("worksheets/sheet" + (index + 1) + ".xml");
        target = target.replace(/^\/+/, "");
        if (target.indexOf("xl/") !== 0) target = "xl/" + target.replace(/^(?:\.\.\/)+/, "");
        if (!files[target]) throw new Error("Lembar " + sheet.getAttribute("name") + " tidak ditemukan di file Excel.");
        return { name: sheet.getAttribute("name"), rows: parseSpreadsheetRows(files[target], sharedStrings) };
      });
      return sheets;
    });
  }

  global.EHDWXLSX = {
    build: build,
    read: readSpreadsheet,
    helpers: {
      escapeXml: escapeXml,
      cellText: exportCell,
      columnName: columnName,
      crc32: crc32,
      utf8: utf8,
      zipFiles: zipFiles,
      statusKey: excelStatusKey
    }
  };
}(window));
