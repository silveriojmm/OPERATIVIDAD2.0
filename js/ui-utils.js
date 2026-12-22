'use strict';

/* ========================================================================
   ui-utils.js — UI utility functions: toast, theme, dates, notifications,
                 keyboard shortcuts, clock, URL state, print
   DN Z45 Operatividad Dashboard
   ======================================================================== */

/* ======================================================================
   TOAST NOTIFICATION SYSTEM
   ====================================================================== */

/**
 * Show a toast notification.
 * @param {string} message  - Toast message
 * @param {string} type     - 'info' | 'success' | 'warning' | 'error'
 * @param {number} duration - Display duration in ms (default 3000)
 */
function showToast(message, type, duration) {
  type = type || 'info';
  duration = duration || 3000;
  try {
    var container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.style.cssText = 'position:fixed;top:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:8px;pointer-events:none';
      document.body.appendChild(container);
    }

    var icons = {
      info:    'fa-circle-info',
      success: 'fa-circle-check',
      warning: 'fa-triangle-exclamation',
      error:   'fa-circle-xmark'
    };
    var colors = {
      info:    '#118dff',
      success: '#61d800',
      warning: '#d4a017',
      error:   '#fd625e'
    };

    var toast = document.createElement('div');
    toast.className = 'toast toast-' + type;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.style.cssText =
      'display:flex;align-items:center;gap:8px;padding:12px 18px;border-radius:10px;' +
      'background:rgba(20,24,33,0.95);border:1px solid ' + colors[type] + '33;' +
      'color:#e8e8e8;font-size:0.85rem;pointer-events:auto;box-shadow:0 4px 20px rgba(0,0,0,0.3);' +
      'transform:translateX(120%);transition:transform 0.35s cubic-bezier(0.4,0,0.2,1);' +
      'backdrop-filter:blur(12px);max-width:380px;';

    toast.innerHTML =
      '<i class="fa-solid ' + (icons[type] || icons.info) + '" style="color:' + (colors[type] || colors.info) + ';font-size:1rem"></i>' +
      '<span style="flex:1">' + sanitize(message) + '</span>' +
      '<button type="button" aria-label="Cerrar notificación" onclick="this.parentElement.remove()" style="background:none;border:none;color:#888;cursor:pointer;font-size:0.8rem;padding:0 2px"><i class="fa-solid fa-xmark"></i></button>';

    container.appendChild(toast);

    // Animate in
    requestAnimationFrame(function () {
      toast.style.transform = 'translateX(0)';
    });

    // Auto remove
    setTimeout(function () {
      toast.style.transform = 'translateX(120%)';
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 400);
    }, duration);
  } catch (err) {
    console.error('[DN] showToast error:', err);
  }
}

/* ======================================================================
   THEME MANAGEMENT
   ====================================================================== */

/**
 * Toggle between dark and light theme.
 * Updates body class, side-panel icon, and saves preference to localStorage.
 */
function toggleTheme() {
  try {
    var body = document.body;
    var isDark = body.classList.contains('theme-dark') || !body.classList.contains('theme-light');

    if (isDark) {
      body.classList.remove('theme-dark');
      body.classList.add('theme-light');
      DN.STATE.theme = 'light';
    } else {
      body.classList.remove('theme-light');
      body.classList.add('theme-dark');
      DN.STATE.theme = 'dark';
    }

    // Update side-panel icon
    var icon = document.getElementById('sp-theme-icon');
    if (icon) {
      icon.className = DN.STATE.theme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    }

    // Save preference
    try { localStorage.setItem('dn-theme', DN.STATE.theme); } catch (e) { /* ignore */ }

    showToast('Tema ' + (DN.STATE.theme === 'dark' ? 'oscuro' : 'claro') + ' activado', 'info', 2000);
  } catch (err) {
    console.error('[DN] toggleTheme error:', err);
  }
}

/**
 * Apply saved theme on page load.
 */
function applyTheme() {
  try {
    var saved = null;
    try { saved = localStorage.getItem('dn-theme'); } catch (e) { /* ignore */ }
    var theme = saved || DN.STATE.theme || 'dark';
    DN.STATE.theme = theme;

    var body = document.body;
    body.classList.remove('theme-dark', 'theme-light');
    body.classList.add('theme-' + theme);

    var icon = document.getElementById('sp-theme-icon');
    if (icon) {
      icon.className = theme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    }
  } catch (err) {
    console.error('[DN] applyTheme error:', err);
  }
}

/* ======================================================================
   DATE FILTERS
   ====================================================================== */

/* ----- Date filter mode state ----- */
DN.DATE_MODE = 'AUTO'; // 'AUTO' | 'MANUAL'

/**
 * Set automatic date ranges based on DN.WEEK_CONFIG offsets.
 * Populates the S1 and S2 date inputs.
 * This should ONLY be called on initial page load or when user clicks "Auto".
 */
function setAutoDates() {
  try {
    var today = new Date();
    today.setHours(0, 0, 0, 0);

    var cfg = DN.WEEK_CONFIG;

    // Week 1 (base period)
    var s1Start = new Date(today);
    s1Start.setDate(today.getDate() + cfg.startOffset);
    var s1End = new Date(today);
    s1End.setDate(today.getDate() + cfg.endOffset);

    // Week 2 (current period)
    var s2Start = new Date(today);
    s2Start.setDate(today.getDate() + cfg.currentStartOffset);
    var s2End = new Date(today);
    s2End.setDate(today.getDate() + cfg.currentEndOffset);

    // Get Monday/Sunday for proper week bounds
    var w1 = getWeekBounds(s1Start);
    var w2 = getWeekBounds(s2Start);

    // Set input values (YYYY-MM-DD format)
    var s1StartInput = document.getElementById('s1-start');
    var s1EndInput   = document.getElementById('s1-end');
    var s2StartInput = document.getElementById('s2-start');
    var s2EndInput   = document.getElementById('s2-end');

    if (s1StartInput) s1StartInput.value = toInputDate(w1.monday);
    if (s1EndInput)   s1EndInput.value   = toInputDate(w1.sunday);
    if (s2StartInput) s2StartInput.value = toInputDate(w2.monday);
    if (s2EndInput)   s2EndInput.value   = toInputDate(w2.sunday);

    // Update display labels
    updateDateDisplayLabels();

    // Switch to AUTO mode
    DN.DATE_MODE = 'AUTO';
    updateDateModeIndicator();

    // Remove manual highlight from date inputs
    var inputs = document.querySelectorAll('.premium-date-input');
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].classList.remove('manual-active');
    }
  } catch (err) {
    console.error('[DN] setAutoDates error:', err);
  }
}

/**
 * Update the date display labels from current input values.
 * Called by renderDashboard() instead of setAutoDates() to avoid overwriting manual dates.
 */
function updateDateDisplayLabels() {
  try {
    var s1s = document.getElementById('s1-start');
    var s1e = document.getElementById('s1-end');
    var s2s = document.getElementById('s2-start');
    var s2e = document.getElementById('s2-end');

    if (s1s && s1e) {
      var week1Display = document.getElementById('week1-display');
      if (week1Display && s1s.value && s1e.value) {
        week1Display.textContent = 'SEMANA 1: ' + formatDate(s1s.value) + ' al ' + formatDate(s1e.value);
      }
    }
    if (s2s && s2e) {
      var week2Display = document.getElementById('week2-display');
      if (week2Display && s2s.value && s2e.value) {
        week2Display.textContent = 'SEMANA 2: ' + formatDate(s2s.value) + ' al ' + formatDate(s2e.value);
      }
    }

    // Update header date range
    if (s1s && s2e && s1s.value && s2e.value) {
      var headerRange = document.getElementById('header-date-range');
      if (headerRange) {
        headerRange.textContent = 'Periodo: ' + formatDate(s1s.value) + ' — ' + formatDate(s2e.value);
      }
    }
  } catch (err) {
    console.error('[DN] updateDateDisplayLabels error:', err);
  }
}

/**
 * Update the visual indicator showing AUTO vs MANUAL mode.
 */
function updateDateModeIndicator() {
  try {
    var indicator = document.getElementById('date-mode-indicator');
    var headerLabel = document.getElementById('filter-header-label');
    if (!indicator) return;

    var isAuto = DN.DATE_MODE === 'AUTO';
    indicator.className = 'date-mode-badge ' + (isAuto ? 'mode-auto' : 'mode-manual');
    indicator.innerHTML = isAuto
      ? '<i class="fa-solid fa-wand-magic-sparkles"></i> AUTO'
      : '<i class="fa-solid fa-pen"></i> MANUAL';

    if (headerLabel) {
      headerLabel.textContent = isAuto
        ? 'Filtro de Periodo Automatico'
        : 'Filtro de Periodo Manual';
    }
  } catch (err) {
    console.error('[DN] updateDateModeIndicator error:', err);
  }
}

/**
 * Handle manual date input change - switch to MANUAL mode.
 */
function onDateInputChange() {
  if (DN.DATE_MODE === 'AUTO') {
    DN.DATE_MODE = 'MANUAL';
    updateDateModeIndicator();
    showToast('Modo MANUAL activado - las fechas ya no se actualizan automaticamente', 'info', 3000);
  }
  // Add visual highlight to all date inputs in manual mode
  var inputs = document.querySelectorAll('.premium-date-input');
  for (var i = 0; i < inputs.length; i++) {
    inputs[i].classList.add('manual-active');
  }
}

/**
 * Apply the date filter and refresh the dashboard.
 * If called right after setAutoDates(), the mode stays AUTO.
 * If called by user clicking "Aplicar", switches to MANUAL mode.
 */
function applyDateFilter(forceManual) {
  try {
    var s1s = document.getElementById('s1-start');
    var s1e = document.getElementById('s1-end');
    var s2s = document.getElementById('s2-start');
    var s2e = document.getElementById('s2-end');

    // Validate date inputs
    if (s1s && s1e && s2s && s2e) {
      if (!s1s.value || !s1e.value || !s2s.value || !s2e.value) {
        showToast('Complete todas las fechas del filtro', 'warning');
        return;
      }
    }

    // Switch to MANUAL mode only if forceManual is true (from Apply button)
    // If called from Auto/Reset button, setAutoDates already set mode to AUTO
    if (forceManual) {
      DN.DATE_MODE = 'MANUAL';
      updateDateModeIndicator();
    }

    // Update week display labels
    updateDateDisplayLabels();

    // Refresh dashboard data if function exists
    if (typeof refreshDashboard === 'function') {
      refreshDashboard();
    }

    var modeLabel = DN.DATE_MODE === 'AUTO' ? 'modo AUTO' : 'modo MANUAL';
    showToast('Filtro de fecha aplicado (' + modeLabel + ')', 'success', 2000);
  } catch (err) {
    console.error('[DN] applyDateFilter error:', err);
  }
}

/**
 * Initialize date input change listeners.
 * Called once after DOM is ready.
 */
function initDateChangeListeners() {
  try {
    var inputs = ['s1-start', 's1-end', 's2-start', 's2-end'];
    for (var i = 0; i < inputs.length; i++) {
      var el = document.getElementById(inputs[i]);
      if (el) {
        el.addEventListener('change', onDateInputChange);
      }
    }
  } catch (err) {
    console.error('[DN] initDateChangeListeners error:', err);
  }
}

/**
 * Helper: Convert Date to input[date] format (YYYY-MM-DD).
 * @param {Date|string} date
 * @returns {string}
 */
function toInputDate(date) {
  if (typeof date === 'string') date = new Date(date);
  if (!date || isNaN(date.getTime())) return '';
  var y = date.getFullYear();
  var m = (date.getMonth() + 1).toString().padStart(2, '0');
  var d = date.getDate().toString().padStart(2, '0');
  return y + '-' + m + '-' + d;
}

/* ======================================================================
   SEARCH INDICATORS
   ====================================================================== */

/**
 * Filter indicator cards by search text.
 */
function searchIndicators() {
  try {
    var input = document.getElementById('search-input');
    if (!input) return;
    var query = input.value.toLowerCase().trim();

    // Search in priority grid cards
    var cards = document.querySelectorAll('.priority-card');
    cards.forEach(function (card) {
      var text = card.textContent.toLowerCase();
      var indicatorKey = card.getAttribute('data-indicator') || '';
      var indicator = getIndicator(indicatorKey);
      var matchName = indicator ? indicator.name.toLowerCase().indexOf(query) !== -1 : false;
      if (query === '' || text.indexOf(query) !== -1 || matchName) {
        card.style.display = '';
      } else {
        card.style.display = 'none';
      }
    });
  } catch (err) {
    console.error('[DN] searchIndicators error:', err);
  }
}

/* ======================================================================
   SECTION COLLAPSE
   ====================================================================== */

/**
 * Toggle a section body visibility.
 * @param {string} id     - Section body element ID
 * @param {Element} header - The header element that was clicked
 */
function toggleSection(id, header) {
  try {
    var body = document.getElementById(id);
    if (!body) return;

    var isHidden = body.style.display === 'none' || body.classList.contains('section-collapsed');

    if (isHidden) {
      body.style.display = '';
      body.classList.remove('section-collapsed');
      if (header) {
        var chevron = header.querySelector('.chevron');
        if (chevron) chevron.innerHTML = '&#9660;';
      }
    } else {
      body.style.display = 'none';
      body.classList.add('section-collapsed');
      if (header) {
        var chevron2 = header.querySelector('.chevron');
        if (chevron2) chevron2.innerHTML = '&#9654;';
      }
    }
  } catch (err) {
    console.error('[DN] toggleSection error:', err);
  }
}

/* ======================================================================
   NOTIFICATIONS
   ====================================================================== */

/**
 * Toggle the notification panel open/closed.
 */
function toggleNotifications() {
  try {
    var panel = document.getElementById('notif-panel');
    if (!panel) return;
    panel.classList.toggle('open');
  } catch (err) {
    console.error('[DN] toggleNotifications error:', err);
  }
}

/**
 * Add a notification to the notification list.
 * @param {string} message - Notification message
 * @param {string} type    - 'info' | 'success' | 'warning' | 'error'
 */
function addNotification(message, type) {
  type = type || 'info';
  try {
    var notif = {
      id: Date.now(),
      message: message,
      type: type,
      time: new Date(),
      read: false
    };
    DN.STATE.notifications.unshift(notif);
    DN.STATE.notifUnread++;

    // Update notification dot
    var dot = document.getElementById('sp-notif-dot');
    if (dot) dot.style.display = DN.STATE.notifUnread > 0 ? 'block' : 'none';

    renderNotifications();
  } catch (err) {
    console.error('[DN] addNotification error:', err);
  }
}

/**
 * Clear (mark as read) all notifications.
 */
function clearNotifications() {
  try {
    DN.STATE.notifications.forEach(function (n) { n.read = true; });
    DN.STATE.notifUnread = 0;

    var dot = document.getElementById('sp-notif-dot');
    if (dot) dot.style.display = 'none';

    renderNotifications();
    showToast('Notificaciones marcadas como leídas', 'info', 2000);
  } catch (err) {
    console.error('[DN] clearNotifications error:', err);
  }
}

/**
 * Clear all notifications from the list.
 */
function clearAllNotifications() {
  try {
    DN.STATE.notifications = [];
    DN.STATE.notifUnread = 0;

    var dot = document.getElementById('sp-notif-dot');
    if (dot) dot.style.display = 'none';

    renderNotifications();
    showToast('Notificaciones eliminadas', 'info', 2000);
  } catch (err) {
    console.error('[DN] clearAllNotifications error:', err);
  }
}

/**
 * Render notifications in the notification panel.
 */
function renderNotifications() {
  try {
    var list = document.getElementById('notif-list');
    if (!list) return;

    if (DN.STATE.notifications.length === 0) {
      list.innerHTML = '<div style="padding:24px;text-align:center;color:#888;font-size:0.85rem"><i class="fa-solid fa-bell-slash" style="font-size:1.5rem;display:block;margin-bottom:8px;opacity:0.4"></i>Sin notificaciones</div>';
      return;
    }

    var icons = {
      info:    'fa-circle-info',
      success: 'fa-circle-check',
      warning: 'fa-triangle-exclamation',
      error:   'fa-circle-xmark'
    };
    var colors = {
      info:    '#118dff',
      success: '#61d800',
      warning: '#d4a017',
      error:   '#fd625e'
    };

    var html = '';
    DN.STATE.notifications.forEach(function (n) {
      var opacity = n.read ? '0.5' : '1';
      var timeStr = n.time ? formatDate(n.time) + ' ' + n.time.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }) : '';
      html +=
        '<div class="notif-item" style="padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.05);display:flex;gap:10px;align-items:flex-start;opacity:' + opacity + '">' +
          '<i class="fa-solid ' + (icons[n.type] || icons.info) + '" style="color:' + (colors[n.type] || colors.info) + ';margin-top:2px"></i>' +
          '<div style="flex:1">' +
            '<div style="font-size:0.82rem;color:#d0d0d0">' + sanitize(n.message) + '</div>' +
            '<div style="font-size:0.7rem;color:#666;margin-top:3px">' + timeStr + '</div>' +
          '</div>' +
        '</div>';
    });
    list.innerHTML = html;
  } catch (err) {
    console.error('[DN] renderNotifications error:', err);
  }
}

/* ======================================================================
   KEYBOARD SHORTCUTS MODAL
   ====================================================================== */

/**
 * Show the keyboard shortcuts modal.
 */
function showShortcuts() {
  try {
    var modal = document.getElementById('shortcuts-modal');
    if (modal) modal.style.display = 'flex';
  } catch (err) {
    console.error('[DN] showShortcuts error:', err);
  }
}

/**
 * Close the keyboard shortcuts modal.
 */
function closeShortcuts() {
  try {
    var modal = document.getElementById('shortcuts-modal');
    if (modal) modal.style.display = 'none';
  } catch (err) {
    console.error('[DN] closeShortcuts error:', err);
  }
}

/* ======================================================================
   CLOCK
   ====================================================================== */

/**
 * Update the live clock display in the side panel and footer.
 */
function updateClock() {
  try {
    var now = new Date();
    var timeStr = now.toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    var dateStr = now.toLocaleDateString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

    var spClock = document.getElementById('sp-clock');
    if (spClock) spClock.textContent = timeStr;

    var spDate = document.getElementById('sp-date');
    if (spDate) spDate.textContent = dateStr;

    var footerTs = document.getElementById('footer-timestamp');
    if (footerTs) footerTs.textContent = dateStr + ' ' + timeStr;
  } catch (err) {
    console.error('[DN] updateClock error:', err);
  }
}

/* ======================================================================
   URL STATE PERSISTENCE
   ====================================================================== */

/**
 * Save current state to URL query parameters.
 */
function saveStateToURL() {
  try {
    var params = new URLSearchParams();
    params.set('dept', DN.STATE.currentDept);
    params.set('chart', DN.STATE.currentChart);
    params.set('theme', DN.STATE.theme);
    params.set('cat', DN.STATE.categoryFilter);

    var s1s = document.getElementById('s1-start');
    var s2e = document.getElementById('s2-end');
    if (s1s && s1s.value) params.set('from', s1s.value);
    if (s2e && s2e.value) params.set('to', s2e.value);

    var newURL = window.location.pathname + '?' + params.toString();
    window.history.replaceState({}, '', newURL);
  } catch (err) {
    console.error('[DN] saveStateToURL error:', err);
  }
}

/**
 * Load state from URL query parameters.
 */
function loadStateFromURL() {
  try {
    var params = new URLSearchParams(window.location.search);

    if (params.has('dept'))   DN.STATE.currentDept   = params.get('dept');
    if (params.has('chart'))  DN.STATE.currentChart   = params.get('chart');
    if (params.has('theme'))  DN.STATE.theme           = params.get('theme');
    if (params.has('cat'))    DN.STATE.categoryFilter  = params.get('cat');

    if (params.has('from')) {
      var s1s = document.getElementById('s1-start');
      if (s1s) s1s.value = params.get('from');
    }
    if (params.has('to')) {
      var s2e = document.getElementById('s2-end');
      if (s2e) s2e.value = params.get('to');
    }
  } catch (err) {
    console.error('[DN] loadStateFromURL error:', err);
  }
}

/* ======================================================================
   PRINT
   ====================================================================== */

/**
 * Print the current report view.
 */
function printReport() {
  try {
    showToast('Preparando reporte para impresión...', 'info', 2000);
    setTimeout(function () {
      window.print();
    }, 500);
  } catch (err) {
    console.error('[DN] printReport error:', err);
  }
}
