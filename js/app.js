'use strict';

/* ===================================================================
   app.js — Main application initialization
   DN Z45 Operatividad Dashboard

   Orchestrates the full startup sequence: loading screen, data load,
   component rendering, chart init, effects, event listeners, clock,
   URL params, and state persistence. Must be the LAST script loaded.
   =================================================================== */

// ── Global app state ────────────────────────────────────────────────
var _appState = {
  initialized: false,
  clockInterval: null,
  countdownInterval: null,
  resizeTimeout: null,
  scrollTicking: false
};

// ── Initialize header title — Clean static text ─────────────────────
function initDRWaveTitle() {
  try {
    var titleEl = document.getElementById('header-title-premium');
    if (!titleEl) return;
    titleEl.textContent = 'GESTIÓN DE OPERATIVIDAD';
  } catch (err) {
    console.warn('[app] initDRWaveTitle error:', err);
    var el = document.getElementById('header-title-premium');
    if (el) el.textContent = 'GESTIÓN DE OPERATIVIDAD';
  }
}

// ── Main initialization — called on DOMContentLoaded ────────────────
async function initApp() {
  var loadingFill = document.getElementById('loading-fill');
  var loadingPercent = document.getElementById('loading-percent');
  var loadingText = document.getElementById('loading-text');

  function updateProgress(pct, text) {
    if (loadingFill) loadingFill.style.width = pct + '%';
    if (loadingPercent) loadingPercent.textContent = Math.round(pct) + '%';
    if (loadingText && text) loadingText.textContent = text;
  }

  try {
    // 0. Initialize DR flag wave title
    initDRWaveTitle();

    // 1. Initialize loading screen
    updateProgress(5, 'INICIALIZANDO SISTEMA');

    // 2. Load configuration (DN namespace already set by config.js)
    updateProgress(10, 'CARGANDO CONFIGURACION');
    if (!window.DN) {
      window.DN = {};
    }
    if (!DN.STATE) {
      DN.STATE = {
        currentDept: 'ALL',
        currentChart: 'comparison',
        data: {},
        charts: {},
        theme: 'dark',
        autoRefreshInterval: 7200,
        countdownSeconds: 7200,
        lastUpdated: null,
        sheetsConnected: false,
        sheetsUrl: '',
        dataSource: 'local',
        notifications: [],
        notifUnread: 0,
        loadingProgress: 0,
        reportFormat: 'excel',
        reportDept: 'ALL',
        categoryFilter: 'ALL'
      };
    }
    if (!DN.INDICATORS) DN.INDICATORS = [];
    if (!DN.DEPARTMENTS) DN.DEPARTMENTS = [];
    if (!DN.CATEGORIES) DN.CATEGORIES = {};

    // 3. Load theme preference from localStorage
    updateProgress(15, 'CARGANDO PREFERENCIAS');
    loadAppState();

    // 3.5 Initialize date filter to last 2 weeks from today
    if (typeof setAutoDates === 'function') {
      setAutoDates();
    }

    // 3.5b Initialize date change listeners (detect manual edits)
    if (typeof initDateChangeListeners === 'function') {
      initDateChangeListeners();
    }

    // 3.6 Pre-fill Google Sheets URL input
    var sheetsInput = document.getElementById('sheets-url');
    if (sheetsInput && !sheetsInput.value && DN.STATE.sheetsUrl) {
      sheetsInput.value = DN.STATE.sheetsUrl;
    }

    // 4. Load data
    updateProgress(25, 'CARGANDO DATOS OPERATIVOS');
    if (typeof loadData === 'function') {
      await loadData();
    }

    // 5. Render all dashboard components
    updateProgress(45, 'RENDERIZANDO COMPONENTES');
    renderDashboard();

    // 6. Initialize charts
    updateProgress(60, 'INICIALIZANDO GRAFICOS');
    initCharts();

    // 7. Initialize effects
    updateProgress(72, 'INICIALIZANDO EFECTOS VISUALES');
    initEffects();

    // 8. Setup event listeners
    updateProgress(82, 'CONFIGURANDO EVENTOS');
    setupEventListeners();

    // 9. Start clock and countdown
    updateProgress(88, 'INICIANDO RELOJ Y TEMPORIZADOR');
    startClock();
    startCountdown();

    // 10. Load state from URL params
    updateProgress(92, 'CARGANDO PARAMETROS URL');
    loadUrlParams();

    // 11. Setup error handling
    setupErrorHandling();

    // 12. Hide loading overlay
    updateProgress(98, 'FINALIZANDO');
    await new Promise(function (resolve) { setTimeout(resolve, 300); });
    updateProgress(100, 'SISTEMA LISTO');

    await new Promise(function (resolve) { setTimeout(resolve, 500); });
    hideLoadingOverlay();

    // 13. Show welcome toast
    _appState.initialized = true;
    if (typeof showToast === 'function') {
      showToast('Dashboard DN Z45 inicializado correctamente', 'success');
    }

  } catch (err) {
    console.error('[app] initApp error:', err);
    updateProgress(100, 'ERROR AL INICIALIZAR');
    if (typeof showToast === 'function') {
      showToast('Error al inicializar: ' + err.message, 'error');
    }
    // Still hide loading overlay after delay
    setTimeout(hideLoadingOverlay, 2000);
  }
}

// ── Hide loading overlay ────────────────────────────────────────────
function hideLoadingOverlay() {
  var overlay = document.getElementById('loading-overlay');
  if (overlay) {
    overlay.classList.add('loading-hide');
    setTimeout(function () {
      overlay.style.display = 'none';
    }, 600);
  }
}

// ── Render dashboard components ─────────────────────────────────────
function renderDashboard() {
  try {
    // Executive summary bar
    if (typeof renderExecSummary === 'function') renderExecSummary();

    // Department sidebar
    if (typeof renderDeptSidebar === 'function') renderDeptSidebar();

    // KPI cards
    if (typeof renderKPICards === 'function') renderKPICards();

    // Priority incidence cards
    if (typeof renderPriorityCards === 'function') renderPriorityCards();

    // Category chips
    if (typeof renderCategoryChips === 'function') renderCategoryChips();

    // Ranking
    if (typeof renderRanking === 'function') renderRanking();

    // Heatmap
    if (typeof renderHeatmap === 'function') renderHeatmap();

    // Executive table
    if (typeof renderExecutiveTable === 'function') renderExecutiveTable();

    // Weekly snapshot
    if (typeof renderWeeklySnapshot === 'function') renderWeeklySnapshot();

    // Update date display labels (only if auto mode)
    if (typeof updateDateDisplayLabels === 'function') updateDateDisplayLabels();

    // Update last-updated timestamp
    if (DN && DN.STATE) {
      DN.STATE.lastUpdated = new Date();
    }
    var lastUpdatedEl = document.getElementById('last-updated');
    if (lastUpdatedEl) {
      lastUpdatedEl.textContent = new Date().toLocaleString('es-DO');
    }
  } catch (err) {
    console.error('[app] renderDashboard error:', err);
  }
}

// ── Initialize charts ───────────────────────────────────────────────
function initCharts() {
  try {
    if (typeof Chart === 'undefined') {
      console.warn('[app] Chart.js not loaded, skipping chart init');
      return;
    }

    if (typeof initAllCharts === 'function') {
      initAllCharts();
    } else if (typeof switchChart === 'function') {
      switchChart('comparison');
    }
  } catch (err) {
    console.error('[app] initCharts error:', err);
  }
}

// ── Initialize effects ──────────────────────────────────────────────
function initEffects() {
  try {
    // Particles
    if (typeof initParticles === 'function') initParticles();

    // Tilt effect
    if (typeof initTilt === 'function') initTilt();

    // Tooltips
    if (typeof initTooltips === 'function') initTooltips();

    // Scroll reveal
    if (typeof initScrollReveal === 'function') initScrollReveal();
  } catch (err) {
    console.error('[app] initEffects error:', err);
  }
}

// ── Global error handler ────────────────────────────────────────────
function setupErrorHandling() {
  window.onerror = function (msg, source, lineno, colno, error) {
    console.error('[DN Error]', msg, source, lineno, colno, error);
    if (typeof showToast === 'function' && _appState.initialized) {
      showToast('Error: ' + msg, 'error');
    }
    return false; // Don't prevent default
  };

  window.onunhandledrejection = function (event) {
    console.error('[DN Promise Error]', event.reason);
    if (typeof showToast === 'function' && _appState.initialized) {
      showToast('Error asincrono: ' + (event.reason && event.reason.message || event.reason), 'error');
    }
  };
}

// ── Setup all event listeners ───────────────────────────────────────
function setupEventListeners() {
  // ─ Keyboard shortcuts
  document.addEventListener('keydown', function (e) {
    // Don't intercept when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;

    // Don't intercept when incidence modal has keyboard control
    if (_incidenceState && _incidenceState.open) return;

    switch (e.key.toLowerCase()) {
      case 'e':
        e.preventDefault();
        if (typeof exportExcel === 'function') exportExcel();
        break;
      case 'p':
        e.preventDefault();
        if (typeof exportPDF === 'function') exportPDF();
        break;
      case 'g':
        e.preventDefault();
        if (typeof generatePPT === 'function') generatePPT();
        break;
      case 'f':
        e.preventDefault();
        if (typeof toggleFullscreen === 'function') toggleFullscreen();
        break;
      case 'r':
        e.preventDefault();
        if (typeof refreshData === 'function') refreshData();
        break;
      case 't':
        e.preventDefault();
        if (typeof toggleTheme === 'function') toggleTheme();
        break;
      case '?':
        e.preventDefault();
        if (typeof showShortcuts === 'function') showShortcuts();
        break;
      case 'm':
        e.preventDefault();
        if (typeof toggleMonitoringCenter === 'function') toggleMonitoringCenter();
        break;
      case '0':
        e.preventDefault();
        if (typeof selectDepartment === 'function') selectDepartment('ALL');
        break;
      case '1': case '2': case '3': case '4': case '5':
      case '6': case '7': case '8': case '9':
        e.preventDefault();
        var deptIndex = parseInt(e.key) - 1;
        if (DN && DN.DEPARTMENTS && DN.DEPARTMENTS[deptIndex]) {
          if (typeof selectDepartment === 'function') selectDepartment(DN.DEPARTMENTS[deptIndex].key);
        }
        break;
    }
  });

  // ─ Scroll handler (header compact mode)
  var header = document.getElementById('header');
  window.addEventListener('scroll', function () {
    if (!_appState.scrollTicking) {
      requestAnimationFrame(function () {
        if (header) {
          if (window.scrollY > 80) {
            header.classList.add('header-scrolled');
          } else {
            header.classList.remove('header-scrolled');
          }
        }
        _appState.scrollTicking = false;
      });
      _appState.scrollTicking = true;
    }
  }, { passive: true });

  // ─ Resize handler (chart resize, debounce)
  window.addEventListener('resize', function () {
    if (_appState.resizeTimeout) clearTimeout(_appState.resizeTimeout);
    _appState.resizeTimeout = setTimeout(function () {
      // Resize charts
      if (DN && DN.STATE && DN.STATE.charts) {
        Object.keys(DN.STATE.charts).forEach(function (key) {
          if (DN.STATE.charts[key] && typeof DN.STATE.charts[key].resize === 'function') {
            try { DN.STATE.charts[key].resize(); } catch (e) { /* ignore */ }
          }
        });
      }
    }, 250);
  }, { passive: true });

  // ─ Double-click on department sidebar items → open dept dashboard
  document.addEventListener('dblclick', function (e) {
    var deptItem = e.target.closest('.dept-sidebar-item');
    if (deptItem) {
      var deptKey = deptItem.getAttribute('data-dept');
      if (deptKey && deptKey !== 'ALL' && typeof openDeptDashboard === 'function') {
        openDeptDashboard(deptKey);
        return;
      }
    }

    var card = e.target.closest('.kpi-metric-card, .priority-card');
    if (card) {
      var metricIndex = card.getAttribute('data-metric-index');
      var indicatorKey = card.getAttribute('data-indicator-key');
      if (indicatorKey && typeof openFullscreen === 'function') {
        openFullscreen(indicatorKey);
      } else if (indicatorKey && typeof openIncidenceDetail === 'function') {
        openIncidenceDetail(indicatorKey);
      }
    }
  });

  // ─ Double-click on table rows (incidence detail)
  document.addEventListener('dblclick', function (e) {
    var row = e.target.closest('.exec-table-row, .monitoring-table-row');
    if (row) {
      var indicatorKey = row.getAttribute('data-indicator');
      var deptKey = row.getAttribute('data-dept');
      if (indicatorKey && typeof openIncidenceDetail === 'function') {
        openIncidenceDetail(indicatorKey, deptKey);
      }
    }
  });

  // ─ Online/offline events
  window.addEventListener('online', handleOnlineStatus);
  window.addEventListener('offline', handleOnlineStatus);

  // ─ Visibility change (pause/resume countdown)
  document.addEventListener('visibilitychange', handleVisibilityChange);

  // ─ Beforeunload (save state)
  window.addEventListener('beforeunload', saveAppState);

  // ─ File upload drag & drop
  var uploadZone = document.getElementById('upload-zone');
  if (uploadZone) {
    uploadZone.addEventListener('dragover', function (e) {
      e.preventDefault();
      uploadZone.classList.add('upload-zone-dragover');
    });
    uploadZone.addEventListener('dragleave', function () {
      uploadZone.classList.remove('upload-zone-dragover');
    });
    uploadZone.addEventListener('drop', function (e) {
      e.preventDefault();
      uploadZone.classList.remove('upload-zone-dragover');
      if (e.dataTransfer.files.length > 0 && typeof handleFileUpload === 'function') {
        handleFileUpload({ target: { files: e.dataTransfer.files } });
      }
    });
  }
}

// ── Handle online/offline status ────────────────────────────────────
function handleOnlineStatus() {
  var isOnline = navigator.onLine;

  if (!isOnline) {
    if (typeof showToast === 'function') {
      showToast('Sin conexion a internet. Actualizacion automatica pausada.', 'warning');
    }
    // Pause auto-refresh
    if (_appState.countdownInterval) {
      clearInterval(_appState.countdownInterval);
      _appState.countdownInterval = null;
    }
  } else {
    if (typeof showToast === 'function') {
      showToast('Conexion restaurada', 'success');
    }
    // Resume countdown
    startCountdown();
    // Refresh if stale
    if (DN && DN.STATE && DN.STATE.lastUpdated) {
      var staleMs = Date.now() - new Date(DN.STATE.lastUpdated).getTime();
      if (staleMs > 5 * 60 * 1000 && typeof refreshData === 'function') {
        refreshData();
      }
    }
  }
}

// ── Handle visibility change ────────────────────────────────────────
function handleVisibilityChange() {
  if (document.hidden) {
    // Pause countdown when tab is hidden
    if (_appState.countdownInterval) {
      clearInterval(_appState.countdownInterval);
      _appState.countdownInterval = null;
    }
  } else {
    // Resume when visible
    startCountdown();

    // Refresh if data is stale (> 10 minutes)
    if (DN && DN.STATE && DN.STATE.lastUpdated) {
      var staleMs = Date.now() - new Date(DN.STATE.lastUpdated).getTime();
      if (staleMs > 10 * 60 * 1000 && typeof refreshData === 'function') {
        refreshData();
      }
    }
  }
}

// ── Save application state ──────────────────────────────────────────
function saveAppState() {
  try {
    var state = {};
    if (DN && DN.STATE) {
      state.theme = DN.STATE.theme;
      state.currentDept = DN.STATE.currentDept;
      state.categoryFilter = DN.STATE.categoryFilter;
      state.autoRefreshInterval = DN.STATE.autoRefreshInterval;
    }
    localStorage.setItem('dn-z45-state', JSON.stringify(state));
  } catch (e) {
    // localStorage may be unavailable in some contexts
    console.warn('[app] Could not save state to localStorage:', e);
  }
}

// ── Load application state ──────────────────────────────────────────
function loadAppState() {
  try {
    var saved = localStorage.getItem('dn-z45-state');
    if (!saved) return;

    var state = JSON.parse(saved);
    if (!state) return;

    if (DN && DN.STATE) {
      if (state.theme) DN.STATE.theme = state.theme;
      if (state.currentDept) DN.STATE.currentDept = state.currentDept;
      if (state.categoryFilter) DN.STATE.categoryFilter = state.categoryFilter;
      if (state.autoRefreshInterval) DN.STATE.autoRefreshInterval = state.autoRefreshInterval;
    }

    // Apply theme
    if (state.theme === 'light') {
      document.documentElement.classList.add('theme-light');
      var themeIcon = document.getElementById('sp-theme-icon');
      if (themeIcon) {
        themeIcon.classList.remove('fa-moon');
        themeIcon.classList.add('fa-sun');
      }
    }
  } catch (e) {
    console.warn('[app] Could not load state from localStorage:', e);
  }
}

// ── Start clock ─────────────────────────────────────────────────────
function startClock() {
  if (_appState.clockInterval) clearInterval(_appState.clockInterval);

  function updateClock() {
    var now = new Date();
    var clockEl = document.getElementById('sp-clock');
    var dateEl = document.getElementById('sp-date');

    if (clockEl) clockEl.textContent = now.toLocaleTimeString('es-DO');
    if (dateEl) dateEl.textContent = now.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short' });

    // Footer timestamp
    var footerTs = document.getElementById('footer-timestamp');
    if (footerTs) footerTs.textContent = now.toLocaleString('es-DO');
  }

  updateClock();
  _appState.clockInterval = setInterval(updateClock, 1000);
}

// ── Start countdown ─────────────────────────────────────────────────
function startCountdown() {
  if (_appState.countdownInterval) clearInterval(_appState.countdownInterval);

  var interval = (DN && DN.STATE && DN.STATE.autoRefreshInterval) || 7200;
  DN.STATE.countdownSeconds = interval;

  function updateCountdown() {
    if (!DN || !DN.STATE) return;

    DN.STATE.countdownSeconds--;
    if (DN.STATE.countdownSeconds <= 0) {
      DN.STATE.countdownSeconds = interval;
      if (typeof refreshData === 'function') refreshData();
    }

    var secs = DN.STATE.countdownSeconds;
    var h = Math.floor(secs / 3600);
    var m = Math.floor((secs % 3600) / 60);
    var s = secs % 60;

    var textEl = document.getElementById('countdown-text');
    var fillEl = document.getElementById('countdown-fill');
    var progressEl = document.getElementById('countdown-circular-progress');

    if (textEl) {
      textEl.textContent = h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
    }

    var pct = ((interval - secs) / interval) * 100;
    if (fillEl) {
      fillEl.style.width = pct + '%';
    }

    // Circular progress
    if (progressEl) {
      var circumference = 113.097;
      var offset = circumference - (pct / 100) * circumference;
      progressEl.setAttribute('stroke-dashoffset', offset);
    }
  }

  updateCountdown();
  _appState.countdownInterval = setInterval(updateCountdown, 1000);
}

// ── Load URL parameters ─────────────────────────────────────────────
function loadUrlParams() {
  try {
    var params = new URLSearchParams(window.location.search);
    var dept = params.get('dept');
    var chart = params.get('chart');
    var theme = params.get('theme');

    if (dept && typeof selectDepartment === 'function') {
      selectDepartment(dept);
    }
    if (chart && typeof switchChart === 'function') {
      switchChart(chart);
    }
    if (theme && typeof toggleTheme === 'function') {
      if ((theme === 'light' && DN.STATE.theme !== 'light') ||
          (theme === 'dark' && DN.STATE.theme === 'light')) {
        toggleTheme();
      }
    }
  } catch (err) {
    console.warn('[app] loadUrlParams error:', err);
  }
}

// ── Conditional fallbacks — only define if not already defined by earlier modules
// These ensure all HTML onclick handlers work even if dedicated modules fail to load

if (typeof window.showShortcuts !== 'function') {
  window.showShortcuts = function() {
    var modal = document.getElementById('shortcuts-modal');
    if (modal) modal.style.display = 'flex';
  };
}
if (typeof window.closeShortcuts !== 'function') {
  window.closeShortcuts = function() {
    var modal = document.getElementById('shortcuts-modal');
    if (modal) modal.style.display = 'none';
  };
}
if (typeof window.toggleTheme !== 'function') {
  window.toggleTheme = function() {
    if (!DN || !DN.STATE) return;
    var isLight = document.documentElement.classList.contains('theme-light');
    if (isLight) { document.documentElement.classList.remove('theme-light'); DN.STATE.theme = 'dark'; }
    else { document.documentElement.classList.add('theme-light'); DN.STATE.theme = 'light'; }
    var themeIcon = document.getElementById('sp-theme-icon');
    if (themeIcon) { themeIcon.classList.remove('fa-moon','fa-sun'); themeIcon.classList.add(DN.STATE.theme==='light'?'fa-sun':'fa-moon'); }
    if (DN.STATE.charts) { Object.keys(DN.STATE.charts).forEach(function(k){ try{if(DN.STATE.charts[k])DN.STATE.charts[k].update();}catch(e){} }); }
    saveAppState();
  };
}
if (typeof window.toggleFullscreen !== 'function') {
  window.toggleFullscreen = function() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(function(){});
    else document.exitFullscreen().catch(function(){});
  };
}
if (typeof window.toggleNotifications !== 'function') {
  window.toggleNotifications = function() { var p=document.getElementById('notif-panel'); if(p)p.classList.toggle('notif-panel-open'); };
}
if (typeof window.clearNotifications !== 'function') {
  window.clearNotifications = function() { if(DN&&DN.STATE){DN.STATE.notifUnread=0;DN.STATE.notifications=[];} var d=document.getElementById('sp-notif-dot'); if(d)d.style.display='none'; };
}
if (typeof window.clearAllNotifications !== 'function') {
  window.clearAllNotifications = function() { clearNotifications(); var l=document.getElementById('notif-list'); if(l)l.innerHTML='<p style="color:#888;padding:16px;text-align:center">Sin notificaciones</p>'; };
}
if (typeof window.openReportModal !== 'function') {
  window.openReportModal = function() { var m=document.getElementById('report-modal'); if(m)m.style.display='flex'; };
}
if (typeof window.closeReportModal !== 'function') {
  window.closeReportModal = function() { var m=document.getElementById('report-modal'); if(m)m.style.display='none'; };
}
if (typeof window.selectReportFormat !== 'function') {
  window.selectReportFormat = function(f,b) { if(DN&&DN.STATE)DN.STATE.reportFormat=f; document.querySelectorAll('.report-opt-btn[data-format]').forEach(function(x){x.classList.remove('active');}); if(b)b.classList.add('active'); };
}
if (typeof window.selectReportDept !== 'function') {
  window.selectReportDept = function(d,b) { if(DN&&DN.STATE)DN.STATE.reportDept=d; document.querySelectorAll('.report-opt-btn[data-dept]').forEach(function(x){x.classList.remove('active');}); if(b)b.classList.add('active'); };
}
if (typeof window.generateReport !== 'function') {
  window.generateReport = function() { if(!DN||!DN.STATE)return; var f=DN.STATE.reportFormat||'excel'; if(f==='excel'&&typeof exportExcel==='function')exportExcel(); else if(f==='pdf'&&typeof exportPDF==='function')exportPDF(); else if(f==='ppt'&&typeof generatePPT==='function')generatePPT(); };
}
if (typeof window.toggleSection !== 'function') {
  window.toggleSection = function(id,el) { var b=document.getElementById(id); if(!b)return; b.classList.toggle('hidden'); if(el){var c=el.querySelector('.chevron'); if(c)c.textContent=b.classList.contains('hidden')?'\u25B6':'\u25BC';} };
}
if (typeof window.printReport !== 'function') {
  window.printReport = function() { window.print(); };
}
if (typeof window.refreshData !== 'function') {
  window.refreshData = function() { if(typeof loadData==='function'){loadData().then(function(){renderDashboard();initCharts();if(DN&&DN.STATE){DN.STATE.lastUpdated=new Date();DN.STATE.countdownSeconds=DN.STATE.autoRefreshInterval||7200;}if(typeof showToast==='function')showToast('Datos actualizados','success');}).catch(function(e){if(typeof showToast==='function')showToast('Error al actualizar','error');});} };
}
if (typeof window.searchIndicators !== 'function') {
  window.searchIndicators = function() { var i=document.getElementById('search-input'); if(!i)return; var q=i.value.toLowerCase().trim(); document.querySelectorAll('.priority-card').forEach(function(c){var n=(c.getAttribute('data-indicator-name')||c.textContent||'').toLowerCase(); c.style.display=(!q||n.indexOf(q)>=0)?'':'none';}); };
}
if (typeof window.connectGoogleSheets !== 'function') {
  window.connectGoogleSheets = function() { var u=document.getElementById('sheets-url'); if(!u||!u.value){if(typeof showToast==='function')showToast('Ingrese URL de Google Sheets','warning');return;} if(u.value.indexOf('docs.google.com/spreadsheets')===-1){if(typeof showToast==='function')showToast('URL no valida','error');return;} if(DN&&DN.STATE){DN.STATE.sheetsUrl=u.value.trim();DN.STATE.sheetsConnected=true;DN.STATE.dataSource='sheets';} var ic=document.getElementById('sheets-connection-icon'); if(ic)ic.innerHTML='<i class="fa-solid fa-circle-check" style="color:#61d800"></i>'; var lb=document.getElementById('data-source-label'); if(lb)lb.innerHTML='<i class="fa-solid fa-database"></i> Origen: Google Sheets'; if(typeof showToast==='function')showToast('Google Sheets conectado','success'); };
}
if (typeof window.handleFileUpload !== 'function') {
  window.handleFileUpload = function(e) { var f=e.target&&e.target.files; if(!f||f.length===0)return; if(typeof XLSX==='undefined'){if(typeof showToast==='function')showToast('XLSX no disponible','error');return;} try{var r=new FileReader();r.onload=function(ev){var wb=XLSX.read(ev.target.result,{type:'array'});var ws=wb.Sheets[wb.SheetNames[0]];XLSX.utils.sheet_to_json(ws);renderDashboard();initCharts();if(typeof showToast==='function')showToast('Archivo cargado','success');};r.readAsArrayBuffer(f[0]);}catch(err){if(typeof showToast==='function')showToast('Error al leer archivo','error');} };
}
if (typeof window.applyDateFilter !== 'function') {
  window.applyDateFilter = function() { renderDashboard(); initCharts(); if(typeof showToast==='function')showToast('Filtro aplicado','success'); };
}
if (typeof window.setAutoDates !== 'function') {
  window.setAutoDates = function() { var n=new Date(),d=n.getDay(),m2=new Date(n);m2.setDate(n.getDate()-((d+6)%7));var s2=new Date(m2);s2.setDate(m2.getDate()+6);var m1=new Date(m2);m1.setDate(m2.getDate()-7);var s1=new Date(m1);s1.setDate(m1.getDate()+6);function f(d){return d.toISOString().split('T')[0];} var e=document.getElementById('s1-start');if(e)e.value=f(m1);e=document.getElementById('s1-end');if(e)e.value=f(s1);e=document.getElementById('s2-start');if(e)e.value=f(m2);e=document.getElementById('s2-end');if(e)e.value=f(s2);var w1=document.getElementById('week1-display');if(w1)w1.textContent='SEMANA 1: '+f(m1)+' al '+f(s1);var w2=document.getElementById('week2-display');if(w2)w2.textContent='SEMANA 2: '+f(m2)+' al '+f(s2);var h=document.getElementById('header-date-range');if(h)h.textContent=f(m1)+' — '+f(s2); };
}
if (typeof window.exportExcel !== 'function') {
  window.exportExcel = function() { if(typeof XLSX!=='undefined'&&DN&&DN.STATE&&DN.STATE.data){try{var wb=XLSX.utils.book_new();var ws=XLSX.utils.aoa_to_sheet([['Operatividad DN Z45']]);XLSX.utils.book_append_sheet(wb,ws,'Resumen');XLSX.writeFile(wb,'DN_Z45_'+new Date().toISOString().split('T')[0]+'.xlsx');if(typeof showToast==='function')showToast('Excel exportado','success');}catch(e){if(typeof showToast==='function')showToast('Error al exportar','error');}}else{if(typeof showToast==='function')showToast('Exportacion no disponible','warning');} };
}
if (typeof window.exportPDF !== 'function') {
  window.exportPDF = function() { if(typeof html2canvas!=='undefined'){try{html2canvas(document.getElementById('main-content'),{backgroundColor:'#0a0e17',scale:1.5}).then(function(c){var l=document.createElement('a');l.download='DN_Z45_'+new Date().toISOString().split('T')[0]+'.png';l.href=c.toDataURL('image/png');l.click();if(typeof showToast==='function')showToast('Imagen exportada','success');});}catch(e){if(typeof showToast==='function')showToast('Error al exportar','error');}}else{if(typeof showToast==='function')showToast('Exportacion no disponible','warning');} };
}
if (typeof window.exportCSV !== 'function') {
  window.exportCSV = function() { try{var lines=['Indicador,Categoria,S1,S2'];if(DN&&DN.INDICATORS){for(var i=0;i<DN.INDICATORS.length;i++){var s1=0,s2=0;if(DN.STATE&&DN.STATE.data){Object.keys(DN.STATE.data).forEach(function(k){s1+=DN.STATE.data[k][DN.INDICATORS[i].key+'_s1']||0;s2+=DN.STATE.data[k][DN.INDICATORS[i].key+'_s2']||0;});}lines.push('"'+DN.INDICATORS[i].name+'",'+DN.INDICATORS[i].category+','+s1+','+s2);}}var b=new Blob([lines.join('\n')],{type:'text/csv;charset=utf-8;'});var u=URL.createObjectURL(b);var l=document.createElement('a');l.href=u;l.download='DN_Z45_'+new Date().toISOString().split('T')[0]+'.csv';l.click();URL.revokeObjectURL(u);if(typeof showToast==='function')showToast('CSV exportado','success');}catch(e){if(typeof showToast==='function')showToast('Error al exportar','error');} };
}
if (typeof window.generatePPT !== 'function') {
  window.generatePPT = function() { if(typeof PptxGenJS!=='undefined'){try{var p=new PptxGenJS();p.layout='LAYOUT_WIDE';var s=p.addSlide();s.addText('DN Z45 - Operatividad',{x:0.5,y:0.5,fontSize:28,color:'D4A017',bold:true});s.addText(new Date().toLocaleString('es-DO'),{x:0.5,y:1.2,fontSize:14,color:'888888'});p.writeFile({fileName:'DN_Z45_'+new Date().toISOString().split('T')[0]+'.pptx'});if(typeof showToast==='function')showToast('PPT generado','success');}catch(e){if(typeof showToast==='function')showToast('Error al generar PPT','error');}}else{if(typeof showToast==='function')showToast('PPT no disponible','warning');} };
}
if (typeof window.closeFullscreen !== 'function') {
  window.closeFullscreen = function() { var m=document.getElementById('fullscreen-modal'); if(m)m.style.display='none'; };
}
if (typeof window.selectDepartment !== 'function') {
  window.selectDepartment = function(k) { if(DN&&DN.STATE)DN.STATE.currentDept=k; document.querySelectorAll('.dept-sidebar-item').forEach(function(i){i.classList.toggle('active',i.getAttribute('data-dept')===k);}); renderDashboard(); initCharts(); saveAppState(); };
}

// ── Initialize on DOMContentLoaded ──────────────────────────────────
document.addEventListener('DOMContentLoaded', initApp);
