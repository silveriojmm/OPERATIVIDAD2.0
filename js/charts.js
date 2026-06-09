'use strict';

/* =================================================================
   DN Z45 OPERATIVIDAD DASHBOARD — charts.js
   Chart.js chart rendering: 7 chart types (comparison bar,
   performance line, distribution doughnut, trend area, radar,
   polar area, scatter), chart switching, update helpers
   ================================================================= */

// Department color palette
var DEPT_COLORS = [
  '#d4a017', '#118dff', '#61d800', '#fd625e', '#a669c2',
  '#00b7c3', '#ff8c42', '#e84393', '#6c5ce7'
];

// Category colors
var CAT_COLORS = {
  'OPERACIONES': '#d4a017',
  'LEGAL': '#118dff',
  'DECOMISOS': '#61d800',
  'VEHICULOS': '#00b7c3',
  'EVENTOS': '#fd625e',
  'CONSULTAS': '#a669c2',
  'INVESTIGACIONES': '#00b7c3',
  'SEGURIDAD': '#fd625e',
  'ADMINISTRATIVO': '#118dff',
  'OTROS': '#888888'
};

// ------------------------------------------------------------------
// Initialize all charts
// ------------------------------------------------------------------
function initCharts() {
  if (typeof Chart === 'undefined') {
    console.warn('[charts] Chart.js not loaded');
    return;
  }

  // Initialize chart storage
  DN.STATE.charts = DN.STATE.charts || {};

  // Destroy existing charts before creating new ones
  destroyAllCharts();

  try {
    createComparisonChart();
    createPerformanceChart();
    createDistributionChart();
    createTrendChart();
    createRadarChart();
    createPolarChart();
    createScatterChart();
  } catch (err) {
    console.error('[charts] initCharts error:', err);
  }
}

// ------------------------------------------------------------------
// Destroy all chart instances
// ------------------------------------------------------------------
function destroyAllCharts() {
  if (!DN.STATE.charts) return;
  Object.keys(DN.STATE.charts).forEach(function(key) {
    destroyChart(key);
  });
}

// ------------------------------------------------------------------
// Switch active chart
// ------------------------------------------------------------------
function switchChart(chartType) {
  DN.STATE.currentChart = chartType;

  // Update tab active states
  var tabs = document.querySelectorAll('.chart-tab');
  tabs.forEach(function(tab) {
    var tabChart = tab.getAttribute('data-chart');
    if (tabChart === chartType) {
      tab.classList.add('active');
    } else {
      tab.classList.remove('active');
    }
  });

  // Show/hide chart views
  var views = document.querySelectorAll('.chart-view');
  views.forEach(function(view) {
    var viewId = view.id;
    var viewChart = viewId.replace('chart-view-', '');
    if (viewChart === chartType) {
      view.classList.add('active');
      view.style.display = '';
    } else {
      view.classList.remove('active');
      view.style.display = 'none';
    }
  });

  // Resize the active chart if needed
  var chartKey = chartType;
  if (DN.STATE.charts && DN.STATE.charts[chartKey]) {
    try {
      DN.STATE.charts[chartKey].resize();
    } catch (e) { /* ignore */ }
  }

  saveStateToURL();
}

// ------------------------------------------------------------------
// Chart 1: Comparison Bar Chart (S1 vs S2)
// ALL depts → bars per department (total across indicators)
// Specific dept → bars per indicator (S1 vs S2 for that dept)
// ------------------------------------------------------------------
function createComparisonChart() {
  var canvas = document.getElementById('chart-bar');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();
  var labels, s1Values, s2Values, chartTitle;

  if (chartInfo.isFiltered) {
    // Specific department: show S1 vs S2 per indicator
    var deptKey = chartInfo.deptKey;
    labels = DN.INDICATORS.map(function(ind) {
      return ind.name.length > 14 ? ind.name.substring(0, 14) + '...' : ind.name;
    });
    s1Values = DN.INDICATORS.map(function(ind) {
      return getIndicatorData(ind.key, deptKey).s1;
    });
    s2Values = DN.INDICATORS.map(function(ind) {
      return getIndicatorData(ind.key, deptKey).s2;
    });
    chartTitle = 'Comparacion S1 vs S2 — ' + deptKey;
  } else {
    // ALL departments: show S1 vs S2 totals per department
    labels = DN.DEPARTMENTS.map(function(d) { return d.short; });
    s1Values = [];
    s2Values = [];

    DN.DEPARTMENTS.forEach(function(dept) {
      var deptData = data[dept.key] || {};
      var s1Sum = 0, s2Sum = 0;
      DN.INDICATORS.forEach(function(ind) {
        var d = deptData[ind.key];
        if (d) {
          s1Sum += d.s1 || 0;
          s2Sum += d.s2 || 0;
        }
      });
      s1Values.push(s1Sum);
      s2Values.push(s2Sum);
    });
    chartTitle = 'Comparacion SEMANA 1 vs SEMANA 2';
  }

  // Create gradients
  var s1Gradient = createGradient(ctx, '#118dff', 'rgba(17,141,255,0.2)');
  var s2Gradient = createGradient(ctx, '#d4a017', 'rgba(212,160,23,0.2)');

  DN.STATE.charts.comparison = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'SEMANA 1',
          data: s1Values,
          backgroundColor: s1Gradient || 'rgba(17,141,255,0.7)',
          borderColor: '#118dff',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.45,
          categoryPercentage: 0.8
        },
        {
          label: 'SEMANA 2',
          data: s2Values,
          backgroundColor: s2Gradient || 'rgba(212,160,23,0.7)',
          borderColor: '#d4a017',
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.45,
          categoryPercentage: 0.8
        }
      ]
    },
    options: Object.assign({}, getChartOptions('bar'), {
      plugins: Object.assign({}, getChartOptions('bar').plugins, {
        title: {
          display: true,
          text: chartTitle,
          color: '#b0b0b0',
          font: { size: 13, weight: 'bold' },
          padding: { bottom: 8 }
        }
      })
    })
  });
}

// ------------------------------------------------------------------
// Chart 2: Performance Line Chart
// ALL depts → one line per department (S2 values)
// Specific dept → S1 vs S2 lines for that department
// ------------------------------------------------------------------
function createPerformanceChart() {
  var canvas = document.getElementById('chart-line');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();

  // X-axis: abbreviated indicator names
  var labels = DN.INDICATORS.map(function(ind) {
    return ind.name.length > 12 ? ind.name.substring(0, 12) + '...' : ind.name;
  });

  var datasets;

  if (chartInfo.isFiltered) {
    // Specific department: show S1 and S2 lines
    var deptKey = chartInfo.deptKey;
    var s1Values = DN.INDICATORS.map(function(ind) {
      return getIndicatorData(ind.key, deptKey).s1;
    });
    var s2Values = DN.INDICATORS.map(function(ind) {
      return getIndicatorData(ind.key, deptKey).s2;
    });
    datasets = [
      {
        label: deptKey + ' — SEMANA 1',
        data: s1Values,
        borderColor: '#118dff',
        backgroundColor: 'rgba(17,141,255,0.08)',
        tension: 0.4,
        fill: false,
        pointRadius: 3,
        pointHoverRadius: 6,
        borderWidth: 2,
        borderDash: [5, 5]
      },
      {
        label: deptKey + ' — SEMANA 2',
        data: s2Values,
        borderColor: '#d4a017',
        backgroundColor: 'rgba(212,160,23,0.08)',
        tension: 0.4,
        fill: true,
        pointRadius: 3,
        pointHoverRadius: 6,
        borderWidth: 2
      }
    ];
  } else {
    // ALL departments: one line per department
    datasets = DN.DEPARTMENTS.map(function(dept, idx) {
      var deptData = data[dept.key] || {};
      var values = DN.INDICATORS.map(function(ind) {
        var d = deptData[ind.key];
        return d ? d.s2 : 0;
      });

      var color = DEPT_COLORS[idx % DEPT_COLORS.length];
      return {
        label: dept.short,
        data: values,
        borderColor: color,
        backgroundColor: color + '15',
        tension: 0.4,
        fill: false,
        pointRadius: 3,
        pointHoverRadius: 6,
        borderWidth: 2
      };
    });
  }

  DN.STATE.charts.performance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: getChartOptions('line')
  });
}

// ------------------------------------------------------------------
// Chart 3: Distribution Doughnut Chart
// Groups indicators by category and sums S2
// Respects current department filter
// ------------------------------------------------------------------
function createDistributionChart() {
  var canvas = document.getElementById('chart-donut');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();

  // Group indicators by category and sum S2
  var catTotals = {};
  DN.INDICATORS.forEach(function(ind) {
    var cat = ind.category || 'OTROS';
    if (!catTotals[cat]) catTotals[cat] = 0;

    var depts = chartInfo.isFiltered ? [{ key: chartInfo.deptKey }] : DN.DEPARTMENTS;
    depts.forEach(function(dept) {
      var d = getIndicatorData(ind.key, dept.key);
      catTotals[cat] += d.s2 || 0;
    });
  });

  var catLabels = Object.keys(catTotals);
  var catValues = catLabels.map(function(c) { return catTotals[c]; });
  var catColors = catLabels.map(function(c) { return CAT_COLORS[c] || '#888'; });

  var centerLabel = chartInfo.isFiltered ? chartInfo.deptKey : 'Todos';

  DN.STATE.charts.distribution = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: catLabels,
      datasets: [{
        data: catValues,
        backgroundColor: catColors.map(function(c) { return c + 'cc'; }),
        borderColor: catColors,
        borderWidth: 2,
        hoverOffset: 12
      }]
    },
    options: Object.assign({}, getChartOptions('doughnut'), {
      cutout: '60%',
      plugins: Object.assign({}, getChartOptions('doughnut').plugins, {
        legend: {
          position: 'right',
          labels: {
            color: '#b0b0b0',
            padding: 16,
            usePointStyle: true,
            pointStyle: 'circle',
            font: { size: 12 }
          }
        },
        title: {
          display: true,
          text: 'Distribucion — ' + centerLabel,
          color: '#b0b0b0',
          font: { size: 13, weight: 'bold' },
          padding: { bottom: 4 }
        }
      })
    })
  });
}

// ------------------------------------------------------------------
// Chart 4: Trend Area Chart (simulated 8-week trend)
// ALL depts → one area per department
// Specific dept → single area for that dept
// ------------------------------------------------------------------
function createTrendChart() {
  var canvas = document.getElementById('chart-area');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();

  var weekLabels = [];
  var now = new Date();
  for (var i = 7; i >= 0; i--) {
    var d = new Date(now);
    d.setDate(d.getDate() - i * 7);
    weekLabels.push('S' + (8 - i));
  }

  var depts = chartInfo.isFiltered ? [{ key: chartInfo.deptKey, short: chartInfo.deptKey }] : DN.DEPARTMENTS;

  var datasets = depts.map(function(dept, idx) {
    var s1Total = 0, s2Total = 0;
    DN.INDICATORS.forEach(function(ind) {
      var d = getIndicatorData(ind.key, dept.key);
      s1Total += d.s1;
      s2Total += d.s2;
    });

    // Simulate 8 weeks of data between S1 and S2 with variation
    var values = [];
    var base = s1Total;
    var target = s2Total;
    for (var w = 0; w < 8; w++) {
      var progress = w / 7;
      var val = base + (target - base) * progress;
      val += (Math.random() - 0.5) * base * 0.08; // small random variation
      values.push(Math.round(Math.max(0, val)));
    }

    var color = chartInfo.isFiltered ? '#d4a017' : DEPT_COLORS[idx % DEPT_COLORS.length];
    var gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, color + '40');
    gradient.addColorStop(1, color + '05');

    return {
      label: dept.short || dept.key,
      data: values,
      borderColor: color,
      backgroundColor: gradient,
      fill: true,
      tension: 0.4,
      pointRadius: 2,
      pointHoverRadius: 5,
      borderWidth: 2
    };
  });

  DN.STATE.charts.trend = new Chart(ctx, {
    type: 'line',
    data: {
      labels: weekLabels,
      datasets: datasets
    },
    options: getChartOptions('area')
  });
}

// ------------------------------------------------------------------
// Chart 5: Radar Chart
// ALL depts → one dataset per department
// Specific dept → S1 vs S2 radar for that dept
// ------------------------------------------------------------------
function createRadarChart() {
  var canvas = document.getElementById('chart-radar');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();

  // Use key indicators as axes
  var radarIndicators = DN.INDICATORS.slice(0, 8);
  var labels = radarIndicators.map(function(ind) {
    return ind.name.length > 15 ? ind.name.substring(0, 15) + '...' : ind.name;
  });

  var datasets;

  if (chartInfo.isFiltered) {
    // Specific department: show S1 and S2 radar
    var deptKey = chartInfo.deptKey;
    datasets = [
      {
        label: deptKey + ' — S1',
        data: radarIndicators.map(function(ind) { return getIndicatorData(ind.key, deptKey).s1; }),
        borderColor: '#118dff',
        backgroundColor: 'rgba(17,141,255,0.12)',
        pointBackgroundColor: '#118dff',
        pointBorderColor: '#fff',
        pointRadius: 3,
        borderWidth: 2,
        borderDash: [5, 5]
      },
      {
        label: deptKey + ' — S2',
        data: radarIndicators.map(function(ind) { return getIndicatorData(ind.key, deptKey).s2; }),
        borderColor: '#d4a017',
        backgroundColor: 'rgba(212,160,23,0.12)',
        pointBackgroundColor: '#d4a017',
        pointBorderColor: '#fff',
        pointRadius: 3,
        borderWidth: 2
      }
    ];
  } else {
    // ALL departments: one dataset per department
    datasets = DN.DEPARTMENTS.map(function(dept, idx) {
      var deptData = data[dept.key] || {};
      var values = radarIndicators.map(function(ind) {
        var d = deptData[ind.key];
        return d ? d.s2 : 0;
      });

      var color = DEPT_COLORS[idx % DEPT_COLORS.length];
      return {
        label: dept.short,
        data: values,
        borderColor: color,
        backgroundColor: color + '20',
        pointBackgroundColor: color,
        pointBorderColor: '#fff',
        pointRadius: 3,
        borderWidth: 2
      };
    });
  }

  // Find max value for scale
  var maxVal = 0;
  datasets.forEach(function(ds) {
    ds.data.forEach(function(v) { if (v > maxVal) maxVal = v; });
  });
  maxVal = Math.ceil(maxVal * 1.1) || 100;

  DN.STATE.charts.radar = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: labels,
      datasets: datasets
    },
    options: Object.assign({}, getChartOptions('radar'), {
      scales: {
        r: {
          beginAtZero: true,
          max: maxVal,
          ticks: { color: '#888', backdropColor: 'transparent', font: { size: 10 } },
          grid: { color: 'rgba(255,255,255,0.06)' },
          angleLines: { color: 'rgba(255,255,255,0.06)' },
          pointLabels: { color: '#b0b0b0', font: { size: 10 } }
        }
      }
    })
  });
}

// ------------------------------------------------------------------
// Chart 6: Polar Area Chart
// ALL depts → one sector per department (total S2)
// Specific dept → one sector per category (total S2 for that dept)
// ------------------------------------------------------------------
function createPolarChart() {
  var canvas = document.getElementById('chart-polar');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();
  var labels, values, colors;

  if (chartInfo.isFiltered) {
    // Specific department: show by category
    var deptKey = chartInfo.deptKey;
    var catTotals = {};
    DN.INDICATORS.forEach(function(ind) {
      var cat = ind.category || 'OTROS';
      if (!catTotals[cat]) catTotals[cat] = 0;
      var d = getIndicatorData(ind.key, deptKey);
      catTotals[cat] += d.s2 || 0;
    });
    labels = Object.keys(catTotals);
    values = labels.map(function(c) { return catTotals[c]; });
    colors = labels.map(function(c) { return CAT_COLORS[c] || '#888'; });
  } else {
    // ALL departments: one sector per department
    labels = DN.DEPARTMENTS.map(function(d) { return d.short; });
    values = DN.DEPARTMENTS.map(function(dept) {
      var deptData = data[dept.key] || {};
      var total = 0;
      DN.INDICATORS.forEach(function(ind) {
        var d = deptData[ind.key];
        if (d) total += d.s2 || 0;
      });
      return total;
    });
    colors = DEPT_COLORS.slice(0, DN.DEPARTMENTS.length);
  }

  DN.STATE.charts.polar = new Chart(ctx, {
    type: 'polarArea',
    data: {
      labels: labels,
      datasets: [{
        data: values,
        backgroundColor: colors.map(function(c) { return c + '80'; }),
        borderColor: colors,
        borderWidth: 2
      }]
    },
    options: Object.assign({}, getChartOptions('polarArea'), {
      scales: {
        r: {
          ticks: { color: '#888', backdropColor: 'transparent', font: { size: 10 } },
          grid: { color: 'rgba(255,255,255,0.06)' }
        }
      },
      plugins: {
        legend: {
          position: 'right',
          labels: {
            color: '#b0b0b0',
            padding: 12,
            usePointStyle: true,
            font: { size: 12 }
          }
        },
        tooltip: getPremiumTooltipConfig()
      }
    })
  });
}

// ------------------------------------------------------------------
// Chart 7: Scatter Chart
// ALL depts → points grouped by category across all depts
// Specific dept → points for that dept only
// ------------------------------------------------------------------
function createScatterChart() {
  var canvas = document.getElementById('chart-scatter');
  if (!canvas) return;

  var ctx = canvas.getContext('2d');
  var data = DN.STATE.data;
  if (!data) return;

  var chartInfo = getChartData();

  // Group points by category
  var catPoints = {};
  DN.INDICATORS.forEach(function(ind) {
    var cat = ind.category || 'OTROS';
    if (!catPoints[cat]) catPoints[cat] = [];

    var depts = chartInfo.isFiltered ? [{ key: chartInfo.deptKey, short: chartInfo.deptKey }] : DN.DEPARTMENTS;
    depts.forEach(function(dept) {
      var d = getIndicatorData(ind.key, dept.key);
      if (d.s1 > 0 || d.s2 > 0) {
        catPoints[cat].push({ x: d.s1, y: d.s2, indicator: ind.name, dept: dept.short || dept.key });
      }
    });
  });

  var datasets = Object.keys(catPoints).map(function(cat) {
    var color = CAT_COLORS[cat] || '#888';
    return {
      label: cat,
      data: catPoints[cat],
      backgroundColor: color + 'aa',
      borderColor: color,
      borderWidth: 1,
      pointRadius: 5,
      pointHoverRadius: 8
    };
  });

  // Find max for reference line
  var maxVal = 0;
  datasets.forEach(function(ds) {
    ds.data.forEach(function(p) {
      if (p.x > maxVal) maxVal = p.x;
      if (p.y > maxVal) maxVal = p.y;
    });
  });
  maxVal = Math.ceil(maxVal * 1.1) || 100;

  var scatterOptions = Object.assign({}, getChartOptions('scatter'), {
    scales: {
      x: {
        title: { display: true, text: 'SEMANA 1 (S1)', color: '#b0b0b0', font: { size: 12 } },
        ticks: { color: '#888' },
        grid: { color: 'rgba(255,255,255,0.06)' },
        min: 0,
        max: maxVal
      },
      y: {
        title: { display: true, text: 'SEMANA 2 (S2)', color: '#b0b0b0', font: { size: 12 } },
        ticks: { color: '#888' },
        grid: { color: 'rgba(255,255,255,0.06)' },
        min: 0,
        max: maxVal
      }
    },
    plugins: Object.assign({}, getChartOptions('scatter').plugins, {
      annotation: undefined
    })
  });

  var referenceLinePlugin = {
    id: 'referenceLine',
    afterDraw: function(chart) {
      var xScale = chart.scales.x;
      var yScale = chart.scales.y;
      var drawCtx = chart.ctx;
      var xMin = xScale.getPixelForValue(0);
      var yMin = yScale.getPixelForValue(0);
      var xMax = xScale.getPixelForValue(Math.min(xScale.max, yScale.max));
      var yMax = yScale.getPixelForValue(Math.min(xScale.max, yScale.max));

      drawCtx.save();
      drawCtx.setLineDash([5, 5]);
      drawCtx.strokeStyle = 'rgba(255,255,255,0.2)';
      drawCtx.lineWidth = 1;
      drawCtx.beginPath();
      drawCtx.moveTo(xMin, yMin);
      drawCtx.lineTo(xMax, yMax);
      drawCtx.stroke();

      // Quadrant labels
      drawCtx.fillStyle = 'rgba(255,255,255,0.15)';
      drawCtx.font = '10px system-ui';
      var midX = (xMin + xMax) / 2;
      var midY = (yMin + yMax) / 2;
      drawCtx.fillText('Mejora ↑', midX + 20, yScale.getPixelForValue(yScale.max * 0.85));
      drawCtx.fillText('Declive ↓', xScale.getPixelForValue(xScale.max * 0.7), midY + 20);
      drawCtx.restore();
    }
  };

  DN.STATE.charts.scatter = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: datasets
    },
    options: scatterOptions,
    plugins: [referenceLinePlugin]
  });
}

// ------------------------------------------------------------------
// Update all charts with current data
// ------------------------------------------------------------------
function updateCharts() {
  destroyAllCharts();

  try {
    createComparisonChart();
    createPerformanceChart();
    createDistributionChart();
    createTrendChart();
    createRadarChart();
    createPolarChart();
    createScatterChart();
  } catch (err) {
    console.error('[charts] updateCharts error:', err);
  }

  // Restore current chart view
  var currentChart = DN.STATE.currentChart || 'comparison';
  switchChart(currentChart);
}

// ------------------------------------------------------------------
// Common chart options generator
// ------------------------------------------------------------------
function getChartOptions(type) {
  var isDark = !document.body.classList.contains('theme-light');
  var textColor = isDark ? '#b0b0b0' : '#555';
  var gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';

  var baseOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 800,
      easing: 'easeOutQuart'
    },
    interaction: {
      mode: 'nearest',
      intersect: false
    },
    plugins: {
      legend: {
        display: type !== 'bar' && type !== 'scatter',
        position: 'top',
        labels: {
          color: textColor,
          padding: 12,
          usePointStyle: true,
          pointStyle: 'circle',
          font: { size: 11 }
        }
      },
      tooltip: getPremiumTooltipConfig()
    }
  };

  // Add scales for cartesian chart types
  if (type === 'bar' || type === 'line' || type === 'area' || type === 'scatter') {
    baseOptions.scales = {
      x: {
        ticks: { color: textColor, font: { size: 10 }, maxRotation: 45 },
        grid: { color: gridColor, drawBorder: false }
      },
      y: {
        ticks: { color: textColor, font: { size: 10 } },
        grid: { color: gridColor, drawBorder: false },
        beginAtZero: true
      }
    };
  }

  // Bar-specific
  if (type === 'bar') {
    baseOptions.plugins.legend = {
      display: true,
      position: 'top',
      labels: {
        color: textColor,
        padding: 16,
        usePointStyle: true,
        pointStyle: 'rectRounded',
        font: { size: 12 }
      }
    };
  }

  return baseOptions;
}

// ------------------------------------------------------------------
// Premium tooltip configuration
// ------------------------------------------------------------------
function getPremiumTooltipConfig() {
  return {
    backgroundColor: 'rgba(10,14,23,0.95)',
    titleColor: '#d4a017',
    bodyColor: '#e0e0e0',
    borderColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    cornerRadius: 8,
    padding: 12,
    titleFont: { size: 13, weight: 'bold' },
    bodyFont: { size: 12 },
    displayColors: true,
    boxPadding: 4,
    usePointStyle: true,
    callbacks: {
      label: function(context) {
        var label = context.dataset.label || '';
        var value = context.parsed.y !== undefined ? context.parsed.y : context.parsed;
        if (context.chart.config.type === 'scatter') {
          return label + ': S1=' + context.parsed.x + ', S2=' + context.parsed.y;
        }
        if (typeof value === 'number') {
          return label + ': ' + value.toLocaleString('es-DO');
        }
        return label + ': ' + value;
      }
    }
  };
}

// ------------------------------------------------------------------
// Helper: Create gradient fill for chart
// ------------------------------------------------------------------
function createGradient(ctx, color1, color2) {
  try {
    var gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, color1);
    gradient.addColorStop(1, color2);
    return gradient;
  } catch (e) {
    return null;
  }
}

// ------------------------------------------------------------------
// Helper: Destroy chart safely
// ------------------------------------------------------------------
function destroyChart(chartKey) {
  if (DN.STATE.charts && DN.STATE.charts[chartKey]) {
    try {
      DN.STATE.charts[chartKey].destroy();
    } catch (e) { /* ignore */ }
    DN.STATE.charts[chartKey] = null;
    delete DN.STATE.charts[chartKey];
  }
}

// ------------------------------------------------------------------
// Helper: Get data for current department or all
// Returns an object with normalized access regardless of filter
// ------------------------------------------------------------------
function getChartData() {
  var data = DN.STATE.data;
  var dept = DN.STATE.currentDept || 'ALL';

  if (dept === 'ALL') {
    return {
      data: data,
      isFiltered: false,
      departments: DN.DEPARTMENTS,
      deptKey: null
    };
  }
  return {
    data: data,
    isFiltered: true,
    departments: DN.DEPARTMENTS.filter(function(d) { return d.key === dept; }),
    deptKey: dept
  };
}

// ------------------------------------------------------------------
// Helper: Get indicator data for a specific department
// Returns { s1, s2 } for the given indicator in the given dept
// ------------------------------------------------------------------
function getIndicatorData(indKey, deptKey) {
  var data = DN.STATE.data;
  if (!data) return { s1: 0, s2: 0 };
  var deptData = data[deptKey];
  if (!deptData) return { s1: 0, s2: 0 };
  var d = deptData[indKey];
  if (!d) return { s1: 0, s2: 0 };
  return { s1: d.s1 || 0, s2: d.s2 || 0 };
}
