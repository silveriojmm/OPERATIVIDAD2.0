'use strict';

/* ===================================================================
   incidence.js — Incidence detail modal
   DN Z45 Operatividad Dashboard

   Modal showing per-indicator detail with S1/S2 stats, department
   breakdown chart, analysis (best/worst dept, balance bar, alerts,
   threat assessment, efficiency, verdict), and arrow navigation.
   =================================================================== */

// ── Internal state ─────────────────────────────────────────────────
var _incidenceState = {
  open: false,
  indicatorKey: null,
  deptKey: null,
  keyboardHandler: null
};

// ── Open incidence detail modal ─────────────────────────────────────
function openIncidenceDetail(indicatorKey, deptKey) {
  try {
    if (!indicatorKey) return;
    _incidenceState.indicatorKey = indicatorKey;
    _incidenceState.deptKey = deptKey || (DN && DN.STATE ? DN.STATE.currentDept : null) || null;
    _incidenceState.open = true;

    var overlay = createIncidenceOverlay();
    overlay.innerHTML = buildIncidenceHTML(indicatorKey, _incidenceState.deptKey);
    overlay.style.display = 'flex';
    void overlay.offsetWidth; // reflow
    overlay.classList.add('dd-incidence-visible');

    document.body.style.overflow = 'hidden';

    // Create chart
    createIncidenceChart(indicatorKey);

    // Setup keyboard
    setupIncidenceKeyboard();
  } catch (err) {
    console.error('[incidence] openIncidenceDetail error:', err);
  }
}

// ── Close incidence detail modal ────────────────────────────────────
function closeIncidenceDetail() {
  try {
    var overlay = document.querySelector('.dd-incidence-overlay') || document.getElementById('dd-incidence-overlay');
    if (!overlay) return;

    overlay.classList.remove('dd-incidence-visible');
    _incidenceState.open = false;

    setTimeout(function () {
      overlay.style.display = 'none';
      overlay.innerHTML = '';
      document.body.style.overflow = '';
    }, 300);

    // Destroy chart
    if (DN && DN.STATE && DN.STATE.charts && DN.STATE.charts.incidence) {
      DN.STATE.charts.incidence.destroy();
      DN.STATE.charts.incidence = null;
    }

    // Remove keyboard handler
    if (_incidenceState.keyboardHandler) {
      document.removeEventListener('keydown', _incidenceState.keyboardHandler);
      _incidenceState.keyboardHandler = null;
    }
  } catch (err) {
    console.error('[incidence] closeIncidenceDetail error:', err);
  }
}

// ── Build incidence detail HTML ─────────────────────────────────────
function buildIncidenceHTML(indicatorKey, deptKey) {
  var indicator = getIndicatorByKey(indicatorKey);
  if (!indicator) {
    return '<div style="padding:40px;text-align:center;color:#b0b0b0"><i class="fa-solid fa-circle-exclamation" style="font-size:2rem;color:#fd625e"></i><p>Indicador no encontrado: ' + indicatorKey + '</p><button onclick="closeIncidenceDetail()" style="margin-top:16px;padding:8px 20px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.1);border-radius:8px;color:#e8e8e8;cursor:pointer">Cerrar</button></div>';
  }

  var analysis = getIncidenceAnalysis(indicatorKey);
  var data = getIndicatorData(indicatorKey);
  var s1Total = data.s1Total;
  var s2Total = data.s2Total;
  var diff = s2Total - s1Total;
  var pctChange = s1Total > 0 ? ((diff / s1Total) * 100) : 0;

  // Trend badge
  var trendDir = diff > 0 ? 'UP' : (diff < 0 ? 'DOWN' : 'NEUTRAL');
  var trendColor = diff > 0 ? '#61d800' : (diff < 0 ? '#fd625e' : '#d4a017');
  var trendIcon = diff > 0 ? 'fa-arrow-trend-up' : (diff < 0 ? 'fa-arrow-trend-down' : 'fa-minus');
  var trendBg = diff > 0 ? 'rgba(97,216,0,0.12)' : (diff < 0 ? 'rgba(253,98,94,0.12)' : 'rgba(212,160,23,0.12)');

  // Change bar width
  var maxVal = Math.max(s1Total, s2Total, 1);
  var s1Width = (s1Total / maxVal * 100);
  var s2Width = (s2Total / maxVal * 100);

  // Category badge
  var catColor = getCategoryColorSafe(indicator.category);

  // Balance bar
  var posPercent = analysis.total > 0 ? (analysis.positiveCount / analysis.total * 100) : 50;
  var negPercent = analysis.total > 0 ? (analysis.negativeCount / analysis.total * 100) : 0;

  // Department breakdown mini table
  var deptBreakdown = '';
  var deptRows = data.deptRows;
  for (var i = 0; i < deptRows.length; i++) {
    var r = deptRows[i];
    var rDiff = r.s2 - r.s1;
    var rPct = r.s1 > 0 ? ((rDiff / r.s1) * 100) : 0;
    var rColor = rDiff >= 0 ? '#61d800' : '#fd625e';
    deptBreakdown += '<tr>' +
      '<td>' + r.name + '</td>' +
      '<td>' + r.s1 + '</td>' +
      '<td>' + r.s2 + '</td>' +
      '<td style="color:' + rColor + '">' + (rDiff >= 0 ? '+' : '') + rDiff + '</td>' +
      '<td style="color:' + rColor + '">' + (rPct >= 0 ? '+' : '') + rPct.toFixed(1) + '%</td>' +
      '</tr>';
  }

  // Alert rows
  var alertHtml = '';
  if (analysis.alerts.length > 0) {
    alertHtml = '<div class="dd-incidence-alert-panel"><i class="fa-solid fa-triangle-exclamation" style="color:#fd625e"></i> <strong>Alertas</strong><ul>';
    for (var a = 0; a < analysis.alerts.length; a++) {
      alertHtml += '<li>' + analysis.alerts[a].name + ': ' + analysis.alerts[a].pctChange.toFixed(1) + '%</li>';
    }
    alertHtml += '</ul></div>';
  }

  // Threat level
  var threatColor = analysis.threatLevel === 'high' ? '#fd625e' : (analysis.threatLevel === 'medium' ? '#d4a017' : '#61d800');
  var threatLabel = analysis.threatLevel === 'high' ? 'ALTO' : (analysis.threatLevel === 'medium' ? 'MEDIO' : 'BAJO');

  return '' +
    '<div class="dd-incidence-container">' +

    '  <!-- Header -->' +
    '  <div class="dd-incidence-header">' +
    '    <div class="dd-incidence-header-left">' +
    '      <div class="dd-incidence-icon" style="background:' + catColor + '22;color:' + indicator.color + '"><i class="fa-solid ' + indicator.icon + '"></i></div>' +
    '      <div>' +
    '        <h2 class="dd-incidence-title">' + indicator.name + '</h2>' +
    '        <span class="dd-incidence-cat-badge" style="background:' + catColor + '33;color:' + catColor + '">' + indicator.category + '</span>' +
    '      </div>' +
    '    </div>' +
    '    <div class="dd-incidence-header-right">' +
    '      <button class="dd-incidence-nav-btn" onclick="prevIncidence()" title="Indicador anterior"><i class="fa-solid fa-chevron-left"></i></button>' +
    '      <button class="dd-incidence-nav-btn" onclick="nextIncidence()" title="Indicador siguiente"><i class="fa-solid fa-chevron-right"></i></button>' +
    '      <button class="dd-incidence-nav-btn" onclick="toggleIncidenceFullscreen()" title="Pantalla completa"><i class="fa-solid fa-expand"></i></button>' +
    '      <button class="dd-incidence-close-btn" onclick="closeIncidenceDetail()" title="Cerrar" aria-label="Cerrar detalle de incidencia"><i class="fa-solid fa-xmark"></i></button>' +
    '    </div>' +
    '  </div>' +

    '  <!-- Stats -->' +
    '  <div class="dd-incidence-stats-row">' +
    '    <div class="dd-incidence-stat-card">' +
    '      <div class="dd-incidence-stat-label">SEMANA 1</div>' +
    '      <div class="dd-incidence-stat-value">' + s1Total + '</div>' +
    '    </div>' +
    '    <div class="dd-incidence-stat-card">' +
    '      <div class="dd-incidence-stat-label">SEMANA 2</div>' +
    '      <div class="dd-incidence-stat-value">' + s2Total + '</div>' +
    '    </div>' +
    '    <div class="dd-incidence-stat-card">' +
    '      <div class="dd-incidence-stat-label">Tendencia</div>' +
    '      <div class="dd-incidence-trend-badge" style="background:' + trendBg + ';color:' + trendColor + '">' +
    '        <i class="fa-solid ' + trendIcon + '"></i> ' + trendDir +
    '      </div>' +
    '    </div>' +
    '  </div>' +

    '  <!-- Change bar -->' +
    '  <div class="dd-incidence-change-bar">' +
    '    <div class="dd-incidence-bar-row"><span>SEM.1</span><div class="dd-incidence-bar-track"><div class="dd-incidence-bar-fill" style="width:' + s1Width + '%;background:#118dff"></div></div><span>' + s1Total + '</span></div>' +
    '    <div class="dd-incidence-bar-row"><span>SEM.2</span><div class="dd-incidence-bar-track"><div class="dd-incidence-bar-fill" style="width:' + s2Width + '%;background:#00b7c3"></div></div><span>' + s2Total + '</span></div>' +
    '    <div class="dd-incidence-change-label" style="color:' + trendColor + '">' + (pctChange >= 0 ? '+' : '') + pctChange.toFixed(1) + '% cambio</div>' +
    '  </div>' +

    '  <!-- Content grid -->' +
    '  <div class="dd-incidence-grid">' +
    '    <!-- Chart -->' +
    '    <div class="dd-incidence-chart-section">' +
    '      <div class="dd-incidence-card">' +
    '        <h3><i class="fa-solid fa-chart-bar" style="color:#118dff"></i> Desglose por Departamento</h3>' +
    '        <div class="dd-incidence-chart-container"><canvas id="incidence-chart"></canvas></div>' +
    '      </div>' +
    '    </div>' +

    '    <!-- Department breakdown -->' +
    '    <div class="dd-incidence-dept-section">' +
    '      <div class="dd-incidence-card">' +
    '        <h3><i class="fa-solid fa-building-shield" style="color:#00b7c3"></i> Detalle Departamental</h3>' +
    '        <div class="dd-incidence-table-wrap">' +
    '          <table class="dd-incidence-table"><thead><tr><th>Depto</th><th>SEM.1</th><th>SEM.2</th><th>Diff</th><th>%</th></tr></thead><tbody>' +
                     deptBreakdown +
    '          </tbody></table>' +
    '        </div>' +
    '      </div>' +
    '    </div>' +
    '  </div>' +

    '  <!-- Analysis -->' +
    '  <div class="dd-incidence-analysis">' +
    '    <div class="dd-incidence-card">' +
    '      <h3><i class="fa-solid fa-brain" style="color:#d4a017"></i> Analisis de Incidencia</h3>' +
    '      <div class="dd-incidence-analysis-grid">' +
    '        <div class="dd-incidence-analysis-item"><i class="fa-solid fa-trophy" style="color:#61d800"></i> <strong>Mejor Depto:</strong> ' + (analysis.bestDept ? analysis.bestDept.name : 'N/A') + ' (' + (analysis.bestDept ? analysis.bestDept.pctChange.toFixed(1) : '0') + '%)</div>' +
    '        <div class="dd-incidence-analysis-item"><i class="fa-solid fa-circle-exclamation" style="color:#fd625e"></i> <strong>Peor Depto:</strong> ' + (analysis.worstDept ? analysis.worstDept.name : 'N/A') + ' (' + (analysis.worstDept ? analysis.worstDept.pctChange.toFixed(1) : '0') + '%)</div>' +
    '        <div class="dd-incidence-analysis-item"><i class="fa-solid fa-scale-balanced" style="color:#118dff"></i> <strong>Balance:</strong> ' + analysis.positiveCount + ' positivos / ' + analysis.negativeCount + ' negativos / ' + analysis.neutralCount + ' neutrales</div>' +
    '        <div class="dd-incidence-balance-bar"><div class="dd-incidence-balance-pos" style="width:' + posPercent + '%"></div><div class="dd-incidence-balance-neg" style="width:' + negPercent + '%"></div></div>' +
    '        <div class="dd-incidence-analysis-item"><i class="fa-solid fa-shield-halved" style="color:' + threatColor + '"></i> <strong>Nivel de Amenaza:</strong> <span style="color:' + threatColor + '">' + threatLabel + '</span></div>' +
    '        <div class="dd-incidence-analysis-item"><i class="fa-solid fa-gauge-high" style="color:#00b7c3"></i> <strong>Eficiencia:</strong> ' + analysis.efficiency.toFixed(0) + '% de departamentos positivos</div>' +
    '        <div class="dd-incidence-analysis-item"><i class="fa-solid fa-gavel" style="color:#d4a017"></i> <strong>Veredicto:</strong> ' + analysis.verdict + '</div>' +
    '      </div>' +
             alertHtml +
    '    </div>' +
    '  </div>' +

    '  <!-- Footer hint -->' +
    '  <div class="dd-incidence-footer-hint">' +
    '    <i class="fa-solid fa-keyboard" style="color:#a669c2"></i> Usa las flechas <kbd>&larr;</kbd> <kbd>&rarr;</kbd> para navegar &middot; <kbd>Esc</kbd> para cerrar &middot; Doble clic para vista completa' +
    '  </div>' +

    '</div>';
}

// ── Create incidence overlay element dynamically ────────────────────
function createIncidenceOverlay() {
  var existing = document.querySelector('.dd-incidence-overlay') || document.getElementById('dd-incidence-overlay');
  if (existing) return existing;

  var overlay = document.createElement('div');
  overlay.id = 'dd-incidence-overlay';
  overlay.className = 'dd-incidence-overlay';
  overlay.style.display = 'none';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'Detalle de incidencia');

  // Close on backdrop click
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) closeIncidenceDetail();
  });

  document.body.appendChild(overlay);
  return overlay;
}

// ── Create incidence chart ──────────────────────────────────────────
function createIncidenceChart(indicatorKey) {
  if (typeof Chart === 'undefined') return;

  var canvas = document.getElementById('incidence-chart');
  if (!canvas) return;

  // Destroy previous
  if (DN && DN.STATE && DN.STATE.charts && DN.STATE.charts.incidence) {
    DN.STATE.charts.incidence.destroy();
    DN.STATE.charts.incidence = null;
  }

  var data = getIndicatorData(indicatorKey);
  var deptRows = data.deptRows;

  var labels = [];
  var s1Data = [];
  var s2Data = [];

  for (var i = 0; i < deptRows.length; i++) {
    labels.push(deptRows[i].name);
    s1Data.push(deptRows[i].s1);
    s2Data.push(deptRows[i].s2);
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
          borderRadius: 3
        },
        {
          label: 'SEMANA 2',
          data: s2Data,
          backgroundColor: 'rgba(0,183,195,0.65)',
          borderColor: '#00b7c3',
          borderWidth: 1,
          borderRadius: 3
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#c0c0c0', font: { size: 12 } } },
        tooltip: {
          backgroundColor: 'rgba(10,14,23,0.95)',
          titleColor: '#e8e8e8',
          bodyColor: '#b0b0b0',
          borderColor: 'rgba(255,255,255,0.1)',
          borderWidth: 1
        }
      },
      scales: {
        x: { ticks: { color: '#888' }, grid: { color: 'rgba(255,255,255,0.06)' }, beginAtZero: true },
        y: { ticks: { color: '#c0c0c0', font: { size: 11 } }, grid: { display: false } }
      }
    }
  });

  if (DN && DN.STATE && DN.STATE.charts) {
    DN.STATE.charts.incidence = chart;
  }
}

// ── Navigate between indicators ─────────────────────────────────────
function nextIncidence() {
  var indicators = (DN && DN.INDICATORS) || [];
  if (indicators.length === 0) return;

  var idx = -1;
  for (var i = 0; i < indicators.length; i++) {
    if (indicators[i].key === _incidenceState.indicatorKey) { idx = i; break; }
  }

  var nextIdx = (idx + 1) % indicators.length;
  _incidenceState.indicatorKey = indicators[nextIdx].key;

  // Rebuild
  var overlay = document.querySelector('.dd-incidence-overlay') || document.getElementById('dd-incidence-overlay');
  if (overlay) {
    overlay.innerHTML = buildIncidenceHTML(_incidenceState.indicatorKey, _incidenceState.deptKey);
    createIncidenceChart(_incidenceState.indicatorKey);
  }
}

function prevIncidence() {
  var indicators = (DN && DN.INDICATORS) || [];
  if (indicators.length === 0) return;

  var idx = -1;
  for (var i = 0; i < indicators.length; i++) {
    if (indicators[i].key === _incidenceState.indicatorKey) { idx = i; break; }
  }

  var prevIdx = (idx - 1 + indicators.length) % indicators.length;
  _incidenceState.indicatorKey = indicators[prevIdx].key;

  // Rebuild
  var overlay = document.querySelector('.dd-incidence-overlay') || document.getElementById('dd-incidence-overlay');
  if (overlay) {
    overlay.innerHTML = buildIncidenceHTML(_incidenceState.indicatorKey, _incidenceState.deptKey);
    createIncidenceChart(_incidenceState.indicatorKey);
  }
}

// ── Setup incidence keyboard handlers ───────────────────────────────
function setupIncidenceKeyboard() {
  if (_incidenceState.keyboardHandler) {
    document.removeEventListener('keydown', _incidenceState.keyboardHandler);
  }

  _incidenceState.keyboardHandler = function (e) {
    if (!_incidenceState.open) return;

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        prevIncidence();
        break;
      case 'ArrowRight':
        e.preventDefault();
        nextIncidence();
        break;
      case 'Escape':
        e.preventDefault();
        closeIncidenceDetail();
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        // Open fullscreen from incidence
        if (_incidenceState.indicatorKey && typeof openFullscreen === 'function') {
          closeIncidenceDetail();
          openFullscreen(_incidenceState.indicatorKey);
        }
        break;
    }
  };

  document.addEventListener('keydown', _incidenceState.keyboardHandler);
}

// ── Get incidence analysis data ─────────────────────────────────────
function getIncidenceAnalysis(indicatorKey) {
  var data = getIndicatorData(indicatorKey);
  var deptRows = data.deptRows;

  var bestDept = null, worstDept = null;
  var positiveCount = 0, negativeCount = 0, neutralCount = 0;
  var totalChange = 0;
  var alerts = [];

  for (var i = 0; i < deptRows.length; i++) {
    var r = deptRows[i];
    var diff = r.s2 - r.s1;
    var pct = r.s1 > 0 ? ((diff / r.s1) * 100) : 0;

    r.pctChange = pct;
    totalChange += pct;

    if (diff > 0) positiveCount++;
    else if (diff < 0) negativeCount++;
    else neutralCount++;

    if (!bestDept || pct > bestDept.pctChange) bestDept = r;
    if (!worstDept || pct < worstDept.pctChange) worstDept = r;

    if (pct < -20) {
      alerts.push({ name: r.name, pctChange: pct });
    }
  }

  var total = deptRows.length;
  var avgChange = total > 0 ? totalChange / total : 0;
  var efficiency = total > 0 ? (positiveCount / total * 100) : 0;

  // Threat level
  var threatLevel = 'low';
  if (negativeCount > total * 0.6 || alerts.length >= 3) threatLevel = 'high';
  else if (negativeCount > total * 0.3 || alerts.length >= 1) threatLevel = 'medium';

  // Verdict
  var verdict = 'Estable';
  if (efficiency >= 80) verdict = 'Excelente desempeno en la mayoria de departamentos';
  else if (efficiency >= 60) verdict = 'Desempeno mayoritariamente positivo con areas de atencion';
  else if (efficiency >= 40) verdict = 'Desempeno mixto; requiere evaluacion y seguimiento';
  else if (efficiency >= 20) verdict = 'Tendencia negativa predominante; accion correctiva necesaria';
  else verdict = 'Situacion critica; intervencion inmediata requerida';

  return {
    bestDept: bestDept,
    worstDept: worstDept,
    positiveCount: positiveCount,
    negativeCount: negativeCount,
    neutralCount: neutralCount,
    total: total,
    avgChange: avgChange,
    alerts: alerts,
    threatLevel: threatLevel,
    efficiency: efficiency,
    verdict: verdict
  };
}

// ── Helper: get indicator by key ────────────────────────────────────
function getIndicatorByKey(key) {
  if (!DN || !DN.INDICATORS) return null;
  for (var i = 0; i < DN.INDICATORS.length; i++) {
    if (DN.INDICATORS[i].key === key) return DN.INDICATORS[i];
  }
  return null;
}

// ── Helper: get indicator data across all departments ───────────────
function getIndicatorData(indicatorKey) {
  var departments = (DN && DN.DEPARTMENTS) || [];
  var data = (DN && DN.STATE && DN.STATE.data) || {};

  var s1Total = 0, s2Total = 0;
  var deptRows = [];

  for (var i = 0; i < departments.length; i++) {
    var dk = departments[i].key;
    var dd = data[dk];
    var s1 = 0, s2 = 0;

    if (dd) {
      s1 = dd[indicatorKey + '_s1'] || (dd[indicatorKey] && dd[indicatorKey].s1) || 0;
      s2 = dd[indicatorKey + '_s2'] || (dd[indicatorKey] && dd[indicatorKey].s2) || 0;
    }

    s1Total += s1;
    s2Total += s2;
    deptRows.push({ key: dk, name: departments[i].short || departments[i].name, s1: s1, s2: s2 });
  }

  return { s1Total: s1Total, s2Total: s2Total, deptRows: deptRows };
}

// ── Toggle incidence detail fullscreen ──────────────────────────────
function toggleIncidenceFullscreen() {
  var overlay = document.querySelector('.dd-incidence-overlay') || document.getElementById('dd-incidence-overlay');
  if (!overlay) return;
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(function() {});
  } else {
    overlay.requestFullscreen().catch(function() {});
  }
}

// ── Helper: get category color (safe) ───────────────────────────────
function getCategoryColorSafe(category) {
  if (DN && DN.CATEGORIES && DN.CATEGORIES[category]) return DN.CATEGORIES[category];
  var map = { OPERACIONES: '#118dff', INVESTIGACIONES: '#a669c2', SEGURIDAD: '#00b7c3', ADMINISTRATIVO: '#d4a017' };
  return map[category] || '#888';
}
