'use strict';

/* ==================================================================
   fullscreen.js — Fullscreen DEBI-style dashboard for indicators
   DN Z45 Operatividad Dashboard — Power BI Enhanced

   When double-clicking an indicator, shows a dark-themed dashboard
   matching Power BI style with:
   - KPI summary cards (8 cards)
   - Comparison bar chart + Variation line chart (side by side)
   - Donut chart + Radar chart (side by side)
   - Detail table with traffic-light KPI badges
   - Export buttons (CSV, PDF/Print, Maximize)
   ================================================================== */

var _fullscreenChart = null;
var _fullscreenDonutChart = null;
var _fullscreenVariationChart = null;
var _fullscreenRadarChart = null;

// ------------------------------------------------------------------
// Traffic-light KPI color and label functions
// ------------------------------------------------------------------
function getTrafficLightColor(pctChange) {
  if (pctChange > 10) return '#61d800';    // Green
  if (pctChange > 0) return '#f59e0b';     // Yellow/Amber
  if (pctChange === 0) return '#888888';    // Gray
  return '#fd625e';                          // Red
}

function getTrafficLightLabel(pctChange) {
  if (pctChange > 10) return 'CRECIMIENTO';
  if (pctChange > 0) return 'LEVE AUMENTO';
  if (pctChange === 0) return 'ESTABLE';
  if (pctChange > -10) return 'LEVE DISMINUCIÓN';
  return 'DISMINUCIÓN';
}

// ------------------------------------------------------------------
// Open fullscreen DEBI-style view for an indicator
// ------------------------------------------------------------------
function openFullscreen(indicatorKey, deptKey) {
  if (!window.DN || !DN.STATE) return;

  var modal = document.getElementById('fullscreen-modal');
  var content = document.getElementById('fullscreen-content');
  var titleEl = document.getElementById('fullscreen-modal-title');
  var breadcrumbEl = document.getElementById('fullscreen-breadcrumb-indicator');
  var timestampEl = document.getElementById('fullscreen-timestamp');

  if (!modal || !content) return;

  // Destroy any existing charts first
  destroyFullscreenCharts();

  // Build DEBI-style content
  var html = buildDEBIDashboard(indicatorKey, deptKey);
  content.innerHTML = html;

  // Update header
  var indicator = DN.INDICATORS && DN.INDICATORS.find(function (ind) { return ind.key === indicatorKey; });
  if (indicator) {
    if (titleEl) titleEl.innerHTML = '<i class="fa-solid fa-chart-pie" style="color:#d4a017"></i> ' + indicator.name;
    if (breadcrumbEl) breadcrumbEl.textContent = indicator.name;
  }

  if (timestampEl) {
    timestampEl.textContent = new Date().toLocaleString('es-DO');
  }

  // Show modal
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';

  // Request browser fullscreen for the modal
  setTimeout(function() {
    try {
      if (modal.requestFullscreen) {
        modal.requestFullscreen().catch(function() { /* user may deny */ });
      } else if (modal.webkitRequestFullscreen) {
        modal.webkitRequestFullscreen();
      } else if (modal.msRequestFullscreen) {
        modal.msRequestFullscreen();
      }
    } catch(e) { /* ignore fullscreen errors */ }
  }, 100);

  // Create charts after DOM is rendered
  setTimeout(function () {
    try {
      createDEBIDonutChart('debi-donut-canvas', indicatorKey);
      createDEBIComparisonChart('debi-comparison-canvas', indicatorKey);
      createDEBIVariationChart('debi-variation-canvas', indicatorKey);
      createDEBIRadarChart('debi-radar-canvas', indicatorKey);
    } catch (e) {
      console.warn('[fullscreen] chart creation error:', e);
    }
  }, 200);
}

// ------------------------------------------------------------------
// Destroy all fullscreen charts
// ------------------------------------------------------------------
function destroyFullscreenCharts() {
  var charts = [_fullscreenChart, _fullscreenDonutChart, _fullscreenVariationChart, _fullscreenRadarChart];
  charts.forEach(function (ch) {
    if (ch) {
      try { ch.destroy(); } catch (e) { /* ignore */ }
    }
  });
  _fullscreenChart = null;
  _fullscreenDonutChart = null;
  _fullscreenVariationChart = null;
  _fullscreenRadarChart = null;

  if (window.DN && DN.STATE && DN.STATE.charts) {
    delete DN.STATE.charts.fullscreen;
    delete DN.STATE.charts.fullscreenDonut;
    delete DN.STATE.charts.fullscreenVariation;
    delete DN.STATE.charts.fullscreenRadar;
  }
}

// ------------------------------------------------------------------
// Close fullscreen modal
// ------------------------------------------------------------------
function closeFullscreen() {
  var modal = document.getElementById('fullscreen-modal');
  if (modal) {
    modal.style.display = 'none';
  }
  // Exit browser fullscreen if active
  try {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function() { /* ignore */ });
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  } catch(e) { /* ignore */ }
  document.body.style.overflow = '';
  destroyFullscreenCharts();
}

// ------------------------------------------------------------------
// Build DEBI-style dashboard HTML — Power BI Enhanced Layout
// Layout:
//   Top: Header with export buttons
//   KPI row: 8 KPI summary cards
//   Middle row: Comparison bar chart + Variation line chart
//   Below row: Donut chart + Radar chart
//   Bottom: Detail table with traffic-light KPIs
// ------------------------------------------------------------------
function buildDEBIDashboard(indicatorKey, deptKey) {
  if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) {
    return '<p style="padding:40px;color:#b0b0b0">Datos no disponibles</p>';
  }

  var indicator = DN.INDICATORS.find(function (ind) { return ind.key === indicatorKey; });
  if (!indicator) {
    return '<p style="padding:40px;color:#fd625e">Indicador no encontrado: ' + indicatorKey + '</p>';
  }

  var data = DN.STATE.data[indicatorKey] || {};

  // Calculate totals
  var totalS1 = 0, totalS2 = 0;
  var deptData = [];
  DN.DEPARTMENTS.forEach(function (dept) {
    var d = data[dept.key] || {};
    var s1 = parseFloat(d.s1) || 0;
    var s2 = parseFloat(d.s2) || 0;
    totalS1 += s1;
    totalS2 += s2;
    deptData.push({
      key: dept.key,
      name: dept.name,
      short: dept.short,
      s1: s1,
      s2: s2,
      diff: s2 - s1,
      pctChange: s1 > 0 ? ((s2 - s1) / s1) * 100 : (s2 > 0 ? 100 : 0)
    });
  });

  var totalAll = totalS1 + totalS2;
  var diff = totalS2 - totalS1;
  var pctChange = totalS1 > 0 ? ((diff / totalS1) * 100) : 0;

  // Sort departments by S2 descending
  deptData.sort(function(a, b) { return b.s2 - a.s2; });

  // KPI calculations
  var maxDept = deptData[0]; // Already sorted by S2 desc
  var minDept = deptData[deptData.length - 1];
  var avgPerDept = deptData.length > 0 ? totalS2 / deptData.length : 0;
  var tendenciaIcon, tendenciaColor, tendenciaLabel;
  if (pctChange > 5) {
    tendenciaIcon = 'fa-arrow-trend-up';
    tendenciaColor = '#61d800';
    tendenciaLabel = 'AL ALZA';
  } else if (pctChange < -5) {
    tendenciaIcon = 'fa-arrow-trend-down';
    tendenciaColor = '#fd625e';
    tendenciaLabel = 'A LA BAJA';
  } else {
    tendenciaIcon = 'fa-arrows-left-right';
    tendenciaColor = '#f59e0b';
    tendenciaLabel = 'ESTABLE';
  }

  var deptColors = ['#118dff', '#a669c2', '#fd625e', '#00b7c3', '#61d800', '#ff8c42', '#d4a017', '#22d3ee', '#ff6b9d'];

  // Store indicatorKey for export functions
  var exportDataAttr = 'data-indicator-key="' + indicatorKey + '"';

  // ── Build the enhanced Power BI-style dashboard ──
  var html = '' +
    '<div class="debi-dashboard" ' + exportDataAttr + '>' +

    // ── Header with animated title + Export buttons ──
    '  <div class="debi-dashboard-header">' +
    '    <div class="debi-header-left">' +
    '      <div class="debi-indicator-icon" style="background:' + indicator.color + '22;color:' + indicator.color + ';border-color:' + indicator.color + '33">' +
    '        <i class="' + indicator.icon + '"></i>' +
    '      </div>' +
    '      <div>' +
    '        <h2 class="debi-dashboard-title"><span class="debi-title-animated">' + indicator.name.toUpperCase() + '</span></h2>' +
    '        <div class="debi-dashboard-subtitle">' + indicator.category + ' — Comparación SEMANA 1 vs SEMANA 2 por Departamentos</div>' +
    '      </div>' +
    '    </div>' +
    '    <div class="debi-header-right">' +
    '      <button class="debi-export-btn" onclick="exportDEBICSV()" title="Exportar CSV"><i class="fa-solid fa-file-csv"></i> CSV</button>' +
    '      <button class="debi-export-btn debi-export-pdf" onclick="exportDEBIPDF()" title="Imprimir/PDF"><i class="fa-solid fa-file-pdf"></i> PDF</button>' +
    '      <button class="debi-export-btn debi-export-maximize" onclick="toggleBrowserFullscreen()" title="Pantalla completa"><i class="fa-solid fa-expand"></i></button>' +
    '      <button class="debi-nav-btn" onclick="navigateFullscreen(-1)" title="Indicador anterior"><i class="fa-solid fa-chevron-left"></i></button>' +
    '      <button class="debi-nav-btn" onclick="navigateFullscreen(1)" title="Indicador siguiente"><i class="fa-solid fa-chevron-right"></i></button>' +
    '    </div>' +
    '  </div>' +

    // ── KPI Summary Row (8 cards) ──
    '  <div class="debi-kpi-row">' +

    // KPI 1: Total Semana 1 (blue)
    '    <div class="debi-kpi-card debi-kpi-blue">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-calendar-week" style="color:#118dff"></i></div>' +
    '      <div class="debi-kpi-value">' + totalS1.toLocaleString() + '</div>' +
    '      <div class="debi-kpi-label">Total Semana 1</div>' +
    '    </div>' +

    // KPI 2: Total Semana 2 (gold)
    '    <div class="debi-kpi-card debi-kpi-gold">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-calendar-check" style="color:#d4a017"></i></div>' +
    '      <div class="debi-kpi-value">' + totalS2.toLocaleString() + '</div>' +
    '      <div class="debi-kpi-label">Total Semana 2</div>' +
    '    </div>' +

    // KPI 3: Diferencia Absoluta (green/red)
    '    <div class="debi-kpi-card ' + (diff >= 0 ? 'debi-kpi-green' : 'debi-kpi-red') + '">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-' + (diff >= 0 ? 'arrow-up' : 'arrow-down') + '" style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '"></i></div>' +
    '      <div class="debi-kpi-value" style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + diff.toLocaleString() + '</div>' +
    '      <div class="debi-kpi-label">Diferencia Absoluta</div>' +
    '    </div>' +

    // KPI 4: Variación Porcentual (traffic-light)
    '    <div class="debi-kpi-card" style="border-top:3px solid ' + getTrafficLightColor(pctChange) + '">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-percent" style="color:' + getTrafficLightColor(pctChange) + '"></i></div>' +
    '      <div class="debi-kpi-value" style="color:' + getTrafficLightColor(pctChange) + '">' + (pctChange >= 0 ? '+' : '') + pctChange.toFixed(1) + '%</div>' +
    '      <div class="debi-kpi-label">Variación Porcentual</div>' +
    '      <div class="debi-kpi-badge" style="background:' + getTrafficLightColor(pctChange) + '22;color:' + getTrafficLightColor(pctChange) + '">' + getTrafficLightLabel(pctChange) + '</div>' +
    '    </div>' +

    // KPI 5: Mayor Departamento (purple)
    '    <div class="debi-kpi-card debi-kpi-purple">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-trophy" style="color:#a669c2"></i></div>' +
    '      <div class="debi-kpi-value">' + (maxDept ? maxDept.s2.toLocaleString() : '0') + '</div>' +
    '      <div class="debi-kpi-label">Mayor: ' + (maxDept ? maxDept.short : '—') + '</div>' +
    '    </div>' +

    // KPI 6: Menor Departamento (teal)
    '    <div class="debi-kpi-card debi-kpi-teal">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-arrow-down-short-wide" style="color:#00b7c3"></i></div>' +
    '      <div class="debi-kpi-value">' + (minDept ? minDept.s2.toLocaleString() : '0') + '</div>' +
    '      <div class="debi-kpi-label">Menor: ' + (minDept ? minDept.short : '—') + '</div>' +
    '    </div>' +

    // KPI 7: Promedio por Depto (amber)
    '    <div class="debi-kpi-card debi-kpi-amber">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid fa-chart-simple" style="color:#f59e0b"></i></div>' +
    '      <div class="debi-kpi-value">' + avgPerDept.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '</div>' +
    '      <div class="debi-kpi-label">Promedio por Depto</div>' +
    '    </div>' +

    // KPI 8: Tendencia General (with icon and color)
    '    <div class="debi-kpi-card" style="border-top:3px solid ' + tendenciaColor + '">' +
    '      <div class="debi-kpi-icon"><i class="fa-solid ' + tendenciaIcon + '" style="color:' + tendenciaColor + '"></i></div>' +
    '      <div class="debi-kpi-value" style="color:' + tendenciaColor + '">' + tendenciaLabel + '</div>' +
    '      <div class="debi-kpi-label">Tendencia General</div>' +
    '    </div>' +

    '  </div>' +

    // ── Charts Row 1: Comparison bar chart + Variation line chart ──
    '  <div class="debi-charts-row">' +
    '    <div class="debi-chart-container">' +
    '      <h3 class="debi-chart-title"><i class="fa-solid fa-chart-bar" style="color:#118dff"></i> Comparación SEMANA 1 vs SEMANA 2</h3>' +
    '      <div class="debi-chart-wrap">' +
    '        <canvas id="debi-comparison-canvas"></canvas>' +
    '      </div>' +
    '    </div>' +
    '    <div class="debi-chart-container">' +
    '      <h3 class="debi-chart-title"><i class="fa-solid fa-chart-line" style="color:#61d800"></i> Variación Porcentual por Departamento</h3>' +
    '      <div class="debi-chart-wrap">' +
    '        <canvas id="debi-variation-canvas"></canvas>' +
    '      </div>' +
    '    </div>' +
    '  </div>' +

    // ── Charts Row 2: Donut chart + Radar chart ──
    '  <div class="debi-charts-row">' +
    '    <div class="debi-chart-container debi-donut-card">' +
    '      <h3 class="debi-chart-title"><i class="fa-solid fa-chart-pie" style="color:#d4a017"></i> Distribución por Departamento (S2)</h3>' +
    '      <div class="debi-donut-chart-wrap">' +
    '        <canvas id="debi-donut-canvas"></canvas>' +
    '        <div class="debi-donut-center-overlay">' +
    '          <div class="debi-donut-total">' + totalS2.toLocaleString() + '</div>' +
    '          <div class="debi-donut-label">TOTAL ' + indicator.name.toUpperCase().substring(0, 18) + '</div>' +
    '        </div>' +
    '      </div>' +
    '      <div class="debi-donut-legend" id="debi-donut-legend"></div>' +
    '    </div>' +
    '    <div class="debi-chart-container">' +
    '      <h3 class="debi-chart-title"><i class="fa-solid fa-diagram-project" style="color:#a669c2"></i> Radar SEMANA 1 vs SEMANA 2</h3>' +
    '      <div class="debi-chart-wrap">' +
    '        <canvas id="debi-radar-canvas"></canvas>' +
    '      </div>' +
    '    </div>' +
    '  </div>' +

    // ── Detail table with traffic-light KPIs ──
    '  <div class="debi-table-section">' +
    '    <h3 class="debi-chart-title"><i class="fa-solid fa-table-list" style="color:#d4a017"></i> Detalle por Departamento</h3>' +
    '    <div class="debi-table-wrap">' +
    '      <table class="debi-detail-table">' +
    '        <thead><tr>' +
    '          <th>Departamento</th>' +
    '          <th>SEMANA 1</th>' +
    '          <th>SEMANA 2</th>' +
    '          <th>Diferencia</th>' +
    '          <th>% Cambio</th>' +
    '          <th>Tendencia</th>' +
    '        </tr></thead><tbody>';

  for (var j = 0; j < deptData.length; j++) {
    var dd = deptData[j];
    var ddDiff = dd.diff;
    var ddPct = dd.pctChange;
    var trafficColor = getTrafficLightColor(ddPct);
    var trafficLabel = getTrafficLightLabel(ddPct);
    var trafficIcon = ddPct > 0 ? 'fa-arrow-up' : (ddPct < 0 ? 'fa-arrow-down' : 'fa-minus');

    html += '<tr>' +
      '<td class="debi-td-dept"><i class="fa-solid fa-building-shield" style="color:' + deptColors[j % deptColors.length] + '"></i> ' + dd.name + '</td>' +
      '<td class="debi-td-s1">' + dd.s1.toLocaleString() + '</td>' +
      '<td class="debi-td-s2">' + dd.s2.toLocaleString() + '</td>' +
      '<td style="color:' + (ddDiff >= 0 ? '#61d800' : '#fd625e') + ';font-weight:700">' + (ddDiff >= 0 ? '+' : '') + ddDiff.toLocaleString() + '</td>' +
      '<td style="color:' + trafficColor + ';font-weight:700">' + (ddPct >= 0 ? '+' : '') + ddPct.toFixed(1) + '%</td>' +
      '<td><span class="debi-traffic-badge" style="background:' + trafficColor + '22;color:' + trafficColor + ';border:1px solid ' + trafficColor + '44"><i class="fa-solid ' + trafficIcon + '"></i> ' + trafficLabel + '</span></td>' +
      '</tr>';
  }

  html += '' +
    '      </tbody></table>' +
    '    </div>' +
    '  </div>' +

    '</div>';

  return html;
}

// ------------------------------------------------------------------
// Create DEBI-style donut chart
// Shows total indicator value broken down by department
// ------------------------------------------------------------------
function createDEBIDonutChart(canvasId, indicatorKey) {
  var canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;

  if (!window.DN || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return null;

  var data = DN.STATE.data[indicatorKey] || {};
  var labels = [];
  var s2Values = [];
  var colors = ['#118dff', '#a669c2', '#fd625e', '#00b7c3', '#61d800', '#ff8c42', '#d4a017', '#22d3ee', '#ff6b9d'];

  DN.DEPARTMENTS.forEach(function (dept, i) {
    var d = data[dept.key] || {};
    var s2 = parseFloat(d.s2) || 0;
    if (s2 > 0) {
      labels.push(dept.short || dept.key);
      s2Values.push(s2);
    }
  });

  // Destroy previous donut
  if (_fullscreenDonutChart) {
    try { _fullscreenDonutChart.destroy(); } catch (e) { /* ignore */ }
  }

  var ctx = canvas.getContext('2d');
  _fullscreenDonutChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: s2Values,
        backgroundColor: colors.slice(0, s2Values.length).map(function(c) { return c + 'cc'; }),
        borderColor: colors.slice(0, s2Values.length),
        borderWidth: 2,
        hoverBorderWidth: 3,
        hoverOffset: 8
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 13, weight: '600' },
          bodyFont: { size: 12 },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: function(ctx) {
              var total = ctx.dataset.data.reduce(function(a, b) { return a + b; }, 0);
              var pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
              return ctx.label + ': ' + ctx.parsed.toLocaleString() + ' (' + pct + '%)';
            }
          }
        }
      }
    }
  });

  // Build custom legend
  var legendEl = document.getElementById('debi-donut-legend');
  if (legendEl) {
    var legendHtml = '';
    for (var i = 0; i < labels.length; i++) {
      var total = s2Values.reduce(function(a, b) { return a + b; }, 0);
      var pct = total > 0 ? ((s2Values[i] / total) * 100).toFixed(1) : 0;
      legendHtml += '<div class="debi-legend-item">' +
        '<div class="debi-legend-dot" style="background:' + colors[i % colors.length] + '"></div>' +
        '<span class="debi-legend-label">' + labels[i] + '</span>' +
        '<span class="debi-legend-value">' + s2Values[i].toLocaleString() + ' (' + pct + '%)</span>' +
        '</div>';
    }
    legendEl.innerHTML = legendHtml;
  }

  if (DN.STATE.charts) {
    DN.STATE.charts.fullscreenDonut = _fullscreenDonutChart;
  }

  return _fullscreenDonutChart;
}

// ------------------------------------------------------------------
// Create DEBI-style comparison bar chart
// Shows S1 vs S2 per department
// ------------------------------------------------------------------
function createDEBIComparisonChart(canvasId, indicatorKey) {
  var canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;

  if (!window.DN || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return null;

  var data = DN.STATE.data[indicatorKey] || {};
  var labels = [];
  var s1Values = [];
  var s2Values = [];

  DN.DEPARTMENTS.forEach(function (dept) {
    labels.push(dept.short || dept.key);
    var d = data[dept.key] || {};
    s1Values.push(parseFloat(d.s1) || 0);
    s2Values.push(parseFloat(d.s2) || 0);
  });

  // Destroy previous chart
  if (_fullscreenChart) {
    try { _fullscreenChart.destroy(); } catch (e) { /* ignore */ }
  }

  var ctx = canvas.getContext('2d');
  _fullscreenChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'SEMANA 1',
          data: s1Values,
          backgroundColor: 'rgba(17,141,255,0.65)',
          borderColor: '#118dff',
          borderWidth: 1,
          borderRadius: 6
        },
        {
          label: 'SEMANA 2',
          data: s2Values,
          backgroundColor: 'rgba(0,183,195,0.65)',
          borderColor: '#00b7c3',
          borderWidth: 1,
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#c0c0c0', font: { size: 13, weight: '600' } }
        },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 13 },
          bodyFont: { size: 12 },
          padding: 12,
          cornerRadius: 8
        }
      },
      scales: {
        x: {
          ticks: { color: '#999', font: { size: 11 }, maxRotation: 45 },
          grid: { color: 'rgba(255,255,255,0.04)' }
        },
        y: {
          ticks: { color: '#999', font: { size: 12 } },
          grid: { color: 'rgba(255,255,255,0.06)' },
          beginAtZero: true
        }
      }
    }
  });

  if (DN.STATE.charts) {
    DN.STATE.charts.fullscreen = _fullscreenChart;
  }

  return _fullscreenChart;
}

// ------------------------------------------------------------------
// Create DEBI variation line chart
// Shows % change per department with green/red colored points
// ------------------------------------------------------------------
function createDEBIVariationChart(canvasId, indicatorKey) {
  var canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;

  if (!window.DN || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return null;

  var data = DN.STATE.data[indicatorKey] || {};
  var labels = [];
  var pctValues = [];
  var pointColors = [];

  DN.DEPARTMENTS.forEach(function (dept) {
    labels.push(dept.short || dept.key);
    var d = data[dept.key] || {};
    var s1 = parseFloat(d.s1) || 0;
    var s2 = parseFloat(d.s2) || 0;
    var pct = s1 > 0 ? ((s2 - s1) / s1) * 100 : (s2 > 0 ? 100 : 0);
    pctValues.push(pct);
    pointColors.push(pct >= 0 ? '#61d800' : '#fd625e');
  });

  // Destroy previous chart
  if (_fullscreenVariationChart) {
    try { _fullscreenVariationChart.destroy(); } catch (e) { /* ignore */ }
  }

  var ctx = canvas.getContext('2d');
  _fullscreenVariationChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: '% Cambio',
        data: pctValues,
        borderColor: '#d4a017',
        backgroundColor: 'rgba(212,160,23,0.1)',
        borderWidth: 2.5,
        pointBackgroundColor: pointColors,
        pointBorderColor: pointColors,
        pointRadius: 6,
        pointHoverRadius: 9,
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#c0c0c0', font: { size: 13, weight: '600' } }
        },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 13 },
          bodyFont: { size: 12 },
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            label: function(ctx) {
              var val = ctx.parsed.y;
              var color = val >= 0 ? '#61d800' : '#fd625e';
              return (val >= 0 ? '+' : '') + val.toFixed(1) + '%';
            }
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#999', font: { size: 11 }, maxRotation: 45 },
          grid: { color: 'rgba(255,255,255,0.04)' }
        },
        y: {
          ticks: {
            color: '#999',
            font: { size: 12 },
            callback: function(val) { return val + '%'; }
          },
          grid: { color: 'rgba(255,255,255,0.06)' }
        }
      }
    }
  });

  if (DN.STATE.charts) {
    DN.STATE.charts.fullscreenVariation = _fullscreenVariationChart;
  }

  return _fullscreenVariationChart;
}

// ------------------------------------------------------------------
// Create DEBI radar chart
// Shows S1 vs S2 per department in a radar format
// ------------------------------------------------------------------
function createDEBIRadarChart(canvasId, indicatorKey) {
  var canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;

  if (!window.DN || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return null;

  var data = DN.STATE.data[indicatorKey] || {};
  var labels = [];
  var s1Values = [];
  var s2Values = [];

  DN.DEPARTMENTS.forEach(function (dept) {
    labels.push(dept.short || dept.key);
    var d = data[dept.key] || {};
    s1Values.push(parseFloat(d.s1) || 0);
    s2Values.push(parseFloat(d.s2) || 0);
  });

  // Destroy previous chart
  if (_fullscreenRadarChart) {
    try { _fullscreenRadarChart.destroy(); } catch (e) { /* ignore */ }
  }

  var ctx = canvas.getContext('2d');
  _fullscreenRadarChart = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'SEMANA 1',
          data: s1Values,
          backgroundColor: 'rgba(17,141,255,0.15)',
          borderColor: '#118dff',
          borderWidth: 2,
          pointBackgroundColor: '#118dff',
          pointBorderColor: '#118dff',
          pointRadius: 4,
          pointHoverRadius: 7
        },
        {
          label: 'SEMANA 2',
          data: s2Values,
          backgroundColor: 'rgba(0,183,195,0.15)',
          borderColor: '#00b7c3',
          borderWidth: 2,
          pointBackgroundColor: '#00b7c3',
          pointBorderColor: '#00b7c3',
          pointRadius: 4,
          pointHoverRadius: 7
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: { color: '#c0c0c0', font: { size: 13, weight: '600' } }
        },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 13 },
          bodyFont: { size: 12 },
          padding: 12,
          cornerRadius: 8
        }
      },
      scales: {
        r: {
          angleLines: { color: 'rgba(255,255,255,0.06)' },
          grid: { color: 'rgba(255,255,255,0.06)' },
          pointLabels: {
            color: '#aaa',
            font: { size: 11 }
          },
          ticks: {
            color: '#666',
            backdropColor: 'transparent',
            font: { size: 10 }
          },
          beginAtZero: true
        }
      }
    }
  });

  if (DN.STATE.charts) {
    DN.STATE.charts.fullscreenRadar = _fullscreenRadarChart;
  }

  return _fullscreenRadarChart;
}

// ------------------------------------------------------------------
// Export DEBI dashboard data as CSV
// ------------------------------------------------------------------
function exportDEBICSV() {
  if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return;

  // Find the indicator from the dashboard
  var dashboardEl = document.querySelector('.debi-dashboard');
  var indicatorKey = dashboardEl ? dashboardEl.getAttribute('data-indicator-key') : null;
  if (!indicatorKey) return;

  var indicator = DN.INDICATORS.find(function (ind) { return ind.key === indicatorKey; });
  if (!indicator) return;

  var data = DN.STATE.data[indicatorKey] || {};

  var csvLines = [];
  csvLines.push('Indicador: ' + indicator.name);
  csvLines.push('Categoría: ' + indicator.category);
  csvLines.push('');
  csvLines.push('Departamento,SEMANA 1,SEMANA 2,Diferencia,% Cambio,Tendencia');

  DN.DEPARTMENTS.forEach(function (dept) {
    var d = data[dept.key] || {};
    var s1 = parseFloat(d.s1) || 0;
    var s2 = parseFloat(d.s2) || 0;
    var diff = s2 - s1;
    var pct = s1 > 0 ? ((s2 - s1) / s1) * 100 : (s2 > 0 ? 100 : 0);
    csvLines.push('"' + dept.name + '",' + s1 + ',' + s2 + ',' + diff + ',' + pct.toFixed(1) + ',' + getTrafficLightLabel(pct));
  });

  var csvContent = csvLines.join('\n');
  var blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = 'DEBI_' + indicator.name.replace(/\s+/g, '_') + '_' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ------------------------------------------------------------------
// Export DEBI dashboard as PDF / Print
// ------------------------------------------------------------------
function exportDEBIPDF() {
  window.print();
}

// ------------------------------------------------------------------
// Toggle browser fullscreen
// ------------------------------------------------------------------
function toggleBrowserFullscreen() {
  var modal = document.getElementById('fullscreen-modal');
  if (!modal) return;

  if (document.fullscreenElement) {
    document.exitFullscreen().catch(function() {});
  } else {
    modal.requestFullscreen().catch(function() {});
  }
}

// ------------------------------------------------------------------
// Navigate between indicators in fullscreen
// ------------------------------------------------------------------
function navigateFullscreen(direction) {
  if (!window.DN || !DN.INDICATORS) return;

  var breadcrumbEl = document.getElementById('fullscreen-breadcrumb-indicator');
  var currentName = breadcrumbEl ? breadcrumbEl.textContent : '';
  var currentIndex = DN.INDICATORS.findIndex(function (ind) { return ind.name === currentName; });
  if (currentIndex === -1) return;

  var newIndex = currentIndex + direction;
  if (newIndex < 0) newIndex = DN.INDICATORS.length - 1;
  if (newIndex >= DN.INDICATORS.length) newIndex = 0;

  var newIndicator = DN.INDICATORS[newIndex];
  openFullscreen(newIndicator.key);
}

// ------------------------------------------------------------------
// Double-click handler for priority cards
// ------------------------------------------------------------------
function setupDoubleClickFullscreen() {
  document.addEventListener('dblclick', function (e) {
    var card = e.target.closest('.priority-card');
    if (!card) return;

    var indicatorKey = card.getAttribute('data-indicator') || card.getAttribute('data-key');
    if (indicatorKey) {
      var deptKey = window.DN && DN.STATE ? DN.STATE.currentDept : null;
      openFullscreen(indicatorKey, deptKey);
    }
  });
}

// ------------------------------------------------------------------
// Double-click handler for table rows
// ------------------------------------------------------------------
function setupTableDoubleClick() {
  document.addEventListener('dblclick', function (e) {
    var row = e.target.closest('.exec-report-table tbody tr, .monitoring-table tbody tr');
    if (!row) return;

    // Skip category rows
    if (row.classList.contains('category-row')) return;

    // Try data-indicator attribute first
    var indicatorKey = row.getAttribute('data-indicator');
    if (indicatorKey) {
      openIndicatorPresentation(indicatorKey);
      return;
    }

    // Fallback: match by name
    var firstCell = row.querySelector('td');
    if (!firstCell) return;

    var name = firstCell.textContent.trim();
    if (!name || !window.DN || !DN.INDICATORS) return;

    var indicator = DN.INDICATORS.find(function (ind) {
      return ind.name.toLowerCase() === name.toLowerCase() ||
             ind.name.toLowerCase().includes(name.toLowerCase()) ||
             name.toLowerCase().includes(ind.name.toLowerCase());
    });

    if (indicator) {
      openIndicatorPresentation(indicator.key);
    }
  });
}

// ------------------------------------------------------------------
// Fullscreen table button — makes the executive table go fullscreen
// Uses a custom overlay for reliable fullscreen with bigger text
// ------------------------------------------------------------------
var _tableFullscreenOpen = false;
var _tableFullscreenEscHandler = null;

function toggleTableFullscreen() {
  if (_tableFullscreenOpen) {
    closeTableFullscreen();
    return;
  }

  var execBody = document.getElementById('exec-body');
  if (!execBody) return;

  // Make sure the section is visible (uncollapse if hidden)
  if (execBody.style.display === 'none') {
    execBody.style.display = '';
  }

  // Ensure the table is rendered
  if (typeof renderExecutiveReport === 'function') {
    try { renderExecutiveReport(); } catch(e) { /* ignore */ }
  }

  var table = execBody.querySelector('.exec-report-table');
  if (!table) return;

  // Create fullscreen overlay
  var overlay = document.createElement('div');
  overlay.id = 'table-fullscreen-overlay';
  overlay.className = 'table-fullscreen-overlay';

  // Build header
  var header = document.createElement('div');
  header.className = 'table-fullscreen-header';
  header.innerHTML = '<div class="table-fullscreen-header-left">' +
    '<i class="fa-solid fa-table-columns" style="color:#d4a017;font-size:1.3rem"></i>' +
    '<h3 style="margin:0;color:#d4a017;font-size:1.1rem;letter-spacing:1px">TABLA DE INCIDENCIAS — PANTALLA COMPLETA</h3>' +
    '</div>' +
    '<div class="table-fullscreen-header-right">' +
    '<span style="color:#888;font-size:0.8rem;margin-right:12px"><i class="fa-solid fa-keyboard"></i> ESC para cerrar · Doble clic para dashboard</span>' +
    '<button onclick="closeTableFullscreen()" class="table-fullscreen-close-btn" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i> Cerrar</button>' +
    '</div>';

  // Clone table with enhanced styling
  var tableClone = table.cloneNode(true);
  tableClone.classList.add('table-fullscreen-table');

  // Add double-click handlers to cloned rows
  var rows = tableClone.querySelectorAll('tbody tr:not(.category-row)');
  rows.forEach(function(row) {
    row.style.cursor = 'pointer';
    row.ondblclick = function() {
      var firstCell = row.querySelector('td');
      if (!firstCell) return;
      var text = firstCell.textContent.trim();
      if (window.DN && DN.INDICATORS) {
        var ind = DN.INDICATORS.find(function(i) {
          return i.name.toLowerCase() === text.toLowerCase() ||
                 text.toLowerCase().includes(i.name.toLowerCase()) ||
                 i.name.toLowerCase().includes(text.toLowerCase());
        });
        if (ind) {
          closeTableFullscreen();
          setTimeout(function() { openFullscreen(ind.key); }, 300);
        }
      }
    };
  });

  var content = document.createElement('div');
  content.className = 'table-fullscreen-content';
  content.appendChild(tableClone);

  overlay.appendChild(header);
  overlay.appendChild(content);

  // Click outside to close
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) closeTableFullscreen();
  });

  document.body.appendChild(overlay);

  // Trigger animation
  requestAnimationFrame(function() {
    overlay.classList.add('table-fullscreen-visible');
  });

  document.body.style.overflow = 'hidden';
  _tableFullscreenOpen = true;

  // ESC handler
  _tableFullscreenEscHandler = function(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeTableFullscreen();
    }
  };
  document.addEventListener('keydown', _tableFullscreenEscHandler);
}

function closeTableFullscreen() {
  var overlay = document.getElementById('table-fullscreen-overlay');
  if (!overlay) return;

  overlay.classList.remove('table-fullscreen-visible');
  overlay.classList.add('table-fullscreen-hiding');

  setTimeout(function() {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    document.body.style.overflow = '';
    _tableFullscreenOpen = false;
  }, 250);

  if (_tableFullscreenEscHandler) {
    document.removeEventListener('keydown', _tableFullscreenEscHandler);
    _tableFullscreenEscHandler = null;
  }
}

// ------------------------------------------------------------------
// Initialize fullscreen handlers
// ------------------------------------------------------------------
function initFullscreenHandlers() {
  try { setupDoubleClickFullscreen(); } catch (e) { console.warn('[fullscreen] setupDoubleClickFullscreen error:', e); }
  try { setupTableDoubleClick(); } catch (e) { console.warn('[fullscreen] setupTableDoubleClick error:', e); }
}

// =====================================================================
//  POWERPOINT-STYLE INDICATOR PRESENTATION
//  Fullscreen slideshow comparing each indicator by department
//  with animated slide transitions, prev/next nav, and selector
// =====================================================================

var _presentationState = {
  open: false,
  currentIndex: 0,
  slideDirection: 'right', // 'left' or 'right'
  keyboardHandler: null,
  chartInstance: null,
  donutInstance: null,
  autoPlayInterval: null,
  isAutoPlaying: false,
  deptFilter: 'ALL'
};

// ------------------------------------------------------------------
// Open the PowerPoint-style presentation
// ------------------------------------------------------------------
function openIndicatorPresentation(startIndex) {
  try {
    if (!window.DN || !DN.INDICATORS || DN.INDICATORS.length === 0) return;

    // Accept either an indicator key string or a numeric index
    var idx = 0;
    if (typeof startIndex === 'number') {
      idx = startIndex;
    } else if (typeof startIndex === 'string' && startIndex) {
      // Find the indicator by key
      for (var i = 0; i < DN.INDICATORS.length; i++) {
        if (DN.INDICATORS[i].key === startIndex) {
          idx = i;
          break;
        }
      }
    }

    _presentationState.open = true;
    _presentationState.currentIndex = idx;
    _presentationState.slideDirection = 'right';

    var overlay = createPresentationOverlay();
    overlay.innerHTML = buildPresentationHTML();
    overlay.style.display = 'flex';
    void overlay.offsetWidth;
    overlay.classList.add('ppt-overlay-visible');

    document.body.style.overflow = 'hidden';

    // Render the first slide
    renderPresentationSlide();

    // Setup keyboard
    setupPresentationKeyboard();

    // Request browser fullscreen
    setTimeout(function() {
      try {
        if (overlay.requestFullscreen) {
          overlay.requestFullscreen().catch(function() {});
        } else if (overlay.webkitRequestFullscreen) {
          overlay.webkitRequestFullscreen();
        }
      } catch(e) {}
    }, 200);

  } catch (err) {
    console.error('[presentation] openIndicatorPresentation error:', err);
  }
}

// ------------------------------------------------------------------
// Close the presentation
// ------------------------------------------------------------------
function closeIndicatorPresentation() {
  try {
    destroyPresentationCharts();

    if (_presentationState.autoPlayInterval) {
      clearInterval(_presentationState.autoPlayInterval);
      _presentationState.autoPlayInterval = null;
      _presentationState.isAutoPlaying = false;
    }

    var overlay = document.getElementById('ppt-presentation-overlay');
    if (overlay) {
      overlay.classList.remove('ppt-overlay-visible');
      overlay.classList.add('ppt-overlay-hiding');
      setTimeout(function() {
        overlay.style.display = 'none';
        overlay.innerHTML = '';
      }, 400);
    }

    _presentationState.open = false;

    // Exit browser fullscreen
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(function() {});
      }
    } catch(e) {}

    setTimeout(function() {
      document.body.style.overflow = '';
    }, 400);

    if (_presentationState.keyboardHandler) {
      document.removeEventListener('keydown', _presentationState.keyboardHandler);
      _presentationState.keyboardHandler = null;
    }
  } catch (err) {
    console.error('[presentation] closeIndicatorPresentation error:', err);
  }
}

// ------------------------------------------------------------------
// Create presentation overlay element
// ------------------------------------------------------------------
function createPresentationOverlay() {
  var existing = document.getElementById('ppt-presentation-overlay');
  if (existing) return existing;

  var overlay = document.createElement('div');
  overlay.id = 'ppt-presentation-overlay';
  overlay.className = 'ppt-presentation-overlay';
  overlay.style.display = 'none';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Presentacion de indicadores por departamento');

  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) closeIndicatorPresentation();
  });

  document.body.appendChild(overlay);
  return overlay;
}

// ------------------------------------------------------------------
// Build presentation HTML skeleton
// ------------------------------------------------------------------
function buildPresentationHTML() {
  var indicators = (DN && DN.INDICATORS) || [];

  // Build indicator selector options
  var optionsHtml = '';
  for (var i = 0; i < indicators.length; i++) {
    optionsHtml += '<option value="' + i + '">' + (i + 1) + '. ' + indicators[i].name.toUpperCase() + '</option>';
  }

  // Build department selector options
  var departments = (DN && DN.DEPARTMENTS) || [];
  var deptOptionsHtml = '<option value="ALL">TODOS LOS DEPTOS</option>';
  for (var d = 0; d < departments.length; d++) {
    deptOptionsHtml += '<option value="' + departments[d].key + '">' + (departments[d].short || departments[d].name).toUpperCase() + '</option>';
  }

  // Build indicator dots
  var dotsHtml = '';
  for (var d = 0; d < indicators.length; d++) {
    dotsHtml += '<button class="ppt-dot" data-index="' + d + '" onclick="jumpToPresentationSlide(' + d + ')" title="' + indicators[d].name + '"></button>';
  }

  return '' +
    '<div class="ppt-container">' +

    '  <!-- Header -->' +
    '  <div class="ppt-header">' +
    '    <div class="ppt-header-left">' +
    '      <div class="ppt-logo-icon"><i class="fa-solid fa-person-chalkboard"></i></div>' +
    '      <div>' +
    '        <h2 class="ppt-title"><span class="ppt-title-animated">COMPARACION POR DEPARTAMENTO</span></h2>' +
    '        <div class="ppt-subtitle" id="ppt-indicator-subtitle">Indicador 1 de ' + indicators.length + '</div>' +
    '      </div>' +
    '    </div>' +
    '    <div class="ppt-header-right">' +
    '      <select class="ppt-indicator-select" id="ppt-indicator-select" onchange="jumpToPresentationSlide(parseInt(this.value))">' + optionsHtml + '</select>' +
    '      <select class="ppt-indicator-select ppt-dept-select" id="ppt-dept-select" onchange="changePresentationDept(this.value)">' + deptOptionsHtml + '</select>' +
    '      <button class="ppt-nav-arrow ppt-nav-prev" onclick="presentationPrev()" title="Indicador anterior (flecha izquierda)"><i class="fa-solid fa-chevron-left"></i></button>' +
    '      <button class="ppt-nav-arrow ppt-nav-next" onclick="presentationNext()" title="Indicador siguiente (flecha derecha)"><i class="fa-solid fa-chevron-right"></i></button>' +
    '      <button class="ppt-autoplay-btn" id="ppt-autoplay-btn" onclick="togglePresentationAutoPlay()" title="Auto-play"><i class="fa-solid fa-play"></i></button>' +
    '      <button class="ppt-fullscreen-btn" id="ppt-fullscreen-btn" onclick="togglePresentationFullscreen()" title="Pantalla completa"><i class="fa-solid fa-expand"></i></button>' +
    '      <button class="ppt-export-btn" onclick="exportPresentationSlideCSV()" title="Exportar CSV"><i class="fa-solid fa-file-csv"></i></button>' +
    '      <button class="ppt-close-btn" onclick="closeIndicatorPresentation()" title="Cerrar (Esc)"><i class="fa-solid fa-xmark"></i></button>' +
    '    </div>' +
    '  </div>' +

    '  <!-- Slide content -->' +
    '  <div class="ppt-slide-viewport">' +
    '    <div class="ppt-slide" id="ppt-slide"></div>' +
    '  </div>' +

    '  <!-- Footer with dots -->' +
    '  <div class="ppt-footer">' +
    '    <div class="ppt-dots" id="ppt-dots">' + dotsHtml + '</div>' +
    '    <div class="ppt-footer-info">' +
    '      <span class="ppt-keyboard-hint"><i class="fa-solid fa-keyboard"></i> <kbd>&larr;</kbd> <kbd>&rarr;</kbd> Navegar &middot; <kbd>Esc</kbd> Cerrar &middot; <kbd>Espacio</kbd> Auto-play</span>' +
    '    </div>' +
    '  </div>' +

    '</div>';
}

// ------------------------------------------------------------------
// Render a single presentation slide
// ------------------------------------------------------------------
function renderPresentationSlide() {
  if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return;

  var indicators = DN.INDICATORS;
  var idx = _presentationState.currentIndex;
  var indicator = indicators[idx];
  if (!indicator) return;

  var slideEl = document.getElementById('ppt-slide');
  if (!slideEl) return;

  // Get department data for this indicator (apply dept filter if set)
  var data = DN.STATE.data;
  var totalS1 = 0, totalS2 = 0;
  var deptData = [];
  var deptColors = ['#118dff', '#a669c2', '#fd625e', '#00b7c3', '#61d800', '#ff8c42', '#d4a017', '#22d3ee', '#ff6b9d'];
  var deptFilter = _presentationState.deptFilter || 'ALL';

  DN.DEPARTMENTS.forEach(function(dept, i) {
    // Skip departments that don't match the filter
    if (deptFilter !== 'ALL' && dept.key !== deptFilter) return;

    var d = data[dept.key] || {};
    var cell = d[indicator.key] || { s1: 0, s2: 0 };
    var s1 = cell.s1 || 0;
    var s2 = cell.s2 || 0;
    totalS1 += s1;
    totalS2 += s2;
    deptData.push({
      key: dept.key,
      name: dept.name,
      short: dept.short || dept.key,
      s1: s1,
      s2: s2,
      diff: s2 - s1,
      pctChange: s1 > 0 ? ((s2 - s1) / s1) * 100 : (s2 > 0 ? 100 : 0),
      color: deptColors[i % deptColors.length]
    });
  });

  deptData.sort(function(a, b) { return b.s2 - a.s2; });

  var diff = totalS2 - totalS1;
  var pctChange = totalS1 > 0 ? ((diff / totalS1) * 100) : 0;
  var trendIcon = diff > 0 ? 'fa-arrow-trend-up' : (diff < 0 ? 'fa-arrow-trend-down' : 'fa-arrows-left-right');
  var trendColor = diff > 0 ? '#61d800' : (diff < 0 ? '#fd625e' : '#f59e0b');
  var trendLabel = diff > 5 ? 'AL ALZA' : (diff < -5 ? 'A LA BAJA' : 'ESTABLE');
  var catColor = getCategoryColorSafe(indicator.category);

  // Build KPI cards
  var maxDept = deptData[0];
  var minDept = deptData[deptData.length - 1];

  // Build department bars
  var deptBarsHtml = '';
  var maxS2 = Math.max.apply(null, deptData.map(function(d) { return Math.max(d.s1, d.s2); })) || 1;
  for (var i = 0; i < deptData.length; i++) {
    var dd = deptData[i];
    var s1Width = Math.max(2, (dd.s1 / maxS2) * 100);
    var s2Width = Math.max(2, (dd.s2 / maxS2) * 100);
    var diffColor = dd.diff >= 0 ? '#61d800' : '#fd625e';
    var diffIcon = dd.diff >= 0 ? 'fa-arrow-up' : 'fa-arrow-down';

    deptBarsHtml += '<div class="ppt-dept-bar-row">' +
      '<div class="ppt-dept-name" style="border-left:3px solid ' + dd.color + '">' +
        '<i class="fa-solid fa-building-shield" style="color:' + dd.color + '"></i> ' + dd.short +
      '</div>' +
      '<div class="ppt-dept-bars">' +
        '<div class="ppt-bar-group">' +
          '<span class="ppt-bar-label">S1</span>' +
          '<div class="ppt-bar-track"><div class="ppt-bar-fill ppt-bar-s1" style="width:' + s1Width + '%"></div></div>' +
          '<span class="ppt-bar-value">' + dd.s1.toLocaleString() + '</span>' +
        '</div>' +
        '<div class="ppt-bar-group">' +
          '<span class="ppt-bar-label">S2</span>' +
          '<div class="ppt-bar-track"><div class="ppt-bar-fill ppt-bar-s2" style="width:' + s2Width + '%"></div></div>' +
          '<span class="ppt-bar-value">' + dd.s2.toLocaleString() + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="ppt-dept-change" style="color:' + diffColor + '">' +
        '<i class="fa-solid ' + diffIcon + '"></i> ' + (dd.pctChange >= 0 ? '+' : '') + dd.pctChange.toFixed(1) + '%' +
      '</div>' +
    '</div>';
  }

  // Build the slide HTML
  var html = '' +
    '<div class="ppt-slide-content ppt-slide-enter-' + _presentationState.slideDirection + '">' +

    '  <!-- Slide Title -->' +
    '  <div class="ppt-slide-title-section">' +
    '    <div class="ppt-indicator-icon-lg" style="background:' + indicator.color + '22;color:' + indicator.color + ';border:2px solid ' + indicator.color + '44">' +
    '      <i class="fa-solid ' + indicator.icon + '"></i>' +
    '    </div>' +
    '    <div class="ppt-slide-title-info">' +
    '      <h2 class="ppt-slide-title"><span class="ppt-title-animated">' + indicator.name.toUpperCase() + '</span></h2>' +
    '      <span class="ppt-cat-badge" style="background:' + catColor + '22;color:' + catColor + ';border:1px solid ' + catColor + '44">' + indicator.category + '</span>' +
    '    </div>' +
    '    <div class="ppt-slide-counter">' + (idx + 1) + ' / ' + indicators.length + '</div>' +
    '  </div>' +

    '  <!-- KPI Row -->' +
    '  <div class="ppt-kpi-row">' +
    '    <div class="ppt-kpi-card" style="border-top:3px solid #118dff">' +
    '      <div class="ppt-kpi-label">SEMANA 1</div>' +
    '      <div class="ppt-kpi-value" style="color:#118dff">' + totalS1.toLocaleString() + '</div>' +
    '    </div>' +
    '    <div class="ppt-kpi-card" style="border-top:3px solid #d4a017">' +
    '      <div class="ppt-kpi-label">SEMANA 2</div>' +
    '      <div class="ppt-kpi-value" style="color:#d4a017">' + totalS2.toLocaleString() + '</div>' +
    '    </div>' +
    '    <div class="ppt-kpi-card" style="border-top:3px solid ' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' +
    '      <div class="ppt-kpi-label">DIFERENCIA</div>' +
    '      <div class="ppt-kpi-value" style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + diff.toLocaleString() + '</div>' +
    '    </div>' +
    '    <div class="ppt-kpi-card" style="border-top:3px solid ' + getTrafficLightColor(pctChange) + '">' +
    '      <div class="ppt-kpi-label">% CAMBIO</div>' +
    '      <div class="ppt-kpi-value" style="color:' + getTrafficLightColor(pctChange) + '">' + (pctChange >= 0 ? '+' : '') + pctChange.toFixed(1) + '%</div>' +
    '    </div>' +
    '    <div class="ppt-kpi-card" style="border-top:3px solid #a669c2">' +
    '      <div class="ppt-kpi-label">MAYOR</div>' +
    '      <div class="ppt-kpi-value" style="color:#a669c2">' + (maxDept ? maxDept.s2.toLocaleString() : '0') + '</div>' +
    '      <div class="ppt-kpi-sub">' + (maxDept ? maxDept.short : '-') + '</div>' +
    '    </div>' +
    '    <div class="ppt-kpi-card" style="border-top:3px solid ' + trendColor + '">' +
    '      <div class="ppt-kpi-label">TENDENCIA</div>' +
    '      <div class="ppt-kpi-value" style="color:' + trendColor + '"><i class="fa-solid ' + trendIcon + '"></i> ' + trendLabel + '</div>' +
    '    </div>' +
    '  </div>' +

    '  <!-- RANKING POR DEPARTAMENTO (full-width) -->' +
    '  <div class="ppt-card" style="margin-bottom:16px">' +
    '    <h3 class="ppt-card-title"><i class="fa-solid fa-ranking-star" style="color:#d4a017"></i> RANKING POR DEPARTAMENTO</h3>' +
    '    <div class="ppt-dept-bars-container">' + deptBarsHtml + '</div>' +
    '  </div>' +

    '  <!-- Content Grid: Chart + Bars -->' +
    '  <div class="ppt-content-grid">' +
    '    <div class="ppt-chart-section">' +
    '      <div class="ppt-card">' +
    '        <h3 class="ppt-card-title"><i class="fa-solid fa-chart-bar" style="color:#118dff"></i> COMPARACION S1 VS S2 POR DEPARTAMENTO</h3>' +
    '        <div class="ppt-chart-container"><canvas id="ppt-chart-canvas"></canvas></div>' +
    '      </div>' +
    '    </div>' +
    '    <div class="ppt-bars-section">' +
    '      <div class="ppt-card">' +
    '        <h3 class="ppt-card-title"><i class="fa-solid fa-ranking-star" style="color:#d4a017"></i> RANKING POR DEPARTAMENTO</h3>' +
    '        <div class="ppt-dept-bars-container">' + deptBarsHtml + '</div>' +
    '      </div>' +
    '    </div>' +
    '  </div>' +

    '</div>';

  // Apply slide transition
  slideEl.style.opacity = '0';
  slideEl.innerHTML = html;

  // Trigger animation
  requestAnimationFrame(function() {
    slideEl.style.opacity = '1';
    var slideContent = slideEl.querySelector('.ppt-slide-content');
    if (slideContent) {
      slideContent.classList.remove('ppt-slide-enter-left', 'ppt-slide-enter-right');
      void slideContent.offsetWidth;
      slideContent.classList.add('ppt-slide-enter-' + _presentationState.slideDirection);
    }
  });

  // Update header subtitle
  var subtitle = document.getElementById('ppt-indicator-subtitle');
  if (subtitle) subtitle.textContent = 'INDICADOR ' + (idx + 1) + ' DE ' + indicators.length + ' — ' + indicator.category;

  // Update select
  var sel = document.getElementById('ppt-indicator-select');
  if (sel) sel.value = idx;

  // Update dots
  var dots = document.querySelectorAll('.ppt-dot');
  for (var d = 0; d < dots.length; d++) {
    if (d === idx) {
      dots[d].classList.add('ppt-dot-active');
    } else {
      dots[d].classList.remove('ppt-dot-active');
    }
  }

  // Create chart after DOM render
  setTimeout(function() {
    try {
      createPresentationChart(indicator.key);
    } catch(e) {
      console.warn('[presentation] chart creation error:', e);
    }
  }, 300);
}

// ------------------------------------------------------------------
// Create presentation bar chart
// ------------------------------------------------------------------
function createPresentationChart(indicatorKey) {
  destroyPresentationCharts();

  if (typeof Chart === 'undefined' || !window.DN || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return;

  var canvas = document.getElementById('ppt-chart-canvas');
  if (!canvas) return;

  var data = DN.STATE.data;
  var labels = [];
  var s1Values = [];
  var s2Values = [];

  DN.DEPARTMENTS.forEach(function(dept) {
    labels.push(dept.short || dept.key);
    var d = data[dept.key] || {};
    var cell = d[indicatorKey] || { s1: 0, s2: 0 };
    s1Values.push(cell.s1 || 0);
    s2Values.push(cell.s2 || 0);
  });

  var ctx = canvas.getContext('2d');
  _presentationState.chartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'SEMANA 1',
          data: s1Values,
          backgroundColor: 'rgba(17,141,255,0.7)',
          borderColor: '#118dff',
          borderWidth: 1,
          borderRadius: 6
        },
        {
          label: 'SEMANA 2',
          data: s2Values,
          backgroundColor: 'rgba(0,183,195,0.7)',
          borderColor: '#00b7c3',
          borderWidth: 1,
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      plugins: {
        legend: { labels: { color: '#c0c0c0', font: { size: 14, weight: '700' } } },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 14 },
          bodyFont: { size: 13 },
          padding: 14,
          cornerRadius: 8
        }
      },
      scales: {
        x: { ticks: { color: '#999', font: { size: 13, weight: '600' } }, grid: { color: 'rgba(255,255,255,0.04)' } },
        y: { ticks: { color: '#999', font: { size: 12 } }, grid: { color: 'rgba(255,255,255,0.06)' }, beginAtZero: true }
      }
    }
  });
}

// ------------------------------------------------------------------
// Destroy presentation charts
// ------------------------------------------------------------------
function destroyPresentationCharts() {
  if (_presentationState.chartInstance) {
    try { _presentationState.chartInstance.destroy(); } catch(e) {}
    _presentationState.chartInstance = null;
  }
  if (_presentationState.donutInstance) {
    try { _presentationState.donutInstance.destroy(); } catch(e) {}
    _presentationState.donutInstance = null;
  }
}

// ------------------------------------------------------------------
// Navigate to next indicator
// ------------------------------------------------------------------
function presentationNext() {
  if (!window.DN || !DN.INDICATORS) return;
  destroyPresentationCharts();
  _presentationState.slideDirection = 'right';
  _presentationState.currentIndex = (_presentationState.currentIndex + 1) % DN.INDICATORS.length;
  renderPresentationSlide();
}

// ------------------------------------------------------------------
// Navigate to previous indicator
// ------------------------------------------------------------------
function presentationPrev() {
  if (!window.DN || !DN.INDICATORS) return;
  destroyPresentationCharts();
  _presentationState.slideDirection = 'left';
  _presentationState.currentIndex = (_presentationState.currentIndex - 1 + DN.INDICATORS.length) % DN.INDICATORS.length;
  renderPresentationSlide();
}

// ------------------------------------------------------------------
// Jump to specific indicator by index
// ------------------------------------------------------------------
function jumpToPresentationSlide(index) {
  if (!window.DN || !DN.INDICATORS) return;
  destroyPresentationCharts();
  _presentationState.slideDirection = index > _presentationState.currentIndex ? 'right' : 'left';
  _presentationState.currentIndex = Math.max(0, Math.min(index, DN.INDICATORS.length - 1));
  renderPresentationSlide();
}

// ------------------------------------------------------------------
// Toggle auto-play
// ------------------------------------------------------------------
function togglePresentationAutoPlay() {
  if (_presentationState.isAutoPlaying) {
    clearInterval(_presentationState.autoPlayInterval);
    _presentationState.autoPlayInterval = null;
    _presentationState.isAutoPlaying = false;
    var btn = document.getElementById('ppt-autoplay-btn');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i>';
    if (btn) btn.classList.remove('ppt-autoplay-active');
  } else {
    _presentationState.isAutoPlaying = true;
    _presentationState.autoPlayInterval = setInterval(function() {
      presentationNext();
    }, 5000);
    var btn = document.getElementById('ppt-autoplay-btn');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-pause"></i>';
    if (btn) btn.classList.add('ppt-autoplay-active');
  }
}

// ------------------------------------------------------------------
// Setup presentation keyboard handlers
// ------------------------------------------------------------------
function setupPresentationKeyboard() {
  if (_presentationState.keyboardHandler) {
    document.removeEventListener('keydown', _presentationState.keyboardHandler);
  }

  _presentationState.keyboardHandler = function(e) {
    if (!_presentationState.open) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        presentationPrev();
        break;
      case 'ArrowRight':
        e.preventDefault();
        presentationNext();
        break;
      case 'Escape':
        e.preventDefault();
        closeIndicatorPresentation();
        break;
      case ' ':
        e.preventDefault();
        togglePresentationAutoPlay();
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        var overlay = document.getElementById('ppt-presentation-overlay');
        if (overlay) {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(function() {});
          } else {
            overlay.requestFullscreen().catch(function() {});
          }
        }
        break;
    }
  };

  document.addEventListener('keydown', _presentationState.keyboardHandler);
}

// ------------------------------------------------------------------
// Change presentation department filter
// ------------------------------------------------------------------
function changePresentationDept(deptKey) {
  _presentationState.deptFilter = deptKey || 'ALL';
  renderPresentationSlide();
}

// ------------------------------------------------------------------
// Export current slide data as CSV
// ------------------------------------------------------------------
function exportPresentationSlideCSV() {
  if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return;

  var indicator = DN.INDICATORS[_presentationState.currentIndex];
  if (!indicator) return;

  var data = DN.STATE.data;
  var lines = [];
  lines.push('INDICADOR: ' + indicator.name.toUpperCase());
  lines.push('CATEGORIA: ' + indicator.category);
  lines.push('');
  lines.push('DEPARTAMENTO,SEMANA 1,SEMANA 2,DIFERENCIA,% CAMBIO');

  DN.DEPARTMENTS.forEach(function(dept) {
    var d = data[dept.key] || {};
    var cell = d[indicator.key] || { s1: 0, s2: 0 };
    var s1 = cell.s1 || 0;
    var s2 = cell.s2 || 0;
    var diff = s2 - s1;
    var pct = s1 > 0 ? ((s2 - s1) / s1) * 100 : 0;
    lines.push('"' + dept.name + '",' + s1 + ',' + s2 + ',' + diff + ',' + pct.toFixed(1));
  });

  var blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  var url = URL.createObjectURL(blob);
  var link = document.createElement('a');
  link.href = url;
  link.download = 'COMPARACION_' + indicator.key + '_' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}


// Expose globally
// ------------------------------------------------------------------
// Toggle presentation fullscreen (browser fullscreen on ppt overlay)
// ------------------------------------------------------------------
function togglePresentationFullscreen() {
  var overlay = document.getElementById('ppt-presentation-overlay');
  if (!overlay) return;

  var btn = document.getElementById('ppt-fullscreen-btn');
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(function() {});
    if (btn) btn.innerHTML = '<i class="fa-solid fa-expand"></i>';
  } else {
    overlay.requestFullscreen().catch(function() {});
    if (btn) btn.innerHTML = '<i class="fa-solid fa-compress"></i>';
  }
}

// ------------------------------------------------------------------
// Section fullscreen — expand any dashboard section to a fullscreen overlay
// ------------------------------------------------------------------
var _sectionFullscreenOpen = false;
var _sectionFullscreenEscHandler = null;

function toggleSectionFullscreen(sectionId) {
  if (_sectionFullscreenOpen) {
    closeSectionFullscreen();
    return;
  }

  var section = document.getElementById(sectionId);
  if (!section) return;

  // Get section title from the section-header or pbi-row-label
  var container = section.closest('.pbi-row') || section.parentElement;
  var titleEl = container ? container.querySelector('.section-title, .pbi-row-label') : null;
  var titleText = titleEl ? titleEl.textContent.trim() : 'Sección';

  // Create fullscreen overlay
  var overlay = document.createElement('div');
  overlay.id = 'section-fullscreen-overlay';
  overlay.className = 'section-fullscreen-overlay';

  // Build header
  var header = document.createElement('div');
  header.className = 'section-fullscreen-header';
  header.innerHTML = '<h3><i class="fa-solid fa-expand" style="color:#d4a017"></i> ' + titleText.toUpperCase() + ' — PANTALLA COMPLETA</h3>' +
    '<button class="section-fullscreen-close-btn" onclick="closeSectionFullscreen()" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i> Cerrar</button>';

  // Clone section content
  var content = document.createElement('div');
  content.className = 'section-fullscreen-body';
  var clone = section.cloneNode(true);
  clone.style.display = '';
  clone.querySelectorAll('.section-body').forEach(function(el) { el.style.display = ''; });
  content.appendChild(clone);

  overlay.appendChild(header);
  overlay.appendChild(content);

  // Click outside to close
  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) closeSectionFullscreen();
  });

  document.body.appendChild(overlay);

  // Trigger animation
  requestAnimationFrame(function() {
    overlay.classList.add('sf-visible');
  });

  document.body.style.overflow = 'hidden';
  _sectionFullscreenOpen = true;

  // ESC handler
  _sectionFullscreenEscHandler = function(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSectionFullscreen();
    }
  };
  document.addEventListener('keydown', _sectionFullscreenEscHandler);
}

function closeSectionFullscreen() {
  var overlay = document.getElementById('section-fullscreen-overlay');
  if (!overlay) return;

  overlay.classList.remove('sf-visible');

  setTimeout(function() {
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    document.body.style.overflow = '';
    _sectionFullscreenOpen = false;
  }, 300);

  if (_sectionFullscreenEscHandler) {
    document.removeEventListener('keydown', _sectionFullscreenEscHandler);
    _sectionFullscreenEscHandler = null;
  }
}

// ------------------------------------------------------------------
// Chart card fullscreen — expand a single chart card to fullscreen
// ------------------------------------------------------------------
function toggleChartFullscreen(chartViewId) {
  if (_sectionFullscreenOpen) {
    closeSectionFullscreen();
    return;
  }

  var chartView = document.getElementById(chartViewId);
  if (!chartView) return;

  var h3 = chartView.querySelector('h3');
  var titleText = h3 ? h3.textContent.trim() : 'Gráfico';

  // Create fullscreen overlay
  var overlay = document.createElement('div');
  overlay.id = 'section-fullscreen-overlay';
  overlay.className = 'section-fullscreen-overlay';

  var header = document.createElement('div');
  header.className = 'section-fullscreen-header';
  header.innerHTML = '<h3><i class="fa-solid fa-chart-column" style="color:#118dff"></i> ' + titleText.toUpperCase() + ' — PANTALLA COMPLETA</h3>' +
    '<button class="section-fullscreen-close-btn" onclick="closeSectionFullscreen()" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i> Cerrar</button>';

  var content = document.createElement('div');
  content.className = 'section-fullscreen-body';
  content.style.display = 'flex';
  content.style.alignItems = 'center';
  content.style.justifyContent = 'center';

  var clone = chartView.cloneNode(true);
  clone.style.display = '';
  var chartCard = clone.querySelector('.chart-card, .glass-card');
  if (chartCard) {
    chartCard.style.width = '100%';
    chartCard.style.maxWidth = '1200px';
    chartCard.style.height = '70vh';
  }
  var chartContainer = clone.querySelector('.chart-container');
  if (chartContainer) {
    chartContainer.style.height = 'calc(70vh - 60px)';
    chartContainer.style.minHeight = '400px';
  }
  content.appendChild(clone);

  overlay.appendChild(header);
  overlay.appendChild(content);

  overlay.addEventListener('click', function(e) {
    if (e.target === overlay) closeSectionFullscreen();
  });

  document.body.appendChild(overlay);

  requestAnimationFrame(function() {
    overlay.classList.add('sf-visible');
  });

  document.body.style.overflow = 'hidden';
  _sectionFullscreenOpen = true;

  _sectionFullscreenEscHandler = function(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeSectionFullscreen();
    }
  };
  document.addEventListener('keydown', _sectionFullscreenEscHandler);
}

window.openFullscreen = openFullscreen;
window.closeFullscreen = closeFullscreen;
window.buildFullscreenContent = buildDEBIDashboard;
window.createFullscreenChart = createDEBIComparisonChart;
window.createDEBIVariationChart = createDEBIVariationChart;
window.createDEBIRadarChart = createDEBIRadarChart;
window.getTrafficLightColor = getTrafficLightColor;
window.getTrafficLightLabel = getTrafficLightLabel;
window.exportDEBICSV = exportDEBICSV;
window.exportDEBIPDF = exportDEBIPDF;
window.toggleBrowserFullscreen = toggleBrowserFullscreen;
window.generateAnalysis = function() { return ''; };
window.setupDoubleClickFullscreen = setupDoubleClickFullscreen;
window.setupTableDoubleClick = setupTableDoubleClick;
window.navigateFullscreen = navigateFullscreen;
window.initFullscreenHandlers = initFullscreenHandlers;
window.toggleTableFullscreen = toggleTableFullscreen;
window.closeTableFullscreen = closeTableFullscreen;
window.openIndicatorPresentation = openIndicatorPresentation;
window.closeIndicatorPresentation = closeIndicatorPresentation;
window.presentationNext = presentationNext;
window.presentationPrev = presentationPrev;
window.jumpToPresentationSlide = jumpToPresentationSlide;
window.togglePresentationAutoPlay = togglePresentationAutoPlay;
window.exportPresentationSlideCSV = exportPresentationSlideCSV;
window.togglePresentationFullscreen = togglePresentationFullscreen;
window.changePresentationDept = changePresentationDept;
window.toggleSectionFullscreen = toggleSectionFullscreen;
window.closeSectionFullscreen = closeSectionFullscreen;
window.toggleChartFullscreen = toggleChartFullscreen;
