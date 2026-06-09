'use strict';

/* =================================================================
   DN Z45 OPERATIVIDAD DASHBOARD — dashboard.js
   Main dashboard rendering: executive summary, priority cards,
   KPI metrics, ranking, executive report, heatmap, snapshots,
   category chips, department sidebar
   ================================================================= */

// ------------------------------------------------------------------
// Main render function — called after data loads
// ------------------------------------------------------------------
function renderDashboard() {
  if (!DN || !DN.STATE || !DN.STATE.data) {
    console.warn('[dashboard] No data available yet');
    return;
  }

  try {
    renderExecSummary();
    renderPriorityCards();
    renderKPIMetrics();
    renderRanking();
    renderExecutiveReport();
    renderHeatmap();
    renderSnapshot();
    renderCategoryChips();
    renderDeptSidebar();
    populateExecDeptSelect();

    // Update last-updated timestamp
    var now = new Date();
    var timeStr = now.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
                  ' ' + now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var lastEl = document.getElementById('last-updated');
    if (lastEl) lastEl.textContent = timeStr;

    var footerTs = document.getElementById('footer-timestamp');
    if (footerTs) footerTs.textContent = timeStr;

    // Save state to URL
    saveStateToURL();
  } catch (err) {
    console.error('[dashboard] renderDashboard error:', err);
  }
}

// ------------------------------------------------------------------
// Save minimal state to URL search params
// ------------------------------------------------------------------
function saveStateToURL() {
  try {
    var params = new URLSearchParams();
    if (DN.STATE.currentDept && DN.STATE.currentDept !== 'ALL') {
      params.set('dept', DN.STATE.currentDept);
    }
    if (DN.STATE.currentChart) {
      params.set('chart', DN.STATE.currentChart);
    }
    if (DN.STATE.theme) {
      params.set('theme', DN.STATE.theme);
    }
    var qs = params.toString();
    var newUrl = window.location.pathname + (qs ? '?' + qs : '');
    window.history.replaceState({}, '', newUrl);
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------
// Load state from URL on init
// ------------------------------------------------------------------
function loadStateFromURL() {
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.has('dept')) {
      DN.STATE.currentDept = params.get('dept');
    }
    if (params.has('chart')) {
      DN.STATE.currentChart = params.get('chart');
    }
    if (params.has('theme')) {
      DN.STATE.theme = params.get('theme');
    }
  } catch (e) { /* ignore */ }
}

// ------------------------------------------------------------------
// Helper: get aggregated data for current department or ALL
// ------------------------------------------------------------------
function getAggregatedData() {
  var data = DN.STATE.data;
  var dept = DN.STATE.currentDept || 'ALL';

  if (dept === 'ALL') {
    // Sum across all departments for each indicator
    var totals = {};
    DN.INDICATORS.forEach(function(ind) {
      var s1Total = 0, s2Total = 0;
      DN.DEPARTMENTS.forEach(function(d) {
        var deptData = data[d.key];
        if (deptData && deptData[ind.key]) {
          s1Total += (deptData[ind.key].s1 || 0);
          s2Total += (deptData[ind.key].s2 || 0);
        }
      });
      totals[ind.key] = { s1: s1Total, s2: s2Total };
    });
    return totals;
  } else {
    // Return data for specific department
    var deptData = data[dept] || {};
    var result = {};
    DN.INDICATORS.forEach(function(ind) {
      result[ind.key] = deptData[ind.key] || { s1: 0, s2: 0 };
    });
    return result;
  }
}

// ------------------------------------------------------------------
// Helper: compute change percentage
// ------------------------------------------------------------------
function computeChange(s1, s2) {
  if (s1 === 0 && s2 === 0) return 0;
  if (s1 === 0) return 100;
  return ((s2 - s1) / s1) * 100;
}

// ------------------------------------------------------------------
// Helper: get trend direction
// ------------------------------------------------------------------
function getTrend(changePct) {
  if (changePct > 0) return 'up';
  if (changePct < 0) return 'down';
  return 'neutral';
}

// ------------------------------------------------------------------
// Helper: format number with commas
// ------------------------------------------------------------------
function fmtNum(n) {
  if (n === null || n === undefined) return '--';
  return Number(n).toLocaleString('es-DO');
}

// ------------------------------------------------------------------
// Helper: format percentage
// ------------------------------------------------------------------
function fmtPct(n) {
  if (n === null || n === undefined) return '--';
  var sign = n > 0 ? '+' : '';
  return sign + n.toFixed(1) + '%';
}

// ------------------------------------------------------------------
// Render executive summary bar
// ------------------------------------------------------------------
function renderExecSummary() {
  var container = document.getElementById('exec-summary-bar');
  if (!container) return;

  var agg = getAggregatedData();
  var badges = [
    { key: 'totalOps', label: 'Total Ops', icon: 'fa-shield-halved', color: '#d4a017' },
    { key: 'indenizados', label: 'Indenizados', icon: 'fa-scale-balanced', color: '#118dff' },
    { key: 'armas', label: 'Armas', icon: 'fa-gun', color: '#61d800' },
    { key: 'cumplimiento', label: 'Cumplimiento %', icon: 'fa-bullseye', color: '#00b7c3' },
    { key: 'detenidos', label: 'Detenidos', icon: 'fa-handcuffs', color: '#fd625e' },
    { key: 'debi', label: 'DEBI', icon: 'fa-magnifying-glass-chart', color: '#a669c2' }
  ];

  // Compute aggregated KPI values
  var totalOpsS1 = 0, totalOpsS2 = 0;
  var indenS1 = 0, indenS2 = 0;
  var armasS1 = 0, armasS2 = 0;
  var cumplS1 = 0, cumplS2 = 0;
  var detenS1 = 0, detenS2 = 0;
  var debiS1 = 0, debiS2 = 0;

  DN.INDICATORS.forEach(function(ind) {
    var d = agg[ind.key];
    if (!d) return;
    totalOpsS1 += d.s1;
    totalOpsS2 += d.s2;

    if (ind.category === 'LEGAL' || ind.category === 'legal') {
      indenS1 += d.s1;
      indenS2 += d.s2;
    }
    if (ind.category === 'DECOMISOS' || ind.category === 'decomisos') {
      armasS1 += d.s1;
      armasS2 += d.s2;
    }
    if (ind.key === 'cumplimiento') {
      cumplS1 = d.s1;
      cumplS2 = d.s2;
    }
    if (ind.category === 'OPERACIONES' || ind.category === 'operaciones') {
      detenS1 += d.s1;
      detenS2 += d.s2;
    }
    if (ind.category === 'CONSULTAS' || ind.category === 'consultas') {
      debiS1 += d.s1;
      debiS2 += d.s2;
    }
  });

  var values = {
    totalOps: { s1: totalOpsS1, s2: totalOpsS2 },
    indenizados: { s1: indenS1, s2: indenS2 },
    armas: { s1: armasS1, s2: armasS2 },
    cumplimiento: { s1: cumplS1, s2: cumplS2 },
    detenidos: { s1: detenS1, s2: detenS2 },
    debi: { s1: debiS1, s2: debiS2 }
  };

  var html = '';
  badges.forEach(function(b) {
    var v = values[b.key];
    var change = computeChange(v.s1, v.s2);
    var trend = getTrend(change);
    var trendIcon = trend === 'up' ? 'fa-arrow-up' : (trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
    var trendClass = trend === 'up' ? 'trend-up' : (trend === 'down' ? 'trend-down' : 'trend-neutral');
    var displayVal = b.key === 'cumplimiento' ? v.s2.toFixed(1) + '%' : fmtNum(v.s2);

    html += '<div class="exec-stat-badge" style="border-color:' + b.color + '30">' +
      '<div class="exec-stat-icon" style="color:' + b.color + '"><i class="fa-solid ' + b.icon + '"></i></div>' +
      '<div class="exec-stat-content">' +
        '<div class="exec-stat-value" style="color:' + b.color + '">' + displayVal + '</div>' +
        '<div class="exec-stat-label">' + b.label + '</div>' +
      '</div>' +
      '<div class="exec-stat-trend ' + trendClass + '"><i class="fa-solid ' + trendIcon + '"></i> ' + fmtPct(change) + '</div>' +
    '</div>';
  });

  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Render priority incidence cards
// ------------------------------------------------------------------
function renderPriorityCards() {
  var topGrid = document.getElementById('priority-grid-top');
  var bottomGrid = document.getElementById('priority-grid-bottom');
  if (!topGrid || !bottomGrid) return;

  var agg = getAggregatedData();
  var cards = [];

  DN.INDICATORS.forEach(function(ind) {
    var d = agg[ind.key] || { s1: 0, s2: 0 };
    var change = computeChange(d.s1, d.s2);
    var trend = getTrend(change);
    cards.push({
      indicator: ind,
      s1: d.s1,
      s2: d.s2,
      change: change,
      trend: trend
    });
  });

  // Sort by absolute change (most significant first)
  cards.sort(function(a, b) { return Math.abs(b.change) - Math.abs(a.change); });

  var topCards = cards.slice(0, 6);
  var bottomCards = cards.slice(6);

  topGrid.innerHTML = renderPriorityCardsHTML(topCards, true);
  bottomGrid.innerHTML = renderPriorityCardsHTML(bottomCards, false);

  // Update badge count
  var badge = document.getElementById('priority-count-badge');
  if (badge) badge.textContent = cards.length;
}

function renderPriorityCardsHTML(cards, isTop) {
  var html = '';
  cards.forEach(function(c) {
    var ind = c.indicator;
    var trendIcon = c.trend === 'up' ? 'fa-arrow-up' : (c.trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
    var trendClass = c.trend === 'up' ? 'trend-up' : (c.trend === 'down' ? 'trend-down' : 'trend-neutral');
    var barWidth = Math.min(100, Math.max(5, Math.abs(c.change)));

    html += '<div class="priority-card priority-card-' + c.trend + '" ' +
      'data-category="' + (ind.category || '') + '" ' +
      'data-indicator="' + ind.key + '" ' +
      'onclick="showIncidenceDetail(\'' + ind.key + '\')" ' +
      'ondblclick="openFullscreenCard(\'' + ind.key + '\')">' +
      '<div class="priority-card-header">' +
        '<div class="priority-card-icon" style="color:' + (ind.color || '#d4a017') + '">' +
          '<i class="fa-solid ' + (ind.icon || 'fa-circle') + '"></i>' +
        '</div>' +
        '<div class="priority-card-label">' + ind.name + '</div>' +
      '</div>' +
      '<div class="priority-card-values">' +
        '<div class="priority-card-s1"><span class="priority-s-label">SEMANA 1</span><span class="priority-s-value">' + fmtNum(c.s1) + '</span></div>' +
        '<div class="priority-card-s2"><span class="priority-s-label">SEMANA 2</span><span class="priority-s-value">' + fmtNum(c.s2) + '</span></div>' +
      '</div>' +
      '<div class="priority-card-change ' + trendClass + '">' +
        '<i class="fa-solid ' + trendIcon + '"></i> ' + fmtPct(c.change) +
      '</div>' +
      '<div class="priority-mini-bar">' +
        '<div class="priority-mini-fill priority-mini-' + c.trend + '" style="width:' + barWidth + '%"></div>' +
      '</div>' +
    '</div>';
  });
  return html;
}

// ------------------------------------------------------------------
// Render KPI metric cards — update the 6 static cards
// ------------------------------------------------------------------
function renderKPIMetrics() {
  var agg = getAggregatedData();

  var totalOpsS1 = 0, totalOpsS2 = 0;
  var indenS1 = 0, indenS2 = 0;
  var armasS1 = 0, armasS2 = 0;
  var cumplS1 = 0, cumplS2 = 0;
  var detenS1 = 0, detenS2 = 0;
  var debiS1 = 0, debiS2 = 0;

  DN.INDICATORS.forEach(function(ind) {
    var d = agg[ind.key];
    if (!d) return;
    totalOpsS1 += d.s1;
    totalOpsS2 += d.s2;

    if (ind.category === 'LEGAL' || ind.category === 'legal') {
      indenS1 += d.s1;
      indenS2 += d.s2;
    }
    if (ind.category === 'DECOMISOS' || ind.category === 'decomisos') {
      armasS1 += d.s1;
      armasS2 += d.s2;
    }
    if (ind.key === 'cumplimiento') {
      cumplS1 = d.s1;
      cumplS2 = d.s2;
    }
    if (ind.category === 'OPERACIONES' || ind.category === 'operaciones') {
      detenS1 += d.s1;
      detenS2 += d.s2;
    }
    if (ind.category === 'CONSULTAS' || ind.category === 'consultas') {
      debiS1 += d.s1;
      debiS2 += d.s2;
    }
  });

  var kpis = [
    { id: 'kpi-total-ops', trendId: 'kpi-total-trend', s1: totalOpsS1, s2: totalOpsS2, isPercent: false },
    { id: 'kpi-indenizados', trendId: 'kpi-inden-trend', s1: indenS1, s2: indenS2, isPercent: false },
    { id: 'kpi-armas', trendId: 'kpi-armas-trend', s1: armasS1, s2: armasS2, isPercent: false },
    { id: 'kpi-cumplimiento', trendId: 'kpi-cumpl-trend', s1: cumplS1, s2: cumplS2, isPercent: true },
    { id: 'kpi-detenidos', trendId: 'kpi-detenidos-trend', s1: detenS1, s2: detenS2, isPercent: false },
    { id: 'kpi-debi', trendId: 'kpi-debi-trend', s1: debiS1, s2: debiS2, isPercent: false }
  ];

  kpis.forEach(function(kpi) {
    var el = document.getElementById(kpi.id);
    if (el) {
      var displayVal = kpi.isPercent ? kpi.s2.toFixed(1) + '%' : fmtNum(kpi.s2);
      animateCounter(el, displayVal);
    }

    var trendEl = document.getElementById(kpi.trendId);
    if (trendEl) {
      var change = computeChange(kpi.s1, kpi.s2);
      var trend = getTrend(change);
      var icon = trend === 'up' ? 'fa-arrow-up' : (trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
      var cls = trend === 'up' ? 'trend-up' : (trend === 'down' ? 'trend-down' : 'trend-neutral');
      trendEl.className = 'kpi-metric-trend ' + cls;
      trendEl.innerHTML = '<i class="fa-solid ' + icon + '"></i> ' + fmtPct(change);
    }
  });
}

// ------------------------------------------------------------------
// Animate counter value
// ------------------------------------------------------------------
function animateCounter(el, targetText) {
  // Simple animation: fade in the value
  el.style.opacity = '0';
  el.style.transform = 'translateY(8px)';
  setTimeout(function() {
    el.textContent = targetText;
    el.style.transition = 'opacity 0.5s, transform 0.5s';
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
  }, 100);
}

// ------------------------------------------------------------------
// Render ranking section
// ------------------------------------------------------------------
function renderRanking() {
  var container = document.getElementById('ranking-section');
  if (!container) return;

  var data = DN.STATE.data;
  if (!data) return;

  // Compute composite score for each department
  var deptScores = DN.DEPARTMENTS.map(function(dept) {
    var deptData = data[dept.key] || {};
    var totalChange = 0;
    var indicatorCount = 0;

    DN.INDICATORS.forEach(function(ind) {
      var d = deptData[ind.key];
      if (d && d.s1 > 0) {
        totalChange += ((d.s2 - d.s1) / d.s1) * 100;
        indicatorCount++;
      }
    });

    var avgScore = indicatorCount > 0 ? totalChange / indicatorCount : 0;
    return {
      key: dept.key,
      name: dept.name,
      short: dept.short,
      score: avgScore,
      totalOps: Object.keys(deptData).reduce(function(sum, k) { return sum + (deptData[k].s2 || 0); }, 0)
    };
  });

  // Sort by score descending
  deptScores.sort(function(a, b) { return b.score - a.score; });

  var maxScore = Math.max.apply(null, deptScores.map(function(d) { return Math.abs(d.score); }));
  if (maxScore === 0) maxScore = 1;

  var html = '';
  deptScores.forEach(function(dept, idx) {
    var pos = idx + 1;
    var posClass = pos === 1 ? 'rank-gold' : (pos === 2 ? 'rank-silver' : (pos === 3 ? 'rank-bronze' : 'rank-default'));
    var trend = getTrend(dept.score);
    var trendIcon = trend === 'up' ? 'fa-arrow-up' : (trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
    var trendClass = trend === 'up' ? 'trend-up' : (trend === 'down' ? 'trend-down' : 'trend-neutral');
    var barWidth = Math.min(100, (Math.abs(dept.score) / maxScore) * 100);

    html += '<div class="ranking-item" onclick="changeDepartment(\'' + dept.key + '\')" style="cursor:pointer">' +
      '<div class="ranking-pos ' + posClass + '">' + pos + '</div>' +
      '<div class="ranking-info">' +
        '<div class="ranking-name">' + dept.name + '</div>' +
        '<div class="ranking-short">' + dept.short + '</div>' +
      '</div>' +
      '<div class="ranking-score ' + trendClass + '">' +
        '<i class="fa-solid ' + trendIcon + '"></i> ' + fmtPct(dept.score) +
      '</div>' +
      '<div class="ranking-bar-track">' +
        '<div class="ranking-bar-fill ranking-bar-' + trend + '" style="width:' + barWidth + '%"></div>' +
      '</div>' +
    '</div>';
  });

  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Render executive report table
// ------------------------------------------------------------------
function renderExecutiveReport() {
  var container = document.getElementById('executive-report');
  if (!container) return;

  var agg = getAggregatedData();

  // Group indicators by category
  var categories = {};
  DN.INDICATORS.forEach(function(ind) {
    var cat = ind.category || 'OTROS';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(ind);
  });

  var html = '<table class="exec-report-table">' +
    '<thead><tr>' +
      '<th class="sticky-col">Indicador</th>' +
      '<th>SEMANA 1</th>' +
      '<th>SEMANA 2</th>' +
      '<th>Diferencia</th>' +
      '<th>% Cambio</th>' +
      '<th>Tendencia</th>' +
    '</tr></thead><tbody>';

  Object.keys(categories).forEach(function(cat) {
    html += '<tr class="category-row"><td colspan="6" class="category-cell">' + cat + '</td></tr>';
    categories[cat].forEach(function(ind) {
      var d = agg[ind.key] || { s1: 0, s2: 0 };
      var diff = d.s2 - d.s1;
      var change = computeChange(d.s1, d.s2);
      var trend = getTrend(change);
      var trendIcon = trend === 'up' ? 'fa-arrow-up' : (trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
      var trendClass = trend === 'up' ? 'trend-up' : (trend === 'down' ? 'trend-down' : 'trend-neutral');

      html += '<tr onclick="this.classList.toggle(\'row-highlight\')" ' +
        'ondblclick="openIndicatorPresentation(\'' + ind.key + '\')" style="cursor:pointer" title="DOBLE CLIC PARA VER PRESENTACION DE COMPARACION POR DEPARTAMENTO">' +
        '<td class="sticky-col"><i class="fa-solid ' + (ind.icon || 'fa-circle') + '" style="color:' + (ind.color || '#d4a017') + ';margin-right:8px"></i>' + ind.name + '</td>' +
        '<td>' + fmtNum(d.s1) + '</td>' +
        '<td>' + fmtNum(d.s2) + '</td>' +
        '<td style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + fmtNum(diff) + '</td>' +
        '<td class="' + trendClass + '">' + fmtPct(change) + '</td>' +
        '<td class="' + trendClass + '"><i class="fa-solid ' + trendIcon + '"></i></td>' +
      '</tr>';
    });
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Render heatmap
// ------------------------------------------------------------------
function renderHeatmap() {
  var container = document.getElementById('heatmap-section');
  if (!container) return;

  var data = DN.STATE.data;
  if (!data) return;

  var html = '<table class="heatmap-table">' +
    '<thead><tr><th class="heatmap-label-col">Indicador</th>';

  DN.DEPARTMENTS.forEach(function(dept) {
    html += '<th class="heatmap-dept-col">' + dept.short + '</th>';
  });
  html += '</tr></thead><tbody>';

  DN.INDICATORS.forEach(function(ind) {
    html += '<tr><td class="heatmap-label-cell" title="' + ind.name + '">' + ind.name + '</td>';
    DN.DEPARTMENTS.forEach(function(dept) {
      var deptData = data[dept.key] || {};
      var d = deptData[ind.key] || { s1: 0, s2: 0 };
      var change = computeChange(d.s1, d.s2);
      var bgColor = getHeatmapColor(change);
      var textColor = Math.abs(change) > 30 ? '#fff' : '#e0e0e0';

      html += '<td class="heatmap-cell" style="background:' + bgColor + ';color:' + textColor + '" ' +
        'title="' + dept.name + ': S1=' + d.s1 + ' S2=' + d.s2 + ' (' + fmtPct(change) + ')">' +
        fmtPct(change) +
      '</td>';
    });
    html += '</tr>';
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Heatmap color scale: red (negative) → yellow (neutral) → green (positive)
// ------------------------------------------------------------------
function getHeatmapColor(change) {
  var clamped = Math.max(-100, Math.min(100, change));
  var ratio = (clamped + 100) / 200; // 0 to 1

  var r, g, b;
  if (ratio < 0.5) {
    // Red to Yellow
    var t = ratio * 2;
    r = Math.round(253 + (253 - 253) * t);
    g = Math.round(98 + (216 - 98) * t);
    b = Math.round(94 + (0 - 94) * t);
  } else {
    // Yellow to Green
    var t = (ratio - 0.5) * 2;
    r = Math.round(253 + (97 - 253) * t);
    g = Math.round(216 + (216 - 216) * t);
    b = Math.round(0 + (0 - 0) * t);
  }

  return 'rgba(' + r + ',' + g + ',' + b + ',0.7)';
}

// ------------------------------------------------------------------
// Render weekly snapshot
// ------------------------------------------------------------------
function renderSnapshot() {
  var container = document.getElementById('snapshot-grid');
  if (!container) return;

  var data = DN.STATE.data;
  if (!data) return;

  var html = '';
  DN.DEPARTMENTS.forEach(function(dept) {
    var deptData = data[dept.key] || {};

    html += '<div class="snapshot-card glass-card">' +
      '<div class="snapshot-card-header">' +
        '<div class="snapshot-dept-name"><i class="fa-solid fa-building-shield" style="color:#d4a017;margin-right:6px"></i>' + dept.name + '</div>' +
      '</div>' +
      '<div class="snapshot-card-body">';

    DN.INDICATORS.forEach(function(ind) {
      var d = deptData[ind.key] || { s1: 0, s2: 0 };
      var change = computeChange(d.s1, d.s2);
      var trend = getTrend(change);
      var trendIcon = trend === 'up' ? 'fa-arrow-up' : (trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
      var trendClass = trend === 'up' ? 'trend-up' : (trend === 'down' ? 'trend-down' : 'trend-neutral');

      html += '<div class="snapshot-indicator-row">' +
        '<span class="snapshot-ind-name" title="' + ind.name + '">' + ind.name + '</span>' +
        '<span class="snapshot-ind-s1">' + fmtNum(d.s1) + '</span>' +
        '<span class="snapshot-ind-arrow">&rarr;</span>' +
        '<span class="snapshot-ind-s2">' + fmtNum(d.s2) + '</span>' +
        '<span class="snapshot-ind-change ' + trendClass + '"><i class="fa-solid ' + trendIcon + '"></i></span>' +
      '</div>';
    });

    html += '</div></div>';
  });

  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Render category filter chips
// ------------------------------------------------------------------
function renderCategoryChips() {
  var container = document.getElementById('category-chips');
  if (!container) return;

  // Extract unique categories
  var cats = ['ALL'];
  var catSet = {};
  DN.INDICATORS.forEach(function(ind) {
    var cat = ind.category || 'OTROS';
    if (!catSet[cat]) {
      catSet[cat] = true;
      cats.push(cat);
    }
  });

  // Category color map
  var catColors = {
    'OPERACIONES': '#d4a017',
    'LEGAL': '#118dff',
    'DECOMISOS': '#61d800',
    'VEHICULOS': '#00b7c3',
    'EVENTOS': '#fd625e',
    'CONSULTAS': '#a669c2',
    'INVESTIGACIONES': '#00b7c3',
    'SEGURIDAD': '#fd625e',
    'ADMINISTRATIVO': '#118dff',
    'OTROS': '#888'
  };

  var currentFilter = DN.STATE.categoryFilter || 'ALL';

  var html = '';
  cats.forEach(function(cat) {
    var isActive = cat === currentFilter;
    var dotColor = cat === 'ALL' ? '#d4a017' : (catColors[cat] || '#888');
    var label = cat === 'ALL' ? 'TODOS' : cat;

    html += '<button class="category-chip' + (isActive ? ' active' : '') + '" ' +
      'onclick="filterByCategory(\'' + cat + '\')" ' +
      'role="button" aria-pressed="' + isActive + '">' +
      '<span class="category-dot" style="background:' + dotColor + '"></span>' +
      '<span>' + label + '</span>' +
    '</button>';
  });

  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Filter by category
// ------------------------------------------------------------------
function filterByCategory(category) {
  DN.STATE.categoryFilter = category;

  // Update chip active states
  var chips = document.querySelectorAll('.category-chip');
  chips.forEach(function(chip) {
    var chipCat = chip.getAttribute('onclick').match(/'([^']+)'/);
    if (chipCat && chipCat[1] === category) {
      chip.classList.add('active');
      chip.setAttribute('aria-pressed', 'true');
    } else {
      chip.classList.remove('active');
      chip.setAttribute('aria-pressed', 'false');
    }
  });

  // Update category nav tab active states
  var navTabs = document.querySelectorAll('.category-nav-tab');
  navTabs.forEach(function(tab) {
    var tabCat = tab.getAttribute('data-category');
    if (tabCat === category) {
      tab.classList.add('active');
    } else {
      tab.classList.remove('active');
    }
  });

  // Show/hide priority cards based on category
  var cards = document.querySelectorAll('.priority-card');
  cards.forEach(function(card) {
    if (category === 'ALL') {
      card.style.display = '';
    } else {
      var cardCat = card.getAttribute('data-category') || '';
      card.style.display = (cardCat === category) ? '' : 'none';
    }
  });
}

// ------------------------------------------------------------------
// Render department sidebar
// ------------------------------------------------------------------
function renderDeptSidebar() {
  var container = document.getElementById('dept-sidebar-list');
  if (!container) return;

  var currentDept = DN.STATE.currentDept || 'ALL';

  var html = '<button class="dept-sidebar-btn" data-dept="ALL" ' +
    'onclick="changeDepartment(\'ALL\')" ' +
    'ondblclick="openMonitoringCenter(\'ALL\')" ' +
    'title="Todos los departamentos (doble clic = Monitoreo)" aria-label="Todos">' +
    '<i class="fa-solid fa-globe"></i><span class="dept-sidebar-label">ALL</span>' +
  '</button>';

  DN.DEPARTMENTS.forEach(function(dept, idx) {
    var isActive = currentDept === dept.key;
    html += '<button class="dept-sidebar-btn' + (isActive ? ' active' : '') + '" data-dept="' + dept.key + '" ' +
      'onclick="changeDepartment(\'' + dept.key + '\')" ' +
      'ondblclick="openDeptDashboard(\'' + dept.key + '\')" ' +
      'title="' + dept.name + ' (doble clic = Dashboard)" aria-label="' + dept.name + '">' +
      '<span class="dept-sidebar-num">' + (idx + 1) + '</span>' +
      '<span class="dept-sidebar-label">' + dept.short + '</span>' +
    '</button>';
  });

  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Change department
// ------------------------------------------------------------------
function changeDepartment(deptKey) {
  DN.STATE.currentDept = deptKey;

  // Highlight active sidebar button
  var buttons = document.querySelectorAll('.dept-sidebar-btn');
  buttons.forEach(function(btn) {
    var onclickAttr = btn.getAttribute('onclick') || '';
    if (onclickAttr.indexOf('\'' + deptKey + '\'') !== -1) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Re-render all dashboard sections
  renderDashboard();

  // Re-initialize charts for new data
  if (typeof initCharts === 'function') {
    initCharts();
  }
  if (typeof updateCharts === 'function') {
    updateCharts();
  }

  // Show toast notification
  var deptName = deptKey === 'ALL' ? 'Todos los Departamentos' :
    (DN.DEPARTMENTS.find(function(d) { return d.key === deptKey; }) || {}).name || deptKey;

  showToast('Departamento: ' + deptName, 'info');

  // Save state
  saveStateToURL();
}

// ------------------------------------------------------------------
// Show incidence detail — placeholder (implemented in incidence.js)
// ------------------------------------------------------------------
function showIncidenceDetail(indicatorKey) {
  if (typeof openIncidenceModal === 'function') {
    openIncidenceModal(indicatorKey);
  } else {
    console.log('[dashboard] Incidence detail for:', indicatorKey);
  }
}

// ------------------------------------------------------------------
// Open fullscreen card — placeholder (implemented in fullscreen.js)
// ------------------------------------------------------------------
function openFullscreenCard(indicatorKey) {
  if (typeof openFullscreen === 'function') {
    openFullscreen(indicatorKey);
  } else {
    console.log('[dashboard] Fullscreen for:', indicatorKey);
  }
}

// ------------------------------------------------------------------
// Search indicators
// ------------------------------------------------------------------
function searchIndicators() {
  var input = document.getElementById('search-input');
  if (!input) return;

  var query = input.value.toLowerCase().trim();

  var cards = document.querySelectorAll('.priority-card');
  cards.forEach(function(card) {
    var label = card.querySelector('.priority-card-label');
    if (!label) return;
    var text = label.textContent.toLowerCase();
    card.style.display = (query === '' || text.indexOf(query) !== -1) ? '' : 'none';
  });

  // Also filter table rows
  var rows = document.querySelectorAll('.exec-report-table tbody tr:not(.category-row)');
  rows.forEach(function(row) {
    var cell = row.querySelector('.sticky-col');
    if (!cell) return;
    var text = cell.textContent.toLowerCase();
    row.style.display = (query === '' || text.indexOf(query) !== -1) ? '' : 'none';
  });
}

// ------------------------------------------------------------------
// Toggle section visibility
// ------------------------------------------------------------------
function toggleSection(sectionId, headerEl) {
  var section = document.getElementById(sectionId);
  if (!section) return;

  var isHidden = section.style.display === 'none';
  section.style.display = isHidden ? '' : 'none';

  if (headerEl) {
    var chevron = headerEl.querySelector('.chevron');
    if (chevron) {
      chevron.style.transform = isHidden ? '' : 'rotate(-90deg)';
    }
  }
}

// ------------------------------------------------------------------
// Toast notification — simple implementation
// ------------------------------------------------------------------
function showToast(message, type) {
  type = type || 'info';
  var existing = document.getElementById('toast-container');
  if (!existing) {
    existing = document.createElement('div');
    existing.id = 'toast-container';
    existing.style.cssText = 'position:fixed;top:80px;right:20px;z-index:10000;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
    document.body.appendChild(existing);
  }

  var colors = {
    info: '#118dff',
    success: '#61d800',
    warning: '#d4a017',
    error: '#fd625e'
  };
  var color = colors[type] || colors.info;

  var toast = document.createElement('div');
  toast.style.cssText = 'background:rgba(15,20,30,0.95);color:#e0e0e0;padding:10px 18px;border-radius:8px;' +
    'border-left:3px solid ' + color + ';font-size:0.85rem;pointer-events:auto;' +
    'opacity:0;transform:translateX(30px);transition:all 0.3s ease;max-width:320px;backdrop-filter:blur(10px);';
  toast.textContent = message;

  existing.appendChild(toast);

  // Trigger animation
  requestAnimationFrame(function() {
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(0)';
  });

  // Auto remove
  setTimeout(function() {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(30px)';
    setTimeout(function() {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }, 3000);
}

// ------------------------------------------------------------------
// Executive Table Filter State
// ------------------------------------------------------------------
var _execTableState = {
  categoryFilter: 'ALL',
  deptFilter: 'ALL',
  sortDir: null
};

// ------------------------------------------------------------------
// Filter executive table by category
// ------------------------------------------------------------------
function filterExecTable(category, btnEl) {
  _execTableState.categoryFilter = category;

  // Update active button
  var btns = document.querySelectorAll('.exec-filter-btn');
  for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
  if (btnEl) btnEl.classList.add('active');

  applyExecTableFilters();
}

// ------------------------------------------------------------------
// Filter executive table by department
// ------------------------------------------------------------------
function filterExecTableDept(deptKey) {
  _execTableState.deptFilter = deptKey;
  applyExecTableFilters();
}

// ------------------------------------------------------------------
// Sort executive table
// ------------------------------------------------------------------
function sortExecTable(dir) {
  _execTableState.sortDir = dir;
  applyExecTableFilters();
}

// ------------------------------------------------------------------
// Apply all filters and re-render executive table
// ------------------------------------------------------------------
function applyExecTableFilters() {
  var container = document.getElementById('executive-report');
  if (!container || !DN || !DN.STATE || !DN.STATE.data) return;

  // Get data based on department filter
  var data = DN.STATE.data;
  var deptKey = _execTableState.deptFilter || 'ALL';

  var agg;
  if (deptKey === 'ALL') {
    agg = {};
    DN.INDICATORS.forEach(function(ind) {
      var s1Total = 0, s2Total = 0;
      DN.DEPARTMENTS.forEach(function(d) {
        var deptData = data[d.key];
        if (deptData && deptData[ind.key]) {
          s1Total += (deptData[ind.key].s1 || 0);
          s2Total += (deptData[ind.key].s2 || 0);
        }
      });
      agg[ind.key] = { s1: s1Total, s2: s2Total };
    });
  } else {
    var deptData = data[deptKey] || {};
    agg = {};
    DN.INDICATORS.forEach(function(ind) {
      agg[ind.key] = deptData[ind.key] || { s1: 0, s2: 0 };
    });
  }

  // Filter indicators by category
  var filteredIndicators = [];
  DN.INDICATORS.forEach(function(ind) {
    if (_execTableState.categoryFilter === 'ALL' || ind.category === _execTableState.categoryFilter) {
      var d = agg[ind.key] || { s1: 0, s2: 0 };
      var change = computeChange(d.s1, d.s2);
      ind._execPct = change;
      filteredIndicators.push(ind);
    }
  });

  // Sort if needed
  if (_execTableState.sortDir) {
    filteredIndicators.sort(function(a, b) {
      return _execTableState.sortDir === 'asc'
        ? a._execPct - b._execPct
        : b._execPct - a._execPct;
    });
  }

  // Group by category for display
  var categories = {};
  filteredIndicators.forEach(function(ind) {
    var cat = ind.category || 'OTROS';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(ind);
  });

  var html = '<table class="exec-report-table">' +
    '<thead><tr>' +
      '<th class="sticky-col">INDICADOR</th>' +
      '<th>SEMANA 1</th>' +
      '<th>SEMANA 2</th>' +
      '<th>DIFERENCIA</th>' +
      '<th>% CAMBIO</th>' +
      '<th>TENDENCIA</th>' +
    '</tr></thead><tbody>';

  Object.keys(categories).forEach(function(cat) {
    html += '<tr class="category-row"><td colspan="6" class="category-cell">' + cat + '</td></tr>';
    categories[cat].forEach(function(ind) {
      var d = agg[ind.key] || { s1: 0, s2: 0 };
      var diff = d.s2 - d.s1;
      var change = computeChange(d.s1, d.s2);
      var trend = getTrend(change);
      var trendIcon = trend === 'up' ? 'fa-arrow-up' : (trend === 'down' ? 'fa-arrow-down' : 'fa-minus');
      var trendClass = trend === 'up' ? 'trend-up' : (trend === 'down' ? 'trend-down' : 'trend-neutral');

      html += '<tr onclick="this.classList.toggle(\'row-highlight\')" ' +
        'ondblclick="openIndicatorPresentation(\'' + ind.key + '\')" style="cursor:pointer" title="DOBLE CLIC PARA VER PRESENTACION DE COMPARACION POR DEPARTAMENTO">' +
        '<td class="sticky-col"><i class="fa-solid ' + (ind.icon || 'fa-circle') + '" style="color:' + (ind.color || '#d4a017') + ';margin-right:8px"></i>' + ind.name + '</td>' +
        '<td>' + fmtNum(d.s1) + '</td>' +
        '<td>' + fmtNum(d.s2) + '</td>' +
        '<td style="color:' + (diff >= 0 ? '#61d800' : '#fd625e') + '">' + (diff >= 0 ? '+' : '') + fmtNum(diff) + '</td>' +
        '<td class="' + trendClass + '">' + fmtPct(change) + '</td>' +
        '<td class="' + trendClass + '"><i class="fa-solid ' + trendIcon + '"></i></td>' +
      '</tr>';
    });
  });

  html += '</tbody></table>';
  if (filteredIndicators.length === 0) {
    html = '<p style="color:#b0b0b0;padding:16px;text-align:center"><i class="fa-solid fa-filter-circle-xmark"></i> SIN INDICADORES PARA ESTE FILTRO</p>';
  }
  container.innerHTML = html;
}

// ------------------------------------------------------------------
// Populate executive table department dropdown
// ------------------------------------------------------------------
function populateExecDeptSelect() {
  var select = document.getElementById('exec-dept-select');
  if (!select) return;
  if (!DN || !DN.DEPARTMENTS || DN.DEPARTMENTS.length === 0) {
    // Retry after a short delay if departments not loaded yet
    setTimeout(populateExecDeptSelect, 500);
    return;
  }

  // Check if already populated
  if (select.options.length > 1) return;

  DN.DEPARTMENTS.forEach(function(dept) {
    var opt = document.createElement('option');
    opt.value = dept.key;
    opt.textContent = dept.name || dept.short;
    select.appendChild(opt);
  });
}
