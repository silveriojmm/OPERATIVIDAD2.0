'use strict';

/* =================================================================
   DN Z45 OPERATIVIDAD DASHBOARD — components.js
   UI components and interactions: particles, loading screen, clock,
   countdown, scroll header, keyboard shortcuts, drag-drop upload,
   fullscreen, data source label, theme toggle, notifications
   ================================================================= */

// ------------------------------------------------------------------
// Initialize particle canvas background
// ------------------------------------------------------------------
function initParticles() {
  var canvas = document.getElementById('particle-canvas');
  if (!canvas) return;

  // Respect prefers-reduced-motion
  var prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    canvas.style.display = 'none';
    return;
  }

  var ctx = canvas.getContext('2d');
  var particles = [];
  var particleCount = 60;
  var animId = null;
  var isVisible = true;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  resize();
  window.addEventListener('resize', resize);

  // Generate particles
  for (var i = 0; i < particleCount; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      radius: Math.random() * 1.5 + 0.5,
      opacity: Math.random() * 0.3 + 0.1
    });
  }

  function animate() {
    if (!isVisible) {
      animId = requestAnimationFrame(animate);
      return;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles.forEach(function(p) {
      p.x += p.vx;
      p.y += p.vy;

      // Wrap around edges
      if (p.x < 0) p.x = canvas.width;
      if (p.x > canvas.width) p.x = 0;
      if (p.y < 0) p.y = canvas.height;
      if (p.y > canvas.height) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.radius), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(212,160,23,' + p.opacity + ')';
      ctx.fill();
    });

    // Draw connections between nearby particles
    for (var i = 0; i < particles.length; i++) {
      for (var j = i + 1; j < particles.length; j++) {
        var dx = particles[i].x - particles[j].x;
        var dy = particles[i].y - particles[j].y;
        var dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = 'rgba(212,160,23,' + (0.08 * (1 - dist / 120)) + ')';
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }

    animId = requestAnimationFrame(animate);
  }

  animate();

  // Throttle animation when page is hidden
  document.addEventListener('visibilitychange', function() {
    isVisible = !document.hidden;
  });
}

// ------------------------------------------------------------------
// Initialize loading screen
// ------------------------------------------------------------------
function initLoading() {
  var overlay = document.getElementById('loading-overlay');
  var fill = document.getElementById('loading-fill');
  var percentEl = document.getElementById('loading-percent');
  var textEl = document.getElementById('loading-text');

  if (!overlay || !fill || !percentEl || !textEl) {
    // If loading elements don't exist, just render dashboard
    if (typeof renderDashboard === 'function') renderDashboard();
    return;
  }

  var messages = [
    'INICIALIZANDO SISTEMA',
    'CARGANDO DATOS',
    'PROCESANDO INDICADORES',
    'GENERANDO GRÁFICOS',
    'SISTEMA LISTO'
  ];

  var progress = 0;
  var step = 0;
  var totalSteps = messages.length;
  var intervalMs = 400;

  var interval = setInterval(function() {
    progress += 100 / totalSteps;
    if (progress > 100) progress = 100;

    fill.style.width = progress + '%';
    percentEl.textContent = Math.round(progress) + '%';
    textEl.textContent = messages[Math.min(step, totalSteps - 1)];

    step++;

    if (progress >= 100) {
      clearInterval(interval);

      // Wait a moment then hide overlay
      setTimeout(function() {
        overlay.style.transition = 'opacity 0.6s ease, visibility 0.6s ease';
        overlay.style.opacity = '0';
        overlay.style.visibility = 'hidden';

        // Call renderDashboard
        if (typeof renderDashboard === 'function') renderDashboard();
        if (typeof initCharts === 'function') initCharts();

        // Remove overlay from DOM after transition
        setTimeout(function() {
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }, 700);
      }, 300);
    }
  }, intervalMs);
}

// ------------------------------------------------------------------
// Start live clock
// ------------------------------------------------------------------
function startClock() {
  function updateClock() {
    var now = new Date();
    var clockEl = document.getElementById('sp-clock');
    var dateEl = document.getElementById('sp-date');

    if (clockEl) {
      clockEl.textContent = now.toLocaleTimeString('es-DO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      });
    }
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString('es-DO', {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    }
  }

  updateClock();
  setInterval(updateClock, 1000);
}

// ------------------------------------------------------------------
// Start countdown timer
// ------------------------------------------------------------------
var _countdownInterval = null;

function startCountdown() {
  var totalSeconds = (DN.STATE && DN.STATE.countdownSeconds) ? DN.STATE.countdownSeconds : 7200; // 2 hours default
  var remaining = totalSeconds;

  // Clear existing interval
  if (_countdownInterval) clearInterval(_countdownInterval);

  function tick() {
    if (remaining <= 0) {
      remaining = totalSeconds; // Reset
      if (typeof refreshData === 'function') refreshData();
    }

    updateCountdownDisplay(remaining);
    remaining--;
  }

  tick();
  _countdownInterval = setInterval(tick, 1000);
}

// ------------------------------------------------------------------
// Update countdown display
// ------------------------------------------------------------------
function updateCountdownDisplay(remaining) {
  var hours = Math.floor(remaining / 3600);
  var minutes = Math.floor((remaining % 3600) / 60);
  var seconds = remaining % 60;

  // Update text
  var textEl = document.getElementById('countdown-text');
  if (textEl) {
    if (hours > 0) {
      textEl.textContent = hours + ':' + String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
    } else {
      textEl.textContent = minutes + ':' + String(seconds).padStart(2, '0');
    }
  }

  // Update circular progress
  var totalSeconds = (DN.STATE && DN.STATE.countdownSeconds) ? DN.STATE.countdownSeconds : 7200;
  var progressCircle = document.getElementById('countdown-circular-progress');
  if (progressCircle) {
    var circumference = 113.097; // 2 * PI * 18
    var offset = circumference * (1 - remaining / totalSeconds);
    progressCircle.style.strokeDashoffset = offset;
  }

  // Update bar fill
  var fillEl = document.getElementById('countdown-fill');
  if (fillEl) {
    var pct = ((totalSeconds - remaining) / totalSeconds) * 100;
    fillEl.style.width = pct + '%';
  }
}

// ------------------------------------------------------------------
// Setup scroll-based header compact mode
// ------------------------------------------------------------------
function setupScrollHeader() {
  var header = document.getElementById('header');
  if (!header) return;

  var lastScroll = 0;
  var scrollTimeout = null;

  // Throttled scroll listener
  window.addEventListener('scroll', function() {
    if (scrollTimeout) return;
    scrollTimeout = setTimeout(function() {
      var scrollY = window.pageYOffset || document.documentElement.scrollTop;
      if (scrollY > 60) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
      lastScroll = scrollY;
      scrollTimeout = null;
    }, 50);
  }, { passive: true });

  // IntersectionObserver for reveal-on-scroll elements
  var revealElements = document.querySelectorAll('.reveal-on-scroll');
  if (revealElements.length > 0 && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    });

    revealElements.forEach(function(el) {
      observer.observe(el);
    });
  } else {
    // Fallback: reveal all
    revealElements.forEach(function(el) {
      el.classList.add('revealed');
    });
  }
}

// ------------------------------------------------------------------
// Setup keyboard shortcuts
// ------------------------------------------------------------------
function setupKeyboardShortcuts() {
  document.addEventListener('keydown', function(e) {
    // Don't trigger when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
      return;
    }

    // Don't trigger with modifier keys (except ? which needs Shift)
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    var key = e.key.toLowerCase();

    switch (key) {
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
        toggleFullscreen();
        break;
      case 'r':
        e.preventDefault();
        if (typeof refreshData === 'function') refreshData();
        break;
      case 't':
        e.preventDefault();
        toggleTheme();
        break;
      case '?':
      case '/':
        if (e.shiftKey || key === '?') {
          e.preventDefault();
          showShortcuts();
        }
        break;
      case 'q':
        e.preventDefault();
        if (typeof printReport === 'function') printReport();
        break;
      case '0':
        e.preventDefault();
        if (typeof changeDepartment === 'function') changeDepartment('ALL');
        break;
      case '1': case '2': case '3': case '4': case '5':
      case '6': case '7': case '8': case '9':
        e.preventDefault();
        var deptIdx = parseInt(key);
        if (deptIdx >= 1 && deptIdx <= 9 && DN.DEPARTMENTS) {
          var dept = DN.DEPARTMENTS[deptIdx - 1];
          if (dept && typeof changeDepartment === 'function') {
            changeDepartment(dept.key);
          }
        }
        break;
      case 'escape':
        closeAllModals();
        break;
    }
  });
}

// ------------------------------------------------------------------
// Show keyboard shortcuts modal
// ------------------------------------------------------------------
function showShortcuts() {
  var modal = document.getElementById('shortcuts-modal');
  if (modal) {
    modal.style.display = 'flex';
  }
}

// ------------------------------------------------------------------
// Close shortcuts modal
// ------------------------------------------------------------------
function closeShortcuts() {
  var modal = document.getElementById('shortcuts-modal');
  if (modal) {
    modal.style.display = 'none';
  }
}

// ------------------------------------------------------------------
// Close all modals
// ------------------------------------------------------------------
function closeAllModals() {
  var modals = document.querySelectorAll('.modal-overlay');
  modals.forEach(function(modal) {
    modal.style.display = 'none';
  });

  // Close specific panels
  var notifPanel = document.getElementById('notif-panel');
  if (notifPanel) notifPanel.classList.remove('open');
}

// ------------------------------------------------------------------
// Setup drag and drop for file upload
// ------------------------------------------------------------------
function setupDragDrop() {
  var uploadZone = document.getElementById('upload-zone');
  if (!uploadZone) return;

  uploadZone.addEventListener('dragover', function(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadZone.classList.add('dragover');
  }, false);

  uploadZone.addEventListener('dragleave', function(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadZone.classList.remove('dragover');
  }, false);

  uploadZone.addEventListener('drop', function(e) {
    e.preventDefault();
    e.stopPropagation();
    uploadZone.classList.remove('dragover');

    var files = e.dataTransfer.files;
    if (files.length > 0) {
      processUploadedFile(files[0]);
    }
  }, false);

  // Handle keyboard enter on upload zone
  uploadZone.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      document.getElementById('file-upload').click();
    }
  });
}

// ------------------------------------------------------------------
// Handle file upload (from input change event)
// ------------------------------------------------------------------
function handleFileUpload(event) {
  var file = event.target.files[0];
  if (!file) return;
  processUploadedFile(file);
  // Reset input so same file can be re-uploaded
  event.target.value = '';
}

// ------------------------------------------------------------------
// Process uploaded file
// ------------------------------------------------------------------
function processUploadedFile(file) {
  // Validate type
  var validTypes = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv'
  ];
  var validExts = ['.xlsx', '.xls', '.csv'];
  var ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

  if (validExts.indexOf(ext) === -1) {
    showToast('Formato no válido. Use .xlsx, .xls o .csv', 'error');
    return;
  }

  showToast('Procesando archivo: ' + file.name, 'info');

  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var arrayBuffer = e.target.result;

      // Try to use XLSX library if available
      if (typeof XLSX !== 'undefined') {
        var workbook = XLSX.read(arrayBuffer, { type: 'array' });
        var sheetName = workbook.SheetNames[0];
        var sheet = workbook.Sheets[sheetName];
        var jsonData = XLSX.utils.sheet_to_json(sheet);

        // Parse data into DN.STATE.data format
        parseUploadedData(jsonData);

        // Re-render dashboard
        if (typeof renderDashboard === 'function') renderDashboard();
        if (typeof updateCharts === 'function') updateCharts();

        showToast('Datos importados exitosamente', 'success');
        updateDataSourceLabel('local', file.name);
      } else {
        showToast('Librería XLSX no cargada aún. Intente de nuevo.', 'warning');
      }
    } catch (err) {
      console.error('[components] File parse error:', err);
      showToast('Error al procesar el archivo', 'error');
    }
  };

  reader.onerror = function() {
    showToast('Error al leer el archivo', 'error');
  };

  reader.readAsArrayBuffer(file);
}

// ------------------------------------------------------------------
// Parse uploaded data into DN.STATE.data format
// ------------------------------------------------------------------
function parseUploadedData(jsonData) {
  if (!jsonData || jsonData.length === 0) return;

  // Initialize data structure
  var newData = {};
  DN.DEPARTMENTS.forEach(function(dept) {
    newData[dept.key] = {};
    DN.INDICATORS.forEach(function(ind) {
      newData[dept.key][ind.key] = { s1: 0, s2: 0 };
    });
  });

  // Try to match rows to indicators and departments
  // Expected format: each row has indicator name + dept columns
  jsonData.forEach(function(row) {
    var rowKeys = Object.keys(row);
    var indName = row[rowKeys[0]]; // First column = indicator name

    // Find matching indicator
    var indicator = DN.INDICATORS.find(function(ind) {
      return ind.name.toLowerCase() === String(indName).toLowerCase() ||
             ind.key.toLowerCase() === String(indName).toLowerCase();
    });

    if (!indicator) return;

    // Parse department values from remaining columns
    DN.DEPARTMENTS.forEach(function(dept) {
      var s1Col = dept.key + '_S1' || dept.short + '_S1';
      var s2Col = dept.key + '_S2' || dept.short + '_S2';

      // Try various column naming conventions
      var s1Val = 0, s2Val = 0;
      rowKeys.forEach(function(col) {
        var colLower = col.toLowerCase();
        if (colLower === dept.key.toLowerCase() + '_s1' ||
            colLower === dept.short.toLowerCase() + '_s1' ||
            colLower === dept.key.toLowerCase() + ' s1') {
          s1Val = parseInt(row[col]) || 0;
        }
        if (colLower === dept.key.toLowerCase() + '_s2' ||
            colLower === dept.short.toLowerCase() + '_s2' ||
            colLower === dept.key.toLowerCase() + ' s2') {
          s2Val = parseInt(row[col]) || 0;
        }
      });

      newData[dept.key][indicator.key] = { s1: s1Val, s2: s2Val };
    });
  });

  DN.STATE.data = newData;
  DN.STATE.dataSource = 'file';
}

// ------------------------------------------------------------------
// Toggle fullscreen mode
// ------------------------------------------------------------------
function toggleFullscreen() {
  var elem = document.documentElement;

  if (!document.fullscreenElement && !document.webkitFullscreenElement) {
    if (elem.requestFullscreen) {
      elem.requestFullscreen();
    } else if (elem.webkitRequestFullscreen) {
      elem.webkitRequestFullscreen();
    } else if (elem.msRequestFullscreen) {
      elem.msRequestFullscreen();
    }
  } else {
    if (document.exitFullscreen) {
      document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
      document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
      document.msExitFullscreen();
    }
  }

  // Update icon
  updateFullscreenIcon();
}

function updateFullscreenIcon() {
  setTimeout(function() {
    var btn = document.querySelector('.side-panel-btn[onclick*="toggleFullscreen"] i');
    if (btn) {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        btn.className = 'fa-solid fa-compress';
      } else {
        btn.className = 'fa-solid fa-expand';
      }
    }
  }, 300);
}

document.addEventListener('fullscreenchange', updateFullscreenIcon);
document.addEventListener('webkitfullscreenchange', updateFullscreenIcon);

// ------------------------------------------------------------------
// Update data source label
// ------------------------------------------------------------------
function updateDataSourceLabel(source, detail) {
  var label = document.getElementById('data-source-label');
  var icon = document.getElementById('sheets-connection-icon');

  if (label) {
    var sourceText = {
      'local': '<i class="fa-solid fa-database"></i> Origen: Datos locales',
      'file': '<i class="fa-solid fa-file-excel"></i> Origen: Archivo' + (detail ? ' (' + detail + ')' : ''),
      'sheets': '<i class="fa-solid fa-table"></i> Origen: Google Sheets',
      'embedded': '<i class="fa-solid fa-code"></i> Origen: Datos embebidos'
    };
    label.innerHTML = sourceText[source] || sourceText['local'];
  }

  if (icon) {
    if (source === 'sheets') {
      icon.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#61d800"></i>';
    } else {
      icon.innerHTML = '<i class="fa-solid fa-circle-xmark" style="color:#fd625e"></i>';
    }
  }
}

// ------------------------------------------------------------------
// Toggle theme (dark/light)
// ------------------------------------------------------------------
function toggleTheme() {
  var body = document.body;
  var isLight = body.classList.toggle('theme-light');

  DN.STATE.theme = isLight ? 'light' : 'dark';

  // Update icon
  var icon = document.getElementById('sp-theme-icon');
  if (icon) {
    icon.className = isLight ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  }

  // Update charts for theme change
  if (typeof updateCharts === 'function') {
    updateCharts();
  }

  saveStateToURL();
}

// ------------------------------------------------------------------
// Apply theme from state
// ------------------------------------------------------------------
function applyTheme() {
  var theme = DN.STATE.theme || 'dark';
  if (theme === 'light') {
    document.body.classList.add('theme-light');
  } else {
    document.body.classList.remove('theme-light');
  }

  var icon = document.getElementById('sp-theme-icon');
  if (icon) {
    icon.className = theme === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
  }
}

// ------------------------------------------------------------------
// Toggle notifications panel
// ------------------------------------------------------------------
function toggleNotifications() {
  var panel = document.getElementById('notif-panel');
  if (!panel) return;

  panel.classList.toggle('open');

  // Hide notification dot
  var dot = document.getElementById('sp-notif-dot');
  if (dot) dot.style.display = 'none';
}

// ------------------------------------------------------------------
// Clear notifications (mark as read)
// ------------------------------------------------------------------
function clearNotifications() {
  var list = document.getElementById('notif-list');
  if (list) {
    var items = list.querySelectorAll('.notif-item');
    items.forEach(function(item) {
      item.classList.remove('unread');
    });
  }
  var dot = document.getElementById('sp-notif-dot');
  if (dot) dot.style.display = 'none';
}

// ------------------------------------------------------------------
// Clear all notifications
// ------------------------------------------------------------------
function clearAllNotifications() {
  var list = document.getElementById('notif-list');
  if (list) {
    list.innerHTML = '<div style="padding:20px;text-align:center;color:#888;font-size:0.85rem">Sin notificaciones</div>';
  }
  var dot = document.getElementById('sp-notif-dot');
  if (dot) dot.style.display = 'none';
}

// ------------------------------------------------------------------
// Add a notification
// ------------------------------------------------------------------
function addNotification(title, message, type) {
  type = type || 'info';
  var list = document.getElementById('notif-list');
  if (!list) return;

  // Remove empty state
  var empty = list.querySelector('div[style*="text-align:center"]');
  if (empty) empty.remove();

  var colors = { info: '#118dff', success: '#61d800', warning: '#d4a017', error: '#fd625e' };
  var color = colors[type] || colors.info;

  var item = document.createElement('div');
  item.className = 'notif-item unread';
  item.innerHTML =
    '<div class="notif-item-dot" style="background:' + color + '"></div>' +
    '<div class="notif-item-content">' +
      '<div class="notif-item-title">' + title + '</div>' +
      '<div class="notif-item-msg">' + message + '</div>' +
      '<div class="notif-item-time">' + new Date().toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' }) + '</div>' +
    '</div>';

  list.insertBefore(item, list.firstChild);

  // Show dot
  var dot = document.getElementById('sp-notif-dot');
  if (dot) dot.style.display = 'block';
}

// ------------------------------------------------------------------
// Refresh data (reload from source)
// ------------------------------------------------------------------
function refreshData() {
  showToast('Actualizando datos...', 'info');

  // Add rotating animation to refresh button
  var refreshBtn = document.querySelector('.refresh-btn i');
  if (refreshBtn) {
    refreshBtn.style.animation = 'spin 1s linear';
    setTimeout(function() { refreshBtn.style.animation = ''; }, 1000);
  }

  // Reload data and re-render
  if (typeof loadData === 'function') {
    loadData();
  }

  // Reset countdown
  startCountdown();

  // Re-render after short delay
  setTimeout(function() {
    if (typeof renderDashboard === 'function') renderDashboard();
    if (typeof updateCharts === 'function') updateCharts();
    showToast('Datos actualizados', 'success');
  }, 800);
}

// ------------------------------------------------------------------
// Auto-set dates for the filter — MOVED to ui-utils.js (improved with AUTO/MANUAL mode)
// setAutoDates() and applyDateFilter() are now defined in ui-utils.js
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Apply date filter — MOVED to ui-utils.js
// ------------------------------------------------------------------

// ------------------------------------------------------------------
// Connect Google Sheets (placeholder)
// ------------------------------------------------------------------
function connectGoogleSheets() {
  var urlInput = document.getElementById('sheets-url');
  if (!urlInput || !urlInput.value) {
    showToast('Ingrese una URL de Google Sheets', 'warning');
    return;
  }

  var url = urlInput.value.trim();
  if (url.indexOf('docs.google.com/spreadsheets') === -1) {
    showToast('URL de Google Sheets no válida', 'error');
    return;
  }

  showToast('Conectando con Google Sheets...', 'info');

  // Try to fetch as published CSV
  var matches = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (matches && matches[1]) {
    var csvUrl = 'https://docs.google.com/spreadsheets/d/' + matches[1] + '/export?format=csv';

    fetch(csvUrl)
      .then(function(res) {
        if (!res.ok) throw new Error('Error al acceder a la hoja');
        return res.text();
      })
      .then(function(csvText) {
        if (typeof XLSX !== 'undefined') {
          var workbook = XLSX.read(csvText, { type: 'string' });
          var sheet = workbook.Sheets[workbook.SheetNames[0]];
          var jsonData = XLSX.utils.sheet_to_json(sheet);
          parseUploadedData(jsonData);

          if (typeof renderDashboard === 'function') renderDashboard();
          if (typeof updateCharts === 'function') updateCharts();

          updateDataSourceLabel('sheets');
          showToast('Conexión exitosa con Google Sheets', 'success');
        } else {
          showToast('Librería XLSX no disponible', 'warning');
        }
      })
      .catch(function(err) {
        console.error('[components] Sheets error:', err);
        showToast('Error al conectar con Google Sheets. Verifique que esté publicada.', 'error');
      });
  } else {
    showToast('Formato de URL no reconocido', 'error');
  }
}

// ------------------------------------------------------------------
// Close fullscreen modal
// ------------------------------------------------------------------
function closeFullscreen() {
  var modal = document.getElementById('fullscreen-modal');
  if (modal) modal.style.display = 'none';
}

// ------------------------------------------------------------------
// Close report modal
// ------------------------------------------------------------------
function closeReportModal() {
  var modal = document.getElementById('report-modal');
  if (modal) modal.style.display = 'none';
}

// ------------------------------------------------------------------
// Open report modal
// ------------------------------------------------------------------
function openReportModal() {
  var modal = document.getElementById('report-modal');
  if (!modal) return;

  // Populate department options
  var deptOptions = document.getElementById('report-dept-options');
  if (deptOptions) {
    var html = '<button class="report-opt-btn active" data-dept="ALL" onclick="selectReportDept(\'ALL\',this)">Todos</button>';
    DN.DEPARTMENTS.forEach(function(dept) {
      html += '<button class="report-opt-btn" data-dept="' + dept.key + '" onclick="selectReportDept(\'' + dept.key + '\',this)">' + dept.short + '</button>';
    });
    deptOptions.innerHTML = html;
  }

  // Populate indicator checkboxes
  var checks = document.getElementById('report-indicator-checks');
  if (checks) {
    var html = '';
    DN.INDICATORS.forEach(function(ind) {
      html += '<label class="report-checkbox-label">' +
        '<input type="checkbox" checked data-indicator="' + ind.key + '"> ' + ind.name +
      '</label>';
    });
    checks.innerHTML = html;
  }

  modal.style.display = 'flex';
}

// ------------------------------------------------------------------
// Select report format
// ------------------------------------------------------------------
function selectReportFormat(format, btn) {
  var siblings = btn.parentElement.querySelectorAll('.report-opt-btn');
  siblings.forEach(function(s) { s.classList.remove('active'); });
  btn.classList.add('active');
}

// ------------------------------------------------------------------
// Select report department
// ------------------------------------------------------------------
function selectReportDept(dept, btn) {
  var siblings = btn.parentElement.querySelectorAll('.report-opt-btn');
  siblings.forEach(function(s) { s.classList.remove('active'); });
  btn.classList.add('active');
}

// ------------------------------------------------------------------
// Generate report (placeholder)
// ------------------------------------------------------------------
function generateReport() {
  showToast('Generando reporte...', 'info');
  closeReportModal();

  // Determine format
  var formatBtn = document.querySelector('#report-modal .report-opt-btn.active[data-format]');
  var format = formatBtn ? formatBtn.getAttribute('data-format') : 'excel';

  switch (format) {
    case 'excel':
      if (typeof exportExcel === 'function') exportExcel();
      break;
    case 'pdf':
      if (typeof exportPDF === 'function') exportPDF();
      break;
    case 'ppt':
      if (typeof generatePPT === 'function') generatePPT();
      break;
    default:
      if (typeof exportExcel === 'function') exportExcel();
  }
}

// ------------------------------------------------------------------
// Print report
// ------------------------------------------------------------------
function printReport() {
  window.print();
}

// ------------------------------------------------------------------
// Export stubs — these are implemented in export.js but need
// global definitions here in case export.js hasn't loaded yet
// ------------------------------------------------------------------
if (typeof exportExcel === 'undefined') {
  window.exportExcel = function() {
    showToast('Exportando Excel...', 'info');
    if (typeof generateExcelExport === 'function') {
      generateExcelExport();
    } else {
      showToast('Módulo de exportación no disponible', 'warning');
    }
  };
}

if (typeof exportPDF === 'undefined') {
  window.exportPDF = function() {
    showToast('Exportando PDF...', 'info');
    if (typeof generatePDFExport === 'function') {
      generatePDFExport();
    } else {
      showToast('Módulo de exportación no disponible', 'warning');
    }
  };
}

if (typeof generatePPT === 'undefined') {
  window.generatePPT = function() {
    showToast('Generando PowerPoint...', 'info');
    if (typeof generatePPTExport === 'function') {
      generatePPTExport();
    } else {
      showToast('Módulo de exportación no disponible', 'warning');
    }
  };
}

if (typeof exportCSV === 'undefined') {
  window.exportCSV = function() {
    if (!DN.STATE || !DN.STATE.data) {
      showToast('No hay datos para exportar', 'warning');
      return;
    }

    showToast('Exportando CSV...', 'info');

    try {
      var rows = [];
      // Header row
      var header = ['Indicador'];
      DN.DEPARTMENTS.forEach(function(dept) {
        header.push(dept.short + '_S1');
        header.push(dept.short + '_S2');
      });
      rows.push(header.join(','));

      // Data rows
      DN.INDICATORS.forEach(function(ind) {
        var row = [ind.name];
        DN.DEPARTMENTS.forEach(function(dept) {
          var d = (DN.STATE.data[dept.key] || {})[ind.key] || { s1: 0, s2: 0 };
          row.push(d.s1);
          row.push(d.s2);
        });
        rows.push(row.join(','));
      });

      var csv = rows.join('\n');
      var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'DN_Z45_Reporte_' + new Date().toISOString().split('T')[0] + '.csv';
      a.click();
      URL.revokeObjectURL(url);

      showToast('CSV exportado exitosamente', 'success');
    } catch (err) {
      console.error('[components] CSV export error:', err);
      showToast('Error al exportar CSV', 'error');
    }
  };
}

// ------------------------------------------------------------------
// Add CSS for spin animation (used by refresh)
// ------------------------------------------------------------------
(function() {
  var style = document.createElement('style');
  style.textContent = '@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}';
  document.head.appendChild(style);
})();
