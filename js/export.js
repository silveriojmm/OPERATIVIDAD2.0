'use strict';

/* ==================================================================
   export.js — All export functionality
   DN Z45 Operatividad Dashboard
   ================================================================== */

// ------------------------------------------------------------------
// Helper: Show toast notification
// ------------------------------------------------------------------
function _exportToast(message, type) {
  type = type || 'success';
  if (typeof showToast === 'function') {
    showToast(message, type);
    return;
  }
  // Fallback toast
  var toast = document.createElement('div');
  var bgColor = type === 'error' ? 'rgba(253,98,94,0.95)' :
                type === 'warning' ? 'rgba(212,160,23,0.95)' :
                'rgba(97,216,0,0.95)';
  toast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:99999;padding:12px 20px;' +
    'border-radius:10px;color:#fff;font-size:0.85rem;font-weight:600;' +
    'background:' + bgColor + ';box-shadow:0 4px 20px rgba(0,0,0,0.3);' +
    'animation:fadeInUp 0.3s ease;max-width:360px';
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(function () {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(function () { toast.remove(); }, 300);
  }, 3000);
}

// ------------------------------------------------------------------
// Helper: Get filtered data for export
// ------------------------------------------------------------------
function getExportData() {
  if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) {
    return { indicators: [], departments: [], rows: [] };
  }

  var currentDept = DN.STATE.currentDept;
  var categoryFilter = DN.STATE.categoryFilter;
  var data = DN.STATE.data;

  // Filter indicators
  var indicators = DN.INDICATORS.filter(function (ind) {
    if (categoryFilter && categoryFilter !== 'ALL' && ind.category !== categoryFilter) return false;
    return true;
  });

  // Filter departments
  var departments = DN.DEPARTMENTS.filter(function (dept) {
    if (currentDept && currentDept !== 'ALL' && dept.key !== currentDept) return false;
    return true;
  });

  // Build rows
  var rows = indicators.map(function (ind) {
    var row = {
      key: ind.key,
      name: ind.name,
      category: ind.category,
      departments: {}
    };

    departments.forEach(function (dept) {
      var d = data[ind.key] && data[ind.key][dept.key];
      row.departments[dept.key] = {
        s1: d ? (parseFloat(d.s1) || 0) : 0,
        s2: d ? (parseFloat(d.s2) || 0) : 0
      };
    });

    // Totals
    var totalS1 = 0, totalS2 = 0;
    departments.forEach(function (dept) {
      totalS1 += row.departments[dept.key].s1;
      totalS2 += row.departments[dept.key].s2;
    });
    row.totalS1 = totalS1;
    row.totalS2 = totalS2;
    row.diff = totalS2 - totalS1;
    row.pctChange = totalS1 > 0 ? ((totalS2 - totalS1) / totalS1 * 100).toFixed(1) : '0.0';

    return row;
  });

  return {
    indicators: indicators,
    departments: departments,
    rows: rows,
    generatedAt: new Date().toLocaleString('es-DO')
  };
}

// ------------------------------------------------------------------
// Helper: Trigger file download
// ------------------------------------------------------------------
function _downloadFile(content, filename, mimeType) {
  var blob = new Blob([content], { type: mimeType });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

// ------------------------------------------------------------------
// Export to CSV
// ------------------------------------------------------------------
function exportCSV() {
  try {
    var exportData = getExportData();
    if (!exportData.rows.length) {
      _exportToast('No hay datos para exportar', 'warning');
      return;
    }

    // Build CSV header
    var headers = ['Indicador', 'Categoria'];
    exportData.departments.forEach(function (dept) {
      headers.push(dept.short + ' S1');
      headers.push(dept.short + ' S2');
    });
    headers.push('Total S1', 'Total S2', 'Diferencia', '% Cambio');

    var csvLines = [headers.join(',')];

    // Build data rows
    exportData.rows.forEach(function (row) {
      var cells = [
        '"' + row.name.replace(/"/g, '""') + '"',
        row.category
      ];
      exportData.departments.forEach(function (dept) {
        cells.push(row.departments[dept.key].s1);
        cells.push(row.departments[dept.key].s2);
      });
      cells.push(row.totalS1, row.totalS2, row.diff, row.pctChange);
      csvLines.push(cells.join(','));
    });

    var csv = '\uFEFF' + csvLines.join('\n'); // BOM for Excel
    _downloadFile(csv, 'operatividad_z45.csv', 'text/csv;charset=utf-8');
    _exportToast('CSV exportado exitosamente', 'success');

  } catch (e) {
    console.error('[export] CSV error:', e);
    _exportToast('Error al exportar CSV: ' + e.message, 'error');
  }
}

// ------------------------------------------------------------------
// Export to Excel (using SheetJS)
// ------------------------------------------------------------------
function exportExcel() {
  try {
    if (typeof XLSX === 'undefined') {
      _exportToast('Libreria XLSX no disponible. Recargue la pagina e intente de nuevo.', 'error');
      return;
    }

    var exportData = getExportData();
    if (!exportData.rows.length) {
      _exportToast('No hay datos para exportar', 'warning');
      return;
    }

    var wb = XLSX.utils.book_new();

    // Sheet 1: Resumen
    var summaryData = [
      ['OPERATIVIDAD DN Z45 - Resumen Ejecutivo'],
      ['Generado:', exportData.generatedAt],
      [],
      ['Indicador', 'Categoria', 'Total S1', 'Total S2', 'Diferencia', '% Cambio']
    ];
    exportData.rows.forEach(function (row) {
      summaryData.push([row.name, row.category, row.totalS1, row.totalS2, row.diff, parseFloat(row.pctChange)]);
    });
    var ws1 = XLSX.utils.aoa_to_sheet(summaryData);
    ws1['!cols'] = [{ wch: 35 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }];
    XLSX.utils.book_append_sheet(wb, ws1, 'Resumen');

    // Sheet 2: Por Departamento
    var deptHeaders = ['Indicador', 'Categoria'];
    exportData.departments.forEach(function (dept) {
      deptHeaders.push(dept.short + ' S1');
      deptHeaders.push(dept.short + ' S2');
    });
    var deptData = [deptHeaders];
    exportData.rows.forEach(function (row) {
      var cells = [row.name, row.category];
      exportData.departments.forEach(function (dept) {
        cells.push(row.departments[dept.key].s1);
        cells.push(row.departments[dept.key].s2);
      });
      deptData.push(cells);
    });
    var ws2 = XLSX.utils.aoa_to_sheet(deptData);
    var ws2Cols = [{ wch: 35 }, { wch: 14 }];
    exportData.departments.forEach(function () {
      ws2Cols.push({ wch: 10 });
      ws2Cols.push({ wch: 10 });
    });
    ws2['!cols'] = ws2Cols;
    XLSX.utils.book_append_sheet(wb, ws2, 'Por Departamento');

    // Sheet 3: Detalle
    createExcelSheet(wb, 'Detalle', exportData);

    XLSX.writeFile(wb, 'operatividad_z45.xlsx');
    _exportToast('Excel exportado exitosamente', 'success');

  } catch (e) {
    console.error('[export] Excel error:', e);
    _exportToast('Error al exportar Excel: ' + e.message, 'error');
  }
}

// ------------------------------------------------------------------
// Helper: Create Excel sheet from data
// ------------------------------------------------------------------
function createExcelSheet(wb, name, data) {
  if (typeof XLSX === 'undefined') return;

  var detailData = [
    ['DETALLE - Operatividad DN Z45'],
    ['Fecha:', data.generatedAt],
    [],
    ['Departamento', 'Indicador', 'Categoria', 'S1', 'S2', 'Diferencia', '% Cambio']
  ];

  data.departments.forEach(function (dept) {
    data.rows.forEach(function (row) {
      var d = row.departments[dept.key];
      var diff = d.s2 - d.s1;
      var pct = d.s1 > 0 ? ((diff / d.s1) * 100).toFixed(1) : '0.0';
      detailData.push([dept.name, row.name, row.category, d.s1, d.s2, diff, parseFloat(pct)]);
    });
    detailData.push([]); // Empty row between departments
  });

  var ws = XLSX.utils.aoa_to_sheet(detailData);
  ws['!cols'] = [{ wch: 22 }, { wch: 35 }, { wch: 14 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, ws, name);
}

// ------------------------------------------------------------------
// Export to PDF — Análisis Comparativo por Departamento
// Matches the official Word document format
// ------------------------------------------------------------------
function exportPDF() {
  try {
    var exportData = getExportData();
    if (!exportData.rows.length) {
      _exportToast('No hay datos para exportar', 'warning');
      return;
    }

    // Try jsPDF first for proper document format
    if (typeof window.jspdf !== 'undefined' && window.jspdf.jsPDF) {
      _exportToast('Generando documento PDF...', 'warning');
      _generateStructuredPDF(exportData);
      return;
    }

    // Fallback to html2canvas screenshot
    if (typeof html2canvas === 'undefined') {
      _exportToast('Librerias de exportacion no disponibles. Recargue la pagina.', 'error');
      return;
    }

    _exportToast('Generando imagen del dashboard...', 'warning');
    var target = document.getElementById('main-content');
    if (!target) {
      _exportToast('Contenido no encontrado para exportar', 'error');
      return;
    }

    html2canvas(target, {
      backgroundColor: '#0a0e17', scale: 2, useCORS: true, logging: false,
      width: target.scrollWidth, height: target.scrollHeight
    }).then(function (canvas) {
      var link = document.createElement('a');
      link.download = 'operatividad_z45.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      _exportToast('Imagen exportada exitosamente', 'success');
    }).catch(function (err) {
      console.error('[export] html2canvas error:', err);
      _exportToast('Error al generar imagen: ' + err.message, 'error');
    });

  } catch (e) {
    console.error('[export] PDF error:', e);
    _exportToast('Error al exportar: ' + e.message, 'error');
  }
}

// ------------------------------------------------------------------
// Generate structured PDF matching the Word document format
// ------------------------------------------------------------------
function _generateStructuredPDF(exportData) {
  try {
    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF('p', 'mm', 'letter');
    var pageWidth = doc.internal.pageSize.getWidth();
    var margin = 15;
    var contentWidth = pageWidth - margin * 2;
    var y = margin;

    // Get date range from filter inputs
    var s1Start = document.getElementById('s1-start');
    var s1End = document.getElementById('s1-end');
    var s2Start = document.getElementById('s2-start');
    var s2End = document.getElementById('s2-end');
    var s1Range = (s1Start && s1Start.value && s1End && s1End.value) ?
      'DEL ' + s1Start.value.replace(/-/g, '/') + ' AL ' + s1End.value.replace(/-/g, '/') : 'SEMANA 1';
    var s2Range = (s2Start && s2Start.value && s2End && s2End.value) ?
      'DEL ' + s2Start.value.replace(/-/g, '/') + ' AL ' + s2End.value.replace(/-/g, '/') : 'SEMANA 2';

    // ---- COVER / TITLE SECTION ----
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text('Santo Domingo, D.N. ' + new Date().toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' }), pageWidth - margin, y, { align: 'right' });
    y += 12;

    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.setFont(undefined, 'bold');
    doc.text('ANÁLISIS COMPARATIVO DE INCIDENCIAS POR DEPARTAMENTO', pageWidth / 2, y, { align: 'center' });
    y += 6;
    doc.setFontSize(11);
    doc.text('ENTRE LAS SEMANAS ' + s1Range + ' Y ' + s2Range, pageWidth / 2, y, { align: 'center' });
    y += 10;

    // Separator line
    doc.setDrawColor(180, 150, 50);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 8;

    // ---- DEPARTMENT TABLES ----
    var departments = exportData.departments;
    var indicators = exportData.rows;

    departments.forEach(function (dept, deptIdx) {
      // Check if we need a new page
      if (y > 240) {
        doc.addPage();
        y = margin;
      }

      // Department header
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(30, 60, 120);
      doc.text('DEPARTAMENTO ' + dept.short, margin, y);
      y += 7;

      // Table header
      doc.setFontSize(8);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(255);
      doc.setFillColor(30, 60, 120);
      doc.rect(margin, y - 3, contentWidth, 6, 'F');

      var colWidths = [8, 60, 28, 28, contentWidth - 124 - 8 - 60 - 28 - 28];
      var headers = ['NO.', 'INDICADORES', 'SEMANA DEL ' + s1Range, 'SEMANA DEL ' + s2Range, 'DIFERENCIA PORCENTUAL'];
      var x = margin;
      headers.forEach(function (h, i) {
        doc.setTextColor(255);
        doc.text(h, x + 1, y, { maxWidth: colWidths[i] - 2 });
        x += colWidths[i];
      });
      y += 5;

      // Table rows
      doc.setFont(undefined, 'normal');
      indicators.forEach(function (row, idx) {
        if (y > 260) {
          doc.addPage();
          y = margin;
          // Repeat header
          doc.setFontSize(8);
          doc.setFont(undefined, 'bold');
          doc.setFillColor(30, 60, 120);
          doc.rect(margin, y - 3, contentWidth, 6, 'F');
          var hx = margin;
          headers.forEach(function (h, i) {
            doc.setTextColor(255);
            doc.text(h, hx + 1, y, { maxWidth: colWidths[i] - 2 });
            hx += colWidths[i];
          });
          y += 5;
          doc.setFont(undefined, 'normal');
        }

        // Alternating row color
        if (idx % 2 === 0) {
          doc.setFillColor(240, 242, 248);
          doc.rect(margin, y - 3, contentWidth, 5, 'F');
        }

        var d = row.departments[dept.key];
        var diff = d.s2 - d.s1;
        var pct = d.s1 > 0 ? ((diff / d.s1) * 100) : (d.s2 > 0 ? 100 : 0);
        var pctStr = (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%';

        // Color code the percentage
        if (pct > 0) doc.setTextColor(0, 120, 0);
        else if (pct < 0) doc.setTextColor(180, 0, 0);
        else doc.setTextColor(80, 80, 80);

        x = margin;
        doc.setTextColor(80);
        doc.text(String(idx + 1), x + 1, y);
        x += colWidths[0];

        doc.setTextColor(40);
        doc.text(row.name, x + 1, y, { maxWidth: colWidths[1] - 2 });
        x += colWidths[1];

        doc.setTextColor(60);
        doc.text(String(d.s1), x + 1, y, { maxWidth: colWidths[2] - 2, align: 'center' });
        x += colWidths[2];

        doc.text(String(d.s2), x + 1, y, { maxWidth: colWidths[3] - 2, align: 'center' });
        x += colWidths[3];

        // Color-code percentage
        if (pct > 0) doc.setTextColor(0, 120, 0);
        else if (pct < 0) doc.setTextColor(180, 0, 0);
        else doc.setTextColor(80, 80, 80);
        doc.text(pctStr, x + 1, y, { maxWidth: colWidths[4] - 2, align: 'center' });

        y += 5;
      });

      // Bottom border for table
      doc.setDrawColor(30, 60, 120);
      doc.setLineWidth(0.3);
      doc.line(margin, y - 2, pageWidth - margin, y - 2);
      y += 8;
    });

    // ---- FOOTER ON EACH PAGE ----
    var totalPages = doc.internal.getNumberOfPages();
    for (var i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(7);
      doc.setTextColor(120);
      doc.text('SISTEMA DE OPERATIVIDAD — DIRECCIÓN CENTRAL DE ANÁLISIS Y DOCUMENTACIÓN DELICTIVA', margin, doc.internal.pageSize.getHeight() - 8);
      doc.text('Página ' + i + ' de ' + totalPages, pageWidth - margin, doc.internal.pageSize.getHeight() - 8, { align: 'right' });
    }

    // Save
    doc.save('analisis_comparativo_incidencias.pdf');
    _exportToast('PDF generado exitosamente', 'success');

  } catch (e) {
    console.error('[export] Structured PDF error:', e);
    _exportToast('Error al generar PDF: ' + e.message, 'error');
  }
}

// ------------------------------------------------------------------
// Generate PowerPoint (using PptxGenJS)
// ------------------------------------------------------------------
function generatePPT() {
  try {
    if (typeof PptxGenJS === 'undefined') {
      _exportToast('Libreria PptxGenJS no disponible. Recargue la pagina e intente de nuevo.', 'error');
      return;
    }

    var exportData = getExportData();
    if (!exportData.rows.length) {
      _exportToast('No hay datos para generar la presentacion', 'warning');
      return;
    }

    _exportToast('Generando presentacion PowerPoint...', 'warning');

    var pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE';
    pptx.author = 'DN Z45 Dashboard';
    pptx.title = 'Operatividad DN Z45';

    // Slide 1: Title slide
    var slide1 = pptx.addSlide();
    slide1.background = { color: '0A0E17' };
    slide1.addText('OPERATIVIDAD DN Z45', {
      x: 0.8, y: 1.5, w: '80%', h: 1.2,
      fontSize: 36, color: 'D4A017', bold: true, fontFace: 'Arial'
    });
    slide1.addText('Direccion Central de Analisis y Documentacion Delictiva, P.N.', {
      x: 0.8, y: 2.7, w: '80%', h: 0.6,
      fontSize: 16, color: 'B0B0B0', fontFace: 'Arial'
    });
    slide1.addText('Generado: ' + exportData.generatedAt, {
      x: 0.8, y: 3.5, w: '80%', h: 0.5,
      fontSize: 12, color: '808080', fontFace: 'Arial'
    });
    // Decorative line
    slide1.addShape(pptx.ShapeType.rect, {
      x: 0.8, y: 2.5, w: 4, h: 0.03,
      fill: { color: 'D4A017' }
    });

    // Slide 2: Executive Summary
    var slide2 = pptx.addSlide();
    slide2.background = { color: '0F1320' };
    slide2.addText('RESUMEN EJECUTIVO', {
      x: 0.5, y: 0.3, w: '90%', h: 0.6,
      fontSize: 22, color: 'D4A017', bold: true, fontFace: 'Arial'
    });

    // Summary metrics
    var totalOpsS1 = 0, totalOpsS2 = 0;
    exportData.rows.forEach(function (row) {
      totalOpsS1 += row.totalS1;
      totalOpsS2 += row.totalS2;
    });
    var totalDiff = totalOpsS2 - totalOpsS1;
    var totalPct = totalOpsS1 > 0 ? ((totalDiff / totalOpsS1) * 100).toFixed(1) : '0.0';

    var summaryRows = [
      [{ text: 'Metrica', options: { bold: true, color: 'D4A017' } },
       { text: 'S1 (Base)', options: { bold: true, color: '118DFF' } },
       { text: 'S2 (Actual)', options: { bold: true, color: '61D800' } },
       { text: 'Diferencia', options: { bold: true, color: 'B0B0B0' } },
       { text: '% Cambio', options: { bold: true, color: 'B0B0B0' } }],
      ['Total Operaciones', totalOpsS1.toLocaleString(), totalOpsS2.toLocaleString(),
       (totalDiff >= 0 ? '+' : '') + totalDiff.toLocaleString(), totalPct + '%']
    ];

    slide2.addTable(summaryRows, {
      x: 0.5, y: 1.2, w: '90%',
      fontSize: 11, color: 'E0E0E0', fontFace: 'Arial',
      border: { type: 'solid', pt: 0.5, color: '333333' },
      rowH: 0.4
    });

    // Top indicators summary
    var topIndicators = exportData.rows.slice(0, 10);
    var indicatorRows = [
      [{ text: 'Indicador', options: { bold: true, color: 'D4A017' } },
       { text: 'Categoria', options: { bold: true, color: 'B0B0B0' } },
       { text: 'Total S1', options: { bold: true, color: '118DFF' } },
       { text: 'Total S2', options: { bold: true, color: '61D800' } },
       { text: '% Cambio', options: { bold: true, color: 'B0B0B0' } }]
    ];
    topIndicators.forEach(function (row) {
      var changeColor = parseFloat(row.pctChange) >= 0 ? '61D800' : 'FD625E';
      indicatorRows.push([
        row.name, row.category,
        row.totalS1.toLocaleString(), row.totalS2.toLocaleString(),
        { text: row.pctChange + '%', options: { color: changeColor } }
      ]);
    });

    slide2.addTable(indicatorRows, {
      x: 0.5, y: 2.4, w: '90%',
      fontSize: 9, color: 'E0E0E0', fontFace: 'Arial',
      border: { type: 'solid', pt: 0.5, color: '222222' },
      rowH: 0.32
    });

    // Slide 3: KPI Metrics
    var slide3 = pptx.addSlide();
    slide3.background = { color: '0F1320' };
    slide3.addText('METRICAS CLAVE POR INDICADOR', {
      x: 0.5, y: 0.3, w: '90%', h: 0.6,
      fontSize: 22, color: 'D4A017', bold: true, fontFace: 'Arial'
    });

    var kpiRows = [
      [{ text: 'Indicador', options: { bold: true, color: 'D4A017' } },
       { text: 'S1', options: { bold: true, color: '118DFF' } },
       { text: 'S2', options: { bold: true, color: '61D800' } },
       { text: 'Dif.', options: { bold: true, color: 'B0B0B0' } },
       { text: '%', options: { bold: true, color: 'B0B0B0' } }]
    ];
    exportData.rows.forEach(function (row) {
      kpiRows.push([row.name, row.totalS1, row.totalS2, row.diff, row.pctChange + '%']);
    });

    slide3.addTable(kpiRows, {
      x: 0.5, y: 1.0, w: '90%',
      fontSize: 9, color: 'E0E0E0', fontFace: 'Arial',
      border: { type: 'solid', pt: 0.5, color: '222222' },
      rowH: 0.3
    });

    // Slide 4+: Department slides
    exportData.departments.forEach(function (dept, deptIdx) {
      var slide = pptx.addSlide();
      slide.background = { color: '0F1320' };
      slide.addText(dept.name.toUpperCase(), {
        x: 0.5, y: 0.3, w: '90%', h: 0.6,
        fontSize: 20, color: 'D4A017', bold: true, fontFace: 'Arial'
      });

      var deptRows = [
        [{ text: 'Indicador', options: { bold: true, color: 'D4A017' } },
         { text: 'S1', options: { bold: true, color: '118DFF' } },
         { text: 'S2', options: { bold: true, color: '61D800' } },
         { text: 'Dif.', options: { bold: true, color: 'B0B0B0' } },
         { text: '%', options: { bold: true, color: 'B0B0B0' } }]
      ];

      exportData.rows.forEach(function (row) {
        var d = row.departments[dept.key];
        var diff = d.s2 - d.s1;
        var pct = d.s1 > 0 ? ((diff / d.s1) * 100).toFixed(1) : '0.0';
        var changeColor = parseFloat(pct) >= 0 ? '61D800' : 'FD625E';
        deptRows.push([
          row.name, d.s1, d.s2,
          { text: (diff >= 0 ? '+' : '') + diff, options: { color: changeColor } },
          { text: pct + '%', options: { color: changeColor } }
        ]);
      });

      slide.addTable(deptRows, {
        x: 0.5, y: 1.0, w: '90%',
        fontSize: 9, color: 'E0E0E0', fontFace: 'Arial',
        border: { type: 'solid', pt: 0.5, color: '222222' },
        rowH: 0.3
      });
    });

    pptx.writeFile({ fileName: 'operatividad_z45.pptx' })
      .then(function () {
        _exportToast('PowerPoint generado exitosamente', 'success');
      })
      .catch(function (err) {
        console.error('[export] PPT write error:', err);
        _exportToast('Error al guardar PPT: ' + err.message, 'error');
      });

  } catch (e) {
    console.error('[export] PPT error:', e);
    _exportToast('Error al generar PowerPoint: ' + e.message, 'error');
  }
}

// ------------------------------------------------------------------
// Open report generator modal
// ------------------------------------------------------------------
function openReportModal() {
  var modal = document.getElementById('report-modal');
  if (!modal) return;

  // Populate department options
  var deptContainer = document.getElementById('report-dept-options');
  if (deptContainer && window.DN && DN.DEPARTMENTS) {
    var existingBtns = deptContainer.querySelectorAll('.report-opt-btn');
    // Keep the "ALL" button, remove the rest
    existingBtns.forEach(function (btn) {
      if (btn.getAttribute('data-dept') !== 'ALL') btn.remove();
    });

    DN.DEPARTMENTS.forEach(function (dept) {
      var btn = document.createElement('button');
      btn.className = 'report-opt-btn';
      btn.setAttribute('data-dept', dept.key);
      btn.innerHTML = dept.short || dept.key;
      btn.onclick = function () { selectReportDept(dept.key, btn); };
      deptContainer.appendChild(btn);
    });
  }

  // Populate indicator checkboxes
  var checksContainer = document.getElementById('report-indicator-checks');
  if (checksContainer && window.DN && DN.INDICATORS) {
    checksContainer.innerHTML = '';
    DN.INDICATORS.forEach(function (ind) {
      var label = document.createElement('label');
      label.style.cssText = 'display:flex;align-items:center;gap:6px;padding:4px 8px;border-radius:6px;font-size:0.82rem;color:#b0b0b0;cursor:pointer';
      label.innerHTML = '<input type="checkbox" value="' + ind.key + '" checked style="accent-color:#d4a017">' +
        '<i class="' + ind.icon + '" style="color:' + ind.color + ';font-size:0.75rem"></i> ' + ind.name;
      label.addEventListener('mouseenter', function () { label.style.background = 'rgba(255,255,255,0.04)'; });
      label.addEventListener('mouseleave', function () { label.style.background = ''; });
      checksContainer.appendChild(label);
    });
  }

  modal.style.display = 'flex';
}

// ------------------------------------------------------------------
// Close report modal
// ------------------------------------------------------------------
function closeReportModal() {
  var modal = document.getElementById('report-modal');
  if (modal) {
    modal.style.display = 'none';
  }
}

// ------------------------------------------------------------------
// Select report format
// ------------------------------------------------------------------
function selectReportFormat(format, btn) {
  if (window.DN && DN.STATE) {
    DN.STATE.reportFormat = format;
  }

  // Update button active states
  var siblings = btn.parentElement.querySelectorAll('.report-opt-btn');
  siblings.forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

// ------------------------------------------------------------------
// Select report department
// ------------------------------------------------------------------
function selectReportDept(dept, btn) {
  if (window.DN && DN.STATE) {
    DN.STATE.reportDept = dept;
  }

  // Update button active states
  var siblings = btn.parentElement.querySelectorAll('.report-opt-btn');
  siblings.forEach(function (b) { b.classList.remove('active'); });
  btn.classList.add('active');
}

// ------------------------------------------------------------------
// Generate custom report
// ------------------------------------------------------------------
function generateReport() {
  try {
    var format = (window.DN && DN.STATE && DN.STATE.reportFormat) || 'excel';
    var dept = (window.DN && DN.STATE && DN.STATE.reportDept) || 'ALL';

    // Get selected indicators
    var checksContainer = document.getElementById('report-indicator-checks');
    var selectedIndicators = [];
    if (checksContainer) {
      var checkboxes = checksContainer.querySelectorAll('input[type="checkbox"]:checked');
      checkboxes.forEach(function (cb) {
        selectedIndicators.push(cb.value);
      });
    }

    // If none selected, use all
    if (selectedIndicators.length === 0 && window.DN && DN.INDICATORS) {
      selectedIndicators = DN.INDICATORS.map(function (ind) { return ind.key; });
    }

    // Store filter temporarily
    var origDept = DN.STATE ? DN.STATE.currentDept : 'ALL';
    var origCat = DN.STATE ? DN.STATE.categoryFilter : 'ALL';

    // Apply selected department
    if (DN.STATE) {
      DN.STATE.currentDept = dept;
      // Filter indicators by selection
      DN.STATE._reportIndicatorFilter = selectedIndicators;
    }

    // Call appropriate export function
    switch (format) {
      case 'excel':
        exportExcel();
        break;
      case 'pdf':
        exportPDF();
        break;
      case 'ppt':
        generatePPT();
        break;
      default:
        exportExcel();
    }

    // Restore original filters
    if (DN.STATE) {
      DN.STATE.currentDept = origDept;
      DN.STATE.categoryFilter = origCat;
      delete DN.STATE._reportIndicatorFilter;
    }

    closeReportModal();

  } catch (e) {
    console.error('[export] generateReport error:', e);
    _exportToast('Error al generar reporte: ' + e.message, 'error');
  }
}

// ------------------------------------------------------------------
// Export JSON data
// ------------------------------------------------------------------
function exportJSON() {
  try {
    var exportData = getExportData();
    if (!exportData.rows.length) {
      _exportToast('No hay datos para exportar', 'warning');
      return;
    }

    var json = JSON.stringify(exportData, null, 2);
    _downloadFile(json, 'operatividad_z45.json', 'application/json');
    _exportToast('JSON exportado exitosamente', 'success');

  } catch (e) {
    console.error('[export] JSON error:', e);
    _exportToast('Error al exportar JSON: ' + e.message, 'error');
  }
}

// Expose globally (all onclick handlers MUST be defined)
window.exportCSV = exportCSV;
window.exportExcel = exportExcel;
window.exportPDF = exportPDF;
window.generatePPT = generatePPT;
window.openReportModal = openReportModal;
window.closeReportModal = closeReportModal;
window.selectReportFormat = selectReportFormat;
window.selectReportDept = selectReportDept;
window.generateReport = generateReport;
window.getExportData = getExportData;
window.createExcelSheet = createExcelSheet;
window.exportJSON = exportJSON;
