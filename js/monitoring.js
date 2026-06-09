'use strict';

/* ===================================================================
   monitoring.js — Centro de Monitoreo Operativo
   DN Z45 Operatividad Dashboard

   PowerPoint-style presentation center with:
   - Large, legible KPI cards
   - Category tab filters
   - Indicator table with trend bars
   - S1 vs S2 bar chart
   - DEBI consultation section
   - Auto-analysis
   - Fullscreen presentation mode
   - Department navigation
   - Double-click department → fullscreen dashboard popup
   =================================================================== */

// ── Internal state ─────────────────────────────────────────────────
var _monitoringState = {
  open: false,
  deptKey: 'ALL',
  categoryFilter: 'ALL',
  clockInterval: null,
  currentDept: 'ALL',
  isPresentation: false,
  keyboardHandler: null
};

// ── Department Dashboard Popup state ────────────────────────────────
var _deptDashState = {
  open: false,
  deptKey: null,
  chartInstance: null,
  keyboardHandler: null
};

// ── Open monitoring center ──────────────────────────────────────────
function openMonitoringCenter(deptKey) {
  try {
    deptKey = deptKey || (DN && DN.STATE ? DN.STATE.currentDept : null) || 'ALL';
    _monitoringState.deptKey = deptKey;
    _monitoringState.currentDept = deptKey;
    _monitoringState.categoryFilter = 'ALL';
    _monitoringState.open = true;

    var overlay = createMonitoringOverlay();
    overlay.innerHTML = buildMonitoringHTML(deptKey);
    overlay.style.display = 'flex';
    // Trigger reflow for animation
    void overlay.offsetWidth;
    overlay.classList.add('monitoring-visible');

    document.body.style.overflow = 'hidden';

    // Render sections (only 3 sections remain)
    renderMonitoringDEBIDashboard(deptKey);
    renderMonitoringTable(deptKey);
    generateMonitoringProAnalysis(deptKey);

    // Start clock
    startMonitoringClock();

    // Update dropdown
    var sel = document.getElementById('monitoring-dept-select');
    if (sel) sel.value = deptKey;

    // Setup keyboard handler
    setupMonitoringKeyboard();

  } catch (err) {
    console.error('[monitoring] openMonitoringCenter error:', err);
  }
}

// ── Close monitoring center ─────────────────────────────────────────
function closeMonitoringCenter() {
  try {
    var overlay = document.getElementById('monitoring-overlay');
    if (!overlay) return;

    // Exit fullscreen if active
    if (_monitoringState.isPresentation) {
      exitMonitoringPresentation();
    }

    overlay.classList.remove('monitoring-visible');
    _monitoringState.open = false;
    _monitoringState.categoryFilter = 'ALL';

    setTimeout(function () {
      overlay.style.display = 'none';
      overlay.innerHTML = '';
      if (!_deptDashState.open) {
        document.body.style.overflow = '';
      }
    }, 400);

    // Destroy chart
    if (DN && DN.STATE && DN.STATE.charts && DN.STATE.charts.monitoring) {
      DN.STATE.charts.monitoring.destroy();
      DN.STATE.charts.monitoring = null;
    }

    // Clear intervals
    if (_monitoringState.clockInterval) {
      clearInterval(_monitoringState.clockInterval);
      _monitoringState.clockInterval = null;
    }

    // Remove keyboard handler
    if (_monitoringState.keyboardHandler) {
      document.removeEventListener('keydown', _monitoringState.keyboardHandler);
      _monitoringState.keyboardHandler = null;
    }

  } catch (err) {
    console.error('[monitoring] closeMonitoringCenter error:', err);
  }
}

// ── Toggle monitoring center (for keyboard shortcut 'M') ──────────
function toggleMonitoringCenter() {
  if (_monitoringState.open) {
    closeMonitoringCenter();
  } else {
    openMonitoringCenter();
  }
}

// ── Build monitoring center HTML ────────────────────────────────────
function buildMonitoringHTML(deptKey) {
  var dept = getDeptName(deptKey);
  var depts = (DN && DN.DEPARTMENTS) || [];
  var categories = ['ALL', 'OPERACIONES', 'INVESTIGACIONES', 'SEGURIDAD', 'ADMINISTRATIVO'];
  var catLabels = {
    'ALL': 'Todos',
    'OPERACIONES': 'Operaciones',
    'INVESTIGACIONES': 'Investigaciones',
    'SEGURIDAD': 'Seguridad',
    'ADMINISTRATIVO': 'Administrativo'
  };

  // Department dropdown options
  var deptOptions = '<option value="ALL">Todos los Departamentos</option>';
  for (var i = 0; i < depts.length; i++) {
    var d = depts[i];
    var sel = (d.key === deptKey) ? ' selected' : '';
    deptOptions += '<option value="' + d.key + '"' + sel + '>' + d.name + '</option>';
  }

  // Category tab buttons
  var tabsHtml = '';
  for (var c = 0; c < categories.length; c++) {
    var catKey = categories[c];
    var isActive = catKey === 'ALL' ? ' active' : '';
    var dataAttr = catKey === 'ALL' ? '' : ' data-category="' + catKey + '"';
    tabsHtml += '<button class="monitoring-tab-btn' + isActive + '"' + dataAttr +
      ' onclick="filterMonitoringCategory(\'' + catKey + '\')">' + catLabels[catKey] + '</button>';
  }

  return '' +
    '<div class="monitoring-container">' +

    '  <!-- Header -->' +
    '  <div class="monitoring-header">' +
    '    <div class="monitoring-header-left">' +
    '      <button class="monitoring-nav-btn" onclick="prevMonitoringDept()" title="Departamento anterior" aria-label="Anterior"><i class="fa-solid fa-chevron-left"></i></button>' +
    '      <div class="monitoring-title-block">' +
    '        <h2 class="monitoring-title"><i class="fa-solid fa-satellite-dish"></i> <span class="monitoring-title-animated">Centro de Monitoreo</span> Operativo</h2>' +
    '        <div class="monitoring-subtitle" id="monitoring-dept-name">' + dept + '</div>' +
    '      </div>' +
    '      <button class="monitoring-nav-btn" onclick="nextMonitoringDept()" title="Departamento siguiente" aria-label="Siguiente"><i class="fa-solid fa-chevron-right"></i></button>' +
    '    </div>' +
    '    <div class="monitoring-header-right">' +
    '      <select id="monitoring-dept-select" class="monitoring-dept-select" onchange="changeMonitoringDept(this.value)" aria-label="Seleccionar departamento">' +
             deptOptions +
    '      </select>' +
    '      <button class="monitoring-present-btn" id="monitoring-present-btn" onclick="toggleMonitoringPresentation()" title="Modo Presentacion"><i class="fa-solid fa-expand"></i></button>' +
    '      <button class="monitoring-export-btn" onclick="exportMonitoringExcel()" title="Exportar Excel"><i class="fa-solid fa-file-excel"></i></button>' +
    '      <button class="monitoring-export-btn" onclick="exportMonitoringPDF()" title="Exportar PDF"><i class="fa-solid fa-file-pdf"></i></button>' +
    '      <button class="monitoring-close-btn" onclick="closeMonitoringCenter()" title="Cerrar (Esc)" aria-label="Cerrar centro de monitoreo"><i class="fa-solid fa-xmark"></i></button>' +
    '    </div>' +
    '  </div>' +

    '  <!-- Body -->' +
    '  <div class="monitoring-body">' +

    '    <!-- Category tabs -->' +
    '    <div class="monitoring-tabs" id="monitoring-tabs">' + tabsHtml + '</div>' +

    '    <!-- SECTION 1: DASHBOARD SISTEMA DEBI -->' +
    '    <div class="monitoring-debi-dashboard" id="monitoring-debi-dashboard">' +
    '      <div class="debi-dash-header">' +
    '        <h3 class="debi-dash-title"><i class="fa-solid fa-magnifying-glass-chart"></i> <span class="debi-dash-title-gold">DASHBOARD CONSULTA DEBI</span></h3>' +
    '        <button class="monitoring-fullscreen-btn" onclick="toggleMonitoringDebiFullscreen()" title="Pantalla completa" style="padding:6px 14px;font-size:0.8rem"><i class="fa-solid fa-expand"></i></button>' +
    '      </div>' +
    '      <div class="debi-dash-content">' +
    '        <div class="debi-dash-donut-wrap">' +
    '          <canvas id="monitoring-debi-donut"></canvas>' +
    '          <div class="debi-dash-donut-center">' +
    '            <div class="debi-dash-donut-total" id="monitoring-debi-total">--</div>' +
    '            <div class="debi-dash-donut-label">TOTAL CONSULTAS</div>' +
    '          </div>' +
    '        </div>' +
    '        <div class="debi-dash-stats" id="monitoring-debi-stats"></div>' +
    '      </div>' +
    '    </div>' +

    '    <!-- SECTION 2: DETALLE DE INDICADORES -->' +
    '    <div class="monitoring-table-section" id="monitoring-table-section">' +
    '      <div class="monitoring-card">' +
    '        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">' +
    '          <h3 style="margin:0"><i class="fa-solid fa-table-list" style="color:#d4a017"></i> <span class="section-title-animated">DETALLE DE INDICADORES</span></h3>' +
    '          <div style="display:flex;align-items:center;gap:8px">' +
    '            <button class="monitoring-nav-btn" onclick="prevIndicatorSlide()" title="Indicador anterior" style="width:34px;height:34px"><i class="fa-solid fa-chevron-left"></i></button>' +
    '            <select class="mtab-dept-select" id="monitoring-indicator-select" onchange="jumpToIndicator(this.value)" title="Seleccionar indicador" style="max-width:180px">' +
                   buildIndicatorOptions() +
    '            </select>' +
    '            <button class="monitoring-nav-btn" onclick="nextIndicatorSlide()" title="Indicador siguiente" style="width:34px;height:34px"><i class="fa-solid fa-chevron-right"></i></button>' +
    '            <button class="monitoring-fullscreen-btn" onclick="toggleMonitoringTableFullscreen()" title="Pantalla completa" style="padding:8px 16px;font-size:0.85rem"><i class="fa-solid fa-expand"></i> PANTALLA COMPLETA</button>' +
    '          </div>' +
    '        </div>' +
    '        <!-- Filter Toolbar -->' +
    '        <div class="monitoring-toolbar" id="monitoring-toolbar">' +
    '          <div class="monitoring-toolbar-filters">' +
    '            <button class="mtab-btn mtab-active" data-filter="ALL" onclick="filterTableCategory(\'ALL\',this)" title="Mostrar todos"><i class="fa-solid fa-border-all"></i> TODOS</button>' +
    '            <button class="mtab-btn" data-filter="LEGAL" onclick="filterTableCategory(\'LEGAL\',this)" title="Legal / Investigaciones"><i class="fa-solid fa-gavel"></i> LEGAL</button>' +
    '            <button class="mtab-btn" data-filter="OPS" onclick="filterTableCategory(\'OPS\',this)" title="Operaciones"><i class="fa-solid fa-shield-halved"></i> OPS</button>' +
    '            <button class="mtab-btn" data-filter="DECOMISOS" onclick="filterTableCategory(\'DECOMISOS\',this)" title="Decomisos / Seguridad"><i class="fa-solid fa-gun"></i> DECOMISOS</button>' +
    '            <button class="mtab-btn" data-filter="VEHICULOS" onclick="filterTableCategory(\'VEHICULOS\',this)" title="Vehículos"><i class="fa-solid fa-car"></i> VEHÍCULOS</button>' +
    '            <button class="mtab-btn" data-filter="CRITICO" onclick="filterTableCategory(\'CRITICO\',this)" title="Indicadores críticos"><i class="fa-solid fa-triangle-exclamation"></i> CRÍTICO</button>' +
    '          </div>' +
    '          <div class="monitoring-toolbar-actions">' +
    '            <select class="mtab-dept-select" id="mtab-dept-select" onchange="changeTableDept(this.value)" title="Seleccionar departamento">' +
    '              <option value="ALL">TODOS LOS DEPTOS.</option>' +
                     deptOptions +
    '            </select>' +
    '            <button class="mtab-sort-btn" onclick="sortTable(\'asc\')" title="Ordenar ascendente"><i class="fa-solid fa-arrow-up-short-wide"></i></button>' +
    '            <button class="mtab-sort-btn" onclick="sortTable(\'desc\')" title="Ordenar descendente"><i class="fa-solid fa-arrow-down-wide-short"></i></button>' +
    '          </div>' +
    '        </div>' +
    '        <div class="monitoring-table-wrap" id="monitoring-table-wrap"></div>' +
    '      </div>' +
    '    </div>' +

    '    <!-- SECTION 3: ANÁLISIS PROFESIONAL Y RECOMENDACIONES -->' +
    '    <div class="monitoring-analysis-pro" id="monitoring-analysis-pro">' +
    '      <div class="monitoring-card">' +
    '        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;flex-wrap:wrap;gap:10px">' +
    '          <h3 style="margin:0"><i class="fa-solid fa-brain" style="color:#d4a017"></i> <span class="section-title-animated">ANÁLISIS PROFESIONAL Y RECOMENDACIONES</span> <span class="ai-analysis-badge"><i class="fa-solid fa-microchip"></i> IA</span></h3>' +
    '          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
    '            <button class="ai-analysis-btn" id="ai-analysis-btn" onclick="generateAIAnalysis()" title="Generar análisis con Inteligencia Artificial"><span class="spinner"></span><i class="fa-solid fa-microchip btn-icon"></i> GENERAR ANÁLISIS CON IA</button>' +
    '            <button class="monitoring-fullscreen-btn" onclick="toggleAnalysisFullscreen()" title="Pantalla completa" style="padding:6px 14px;font-size:0.8rem"><i class="fa-solid fa-expand"></i></button>' +
    '          </div>' +
    '        </div>' +
    '        <div id="monitoring-pro-analysis-content"></div>' +
    '        <div id="ai-analysis-result" style="display:none"></div>' +
    '      </div>' +
    '    </div>' +

    '  </div>' +

    '  <!-- Footer -->' +
    '  <div class="monitoring-footer">' +
    '    <div class="monitoring-footer-info">' +
    '      <span><i class="fa-solid fa-building-shield"></i> ' + dept + '</span>' +
    '      <span id="monitoring-clock">--:--:--</span>' +
    '    </div>' +
    '    <div class="monitoring-footer-ts" id="monitoring-timestamp"></div>' +
    '  </div>' +

    '</div>';
}

// ── Render monitoring KPI cards ─────────────────────────────────────
function renderMonitoringKPIs(deptKey) {
  var container = document.getElementById('monitoring-kpi-row');
  if (!container) return;

  var data = getMonitoringData(deptKey);
  if (!data) {
    container.innerHTML = '<p style="color:#b0b0b0;padding:20px">Sin datos disponibles</p>';
    return;
  }

  var kpis = [
    { label: 'Total Operaciones', value: data.totalOps, icon: 'fa-shield-halved', color: '#d4a017', trend: data.totalTrend, kpiClass: 'kpi-gold' },
    { label: 'Cumplimiento %', value: data.cumplimiento + '%', icon: 'fa-bullseye', color: '#00b7c3', trend: data.cumplTrend, kpiClass: 'kpi-teal' },
    { label: 'Detenidos', value: data.detenidos, icon: 'fa-handcuffs', color: '#fd625e', trend: data.detenidosTrend, kpiClass: 'kpi-red' },
    { label: 'Consultas DEBI', value: data.debi, icon: 'fa-magnifying-glass-chart', color: '#a669c2', trend: data.debiTrend, kpiClass: 'kpi-purple' }
  ];

  var html = '';
  for (var i = 0; i < kpis.length; i++) {
    var k = kpis[i];
    var trendClass = k.trend > 0 ? 'trend-up' : (k.trend < 0 ? 'trend-down' : 'trend-neutral');
    var trendIcon = k.trend > 0 ? 'fa-arrow-up' : (k.trend < 0 ? 'fa-arrow-down' : 'fa-minus');
    var trendVal = (k.trend > 0 ? '+' : '') + k.trend.toFixed(1) + '%';

    html += '' +
      '<div class="monitoring-kpi-card ' + k.kpiClass + '">' +
      '  <div class="monitoring-kpi-icon" style="color:' + k.color + '"><i class="fa-solid ' + k.icon + '"></i></div>' +
      '  <div class="monitoring-kpi-value">' + k.value + '</div>' +
      '  <div class="monitoring-kpi-label">' + k.label + '</div>' +
      '  <div class="monitoring-kpi-trend ' + trendClass + '"><i class="fa-solid ' + trendIcon + '"></i> ' + trendVal + '</div>' +
      '</div>';
  }

  container.innerHTML = html;
}

// ── Render SISTEMA DEBI circular dashboard ──────────────────────────
var _monitoringDebiDonutChart = null;

function renderMonitoringDEBIDashboard(deptKey) {
  try {
    if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) return;

    var statsContainer = document.getElementById('monitoring-debi-stats');
    var totalEl = document.getElementById('monitoring-debi-total');
    var canvas = document.getElementById('monitoring-debi-donut');
    if (!statsContainer || !canvas) return;

    // DEBI consultation types - using indicator data as proxy
    var debiTypes = [
      { key: 'VEHICULOS_RECUPERADOS', label: 'CONSULTA DE VEHÍCULO', icon: 'fa-car', color: '#8b5cf6', desc: 'Vehículos consultados en DEBI' },
      { key: 'ARMAS_FUEGO_OCUPADAS', label: 'CONSULTA DE ARMA', icon: 'fa-gun', color: '#ef4444', desc: 'Armas de fuego consultadas' },
      { key: 'ENVIADOS_FISCALIA', label: 'CONSULTA DE PERSONA', icon: 'fa-user-check', color: '#3b82f6', desc: 'Personas consultadas en sistema' }
    ];

    var debiData = [];
    var totalS2 = 0;

    for (var t = 0; t < debiTypes.length; t++) {
      var dt = debiTypes[t];
      var s1 = 0, s2 = 0;

      if (deptKey === 'ALL') {
        for (var d = 0; d < DN.DEPARTMENTS.length; d++) {
          var dd = DN.STATE.data[DN.DEPARTMENTS[d].key] || {};
          var vals = extractIndicatorValues(dd, dt.key);
          s1 += vals.s1;
          s2 += vals.s2;
        }
      } else {
        var dd = DN.STATE.data[deptKey] || {};
        var vals = extractIndicatorValues(dd, dt.key);
        s1 = vals.s1;
        s2 = vals.s2;
      }

      debiData.push({ label: dt.label, icon: dt.icon, color: dt.color, desc: dt.desc, s1: s1, s2: s2 });
      totalS2 += s2;
    }

    // Update total display
    if (totalEl) totalEl.textContent = totalS2.toLocaleString();

    // Create donut chart with 3 segments: Vehículo (purple), Arma (red), Persona (blue)
    if (typeof Chart !== 'undefined') {
      if (_monitoringDebiDonutChart) {
        try { _monitoringDebiDonutChart.destroy(); } catch(e) {}
        _monitoringDebiDonutChart = null;
      }

      var labels = debiData.map(function(d) { return d.label; });
      var s2Values = debiData.map(function(d) { return d.s2; });
      var bgColors = debiData.map(function(d) { return d.color + 'cc'; });
      var borderColors = debiData.map(function(d) { return d.color; });

      var ctx = canvas.getContext('2d');
      _monitoringDebiDonutChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: labels,
          datasets: [{
            data: s2Values,
            backgroundColor: bgColors,
            borderColor: borderColors,
            borderWidth: 2,
            hoverOffset: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '65%',
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: 'rgba(10,14,23,0.95)',
              titleColor: '#e8e8e8',
              bodyColor: '#b0b0b0',
              borderColor: 'rgba(255,255,255,0.1)',
              borderWidth: 1,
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

      if (DN && DN.STATE && DN.STATE.charts) {
        DN.STATE.charts.monitoringDebiDonut = _monitoringDebiDonutChart;
      }
    }

    // Build 3 KPI stat cards on the right
    var statsHtml = '';
    for (var s = 0; s < debiData.length; s++) {
      var cd = debiData[s];
      var diff = cd.s2 - cd.s1;
      var pct = cd.s1 > 0 ? ((diff / cd.s1) * 100) : 0;
      var trendIcon = diff > 0 ? 'fa-arrow-up' : (diff < 0 ? 'fa-arrow-down' : 'fa-minus');
      var trendClass = diff > 0 ? 'trend-up' : (diff < 0 ? 'trend-down' : 'trend-neutral');
      var trendColorStyle = diff > 0 ? '#61d800' : (diff < 0 ? '#fd625e' : '#d4a017');

      statsHtml += '<div class="debi-dash-stat-card" style="border-left:4px solid ' + cd.color + '">' +
        '<div class="debi-dash-stat-header">' +
          '<div class="debi-dash-stat-icon" style="color:' + cd.color + ';background:' + cd.color + '18"><i class="fa-solid ' + cd.icon + '"></i></div>' +
          '<div class="debi-dash-stat-cat" style="color:' + cd.color + '">' + cd.label + '</div>' +
        '</div>' +
        '<div class="debi-dash-stat-row">' +
          '<div class="debi-dash-stat-val">' + cd.s2.toLocaleString() + '</div>' +
          '<div class="debi-dash-stat-trend ' + trendClass + '"><i class="fa-solid ' + trendIcon + '" style="color:' + trendColorStyle + '"></i> ' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%</div>' +
        '</div>' +
        '<div class="debi-dash-stat-desc">' + cd.desc + '</div>' +
        '<div class="debi-dash-stat-prev">S1: ' + cd.s1.toLocaleString() + '</div>' +
      '</div>';
    }

    statsContainer.innerHTML = statsHtml;

  } catch (err) {
    console.error('[monitoring] renderMonitoringDEBIDashboard error:', err);
  }
}

// ── Render monitoring chart ─────────────────────────────────────────
function renderMonitoringChart(deptKey) {
  if (typeof Chart === 'undefined') return;

  var canvas = document.getElementById('monitoring-chart');
  if (!canvas) return;

  // Destroy previous
  if (DN && DN.STATE && DN.STATE.charts && DN.STATE.charts.monitoring) {
    DN.STATE.charts.monitoring.destroy();
    DN.STATE.charts.monitoring = null;
  }

  var indicators = getIndicatorsForDept(deptKey, _monitoringState.categoryFilter);
  if (!indicators || indicators.length === 0) return;

  var labels = [];
  var s1Data = [];
  var s2Data = [];

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    labels.push(ind.name.length > 22 ? ind.name.substring(0, 20) + '..' : ind.name);
    s1Data.push(ind.s1);
    s2Data.push(ind.s2);
  }

  var ctx = canvas.getContext('2d');
  var chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'SEMANA 1',
          data: s1Data,
          backgroundColor: 'rgba(17,141,255,0.65)',
          borderColor: '#118dff',
          borderWidth: 1,
          borderRadius: 6
        },
        {
          label: 'SEMANA 2',
          data: s2Data,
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
        legend: { labels: { color: '#c0c0c0', font: { size: 13, weight: '600' } } },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 13 },
          bodyFont: { size: 12 }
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

  if (DN && DN.STATE && DN.STATE.charts) {
    DN.STATE.charts.monitoring = chart;
  }
}

// ── Render monitoring DEBI section ──────────────────────────────────
function renderMonitoringDEBI(deptKey) {
  var container = document.getElementById('monitoring-debi-section');
  if (!container) return;

  var data = getMonitoringData(deptKey);

  var debiS2 = data ? data.debi : 0;
  var debiS1 = data ? data.debiPrev : 0;
  var diff = debiS2 - debiS1;
  var pct = debiS1 > 0 ? ((diff / debiS1) * 100) : 0;
  var statusColor = diff >= 0 ? '#61d800' : '#fd625e';
  var statusIcon = diff >= 0 ? 'fa-circle-check' : 'fa-circle-exclamation';
  var statusText = diff >= 0 ? 'En aumento' : 'En disminucion';

  container.innerHTML = '' +
    '<h3><i class="fa-solid fa-magnifying-glass-chart" style="color:#a669c2"></i> <span class="section-title-animated">Consulta DEBI</span></h3>' +
    '<div class="monitoring-debi-value">' + debiS2.toLocaleString() + '</div>' +
    '<div class="monitoring-debi-label">Consultas en periodo actual</div>' +
    '<div class="monitoring-debi-compare">' +
    '  <span>Periodo anterior: <strong>' + debiS1.toLocaleString() + '</strong></span>' +
    '  <span style="color:' + statusColor + '"><i class="fa-solid ' + statusIcon + '"></i> ' + statusText + ' (' + (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%)</span>' +
    '</div>';
}

// ── Render monitoring table ─────────────────────────────────────────
function renderMonitoringTable(deptKey) {
  var container = document.getElementById('monitoring-table-wrap');
  if (!container) return;

  var indicators = getIndicatorsForDept(deptKey, _monitoringState.categoryFilter);
  if (!indicators || indicators.length === 0) {
    container.innerHTML = '<p style="color:#b0b0b0;padding:16px">Sin indicadores para mostrar</p>';
    return;
  }

  var html = '<table class="monitoring-table">' +
    '<thead><tr>' +
    '<th>Indicador</th>' +
    '<th>SEMANA 1</th>' +
    '<th>SEMANA 2</th>' +
    '<th>Dif.</th>' +
    '<th>%</th>' +
    '<th>Tendencia</th>' +
    '</tr></thead><tbody>';

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    var diff = ind.s2 - ind.s1;
    var pctChange = ind.s1 > 0 ? ((diff / ind.s1) * 100) : (ind.s2 > 0 ? 100 : 0);
    var trendIcon = diff > 0 ? 'fa-arrow-up' : (diff < 0 ? 'fa-arrow-down' : 'fa-minus');

    // Trend bar width calculation (capped at 100%)
    var absPct = Math.abs(pctChange);
    var barWidth = Math.min(absPct, 100);
    var barClass = diff > 0 ? 'positive' : (diff < 0 ? 'negative' : 'neutral');

    html += '<tr class="monitoring-table-row" data-indicator="' + ind.key + '" ondblclick="window.openIndicatorPresentation(\'' + ind.key + '\')" style="cursor:pointer" title="Doble clic para ver presentacion de comparacion por departamento">' +
      '<td><i class="fa-solid ' + ind.icon + '" style="color:' + ind.color + '"></i> ' + ind.name + '</td>' +
      '<td>' + ind.s1.toLocaleString() + '</td>' +
      '<td>' + ind.s2.toLocaleString() + '</td>' +
      '<td style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + diff.toLocaleString() + '</td>' +
      '<td style="color:' + (pctChange >= 0 ? '#61d800' : '#fd625e') + '">' + (pctChange >= 0 ? '+' : '') + pctChange.toFixed(1) + '%</td>' +
      '<td>' +
      '  <div class="monitoring-trend-bar-wrap">' +
      '    <div class="monitoring-trend-bar"><div class="monitoring-trend-bar-fill ' + barClass + '" style="width:' + barWidth + '%"></div></div>' +
      '    <span class="monitoring-trend-bar-label ' + barClass + '"><i class="fa-solid ' + trendIcon + '"></i></span>' +
      '  </div>' +
      '</td>' +
      '</tr>';
  }

  html += '</tbody></table>';
  container.innerHTML = html;
}

// ── Table-specific state for toolbar filters, sort, and dept ──────────
var _tableState = {
  filter: 'ALL',
  sortDir: null,    // 'asc' | 'desc' | null
  deptKey: 'ALL'
};

// ── Filter table by category shortcut ────────────────────────────────
function filterTableCategory(filter, btnEl) {
  _tableState.filter = filter;

  // Update active button
  var btns = document.querySelectorAll('.mtab-btn');
  for (var i = 0; i < btns.length; i++) btns[i].classList.remove('mtab-active');
  if (btnEl) btnEl.classList.add('mtab-active');

  renderFilteredTable();
}

// ── Change table department ──────────────────────────────────────────
function changeTableDept(deptKey) {
  _tableState.deptKey = deptKey;
  renderFilteredTable();
}

// ── Sort table ───────────────────────────────────────────────────────
function sortTable(dir) {
  _tableState.sortDir = dir;
  renderFilteredTable();
}

// ── Render filtered table with toolbar state ─────────────────────────
function renderFilteredTable() {
  var container = document.getElementById('monitoring-table-wrap');
  if (!container) return;

  var deptKey = _tableState.deptKey || 'ALL';
  var indicators = getIndicatorsForDept(deptKey, 'ALL'); // get ALL, we filter locally

  if (!indicators || indicators.length === 0) {
    container.innerHTML = '<p style="color:#b0b0b0;padding:16px">Sin indicadores para mostrar</p>';
    return;
  }

  // Apply category filter
  var filtered = [];
  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    var pctChange = ind.s1 > 0 ? (((ind.s2 - ind.s1) / ind.s1) * 100) : (ind.s2 > 0 ? 100 : 0);
    ind._pctChange = pctChange;

    var include = false;
    switch (_tableState.filter) {
      case 'ALL':
        include = true;
        break;
      case 'LEGAL':
        include = ind.category === 'INVESTIGACIONES';
        break;
      case 'OPS':
        include = ind.category === 'OPERACIONES';
        break;
      case 'DECOMISOS':
        include = ind.category === 'SEGURIDAD';
        break;
      case 'VEHICULOS':
        include = ind.key === 'MOTORES_RECUPERADOS' || ind.key === 'VEHICULOS_RECUPERADOS';
        break;
      case 'CRITICO':
        include = pctChange < -10;
        break;
      default:
        include = true;
    }
    if (include) filtered.push(ind);
  }

  // Apply sort
  if (_tableState.sortDir) {
    filtered.sort(function(a, b) {
      return _tableState.sortDir === 'asc'
        ? a._pctChange - b._pctChange
        : b._pctChange - a._pctChange;
    });
  }

  var html = '<table class="monitoring-table">' +
    '<thead><tr>' +
    '<th>Indicador</th>' +
    '<th>SEMANA 1</th>' +
    '<th>SEMANA 2</th>' +
    '<th>Dif.</th>' +
    '<th>%</th>' +
    '<th>Tendencia</th>' +
    '</tr></thead><tbody>';

  for (var j = 0; j < filtered.length; j++) {
    var f = filtered[j];
    var diff = f.s2 - f.s1;
    var pctC = f._pctChange;
    var trendIcon = diff > 0 ? 'fa-arrow-up' : (diff < 0 ? 'fa-arrow-down' : 'fa-minus');
    var absPct = Math.abs(pctC);
    var barWidth = Math.min(absPct, 100);
    var barClass = diff > 0 ? 'positive' : (diff < 0 ? 'negative' : 'neutral');
    var isCritical = pctC < -10;

    html += '<tr class="monitoring-table-row' + (isCritical ? ' row-critical' : '') + '" data-indicator="' + f.key + '" ondblclick="window.openIndicatorPresentation(\'' + f.key + '\')" style="cursor:pointer" title="Doble clic para ver presentacion de comparacion por departamento">' +
      '<td><i class="fa-solid ' + f.icon + '" style="color:' + f.color + '"></i> ' + f.name + (isCritical ? ' <i class="fa-solid fa-triangle-exclamation" style="color:#fd625e;font-size:0.7em" title="Crítico"></i>' : '') + '</td>' +
      '<td>' + f.s1.toLocaleString() + '</td>' +
      '<td>' + f.s2.toLocaleString() + '</td>' +
      '<td style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + diff.toLocaleString() + '</td>' +
      '<td style="color:' + (pctC >= 0 ? '#61d800' : '#fd625e') + '">' + (pctC >= 0 ? '+' : '') + pctC.toFixed(1) + '%</td>' +
      '<td>' +
      '  <div class="monitoring-trend-bar-wrap">' +
      '    <div class="monitoring-trend-bar"><div class="monitoring-trend-bar-fill ' + barClass + '" style="width:' + barWidth + '%"></div></div>' +
      '    <span class="monitoring-trend-bar-label ' + barClass + '"><i class="fa-solid ' + trendIcon + '"></i></span>' +
      '  </div>' +
      '</td>' +
      '</tr>';
  }

  html += '</tbody></table>';
  if (filtered.length === 0) {
    html = '<p style="color:#b0b0b0;padding:16px;text-align:center"><i class="fa-solid fa-filter-circle-xmark"></i> Sin indicadores para este filtro</p>';
  }
  container.innerHTML = html;
}

// ── Generate monitoring analysis ────────────────────────────────────
function generateMonitoringAnalysis(deptKey) {
  var container = document.getElementById('monitoring-analysis-section');
  if (!container) return;

  var indicators = getIndicatorsForDept(deptKey, _monitoringState.categoryFilter);
  if (!indicators || indicators.length === 0) {
    container.innerHTML = '<h3><i class="fa-solid fa-brain" style="color:#d4a017"></i> <span class="section-title-animated">Analisis</span></h3><p style="color:#b0b0b0">Sin datos para analisis</p>';
    return;
  }

  // Find best / worst
  var bestInd = indicators[0], worstInd = indicators[0];
  var totalChange = 0;
  var alertIndicators = [];

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    var diff = ind.s2 - ind.s1;
    var pct = ind.s1 > 0 ? ((diff / ind.s1) * 100) : (ind.s2 > 0 ? 100 : 0);
    ind._pctChange = pct;
    totalChange += pct;

    if (pct > bestInd._pctChange) bestInd = ind;
    if (pct < worstInd._pctChange) worstInd = ind;
    if (pct < -20) alertIndicators.push(ind);
  }

  var avgChange = totalChange / indicators.length;
  var overallTrend = avgChange > 2 ? 'POSITIVO' : (avgChange < -2 ? 'NEGATIVO' : 'ESTABLE');
  var trendColor = avgChange > 2 ? '#61d800' : (avgChange < -2 ? '#fd625e' : '#d4a017');

  var alertHtml = '';
  if (alertIndicators.length > 0) {
    alertHtml = '<div class="monitoring-alert-list"><i class="fa-solid fa-triangle-exclamation" style="color:#fd625e"></i> <strong>Alertas:</strong><ul>';
    for (var j = 0; j < alertIndicators.length; j++) {
      alertHtml += '<li>' + alertIndicators[j].name + ' (' + alertIndicators[j]._pctChange.toFixed(1) + '%)</li>';
    }
    alertHtml += '</ul></div>';
  }

  container.innerHTML = '' +
    '<h3><i class="fa-solid fa-brain" style="color:#d4a017"></i> <span class="section-title-animated">Analisis Automatico</span></h3>' +
    '<div class="monitoring-analysis-item"><i class="fa-solid fa-arrow-up" style="color:#61d800"></i> <strong>Mejor:</strong> ' + bestInd.name + ' (' + (bestInd._pctChange >= 0 ? '+' : '') + bestInd._pctChange.toFixed(1) + '%)</div>' +
    '<div class="monitoring-analysis-item"><i class="fa-solid fa-arrow-down" style="color:#fd625e"></i> <strong>Peor:</strong> ' + worstInd.name + ' (' + (worstInd._pctChange >= 0 ? '+' : '') + worstInd._pctChange.toFixed(1) + '%)</div>' +
    '<div class="monitoring-analysis-item"><i class="fa-solid fa-chart-line" style="color:' + trendColor + '"></i> <strong>Tendencia general:</strong> <span style="color:' + trendColor + '">' + overallTrend + '</span> (prom: ' + avgChange.toFixed(1) + '%)</div>' +
    alertHtml +
    '<div class="monitoring-analysis-item monitoring-recommendation"><i class="fa-solid fa-lightbulb" style="color:#d4a017"></i> <strong>Recomendacion:</strong> ' + getRecommendation(avgChange, alertIndicators.length) + '</div>';
}

// ── Filter by category ──────────────────────────────────────────────
function filterMonitoringCategory(category) {
  try {
    _monitoringState.categoryFilter = category;

    // Update tab button states
    var tabs = document.querySelectorAll('.monitoring-tab-btn');
    for (var i = 0; i < tabs.length; i++) {
      var tab = tabs[i];
      var tabCat = tab.getAttribute('data-category') || 'ALL';
      if (tabCat === category) {
        tab.classList.add('active');
      } else {
        tab.classList.remove('active');
      }
    }

    // Re-render table and analysis with filter
    renderMonitoringTable(_monitoringState.currentDept);
    generateMonitoringProAnalysis(_monitoringState.currentDept);
  } catch (err) {
    console.error('[monitoring] filterMonitoringCategory error:', err);
  }
}

// ── Change monitoring department ────────────────────────────────────
function changeMonitoringDept(deptKey) {
  try {
    _monitoringState.currentDept = deptKey;
    _monitoringState.deptKey = deptKey;

    var nameEl = document.getElementById('monitoring-dept-name');
    if (nameEl) nameEl.textContent = getDeptName(deptKey);

    var sel = document.getElementById('monitoring-dept-select');
    if (sel) sel.value = deptKey;

    // Update footer department name
    var footerDept = document.querySelector('.monitoring-footer-info span:first-child');
    if (footerDept) {
      footerDept.innerHTML = '<i class="fa-solid fa-building-shield"></i> ' + getDeptName(deptKey);
    }

    // Re-render remaining sections only
    renderMonitoringDEBIDashboard(deptKey);
    renderMonitoringTable(deptKey);
    generateMonitoringProAnalysis(deptKey);
  } catch (err) {
    console.error('[monitoring] changeMonitoringDept error:', err);
  }
}

// ── Navigation: next/previous department ────────────────────────────
function nextMonitoringDept() {
  var depts = (DN && DN.DEPARTMENTS) || [];
  if (depts.length === 0) return;
  var keys = ['ALL'];
  for (var i = 0; i < depts.length; i++) keys.push(depts[i].key);
  var idx = keys.indexOf(_monitoringState.currentDept);
  var next = (idx + 1) % keys.length;
  changeMonitoringDept(keys[next]);
}

function prevMonitoringDept() {
  var depts = (DN && DN.DEPARTMENTS) || [];
  if (depts.length === 0) return;
  var keys = ['ALL'];
  for (var i = 0; i < depts.length; i++) keys.push(depts[i].key);
  var idx = keys.indexOf(_monitoringState.currentDept);
  var prev = (idx - 1 + keys.length) % keys.length;
  changeMonitoringDept(keys[prev]);
}

// ── Fullscreen Presentation Mode ────────────────────────────────────
function toggleMonitoringPresentation() {
  try {
    if (_monitoringState.isPresentation) {
      exitMonitoringPresentation();
    } else {
      enterMonitoringPresentation();
    }
  } catch (err) {
    console.error('[monitoring] toggleMonitoringPresentation error:', err);
  }
}

function enterMonitoringPresentation() {
  try {
    _monitoringState.isPresentation = true;

    var overlay = document.getElementById('monitoring-overlay');
    if (overlay) {
      overlay.classList.add('monitoring-presentation');
    }

    // Update button icon and state
    var btn = document.getElementById('monitoring-present-btn');
    if (btn) {
      btn.classList.add('active');
      btn.innerHTML = '<i class="fa-solid fa-compress"></i>';
      btn.title = 'Salir de modo presentacion';
    }

    // Request browser fullscreen
    var elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().catch(function () { /* user may deny */ });
    } else if (elem.webkitRequestFullscreen) {
      elem.webkitRequestFullscreen();
    } else if (elem.msRequestFullscreen) {
      elem.msRequestFullscreen();
    }
  } catch (err) {
    console.error('[monitoring] enterMonitoringPresentation error:', err);
  }
}

function exitMonitoringPresentation() {
  try {
    _monitoringState.isPresentation = false;

    var overlay = document.getElementById('monitoring-overlay');
    if (overlay) {
      overlay.classList.remove('monitoring-presentation');
    }

    // Update button icon and state
    var btn = document.getElementById('monitoring-present-btn');
    if (btn) {
      btn.classList.remove('active');
      btn.innerHTML = '<i class="fa-solid fa-expand"></i>';
      btn.title = 'Modo Presentacion';
    }

    // Exit browser fullscreen
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(function () { /* ignore */ });
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    }
  } catch (err) {
    console.error('[monitoring] exitMonitoringPresentation error:', err);
  }
}

// ── Setup monitoring keyboard handlers ──────────────────────────────
function setupMonitoringKeyboard() {
  if (_monitoringState.keyboardHandler) {
    document.removeEventListener('keydown', _monitoringState.keyboardHandler);
  }

  _monitoringState.keyboardHandler = function (e) {
    if (!_monitoringState.open) return;
    if (_deptDashState.open) return; // Let dept dashboard handle its own keys

    // Don't intercept when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        closeMonitoringCenter();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        prevMonitoringDept();
        break;
      case 'ArrowRight':
        e.preventDefault();
        nextMonitoringDept();
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        toggleMonitoringPresentation();
        break;
    }
  };

  document.addEventListener('keydown', _monitoringState.keyboardHandler);
}

// =====================================================================
//  DEPARTMENT DASHBOARD POPUP — Double-click on department sidebar
//  Opens a fullscreen, PowerPoint-style presentation with stats
// =====================================================================

function openDeptDashboard(deptKey) {
  try {
    if (!deptKey || deptKey === 'ALL') {
      _monitoringToast('Seleccione un departamento especifico', 'info');
      return;
    }

    _deptDashState.open = true;
    _deptDashState.deptKey = deptKey;

    var popup = createDeptDashboardPopup();
    popup.innerHTML = buildDeptDashboardHTML(deptKey);
    popup.style.display = 'flex';
    void popup.offsetWidth;
    popup.classList.add('dept-dashboard-visible');

    document.body.style.overflow = 'hidden';

    // Render dept dashboard content
    renderDeptDashboardKPIs(deptKey);
    renderDeptDashboardChart(deptKey);
    renderDeptDashboardTable(deptKey);

    // Setup keyboard
    setupDeptDashboardKeyboard();

  } catch (err) {
    console.error('[monitoring] openDeptDashboard error:', err);
  }
}

function closeDeptDashboard() {
  try {
    var popup = document.getElementById('dept-dashboard-popup');
    if (!popup) return;

    popup.classList.remove('dept-dashboard-visible');
    _deptDashState.open = false;

    setTimeout(function () {
      popup.style.display = 'none';
      popup.innerHTML = '';
      if (!_monitoringState.open) {
        document.body.style.overflow = '';
      }
    }, 350);

    // Destroy chart
    if (_deptDashState.chartInstance) {
      _deptDashState.chartInstance.destroy();
      _deptDashState.chartInstance = null;
    }

    // Remove keyboard handler
    if (_deptDashState.keyboardHandler) {
      document.removeEventListener('keydown', _deptDashState.keyboardHandler);
      _deptDashState.keyboardHandler = null;
    }

  } catch (err) {
    console.error('[monitoring] closeDeptDashboard error:', err);
  }
}

function buildDeptDashboardHTML(deptKey) {
  var deptName = getDeptName(deptKey);
  var deptShort = deptKey;

  // Find dept short name
  if (DN && DN.DEPARTMENTS) {
    for (var i = 0; i < DN.DEPARTMENTS.length; i++) {
      if (DN.DEPARTMENTS[i].key === deptKey) {
        deptShort = DN.DEPARTMENTS[i].short || deptKey;
        break;
      }
    }
  }

  return '' +
    '<div class="dept-dashboard-container">' +
    '  <div class="dept-dashboard-header">' +
    '    <div class="dept-dashboard-header-left">' +
    '      <div>' +
    '        <h2 class="dept-dashboard-title"><i class="fa-solid fa-building-shield"></i> ' + deptName + '</h2>' +
    '        <div class="dept-dashboard-subtitle">Dashboard Estadistico — ' + deptShort + '</div>' +
    '      </div>' +
    '    </div>' +
    '    <button class="dept-dashboard-fullscreen" id="dept-dashboard-fullscreen-btn" onclick="toggleDeptDashboardFullscreen()" title="Pantalla completa"><i class="fa-solid fa-expand"></i></button>' +
    '    <button class="dept-dashboard-close" onclick="closeDeptDashboard()" title="Cerrar (Esc)" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button>' +
    '  </div>' +
    '  <div class="dept-dashboard-body">' +
    '    <div class="dept-kpi-grid" id="dept-kpi-grid"></div>' +
    '    <div class="dept-chart-table-grid">' +
    '      <div class="dept-chart-card">' +
    '        <h3><i class="fa-solid fa-chart-bar" style="color:#118dff"></i> Comparacion Semanal — ' + deptShort + '</h3>' +
    '        <div class="dept-chart-container"><canvas id="dept-dashboard-chart"></canvas></div>' +
    '      </div>' +
    '      <div class="dept-table-card">' +
    '        <h3><i class="fa-solid fa-table-list" style="color:#d4a017"></i> Detalle Completo — ' + deptShort + '</h3>' +
    '        <div class="dept-table-wrap" id="dept-table-wrap"></div>' +
    '      </div>' +
    '    </div>' +
    '  </div>' +
    '</div>';
}

function renderDeptDashboardKPIs(deptKey) {
  var container = document.getElementById('dept-kpi-grid');
  if (!container) return;

  var data = getMonitoringData(deptKey);
  if (!data) {
    container.innerHTML = '<p style="color:#b0b0b0;padding:20px">Sin datos</p>';
    return;
  }

  var kpis = [
    { label: 'Total Operaciones', value: data.totalOps, icon: 'fa-shield-halved', color: '#d4a017', trend: data.totalTrend, kpiClass: 'kpi-gold' },
    { label: 'Cumplimiento %', value: data.cumplimiento + '%', icon: 'fa-bullseye', color: '#00b7c3', trend: data.cumplTrend, kpiClass: 'kpi-teal' },
    { label: 'Detenidos', value: data.detenidos, icon: 'fa-handcuffs', color: '#fd625e', trend: data.detenidosTrend, kpiClass: 'kpi-red' },
    { label: 'Consultas DEBI', value: data.debi, icon: 'fa-magnifying-glass-chart', color: '#a669c2', trend: data.debiTrend, kpiClass: 'kpi-purple' },
    { label: 'Periodo Anterior', value: data.debiPrev, icon: 'fa-clock-rotate-left', color: '#118dff', trend: 0, kpiClass: 'kpi-blue' },
    { label: 'Tendencia', value: (data.totalTrend >= 0 ? '+' : '') + data.totalTrend.toFixed(1) + '%', icon: 'fa-chart-line', color: data.totalTrend >= 0 ? '#61d800' : '#fd625e', trend: data.totalTrend, kpiClass: data.totalTrend >= 0 ? 'kpi-green' : 'kpi-red' }
  ];

  var html = '';
  for (var i = 0; i < kpis.length; i++) {
    var k = kpis[i];
    var trendClass = k.trend > 0 ? 'trend-up' : (k.trend < 0 ? 'trend-down' : 'trend-neutral');
    var trendIcon = k.trend > 0 ? 'fa-arrow-up' : (k.trend < 0 ? 'fa-arrow-down' : 'fa-minus');
    var trendVal = (k.trend > 0 ? '+' : '') + k.trend.toFixed(1) + '%';

    html += '' +
      '<div class="dept-kpi-card ' + k.kpiClass + '">' +
      '  <div class="dept-kpi-icon" style="color:' + k.color + '"><i class="fa-solid ' + k.icon + '"></i></div>' +
      '  <div class="dept-kpi-value">' + k.value + '</div>' +
      '  <div class="dept-kpi-label">' + k.label + '</div>' +
      '  <div class="dept-kpi-trend ' + trendClass + '"><i class="fa-solid ' + trendIcon + '"></i> ' + trendVal + '</div>' +
      '</div>';
  }

  container.innerHTML = html;
}

function renderDeptDashboardChart(deptKey) {
  if (typeof Chart === 'undefined') return;

  var canvas = document.getElementById('dept-dashboard-chart');
  if (!canvas) return;

  // Destroy previous
  if (_deptDashState.chartInstance) {
    _deptDashState.chartInstance.destroy();
    _deptDashState.chartInstance = null;
  }

  var indicators = getIndicatorsForDept(deptKey, 'ALL');
  if (!indicators || indicators.length === 0) return;

  var labels = [];
  var s1Data = [];
  var s2Data = [];
  var bgColors1 = [];
  var bgColors2 = [];

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    labels.push(ind.name.length > 18 ? ind.name.substring(0, 16) + '..' : ind.name);
    s1Data.push(ind.s1);
    s2Data.push(ind.s2);
    bgColors1.push('rgba(17,141,255,0.7)');
    bgColors2.push('rgba(0,183,195,0.7)');
  }

  var ctx = canvas.getContext('2d');
  var chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'SEMANA 1',
          data: s1Data,
          backgroundColor: bgColors1,
          borderColor: '#118dff',
          borderWidth: 1,
          borderRadius: 6
        },
        {
          label: 'SEMANA 2',
          data: s2Data,
          backgroundColor: bgColors2,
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
        legend: { labels: { color: '#c0c0c0', font: { size: 14, weight: '600' } } },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1,
          titleFont: { size: 14 },
          bodyFont: { size: 13 }
        }
      },
      scales: {
        x: {
          ticks: { color: '#999', font: { size: 12 }, maxRotation: 45 },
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

  _deptDashState.chartInstance = chart;
}

function renderDeptDashboardTable(deptKey) {
  var container = document.getElementById('dept-table-wrap');
  if (!container) return;

  var indicators = getIndicatorsForDept(deptKey, 'ALL');
  if (!indicators || indicators.length === 0) {
    container.innerHTML = '<p style="color:#b0b0b0;padding:16px">Sin datos</p>';
    return;
  }

  var html = '<table class="monitoring-table">' +
    '<thead><tr>' +
    '<th>Indicador</th>' +
    '<th>Categoria</th>' +
    '<th>SEMANA 1</th>' +
    '<th>SEMANA 2</th>' +
    '<th>Dif.</th>' +
    '<th>%</th>' +
    '</tr></thead><tbody>';

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    var diff = ind.s2 - ind.s1;
    var pctChange = ind.s1 > 0 ? ((diff / ind.s1) * 100) : (ind.s2 > 0 ? 100 : 0);

    html += '<tr>' +
      '<td><i class="fa-solid ' + ind.icon + '" style="color:' + ind.color + '"></i> ' + ind.name + '</td>' +
      '<td><span class="monitoring-cat-badge" style="background:' + getCategoryColor(ind.category) + '">' + ind.category + '</span></td>' +
      '<td>' + ind.s1.toLocaleString() + '</td>' +
      '<td>' + ind.s2.toLocaleString() + '</td>' +
      '<td style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + diff.toLocaleString() + '</td>' +
      '<td style="color:' + (pctChange >= 0 ? '#61d800' : '#fd625e') + '">' + (pctChange >= 0 ? '+' : '') + pctChange.toFixed(1) + '%</td>' +
      '</tr>';
  }

  html += '</tbody></table>';
  container.innerHTML = html;
}

function createDeptDashboardPopup() {
  var existing = document.getElementById('dept-dashboard-popup');
  if (existing) return existing;

  var popup = document.createElement('div');
  popup.id = 'dept-dashboard-popup';
  popup.className = 'dept-dashboard-popup';
  popup.style.display = 'none';
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', 'Dashboard de Departamento');

  // Close on backdrop click
  popup.addEventListener('click', function (e) {
    if (e.target === popup) closeDeptDashboard();
  });

  document.body.appendChild(popup);
  return popup;
}

function setupDeptDashboardKeyboard() {
  if (_deptDashState.keyboardHandler) {
    document.removeEventListener('keydown', _deptDashState.keyboardHandler);
  }

  _deptDashState.keyboardHandler = function (e) {
    if (!_deptDashState.open) return;

    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        closeDeptDashboard();
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        // Toggle fullscreen for the dept dashboard
        var elem = document.documentElement;
        if (!document.fullscreenElement) {
          elem.requestFullscreen().catch(function () {});
        } else {
          document.exitFullscreen().catch(function () {});
        }
        break;
    }
  };

  document.addEventListener('keydown', _deptDashState.keyboardHandler);
}

// ── Toggle dept dashboard fullscreen (browser fullscreen) ────────────
function toggleDeptDashboardFullscreen() {
  var popup = document.getElementById('dept-dashboard-popup');
  if (!popup) return;

  var btn = document.getElementById('dept-dashboard-fullscreen-btn');
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(function() {});
    if (btn) btn.innerHTML = '<i class="fa-solid fa-expand"></i>';
  } else {
    popup.requestFullscreen().catch(function() {});
    if (btn) btn.innerHTML = '<i class="fa-solid fa-compress"></i>';
  }
}

// ── Export from monitoring center ───────────────────────────────────
function exportMonitoringExcel() {
  try {
    if (typeof exportExcel === 'function') {
      exportExcel();
    } else {
      _monitoringToast('Exportar Excel no disponible', 'warning');
    }
  } catch (err) {
    console.error('[monitoring] exportMonitoringExcel error:', err);
    _monitoringToast('Error al exportar Excel', 'error');
  }
}

function exportMonitoringPDF() {
  try {
    if (typeof exportPDF === 'function') {
      exportPDF();
    } else {
      _monitoringToast('Exportar PDF no disponible', 'warning');
    }
  } catch (err) {
    console.error('[monitoring] exportMonitoringPDF error:', err);
    _monitoringToast('Error al exportar PDF', 'error');
  }
}

// ── Create monitoring overlay element dynamically ───────────────────
function createMonitoringOverlay() {
  var existing = document.getElementById('monitoring-overlay');
  if (existing) return existing;

  var overlay = document.createElement('div');
  overlay.id = 'monitoring-overlay';
  overlay.className = 'monitoring-overlay';
  overlay.style.display = 'none';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Centro de Monitoreo Operativo');

  // Close on backdrop click
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) closeMonitoringCenter();
  });

  document.body.appendChild(overlay);
  return overlay;
}

// ── Start monitoring clock ──────────────────────────────────────────
function startMonitoringClock() {
  if (_monitoringState.clockInterval) clearInterval(_monitoringState.clockInterval);

  function updateClock() {
    var el = document.getElementById('monitoring-clock');
    if (el) {
      el.textContent = new Date().toLocaleTimeString('es-DO');
    }
    var ts = document.getElementById('monitoring-timestamp');
    if (ts) {
      ts.textContent = 'Actualizado: ' + new Date().toLocaleString('es-DO');
    }
  }

  updateClock();
  _monitoringState.clockInterval = setInterval(updateClock, 1000);
}

// ── Helper: get department name ─────────────────────────────────────
function getDeptName(deptKey) {
  if (deptKey === 'ALL') return 'Todos los Departamentos';
  if (DN && DN.DEPARTMENTS) {
    for (var i = 0; i < DN.DEPARTMENTS.length; i++) {
      if (DN.DEPARTMENTS[i].key === deptKey) return DN.DEPARTMENTS[i].name;
    }
  }
  return deptKey;
}

// ── Helper: get category color ──────────────────────────────────────
function getCategoryColor(category) {
  if (DN && DN.CATEGORIES && DN.CATEGORIES[category]) return DN.CATEGORIES[category];
  var map = { OPERACIONES: '#118dff', INVESTIGACIONES: '#a669c2', SEGURIDAD: '#00b7c3', ADMINISTRATIVO: '#d4a017' };
  return map[category] || '#888';
}

// ── Helper: get aggregated monitoring data for a department ─────────
function getMonitoringData(deptKey) {
  if (!DN || !DN.STATE || !DN.STATE.data) return null;

  var data = DN.STATE.data;
  var indicators = DN.INDICATORS || [];
  var departments = DN.DEPARTMENTS || [];

  var totalS1 = 0, totalS2 = 0, detenidosS1 = 0, detenidosS2 = 0, debiS1 = 0, debiS2 = 0;

  if (deptKey !== 'ALL') {
    // Specific department
    var deptData = data[deptKey];
    if (!deptData) return null;

    for (var i = 0; i < indicators.length; i++) {
      var key = indicators[i].key;
      var vals = extractIndicatorValues(deptData, key);
      totalS1 += vals.s1;
      totalS2 += vals.s2;

      if (key === 'DETENIDOS_OPERATIVOS') { detenidosS1 = vals.s1; detenidosS2 = vals.s2; }
      if (key === 'CONSULTA_DEBI') { debiS1 = vals.s1; debiS2 = vals.s2; }
    }
  } else {
    // Aggregate all departments
    for (var d = 0; d < departments.length; d++) {
      var dk = departments[d].key;
      var dd = data[dk];
      if (!dd) continue;
      for (var j = 0; j < indicators.length; j++) {
        var ik = indicators[j].key;
        var vals = extractIndicatorValues(dd, ik);
        totalS1 += vals.s1;
        totalS2 += vals.s2;
        if (ik === 'DETENIDOS_OPERATIVOS') { detenidosS1 += vals.s1; detenidosS2 += vals.s2; }
        if (ik === 'CONSULTA_DEBI') { debiS1 += vals.s1; debiS2 += vals.s2; }
      }
    }
  }

  var totalTrend = totalS1 > 0 ? ((totalS2 - totalS1) / totalS1 * 100) : 0;
  var cumplS1 = totalS1 > 0 ? Math.min((totalS2 / totalS1) * 100, 100) : 0;
  var cumplTrend = cumplS1 - 100;
  var detenidosTrend = detenidosS1 > 0 ? ((detenidosS2 - detenidosS1) / detenidosS1 * 100) : 0;
  var debiTrend = debiS1 > 0 ? ((debiS2 - debiS1) / debiS1 * 100) : 0;

  return {
    totalOps: totalS2,
    totalTrend: totalTrend,
    cumplimiento: cumplS1.toFixed(1),
    cumplTrend: cumplTrend,
    detenidos: detenidosS2,
    detenidosTrend: detenidosTrend,
    debi: debiS2,
    debiPrev: debiS1,
    debiTrend: debiTrend
  };
}

// ── Helper: extract s1/s2 from department data for an indicator ─────
function extractIndicatorValues(deptData, indicatorKey) {
  if (!deptData) return { s1: 0, s2: 0 };

  // Try nested object first
  var nested = deptData[indicatorKey];
  if (nested && typeof nested === 'object') {
    var s1 = parseFloat(nested.s1 !== undefined ? nested.s1 : nested.S1) || 0;
    var s2 = parseFloat(nested.s2 !== undefined ? nested.s2 : nested.S2) || 0;
    return { s1: s1, s2: s2 };
  }

  // Try flat fallback keys
  var flatS1 = parseFloat(deptData[indicatorKey + '_s1']) || 0;
  var flatS2 = parseFloat(deptData[indicatorKey + '_s2']) || 0;
  if (flatS1 || flatS2) {
    return { s1: flatS1, s2: flatS2 };
  }

  return { s1: 0, s2: 0 };
}

// ── Helper: get indicator list for a department with optional category filter ──
function getIndicatorsForDept(deptKey, categoryFilter) {
  if (!DN || !DN.STATE || !DN.STATE.data) return [];
  var indicators = DN.INDICATORS || [];
  var data = DN.STATE.data;
  var result = [];

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];

    // Apply category filter
    if (categoryFilter && categoryFilter !== 'ALL' && ind.category !== categoryFilter) {
      continue;
    }

    var s1 = 0, s2 = 0;

    if (deptKey !== 'ALL') {
      var dd = data[deptKey];
      var vals = extractIndicatorValues(dd, ind.key);
      s1 = vals.s1;
      s2 = vals.s2;
    } else {
      // Sum across all departments
      var departments = DN.DEPARTMENTS || [];
      for (var d = 0; d < departments.length; d++) {
        var dd2 = data[departments[d].key];
        var vals2 = extractIndicatorValues(dd2, ind.key);
        s1 += vals2.s1;
        s2 += vals2.s2;
      }
    }

    result.push({
      key: ind.key,
      name: ind.name,
      category: ind.category,
      icon: ind.icon,
      color: ind.color,
      s1: s1,
      s2: s2
    });
  }

  return result;
}

// ── Build indicator options for dropdown ─────────────────────────────
function buildIndicatorOptions() {
  var opts = '<option value="">SELECCIONAR INDICADOR</option>';
  if (!window.DN || !DN.INDICATORS) return opts;
  for (var i = 0; i < DN.INDICATORS.length; i++) {
    opts += '<option value="' + DN.INDICATORS[i].key + '">' + DN.INDICATORS[i].name.toUpperCase() + '</option>';
  }
  return opts;
}

// ── Indicator slide navigation ──────────────────────────────────────
var _indicatorSlideIndex = 0;

function prevIndicatorSlide() {
  if (!window.DN || !DN.INDICATORS || DN.INDICATORS.length === 0) return;
  _indicatorSlideIndex = (_indicatorSlideIndex - 1 + DN.INDICATORS.length) % DN.INDICATORS.length;
  var key = DN.INDICATORS[_indicatorSlideIndex].key;
  var sel = document.getElementById('monitoring-indicator-select');
  if (sel) sel.value = key;
  // Highlight the row in the table
  highlightIndicatorRow(key);
  // Open presentation for this indicator
  if (typeof openIndicatorPresentation === 'function') openIndicatorPresentation(key);
}

function nextIndicatorSlide() {
  if (!window.DN || !DN.INDICATORS || DN.INDICATORS.length === 0) return;
  _indicatorSlideIndex = (_indicatorSlideIndex + 1) % DN.INDICATORS.length;
  var key = DN.INDICATORS[_indicatorSlideIndex].key;
  var sel = document.getElementById('monitoring-indicator-select');
  if (sel) sel.value = key;
  highlightIndicatorRow(key);
  if (typeof openIndicatorPresentation === 'function') openIndicatorPresentation(key);
}

function jumpToIndicator(key) {
  if (!key || !window.DN || !DN.INDICATORS) return;
  for (var i = 0; i < DN.INDICATORS.length; i++) {
    if (DN.INDICATORS[i].key === key) { _indicatorSlideIndex = i; break; }
  }
  highlightIndicatorRow(key);
  if (typeof openIndicatorPresentation === 'function') openIndicatorPresentation(key);
}

function highlightIndicatorRow(key) {
  // Remove previous highlights
  var rows = document.querySelectorAll('.monitoring-table-row');
  for (var i = 0; i < rows.length; i++) rows[i].style.background = '';
  // Highlight matching row
  var target = document.querySelector('.monitoring-table-row[data-indicator="' + key + '"]');
  if (target) {
    target.style.background = 'rgba(212,160,23,0.15)';
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// ── Fullscreen for DEBI dashboard section ────────────────────────────
function toggleMonitoringDebiFullscreen() {
  var section = document.getElementById('monitoring-debi-dashboard');
  if (!section) return;
  toggleMonitoringSectionFs(section);
}

// ── Fullscreen for Analysis section ─────────────────────────────────
function toggleAnalysisFullscreen() {
  var section = document.getElementById('monitoring-analysis-pro');
  if (!section) return;
  toggleMonitoringSectionFs(section);
}

// ── Generic section fullscreen toggle ────────────────────────────────
function toggleMonitoringSectionFs(section) {
  if (section.dataset.fsActive === 'true') {
    // Exit fullscreen
    section.dataset.fsActive = 'false';
    section.style.cssText = '';
    if (document.exitFullscreen) {
      try { document.exitFullscreen(); } catch(e) {}
    }
  } else {
    // Enter fullscreen
    section.dataset.fsActive = 'true';
    section.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(10,14,23,0.99);padding:32px;overflow-y:auto;';
    if (section.requestFullscreen) {
      try { section.requestFullscreen(); } catch(e) {}
    }
  }
}

// ── Generate Professional Data Analysis ──────────────────────────────
function generateMonitoringProAnalysis(deptKey) {
  var container = document.getElementById('monitoring-pro-analysis-content');
  if (!container) return;

  var indicators = getIndicatorsForDept(deptKey, _monitoringState.categoryFilter);
  if (!indicators || indicators.length === 0) {
    container.innerHTML = '<p style="color:#b0b0b0;text-align:center;padding:20px">SIN DATOS PARA ANÁLISIS</p>';
    return;
  }

  // Calculate all metrics
  var totalS1 = 0, totalS2 = 0;
  var bestInd = indicators[0], worstInd = indicators[0];
  var totalChange = 0;
  var alertIndicators = [];
  var positiveIndicators = [];
  var catStats = {};

  for (var i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    var diff = ind.s2 - ind.s1;
    var pct = ind.s1 > 0 ? ((diff / ind.s1) * 100) : (ind.s2 > 0 ? 100 : 0);
    ind._pctChange = pct;
    totalS1 += ind.s1;
    totalS2 += ind.s2;
    totalChange += pct;

    if (pct > bestInd._pctChange) bestInd = ind;
    if (pct < worstInd._pctChange) worstInd = ind;
    if (pct < -20) alertIndicators.push(ind);
    if (pct > 10) positiveIndicators.push(ind);

    // Category stats
    var cat = ind.category || 'OTROS';
    if (!catStats[cat]) catStats[cat] = { count: 0, totalPct: 0, s1: 0, s2: 0 };
    catStats[cat].count++;
    catStats[cat].totalPct += pct;
    catStats[cat].s1 += ind.s1;
    catStats[cat].s2 += ind.s2;
  }

  var avgChange = totalChange / indicators.length;
  var totalDiff = totalS2 - totalS1;
  var totalPct = totalS1 > 0 ? ((totalDiff / totalS1) * 100) : 0;
  var overallTrend = avgChange > 2 ? 'POSITIVO' : (avgChange < -2 ? 'NEGATIVO' : 'ESTABLE');
  var trendColor = avgChange > 2 ? '#61d800' : (avgChange < -2 ? '#fd625e' : '#d4a017');
  var trendIcon = avgChange > 2 ? 'fa-arrow-trend-up' : (avgChange < -2 ? 'fa-arrow-trend-down' : 'fa-arrows-left-right');

  // Check specific indicator conditions for expert recommendations
  var armasDown = false, detenidosDown = false, drogaDown = false;
  for (var ix = 0; ix < indicators.length; ix++) {
    var ixd = indicators[ix];
    if (ixd.key === 'ARMAS_FUEGO_OCUPADAS' && ixd._pctChange < 0) armasDown = true;
    if (ixd.key === 'DETENIDOS_OPERATIVOS' && ixd._pctChange < 0) detenidosDown = true;
    if ((ixd.key === 'DROGA_OCUPADA' || ixd.key === 'CANTIDAD_DROGA') && ixd._pctChange < 0) drogaDown = true;
  }

  // Overall trend summary
  var trendSummary = '<div class="pro-trend-summary" style="background:' + (overallTrend === 'POSITIVO' ? 'rgba(97,216,0,0.08)' : overallTrend === 'NEGATIVO' ? 'rgba(253,98,94,0.08)' : 'rgba(212,160,23,0.08)') + ';border:1px solid ' + (overallTrend === 'POSITIVO' ? 'rgba(97,216,0,0.2)' : overallTrend === 'NEGATIVO' ? 'rgba(253,98,94,0.2)' : 'rgba(212,160,23,0.2)') + ';border-radius:12px;padding:16px 20px;margin-bottom:20px;display:flex;align-items:center;gap:14px">' +
    '<div style="font-size:2rem;color:' + trendColor + '"><i class="fa-solid ' + trendIcon + '"></i></div>' +
    '<div>' +
      '<div style="font-size:1.3rem;font-weight:900;color:' + trendColor + ';letter-spacing:1px">' + overallTrend + '</div>' +
      '<div style="font-size:0.85rem;color:rgba(255,255,255,0.5)">Tendencia general — Promedio: ' + avgChange.toFixed(1) + '% | Diferencia: ' + (totalDiff >= 0 ? '+' : '') + totalDiff.toLocaleString() + '</div>' +
    '</div>' +
  '</div>';

  // Ranking by department
  var deptRanking = '';
  if (window.DN && DN.DEPARTMENTS && DN.STATE && DN.STATE.data) {
    var deptScores = [];
    for (var d = 0; d < DN.DEPARTMENTS.length; d++) {
      var dept = DN.DEPARTMENTS[d];
      var dIndicators = getIndicatorsForDept(dept.key, 'ALL');
      var dTotal = 0, dCount = 0;
      if (dIndicators) {
        for (var di = 0; di < dIndicators.length; di++) {
          dTotal += dIndicators[di].s2;
          dCount++;
        }
      }
      deptScores.push({ key: dept.key, name: dept.name || dept.short, total: dTotal, avg: dCount > 0 ? dTotal / dCount : 0 });
    }
    deptScores.sort(function(a, b) { return b.total - a.total; });

    var rankColors = ['#d4a017', '#c0c0c0', '#cd7f32', '#118dff', '#a669c2', '#00b7c3', '#61d800', '#ff8c42', '#fd625e'];
    deptRanking = '<div class="pro-ranking-section">' +
      '<div class="pro-ranking-title"><i class="fa-solid fa-ranking-star" style="color:#d4a017"></i> RANKING POR DEPARTAMENTO</div>' +
      '<div class="pro-ranking-list">';

    for (var r = 0; r < deptScores.length; r++) {
      var ds = deptScores[r];
      var medalIcon = r === 0 ? '<i class="fa-solid fa-trophy" style="color:#d4a017"></i>' :
                      r === 1 ? '<i class="fa-solid fa-medal" style="color:#c0c0c0"></i>' :
                      r === 2 ? '<i class="fa-solid fa-medal" style="color:#cd7f32"></i>' :
                      '<span style="color:rgba(255,255,255,0.3);font-weight:700;font-size:0.8rem;width:20px;text-align:center;display:inline-block">' + (r + 1) + '</span>';
      var barWidth = deptScores[0].total > 0 ? Math.max((ds.total / deptScores[0].total) * 100, 3) : 3;

      deptRanking += '<div class="pro-ranking-item" style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,0.04)">' +
        '<span style="min-width:24px;text-align:center">' + medalIcon + '</span>' +
        '<div style="flex:1;min-width:0">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">' +
            '<span style="font-weight:700;color:#fff;font-size:0.9rem;text-transform:uppercase;letter-spacing:0.5px">' + ds.name + '</span>' +
            '<span style="font-weight:800;color:' + rankColors[r % rankColors.length] + ';font-size:1rem;font-variant-numeric:tabular-nums">' + ds.total.toLocaleString() + '</span>' +
          '</div>' +
          '<div style="height:6px;border-radius:3px;background:rgba(255,255,255,0.04);overflow:hidden">' +
            '<div style="height:100%;border-radius:3px;width:' + barWidth + '%;background:' + rankColors[r % rankColors.length] + ';transition:width 0.6s ease"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    deptRanking += '</div></div>';
  }

  // Category analysis
  var catAnalysis = '';
  var catKeys = Object.keys(catStats);
  if (catKeys.length > 0) {
    catAnalysis = '<div class="pro-cat-section">' +
      '<div class="pro-cat-title"><i class="fa-solid fa-layer-group" style="color:#00b7c3"></i> ANÁLISIS POR CATEGORÍA</div>' +
      '<div class="pro-cat-grid">';

    for (var ck = 0; ck < catKeys.length; ck++) {
      var catKey = ck < catKeys.length ? catKeys[ck] : '';
      var cs = catStats[catKey];
      var catColor = (DN.CATEGORIES && DN.CATEGORIES[catKey]) || '#888';
      var catAvgPct = cs.count > 0 ? (cs.totalPct / cs.count) : 0;
      var catDiff = cs.s2 - cs.s1;
      var catPct = cs.s1 > 0 ? ((catDiff / cs.s1) * 100) : 0;
      var catTrendIcon = catAvgPct > 0 ? 'fa-arrow-up' : (catAvgPct < 0 ? 'fa-arrow-down' : 'fa-minus');
      var catTrendClass = catAvgPct > 0 ? 'trend-up' : (catAvgPct < 0 ? 'trend-down' : 'trend-neutral');

      catAnalysis += '<div class="pro-cat-card" style="border-top:3px solid ' + catColor + ';background:linear-gradient(160deg,rgba(255,255,255,0.05),rgba(10,14,23,0.5));border-radius:12px;padding:16px;border:1px solid rgba(255,255,255,0.07)">' +
        '<div style="font-weight:800;color:' + catColor + ';font-size:0.85rem;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">' + catKey + '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
          '<div>' +
            '<div style="font-size:1.5rem;font-weight:900;color:#fff;font-variant-numeric:tabular-nums">' + cs.s2.toLocaleString() + '</div>' +
            '<div style="font-size:0.75rem;color:rgba(255,255,255,0.4);margin-top:2px">SEM.1: ' + cs.s1.toLocaleString() + '</div>' +
          '</div>' +
          '<div class="monitoring-kpi-trend ' + catTrendClass + '" style="font-size:0.9rem"><i class="fa-solid ' + catTrendIcon + '"></i> ' + (catPct >= 0 ? '+' : '') + catPct.toFixed(1) + '%</div>' +
        '</div>' +
        '<div style="font-size:0.7rem;color:rgba(255,255,255,0.3);margin-top:6px">' + cs.count + ' indicadores</div>' +
      '</div>';
    }

    catAnalysis += '</div></div>';
  }

  // Alerts section
  var alertHtml = '';
  if (alertIndicators.length > 0) {
    alertHtml = '<div class="pro-alert-section">' +
      '<div class="pro-alert-title"><i class="fa-solid fa-triangle-exclamation" style="color:#fd625e"></i> ALERTAS CRÍTICAS (' + alertIndicators.length + ')</div>' +
      '<div class="pro-alert-list">';
    for (var ai = 0; ai < alertIndicators.length; ai++) {
      alertHtml += '<div class="pro-alert-item"><i class="fa-solid fa-circle-exclamation" style="color:#fd625e"></i> ' +
        '<strong>' + alertIndicators[ai].name + '</strong> <span style="color:#fd625e;font-weight:700">' + alertIndicators[ai]._pctChange.toFixed(1) + '%</span></div>';
    }
    alertHtml += '</div></div>';
  }

  // Positive indicators
  var positiveHtml = '';
  if (positiveIndicators.length > 0) {
    positiveHtml = '<div class="pro-positive-section">' +
      '<div class="pro-positive-title"><i class="fa-solid fa-circle-check" style="color:#61d800"></i> INDICADORES DESTACADOS (' + positiveIndicators.length + ')</div>' +
      '<div class="pro-positive-list">';
    for (var pi = 0; pi < Math.min(positiveIndicators.length, 5); pi++) {
      positiveHtml += '<div class="pro-positive-item"><i class="fa-solid fa-star" style="color:#61d800"></i> ' +
        '<strong>' + positiveIndicators[pi].name + '</strong> <span style="color:#61d800;font-weight:700">+' + positiveIndicators[pi]._pctChange.toFixed(1) + '%</span></div>';
    }
    positiveHtml += '</div></div>';
  }

  // Strategic recommendations
  var recs = getProRecommendations(avgChange, alertIndicators, positiveIndicators, catStats);

  // Expert police security recommendations
  var expertRecs = getExpertPoliceRecommendations(avgChange, armasDown, detenidosDown, drogaDown, alertIndicators, indicators);

  container.innerHTML = '' +
    // Summary overview
    '<div class="pro-summary-grid">' +
      '<div class="pro-summary-card" style="border-top:3px solid #118dff">' +
        '<div style="font-size:0.75rem;color:rgba(255,255,255,0.4);text-transform:uppercase;letter-spacing:0.5px">Semana 1</div>' +
        '<div style="font-size:2rem;font-weight:900;color:#fff;font-variant-numeric:tabular-nums">' + totalS1.toLocaleString() + '</div>' +
      '</div>' +
      '<div class="pro-summary-card" style="border-top:3px solid #d4a017">' +
        '<div style="font-size:0.75rem;color:rgba(255,255,255,0.4);text-transform:uppercase;letter-spacing:0.5px">Semana 2</div>' +
        '<div style="font-size:2rem;font-weight:900;color:#fff;font-variant-numeric:tabular-nums">' + totalS2.toLocaleString() + '</div>' +
      '</div>' +
      '<div class="pro-summary-card" style="border-top:3px solid ' + (totalDiff >= 0 ? '#61d800' : '#fd625e') + '">' +
        '<div style="font-size:0.75rem;color:rgba(255,255,255,0.4);text-transform:uppercase;letter-spacing:0.5px">Diferencia</div>' +
        '<div style="font-size:2rem;font-weight:900;color:' + (totalDiff >= 0 ? '#61d800' : '#fd625e') + ';font-variant-numeric:tabular-nums">' + (totalDiff >= 0 ? '+' : '') + totalDiff.toLocaleString() + '</div>' +
      '</div>' +
      '<div class="pro-summary-card" style="border-top:3px solid ' + trendColor + '">' +
        '<div style="font-size:0.75rem;color:rgba(255,255,255,0.4);text-transform:uppercase;letter-spacing:0.5px">Tendencia</div>' +
        '<div style="font-size:1.3rem;font-weight:900;color:' + trendColor + ';display:flex;align-items:center;gap:6px;justify-content:center"><i class="fa-solid ' + trendIcon + '"></i> ' + overallTrend + '</div>' +
        '<div style="font-size:0.8rem;color:rgba(255,255,255,0.35);margin-top:2px">PROM: ' + avgChange.toFixed(1) + '%</div>' +
      '</div>' +
    '</div>' +

    // Overall trend summary
    trendSummary +

    // Ranking by department
    deptRanking +

    // Category analysis
    catAnalysis +

    // Alerts + Positives in grid
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">' +
      alertHtml +
      positiveHtml +
    '</div>' +

    // Strategic recommendations
    '<div class="pro-recommendations-section">' +
      '<div class="pro-rec-title"><i class="fa-solid fa-lightbulb" style="color:#d4a017"></i> RECOMENDACIONES ESTRATÉGICAS</div>' +
      '<div class="pro-rec-list">' + recs + '</div>' +
    '</div>' +

    // Expert police security recommendations
    expertRecs;
}

// ── Expert Police Security Recommendations ────────────────────────────
function getExpertPoliceRecommendations(avgChange, armasDown, detenidosDown, drogaDown, alertIndicators, allIndicators) {
  var recs = '';

  recs += '<div class="pro-expert-section">' +
    '<div class="pro-expert-title"><i class="fa-solid fa-shield-halved" style="color:#d4a017"></i> <i class="fa-solid fa-user-shield" style="color:#118dff"></i> RECOMENDACIONES DE EXPERTO EN SEGURIDAD POLICIAL</div>' +
    '<div class="pro-expert-list">';

  // Dynamic recommendations based on data patterns
  if (armasDown) {
    recs += '<div class="pro-expert-item pro-expert-danger">' +
      '<div class="pro-expert-item-header"><i class="fa-solid fa-gun" style="color:#ef4444"></i> <strong>INTENSIFICAR OPERACIONES DE INTERDICCIÓN DE ARMAS</strong></div>' +
      '<div class="pro-expert-item-body">La disminución en armas de fuego ocupadas indica una reducción en la capacidad de detección. Se recomienda: (1) Incrementar operativos de registro y cacheo en puntos de control estratégicos, (2) Fortalecer la inteligencia de campo sobre redes de tráfico de armas, (3) Establecer coordinación interinstitucional con el Ministerio Público para agilizar las actuaciones, (4) Implementar operativos sorpresa en zonas de alta incidencia delictiva identificados mediante análisis DEBI.</div>' +
    '</div>';
  }

  if (detenidosDown) {
    recs += '<div class="pro-expert-item pro-expert-danger">' +
      '<div class="pro-expert-item-header"><i class="fa-solid fa-handcuffs" style="color:#fd625e"></i> <strong>AUMENTAR DESPLIEGUE OPERATIVO Y CAPACIDAD DE DETENCIÓN</strong></div>' +
      '<div class="pro-expert-item-body">La caída en detenciones operativas señala posible insuficiencia en el despliegue de personal o en las estrategias de intervención. Recomendaciones: (1) Reasignar efectivos policiales a las zonas con mayor concentración de actividad delictiva, (2) Implementar patrullajes preventivos en horarios de alta incidencia, (3) Establecer puntos de control móviles en vías de acceso principales, (4) Reforzar la coordinación con la DEBI para detecciones en tiempo real.</div>' +
    '</div>';
  }

  if (drogaDown) {
    recs += '<div class="pro-expert-item pro-expert-warning">' +
      '<div class="pro-expert-item-header"><i class="fa-solid fa-cannabis" style="color:#d4a017"></i> <strong>REFORZAR OPERACIONES ANTINARCÓTICOS</strong></div>' +
      '<div class="pro-expert-item-body">La disminución en droga ocupada puede indicar tanto una reducción en operativos como un desplazamiento de las rutas de distribución. Acciones recomendadas: (1) Intensificar operativos antinarcóticos en zonas de tránsito identificados, (2) Coordinar con DNCD para operaciones conjuntas de mayor alcance, (3) Implementar vigilancia en puntos de venta minorista identificados mediante DEBI, (4) Establecer un sistema de alertas tempranas sobre nuevas rutas de distribución.</div>' +
    '</div>';
  }

  if (avgChange < -2) {
    recs += '<div class="pro-expert-item pro-expert-danger">' +
      '<div class="pro-expert-item-header"><i class="fa-solid fa-chart-line" style="color:#fd625e"></i> <strong>REEVALUACIÓN ESTRATÉGICA INMEDIATA</strong></div>' +
      '<div class="pro-expert-item-body">La tendencia negativa generalizada requiere una reevaluación estratégica completa. Protocolo de acción: (1) Convocar sesión extraordinaria del mando operativo para análisis de situación, (2) Revisar y actualizar los planes operativos departamentales, (3) Evaluar la necesidad de reasignación de recursos humanos y logísticos, (4) Establecer indicadores de seguimiento semanal con metas corregidas, (5) Implementar un sistema de rendición de cuentas por departamento con revisión diaria.</div>' +
    '</div>';
  }

  // General security best practices (always shown)
  recs += '<div class="pro-expert-item pro-expert-info">' +
    '<div class="pro-expert-item-header"><i class="fa-solid fa-shield-halved" style="color:#118dff"></i> <strong>BUENAS PRÁCTICAS DE SEGURIDAD — RECOMENDACIONES PERMANENTES</strong></div>' +
    '<div class="pro-expert-item-body">' +
      '<ul style="margin:0;padding-left:18px;color:rgba(255,255,255,0.7);line-height:1.8">' +
        '<li><strong>Vigilancia DEBI continua:</strong> Mantener el monitoreo permanente del sistema DEBI para detección inmediata de vehículos, armas y personas con registros pendientes.</li>' +
        '<li><strong>Inteligencia proactiva:</strong> Fortalecer las redes de inteligencia comunitaria para anticipar actividades delictivas antes de que se materialicen.</li>' +
        '<li><strong>Coordinación interinstitucional:</strong> Mantener canales de comunicación activos con Fiscalía, DNCD, y otras agencias para respuesta coordinada.</li>' +
        '<li><strong>Capacitación continua:</strong> Programar entrenamientos periódicos en tácticas de intervención, uso de DEBI, y procedimientos de seguridad para el personal operativo.</li>' +
        '<li><strong>Documentación y seguimiento:</strong> Registrar todas las actuaciones operativas en el sistema para alimentar el análisis de datos y mejorar la toma de decisiones.</li>' +
        '<li><strong>Revisión de protocolos:</strong> Actualizar los protocolos operativos cada trimestre basándose en los patrones delictivos identificados en los análisis de datos.</li>' +
      '</ul>' +
    '</div>' +
  '</div>';

  // Performance improvement if positive
  if (avgChange > 5) {
    recs += '<div class="pro-expert-item pro-expert-success">' +
      '<div class="pro-expert-item-header"><i class="fa-solid fa-star" style="color:#61d800"></i> <strong>CONSOLIDAR Y CAPITALIZAR EL ÉXITO OPERATIVO</strong></div>' +
      '<div class="pro-expert-item-body">El desempeño operativo excepcional debe ser capitalizado. Recomendaciones: (1) Documentar las estrategias y tácticas exitosas del período para replicación, (2) Reconocer al personal destacado para mantener la motivación, (3) Establecer nuevas metas ambiciosas basadas en la capacidad demostrada, (4) Compartir las mejores prácticas con otros departamentos para elevación general del desempeño.</div>' +
    '</div>';
  }

  recs += '</div></div>';

  return recs;
}

// ── Generate professional recommendations ────────────────────────────
function getProRecommendations(avgChange, alertInds, positiveInds, catStats) {
  var recs = '';

  // Overall assessment
  if (avgChange > 5) {
    recs += '<div class="pro-rec-item pro-rec-success"><i class="fa-solid fa-chart-line" style="color:#61d800"></i> <strong>DESEMPEÑO EXCEPCIONAL:</strong> El desempeño operativo supera las expectativas. Se recomienda documentar las mejores prácticas actuales para replicar en otros períodos.</div>';
  } else if (avgChange > 0) {
    recs += '<div class="pro-rec-item pro-rec-info"><i class="fa-solid fa-chart-line" style="color:#118dff"></i> <strong>DESEMPEÑO ACEPTABLE:</strong> Resultados positivos con margen de mejora. Identificar indicadores estancados para intervenir oportunamente.</div>';
  } else if (avgChange > -5) {
    recs += '<div class="pro-rec-item pro-rec-warning"><i class="fa-solid fa-chart-line" style="color:#d4a017"></i> <strong>TENDENCIA NEGATIVA LEVE:</strong> Se observa una disminución general. Implementar medidas correctivas tempranas antes de que se agrave.</div>';
  } else {
    recs += '<div class="pro-rec-item pro-rec-danger"><i class="fa-solid fa-chart-line" style="color:#fd625e"></i> <strong>ALERTA OPERATIVA:</strong> Caída significativa en el desempeño. Se requiere revisión inmediata de estrategias y reasignación de recursos.</div>';
  }

  // Alert-specific recommendations
  if (alertInds.length > 0) {
    var alertNames = [];
    for (var i = 0; i < Math.min(alertInds.length, 3); i++) alertNames.push(alertInds[i].name);
    recs += '<div class="pro-rec-item pro-rec-danger"><i class="fa-solid fa-triangle-exclamation" style="color:#fd625e"></i> <strong>ATENCIÓN INMEDIATA:</strong> Los indicadores ' + alertNames.join(', ') + ' muestran caídas superiores al 20%. Priorizar investigación de causas raíz.</div>';
  }

  // Category-specific recommendations
  var catKeys = Object.keys(catStats);
  for (var c = 0; c < catKeys.length; c++) {
    var cs = catStats[catKeys[c]];
    var catAvg = cs.count > 0 ? cs.totalPct / cs.count : 0;
    if (catAvg < -10) {
      recs += '<div class="pro-rec-item pro-rec-warning"><i class="fa-solid fa-layer-group" style="color:#d4a017"></i> <strong>CATEGORÍA ' + catKeys[c] + ':</strong> Rendimiento por debajo del umbral aceptable (' + catAvg.toFixed(1) + '%). Evaluar la asignación de recursos y personal en esta área.</div>';
    } else if (catAvg > 15) {
      recs += '<div class="pro-rec-item pro-rec-success"><i class="fa-solid fa-layer-group" style="color:#61d800"></i> <strong>CATEGORÍA ' + catKeys[c] + ':</strong> Excelente rendimiento (' + catAvg.toFixed(1) + '%). Capitalizar este impulso y establecer nuevas metas ambiciosas.</div>';
    }
  }

  // Resource recommendations
  if (positiveInds.length > alertInds.length) {
    recs += '<div class="pro-rec-item pro-rec-info"><i class="fa-solid fa-users" style="color:#118dff"></i> <strong>ASIGNACIÓN DE RECURSOS:</strong> Mayoría de indicadores positivos. Considerar reforzar las áreas de menor rendimiento sin debilitar las exitosas.</div>';
  } else if (alertInds.length > positiveInds.length) {
    recs += '<div class="pro-rec-item pro-rec-warning"><i class="fa-solid fa-users" style="color:#d4a017"></i> <strong>REASIGNACIÓN URGENTE:</strong> Los indicadores en declive superan a los positivos. Se sugiere una redistribución estratégica de recursos humanos y logísticos.</div>';
  }

  // Continuous improvement
  recs += '<div class="pro-rec-item pro-rec-info"><i class="fa-solid fa-arrows-rotate" style="color:#00b7c3"></i> <strong>MEJORA CONTINUA:</strong> Establecer revisiones semanales de seguimiento, implementar tableros de control visual en cada departamento y crear un sistema de alertas tempranas automatizado.</div>';

  return recs;
}

// ── Helper: get recommendation text ─────────────────────────────────
function getRecommendation(avgChange, alertCount) {
  if (avgChange > 5) return 'Excelente desempeno operativo. Mantener las estrategias actuales.';
  if (avgChange > 0) return 'Desempeno aceptable con margen de mejora. Revisar indicadores estancados.';
  if (alertCount > 3) return 'Multiples caidas significativas detectadas. Se requiere atencion inmediata y revision de estrategias operativas.';
  if (avgChange < -5) return 'Tendencia negativa generalizada. Evaluar planes de contingencia y reasignar recursos.';
  if (avgChange < 0) return 'Tendencia ligeramente negativa. Monitorear de cerca y tomar medidas correctivas tempranas.';
  return 'Situacion estable. Continuar monitoreo regular.';
}

// ── Helper: show toast (fallback if not defined elsewhere) ──────────
function _monitoringToast(msg, type) {
  if (typeof showToast === 'function') {
    showToast(msg, type);
    return;
  }
  // Minimal fallback
  console.log('[monitoring-toast][' + (type || 'info') + '] ' + msg);
  var el = document.createElement('div');
  el.style.cssText = 'position:fixed;bottom:24px;right:24px;background:rgba(10,14,23,0.95);color:#e8e8e8;padding:12px 20px;border-radius:8px;border:1px solid rgba(255,255,255,0.1);z-index:99999;font-size:14px;max-width:400px';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 3500);
}

// ── Toggle monitoring table fullscreen ──────────────────────────────
var _monitoringTableFsState = { isFullscreen: false, originalParent: null };

function toggleMonitoringTableFullscreen() {
  var section = document.getElementById('monitoring-table-section');
  if (!section) return;

  if (!_monitoringTableFsState.isFullscreen) {
    // Enter fullscreen
    _monitoringTableFsState.isFullscreen = true;
    section.classList.add('monitoring-table-fullscreen');
    section.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(10,14,23,0.99);padding:32px;overflow-y:auto;display:flex;flex-direction:column;';
    
    // Try browser Fullscreen API
    if (section.requestFullscreen) {
      try { section.requestFullscreen(); } catch(e) {}
    } else if (section.webkitRequestFullscreen) {
      try { section.webkitRequestFullscreen(); } catch(e) {}
    }
    
    // Update button icon
    var btn = section.querySelector('.monitoring-fullscreen-btn');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-compress"></i> Salir de Pantalla Completa';
    
    // Make table text larger
    var tableWrap = document.getElementById('monitoring-table-wrap');
    if (tableWrap) tableWrap.style.fontSize = '1.3rem';
  } else {
    // Exit fullscreen
    _monitoringTableFsState.isFullscreen = false;
    section.classList.remove('monitoring-table-fullscreen');
    section.style.cssText = '';
    
    // Exit browser Fullscreen API if active
    if (document.exitFullscreen) {
      try { document.exitFullscreen(); } catch(e) {}
    } else if (document.webkitExitFullscreen) {
      try { document.webkitExitFullscreen(); } catch(e) {}
    }
    
    // Update button icon
    var btn2 = section.querySelector('.monitoring-fullscreen-btn');
    if (btn2) btn2.innerHTML = '<i class="fa-solid fa-expand"></i> Pantalla Completa';
    
    // Reset table text size
    var tableWrap2 = document.getElementById('monitoring-table-wrap');
    if (tableWrap2) tableWrap2.style.fontSize = '';
  }
}

// ── Incidence Comparison Dashboard (double-click) ──────────────────
var _incidenceDashState = { open: false, indicatorKey: null, chartInstance: null };

function openIncidenceComparisonDashboard(indicatorKey) {
  try {
    if (!window.DN || !DN.INDICATORS || !DN.DEPARTMENTS || !DN.STATE || !DN.STATE.data) {
      _monitoringToast('No hay datos disponibles', 'warning');
      return;
    }

    var indicator = null;
    for (var i = 0; i < DN.INDICATORS.length; i++) {
      if (DN.INDICATORS[i].key === indicatorKey) { indicator = DN.INDICATORS[i]; break; }
    }
    if (!indicator) return;

    _incidenceDashState.indicatorKey = indicatorKey;
    _incidenceDashState.open = true;

    // Get data for ALL departments for this indicator
    var deptData = [];
    for (var d = 0; d < DN.DEPARTMENTS.length; d++) {
      var dept = DN.DEPARTMENTS[d];
      var s1 = 0, s2 = 0;
      // Try indicator→dept access pattern first, then dept→indicator
      if (DN.STATE.data[indicatorKey] && DN.STATE.data[indicatorKey][dept.key]) {
        s1 = DN.STATE.data[indicatorKey][dept.key].s1 || 0;
        s2 = DN.STATE.data[indicatorKey][dept.key].s2 || 0;
      } else if (DN.STATE.data[dept.key] && DN.STATE.data[dept.key][indicatorKey]) {
        s1 = DN.STATE.data[dept.key][indicatorKey].s1 || 0;
        s2 = DN.STATE.data[dept.key][indicatorKey].s2 || 0;
      } else if (DN.STATE.data[dept.key]) {
        // Fallback: try flat keys
        s1 = DN.STATE.data[dept.key][indicatorKey + '_s1'] || 0;
        s2 = DN.STATE.data[dept.key][indicatorKey + '_s2'] || 0;
      }
      deptData.push({ key: dept.key, name: dept.name || dept.short, s1: s1, s2: s2, diff: s2 - s1 });
    }

    // Create popup — FULLSCREEN
    var popup = document.getElementById('incidence-dash-popup');
    if (!popup) {
      popup = document.createElement('div');
      popup.id = 'incidence-dash-popup';
      popup.className = 'modal-overlay';
      popup.style.cssText = 'display:none;position:fixed;inset:0;z-index:100001;background:rgba(10,14,23,0.99);align-items:center;justify-content:center;';
      popup.addEventListener('click', function(e) { if (e.target === popup) closeIncidenceComparisonDashboard(); });
      document.body.appendChild(popup);
    }

    // Build HTML
    var labels = [];
    var s1Values = [];
    var s2Values = [];
    var diffValues = [];
    for (var j = 0; j < deptData.length; j++) {
      labels.push(deptData[j].name);
      s1Values.push(deptData[j].s1);
      s2Values.push(deptData[j].s2);
      diffValues.push(deptData[j].diff);
    }

    // Calculate totals
    var totalS1 = 0, totalS2 = 0;
    for (var k = 0; k < deptData.length; k++) {
      totalS1 += deptData[k].s1;
      totalS2 += deptData[k].s2;
    }
    var totalDiff = totalS2 - totalS1;
    var totalPct = totalS1 > 0 ? ((totalDiff / totalS1) * 100) : (totalS2 > 0 ? 100 : 0);

    // Find best and worst departments
    var bestDept = deptData[0], worstDept = deptData[0];
    for (var m = 1; m < deptData.length; m++) {
      var pctM = deptData[m].s1 > 0 ? ((deptData[m].diff / deptData[m].s1) * 100) : 0;
      var pctBest = bestDept.s1 > 0 ? ((bestDept.diff / bestDept.s1) * 100) : 0;
      var pctWorst = worstDept.s1 > 0 ? ((worstDept.diff / worstDept.s1) * 100) : 0;
      if (pctM > pctBest) bestDept = deptData[m];
      if (pctM < pctWorst) worstDept = deptData[m];
    }

    var html = '' +
      '<div style="max-width:98vw;max-height:98vh;width:100%;background:linear-gradient(135deg,#0f1623 0%,#131b2e 100%);border:1px solid rgba(212,160,23,0.2);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 0 60px rgba(212,160,23,0.1)">' +
      
      // Header
      '  <div style="padding:20px 24px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:space-between">' +
      '    <div style="display:flex;align-items:center;gap:14px">' +
      '      <div style="width:48px;height:48px;border-radius:12px;background:' + indicator.color + '22;color:' + indicator.color + ';display:flex;align-items:center;justify-content:center;font-size:1.3rem;border:1px solid ' + indicator.color + '33"><i class="fa-solid ' + indicator.icon + '"></i></div>' +
      '      <div>' +
      '        <h2 style="margin:0;font-size:1.5rem;font-weight:900"><span class="section-title-animated">' + indicator.name.toUpperCase() + '</span></h2>' +
      '        <div style="color:rgba(255,255,255,0.5);font-size:0.8rem;margin-top:2px">' + indicator.category + ' — Comparación por Departamento entre Semanas Filtradas</div>' +
      '      </div>' +
      '    </div>' +
      '    <button onclick="closeIncidenceComparisonDashboard()" style="background:rgba(253,98,94,0.15);border:1px solid rgba(253,98,94,0.3);color:#fd625e;padding:8px 16px;border-radius:8px;cursor:pointer;font-size:0.85rem"><i class="fa-solid fa-xmark"></i> Cerrar</button>' +
      '  </div>' +
      
      // KPI summary row
      '  <div style="padding:16px 24px;display:flex;gap:12px;flex-wrap:wrap">' +
      '    <div style="flex:1;min-width:140px;background:rgba(17,141,255,0.08);border:1px solid rgba(17,141,255,0.2);border-radius:10px;padding:12px 16px;text-align:center">' +
      '      <div style="font-size:0.7rem;color:rgba(255,255,255,0.5);text-transform:uppercase;letter-spacing:1px">SEMANA 1</div>' +
      '      <div style="font-size:1.6rem;font-weight:900;color:#118dff">' + totalS1.toLocaleString() + '</div>' +
      '    </div>' +
      '    <div style="flex:1;min-width:140px;background:rgba(0,183,195,0.08);border:1px solid rgba(0,183,195,0.2);border-radius:10px;padding:12px 16px;text-align:center">' +
      '      <div style="font-size:0.7rem;color:rgba(255,255,255,0.5);text-transform:uppercase;letter-spacing:1px">SEMANA 2</div>' +
      '      <div style="font-size:1.6rem;font-weight:900;color:#00b7c3">' + totalS2.toLocaleString() + '</div>' +
      '    </div>' +
      '    <div style="flex:1;min-width:140px;background:rgba(' + (totalDiff >= 0 ? '97,216,0' : '253,98,94') + ',0.08);border:1px solid rgba(' + (totalDiff >= 0 ? '97,216,0' : '253,98,94') + ',0.2);border-radius:10px;padding:12px 16px;text-align:center">' +
      '      <div style="font-size:0.7rem;color:rgba(255,255,255,0.5);text-transform:uppercase;letter-spacing:1px">Diferencia</div>' +
      '      <div style="font-size:1.6rem;font-weight:900;color:' + (totalDiff >= 0 ? '#61d800' : '#fd625e') + '">' + (totalDiff >= 0 ? '+' : '') + totalDiff.toLocaleString() + '</div>' +
      '    </div>' +
      '    <div style="flex:1;min-width:140px;background:rgba(212,160,23,0.08);border:1px solid rgba(212,160,23,0.2);border-radius:10px;padding:12px 16px;text-align:center">' +
      '      <div style="font-size:0.7rem;color:rgba(255,255,255,0.5);text-transform:uppercase;letter-spacing:1px">% Cambio</div>' +
      '      <div style="font-size:1.6rem;font-weight:900;color:#d4a017">' + (totalPct >= 0 ? '+' : '') + totalPct.toFixed(1) + '%</div>' +
      '    </div>' +
      '  </div>' +
      
      // Chart + Table grid
      '  <div style="flex:1;overflow-y:auto;padding:0 24px 16px;display:grid;grid-template-columns:1fr 1fr;gap:16px;min-height:0">' +
      
      // Bar Chart
      '    <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:16px;display:flex;flex-direction:column">' +
      '      <h3 style="margin:0 0 12px;font-size:0.9rem;color:rgba(255,255,255,0.7)"><i class="fa-solid fa-chart-bar" style="color:#118dff"></i> Comparación S1 vs S2 por Departamento</h3>' +
      '      <div style="flex:1;min-height:280px"><canvas id="incidence-dash-chart"></canvas></div>' +
      '    </div>' +
      
      // Detail Table
      '    <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:16px;display:flex;flex-direction:column;overflow-y:auto">' +
      '      <h3 style="margin:0 0 12px;font-size:0.9rem;color:rgba(255,255,255,0.7)"><i class="fa-solid fa-table-list" style="color:#d4a017"></i> Detalle por Departamento</h3>' +
      '      <table style="width:100%;border-collapse:collapse;font-size:0.85rem">' +
      '        <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.1)">' +
      '          <th style="text-align:left;padding:8px;color:rgba(255,255,255,0.5)">Depto.</th>' +
      '          <th style="text-align:right;padding:8px;color:#118dff">S1</th>' +
      '          <th style="text-align:right;padding:8px;color:#00b7c3">S2</th>' +
      '          <th style="text-align:right;padding:8px;color:rgba(255,255,255,0.5)">Dif.</th>' +
      '          <th style="text-align:right;padding:8px;color:rgba(255,255,255,0.5)">%</th>' +
      '        </tr></thead><tbody>';
    
    for (var n = 0; n < deptData.length; n++) {
      var dd = deptData[n];
      var ddPct = dd.s1 > 0 ? ((dd.diff / dd.s1) * 100) : (dd.s2 > 0 ? 100 : 0);
      var rowBg = n % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent';
      var isBest = dd.key === bestDept.key;
      var isWorst = dd.key === worstDept.key;
      var rowBorder = isBest ? 'border-left:3px solid #61d800' : (isWorst ? 'border-left:3px solid #fd625e' : 'border-left:3px solid transparent');
      
      html += '<tr style="background:' + rowBg + ';' + rowBorder + '">' +
        '<td style="padding:8px;color:' + (isBest ? '#61d800' : (isWorst ? '#fd625e' : '#e0e0e0')) + ';font-weight:' + (isBest || isWorst ? '700' : '400') + '">' + dd.name + (isBest ? ' ★' : (isWorst ? ' ▼' : '')) + '</td>' +
        '<td style="text-align:right;padding:8px;color:#118dff;font-variant-numeric:tabular-nums">' + dd.s1.toLocaleString() + '</td>' +
        '<td style="text-align:right;padding:8px;color:#00b7c3;font-variant-numeric:tabular-nums">' + dd.s2.toLocaleString() + '</td>' +
        '<td style="text-align:right;padding:8px;color:' + (dd.diff >= 0 ? '#61d800' : '#fd625e') + ';font-variant-numeric:tabular-nums">' + (dd.diff >= 0 ? '+' : '') + dd.diff.toLocaleString() + '</td>' +
        '<td style="text-align:right;padding:8px;color:' + (ddPct >= 0 ? '#61d800' : '#fd625e') + ';font-variant-numeric:tabular-nums">' + (ddPct >= 0 ? '+' : '') + ddPct.toFixed(1) + '%</td>' +
        '</tr>';
    }
    
    html += '</tbody></table>' +
      '    </div>' +
      '  </div>' +
      
      // Footer with analysis
      '  <div style="padding:12px 24px;border-top:1px solid rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:space-between;font-size:0.8rem;color:rgba(255,255,255,0.5)">' +
      '    <span><i class="fa-solid fa-arrow-up" style="color:#61d800"></i> Mejor: ' + bestDept.name + ' | <i class="fa-solid fa-arrow-down" style="color:#fd625e"></i> Peor: ' + worstDept.name + '</span>' +
      '    <span>Doble clic en una fila de la tabla para ver este dashboard</span>' +
      '  </div>' +
      
      '</div>';

    popup.innerHTML = html;
    popup.style.display = 'flex';

    // Render the chart
    setTimeout(function() {
      var canvas = document.getElementById('incidence-dash-chart');
      if (!canvas) return;
      
      // Destroy previous chart
      if (_incidenceDashState.chartInstance) {
        _incidenceDashState.chartInstance.destroy();
        _incidenceDashState.chartInstance = null;
      }
      
      _incidenceDashState.chartInstance = new Chart(canvas, {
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
              borderRadius: 4
            },
            {
              label: 'SEMANA 2',
              data: s2Values,
              backgroundColor: 'rgba(0,183,195,0.7)',
              borderColor: '#00b7c3',
              borderWidth: 1,
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: '#b0b0b0', font: { size: 11 } }
            },
            title: {
              display: true,
              text: indicator.name + ' — S1 vs S2',
              color: '#e0e0e0',
              font: { size: 13, weight: 'bold' }
            }
          },
          scales: {
            x: { ticks: { color: '#b0b0b0' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            y: { ticks: { color: '#b0b0b0' }, grid: { color: 'rgba(255,255,255,0.05)' }, beginAtZero: true }
          }
        }
      });
    }, 100);

    // Add keyboard handler
    document.addEventListener('keydown', _incidenceDashKeyHandler);

  } catch (err) {
    console.error('[monitoring] openIncidenceComparisonDashboard error:', err);
  }
}

function _incidenceDashKeyHandler(e) {
  if (!_incidenceDashState.open) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeIncidenceComparisonDashboard();
  }
}

function closeIncidenceComparisonDashboard() {
  var popup = document.getElementById('incidence-dash-popup');
  if (popup) {
    popup.style.display = 'none';
    popup.innerHTML = '';
  }
  
  if (_incidenceDashState.chartInstance) {
    _incidenceDashState.chartInstance.destroy();
    _incidenceDashState.chartInstance = null;
  }
  
  _incidenceDashState.open = false;
  _incidenceDashState.indicatorKey = null;
  document.removeEventListener('keydown', _incidenceDashKeyHandler);
}

// ── Generate AI Analysis using LLM ──────────────────────────────────
function generateAIAnalysis() {
  try {
    var btn = document.getElementById('ai-analysis-btn');
    var resultContainer = document.getElementById('ai-analysis-result');
    var proContainer = document.getElementById('monitoring-pro-analysis-content');
    if (!btn || !resultContainer) return;

    // Set loading state
    btn.classList.add('loading');

    // Get current indicators data
    var deptKey = _monitoringState.currentDept || 'ALL';
    var indicators = getIndicatorsForDept(deptKey, _monitoringState.categoryFilter);
    if (!indicators || indicators.length === 0) {
      btn.classList.remove('loading');
      resultContainer.style.display = 'block';
      resultContainer.innerHTML = '<p style="color:#b0b0b0;text-align:center;padding:20px">Sin datos para análisis</p>';
      return;
    }

    // Prepare indicators data for API
    var indicatorsData = [];
    for (var i = 0; i < indicators.length; i++) {
      var ind = indicators[i];
      indicatorsData.push({
        name: ind.name,
        s1: ind.s1,
        s2: ind.s2,
        category: ind.category,
        key: ind.key
      });
    }

    var deptName = getDeptName(deptKey);

    // Show loading in result container
    resultContainer.style.display = 'block';
    resultContainer.innerHTML = '<div class="ai-analysis-loading"><div class="big-spinner"></div><div class="ai-analysis-loading-text"><i class="fa-solid fa-microchip"></i> Generando análisis con Inteligencia Artificial...</div></div>';

    // Call the AI analysis API
    fetch('/api/ai-analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        indicators: indicatorsData,
        deptKey: deptKey,
        deptName: deptName
      })
    })
    .then(function(response) {
      if (!response.ok) throw new Error('Error en la respuesta del servidor');
      return response.json();
    })
    .then(function(data) {
      btn.classList.remove('loading');

      if (data.success && data.analysis) {
        // Convert markdown to simple HTML
        var html = markdownToHtml(data.analysis);
        resultContainer.innerHTML = html;
        // Hide the pro analysis since AI replaced it
        if (proContainer) proContainer.style.display = 'none';
      } else {
        resultContainer.innerHTML = '<p style="color:#fd625e;text-align:center;padding:20px"><i class="fa-solid fa-circle-exclamation"></i> Error al generar análisis: ' + (data.error || 'Error desconocido') + '</p>';
      }
    })
    .catch(function(err) {
      btn.classList.remove('loading');
      resultContainer.innerHTML = '<p style="color:#fd625e;text-align:center;padding:20px"><i class="fa-solid fa-circle-exclamation"></i> Error de conexión: ' + err.message + '</p>';
    });

  } catch (err) {
    console.error('[monitoring] generateAIAnalysis error:', err);
    var btn = document.getElementById('ai-analysis-btn');
    if (btn) btn.classList.remove('loading');
  }
}

// ── Simple Markdown to HTML converter ────────────────────────────────
function markdownToHtml(md) {
  if (!md) return '';
  var html = md;
  // Headers
  html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
  // Bold
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // Blockquotes
  html = html.replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>');
  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
  // Ordered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
  // Wrap consecutive <li> in <ul>
  html = html.replace(/((?:<li>.*<\/li>\n?)+)/g, '<ul>$1</ul>');
  // Paragraphs - wrap remaining lines
  html = html.replace(/^(?!<[hbluo]|<li|<ul|<strong|<em|<\/)(.*\S.*)$/gm, '<p>$1</p>');
  // Clean up extra newlines
  html = html.replace(/\n{2,}/g, '\n');
  return html;
}

// ── Expose globally ─────────────────────────────────────────────────
window.openMonitoringCenter = openMonitoringCenter;
window.closeMonitoringCenter = closeMonitoringCenter;
window.toggleMonitoringCenter = toggleMonitoringCenter;
window.changeMonitoringDept = changeMonitoringDept;
window.nextMonitoringDept = nextMonitoringDept;
window.prevMonitoringDept = prevMonitoringDept;
window.filterMonitoringCategory = filterMonitoringCategory;
window.toggleMonitoringPresentation = toggleMonitoringPresentation;
window.exportMonitoringExcel = exportMonitoringExcel;
window.exportMonitoringPDF = exportMonitoringPDF;
window.openDeptDashboard = openDeptDashboard;
window.closeDeptDashboard = closeDeptDashboard;
window.toggleDeptDashboardFullscreen = toggleDeptDashboardFullscreen;
window.toggleMonitoringTableFullscreen = toggleMonitoringTableFullscreen;
window.openIncidenceComparisonDashboard = openIncidenceComparisonDashboard;
window.closeIncidenceComparisonDashboard = closeIncidenceComparisonDashboard;
window.filterTableCategory = filterTableCategory;
window.changeTableDept = changeTableDept;
window.sortTable = sortTable;
window.renderFilteredTable = renderFilteredTable;
window.generateAIAnalysis = generateAIAnalysis;
window.markdownToHtml = markdownToHtml;
