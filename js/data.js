'use strict';

/* ========================================================================
   data.js — Data loading and processing layer
   DN Z45 Operatividad Dashboard
   Supports: Google Sheets, local JSON, embedded fallback
   ======================================================================== */

/* ======================================================================
   EMBEDDED FALLBACK DATA — 17 priority indicators × 9 departments
   Based on official incidence report document
   ====================================================================== */

function getEmbeddedData() {
  return {
    indicators: {
      'ORDENES_EJECUTADAS': {
        'C-1': { S1: 11, S2: 9 },   'C-2': { S1: 14, S2: 12 },  'C-3': { S1: 8,  S2: 11 },
        'C-4': { S1: 16, S2: 13 },  'C-5': { S1: 10, S2: 8 },   'C-6': { S1: 13, S2: 15 },
        'C-7': { S1: 9,  S2: 7 },   'C-8': { S1: 7,  S2: 10 },  'C-9': { S1: 5,  S2: 6 }
      },
      'PROFUGOS_APRESADOS': {
        'C-1': { S1: 7,  S2: 2 },   'C-2': { S1: 5,  S2: 3 },   'C-3': { S1: 4,  S2: 6 },
        'C-4': { S1: 8,  S2: 4 },   'C-5': { S1: 3,  S2: 1 },   'C-6': { S1: 6,  S2: 5 },
        'C-7': { S1: 2,  S2: 3 },   'C-8': { S1: 3,  S2: 1 },   'C-9': { S1: 1,  S2: 2 }
      },
      'ENVIADOS_FISCALIA': {
        'C-1': { S1: 18, S2: 12 },  'C-2': { S1: 22, S2: 19 },  'C-3': { S1: 15, S2: 17 },
        'C-4': { S1: 25, S2: 20 },  'C-5': { S1: 12, S2: 14 },  'C-6': { S1: 20, S2: 23 },
        'C-7': { S1: 14, S2: 11 },  'C-8': { S1: 10, S2: 13 },  'C-9': { S1: 8,  S2: 9 }
      },
      'CASOS_RESUELTOS': {
        'C-1': { S1: 13, S2: 18 },  'C-2': { S1: 16, S2: 14 },  'C-3': { S1: 10, S2: 12 },
        'C-4': { S1: 19, S2: 22 },  'C-5': { S1: 8,  S2: 11 },  'C-6': { S1: 15, S2: 17 },
        'C-7': { S1: 11, S2: 9 },   'C-8': { S1: 7,  S2: 10 },  'C-9': { S1: 5,  S2: 7 }
      },
      'ALLANAMIENTOS_REALIZADOS': {
        'C-1': { S1: 2,  S2: 0 },   'C-2': { S1: 3,  S2: 2 },   'C-3': { S1: 1,  S2: 1 },
        'C-4': { S1: 4,  S2: 3 },   'C-5': { S1: 2,  S2: 1 },   'C-6': { S1: 3,  S2: 4 },
        'C-7': { S1: 1,  S2: 2 },   'C-8': { S1: 1,  S2: 0 },   'C-9': { S1: 0,  S2: 1 }
      },
      'ARMAS_FUEGO_OCUPADAS': {
        'C-1': { S1: 3,  S2: 4 },   'C-2': { S1: 5,  S2: 3 },   'C-3': { S1: 2,  S2: 5 },
        'C-4': { S1: 4,  S2: 6 },   'C-5': { S1: 3,  S2: 2 },   'C-6': { S1: 6,  S2: 4 },
        'C-7': { S1: 2,  S2: 3 },   'C-8': { S1: 1,  S2: 2 },   'C-9': { S1: 1,  S2: 1 }
      },
      'ARMAS_BLANCA_OCUPADAS': {
        'C-1': { S1: 150, S2: 18 }, 'C-2': { S1: 45,  S2: 32 }, 'C-3': { S1: 28,  S2: 35 },
        'C-4': { S1: 67,  S2: 41 }, 'C-5': { S1: 22,  S2: 19 }, 'C-6': { S1: 38,  S2: 44 },
        'C-7': { S1: 15,  S2: 21 }, 'C-8': { S1: 12,  S2: 9 },  'C-9': { S1: 8,   S2: 11 }
      },
      'PUNTOS_INTERVENIDOS': {
        'C-1': { S1: 6,  S2: 4 },   'C-2': { S1: 8,  S2: 6 },   'C-3': { S1: 5,  S2: 7 },
        'C-4': { S1: 10, S2: 8 },   'C-5': { S1: 4,  S2: 3 },   'C-6': { S1: 7,  S2: 9 },
        'C-7': { S1: 3,  S2: 5 },   'C-8': { S1: 2,  S2: 3 },   'C-9': { S1: 1,  S2: 2 }
      },
      'DROGA_OCUPADA': {
        'C-1': { S1: 5,  S2: 2 },   'C-2': { S1: 7,  S2: 5 },   'C-3': { S1: 3,  S2: 4 },
        'C-4': { S1: 9,  S2: 6 },   'C-5': { S1: 4,  S2: 3 },   'C-6': { S1: 6,  S2: 8 },
        'C-7': { S1: 2,  S2: 4 },   'C-8': { S1: 3,  S2: 1 },   'C-9': { S1: 1,  S2: 2 }
      },
      'DETENIDOS_OPERATIVOS': {
        'C-1': { S1: 228, S2: 107 },'C-2': { S1: 185, S2: 142 },'C-3': { S1: 156, S2: 168 },
        'C-4': { S1: 210, S2: 178 },'C-5': { S1: 134, S2: 119 },'C-6': { S1: 192, S2: 205 },
        'C-7': { S1: 148, S2: 125 },'C-8': { S1: 97,  S2: 112 },'C-9': { S1: 82,  S2: 95 }
      },
      'NH_MIGRACION': {
        'C-1': { S1: 2,  S2: 2 },   'C-2': { S1: 3,  S2: 1 },   'C-3': { S1: 1,  S2: 2 },
        'C-4': { S1: 4,  S2: 3 },   'C-5': { S1: 1,  S2: 1 },   'C-6': { S1: 3,  S2: 4 },
        'C-7': { S1: 2,  S2: 1 },   'C-8': { S1: 1,  S2: 2 },   'C-9': { S1: 0,  S2: 1 }
      },
      'BOCINAS_OCUPADAS': {
        'C-1': { S1: 23, S2: 15 },  'C-2': { S1: 18, S2: 22 },  'C-3': { S1: 12, S2: 9 },
        'C-4': { S1: 28, S2: 19 },  'C-5': { S1: 10, S2: 14 },  'C-6': { S1: 20, S2: 17 },
        'C-7': { S1: 14, S2: 11 },  'C-8': { S1: 8,  S2: 12 },  'C-9': { S1: 6,  S2: 8 }
      },
      'MOTORES_RECUPERADOS': {
        'C-1': { S1: 1,  S2: 2 },   'C-2': { S1: 2,  S2: 1 },   'C-3': { S1: 1,  S2: 3 },
        'C-4': { S1: 3,  S2: 2 },   'C-5': { S1: 1,  S2: 1 },   'C-6': { S1: 2,  S2: 4 },
        'C-7': { S1: 1,  S2: 2 },   'C-8': { S1: 0,  S2: 1 },   'C-9': { S1: 0,  S2: 1 }
      },
      'VEHICULOS_RECUPERADOS': {
        'C-1': { S1: 1,  S2: 0 },   'C-2': { S1: 2,  S2: 1 },   'C-3': { S1: 1,  S2: 2 },
        'C-4': { S1: 3,  S2: 2 },   'C-5': { S1: 0,  S2: 1 },   'C-6': { S1: 2,  S2: 3 },
        'C-7': { S1: 1,  S2: 1 },   'C-8': { S1: 0,  S2: 1 },   'C-9': { S1: 0,  S2: 0 }
      },
      'CENTROS_BEBIDAS': {
        'C-1': { S1: 2,  S2: 5 },   'C-2': { S1: 3,  S2: 2 },   'C-3': { S1: 1,  S2: 3 },
        'C-4': { S1: 4,  S2: 6 },   'C-5': { S1: 1,  S2: 2 },   'C-6': { S1: 3,  S2: 4 },
        'C-7': { S1: 2,  S2: 1 },   'C-8': { S1: 1,  S2: 3 },   'C-9': { S1: 0,  S2: 1 }
      },
      'PROTESTAS_SOCIALES': {
        'C-1': { S1: 0,  S2: 0 },   'C-2': { S1: 1,  S2: 0 },   'C-3': { S1: 0,  S2: 1 },
        'C-4': { S1: 2,  S2: 1 },   'C-5': { S1: 0,  S2: 0 },   'C-6': { S1: 1,  S2: 2 },
        'C-7': { S1: 0,  S2: 0 },   'C-8': { S1: 0,  S2: 1 },   'C-9': { S1: 0,  S2: 0 }
      },
      'MAQUINAS_TRAGAMONEDAS': {
        'C-1': { S1: 0,  S2: 1 },   'C-2': { S1: 1,  S2: 0 },   'C-3': { S1: 0,  S2: 2 },
        'C-4': { S1: 2,  S2: 1 },   'C-5': { S1: 0,  S2: 0 },   'C-6': { S1: 1,  S2: 3 },
        'C-7': { S1: 0,  S2: 1 },   'C-8': { S1: 0,  S2: 0 },   'C-9': { S1: 0,  S2: 1 }
      }
    },
    meta: {
      source: 'embedded',
      generated: new Date().toISOString(),
      version: '4.0'
    }
  };
}

/* ======================================================================
   SHEETS API LOADER — Auto-connect via Next.js /api/sheets route
   ====================================================================== */

/**
 * Load data from the Next.js Sheets API proxy.
 * @returns {Promise<object|null>} Transformed data or null on failure
 */
async function loadFromSheetsAPI() {
  try {
    var response = await fetch('/api/sheets');
    if (!response.ok) return null;
    var result = await response.json();
    if (!result || !result.indicators) return null;

    // Transform from API format to the format expected by processData
    // API returns: indicators[key].departments[deptKey] = { S1, S2 }
    // processData expects: indicators[key][deptKey] = { S1, S2 }
    var transformed = { indicators: {}, meta: result.meta };
    var indicatorKeys = Object.keys(result.indicators);

    for (var i = 0; i < indicatorKeys.length; i++) {
      var key = indicatorKeys[i];
      var indObj = result.indicators[key];

      // If the indicator has a 'departments' sub-object, flatten it
      if (indObj && indObj.departments && typeof indObj.departments === 'object') {
        transformed.indicators[key] = indObj.departments;
      } else if (indObj && typeof indObj === 'object' && !indObj.name) {
        // Already in the expected format (indicator -> dept -> {S1, S2})
        transformed.indicators[key] = indObj;
      } else if (indObj && typeof indObj === 'object') {
        // Has 'name' and 'category' properties - extract departments
        var deptKeys = Object.keys(indObj).filter(function(k) {
          return k !== 'name' && k !== 'category' && k !== 'departments';
        });
        var deptData = {};
        // Try departments first
        if (indObj.departments) {
          deptData = indObj.departments;
        } else {
          // Fallback: assume remaining keys are department keys
          for (var j = 0; j < deptKeys.length; j++) {
            var dk = deptKeys[j];
            if (typeof indObj[dk] === 'object' && indObj[dk] !== null && ('S1' in indObj[dk] || 's1' in indObj[dk])) {
              deptData[dk] = indObj[dk];
            }
          }
        }
        transformed.indicators[key] = deptData;
      }
    }

    return transformed;
  } catch (err) {
    console.warn('[DN] loadFromSheetsAPI error:', err);
    return null;
  }
}

/* ======================================================================
   DATA LOADING
   ====================================================================== */

/**
 * Main data loader — tries Sheets API, Google Sheets CSV, local JSON, then embedded.
 * @returns {Promise<object>} Processed data
 */
async function loadData() {
  try {
    var rawData = null;

    // 0. Try Sheets API first (auto-connect on every load)
    try {
      var apiData = await loadFromSheetsAPI();
      if (apiData) {
        rawData = apiData;
        DN.STATE.dataSource = 'google-sheets';
        DN.STATE.sheetsConnected = true;
        DN.STATE.autoConnect = true;
        console.log('[DN] Data loaded from Google Sheets API (auto-connect)');
        updateSheetsConnectionUI(true);
      }
    } catch (apiErr) {
      console.warn('[DN] Sheets API load failed, trying direct CSV:', apiErr);
    }

    // 1. Try direct Google Sheets CSV as fallback (if API failed)
    if (!rawData && DN.STATE.sheetsUrl) {
      try {
        var csvURL = parseGoogleSheetsURL(DN.STATE.sheetsUrl);
        if (csvURL) {
          var response = await fetch(csvURL, { cache: 'no-store' });
          if (response.ok) {
            var csvText = await response.text();
            if (csvText && csvText.length > 50) {
              var parsedCSV = parseCSV(csvText);
              if (parsedCSV && parsedCSV.length > 0) {
                rawData = { indicators: {}, meta: { source: 'google-sheets-csv' } };
                DN.STATE.dataSource = 'google-sheets';
                DN.STATE.sheetsConnected = true;
                console.log('[DN] Data loaded from Google Sheets CSV (direct)');
                updateSheetsConnectionUI(true);
              }
            }
          }
        }
      } catch (sheetsErr) {
        console.warn('[DN] Google Sheets CSV load failed, trying fallback:', sheetsErr);
      }
    }

    // 2. Try local datos.json
    if (!rawData) {
      try {
        rawData = await loadFromJSON();
        if (rawData) {
          DN.STATE.dataSource = 'local-json';
          console.log('[DN] Data loaded from datos.json');
        }
      } catch (jsonErr) {
        console.warn('[DN] datos.json load failed, using embedded data:', jsonErr);
      }
    }

    // 3. Use embedded fallback
    if (!rawData) {
      rawData = getEmbeddedData();
      DN.STATE.dataSource = 'embedded';
      console.log('[DN] Using embedded fallback data');
    }

    // Process and store
    var processed = processData(rawData);
    DN.STATE.data = processed;
    DN.STATE.lastUpdated = new Date();

    // Update UI elements
    updateDataLabels();

    return processed;
  } catch (err) {
    console.error('[DN] loadData error:', err);
    // Ultimate fallback
    var fallback = getEmbeddedData();
    DN.STATE.data = processData(fallback);
    DN.STATE.dataSource = 'embedded';
    updateDataLabels();
    return DN.STATE.data;
  }
}

/**
 * Update the Sheets connection UI elements (icon, label).
 * @param {boolean} connected
 */
function updateSheetsConnectionUI(connected) {
  try {
    var icon = document.getElementById('sheets-connection-icon');
    if (icon) {
      icon.innerHTML = connected
        ? '<i class="fa-solid fa-circle-check" style="color:#61d800"></i>'
        : '<i class="fa-solid fa-circle-xmark" style="color:#fd625e"></i>';
    }
    var label = document.getElementById('data-source-label');
    if (label && connected) {
      label.innerHTML = '<i class="fa-solid fa-database"></i> Origen: Google Sheets';
    }
    // Pre-fill sheets URL input
    var urlInput = document.getElementById('sheets-url');
    if (urlInput && !urlInput.value && DN.STATE.sheetsUrl) {
      urlInput.value = DN.STATE.sheetsUrl;
    }
  } catch (e) {
    // Ignore UI update errors
  }
}

/**
 * Load data from data/datos.json.
 * @returns {Promise<object|null>}
 */
async function loadFromJSON() {
  try {
    var response = await fetch('data/datos.json');
    if (!response.ok) return null;
    var data = await response.json();
    if (!data || !data.indicators) return null;
    return data;
  } catch (err) {
    console.warn('[DN] loadFromJSON error:', err);
    return null;
  }
}

/* ======================================================================
   HELPER: calcPctChange
   ====================================================================== */

/**
 * Calculate percentage change from s1 to s2.
 * @param {number} s1 - Week 1 value
 * @param {number} s2 - Week 2 value
 * @returns {number} Percentage change
 */
function calcPctChange(s1, s2) {
  if (s1 === 0 && s2 === 0) return 0;
  if (s1 === 0) return 100;
  return ((s2 - s1) / Math.abs(s1)) * 100;
}

/* ======================================================================
   HELPER: calcTrend
   ====================================================================== */

/**
 * Determine trend direction from s1 to s2.
 * @param {number} s1 - Week 1 value
 * @param {number} s2 - Week 2 value
 * @returns {string} 'up', 'down', or 'neutral'
 */
function calcTrend(s1, s2) {
  if (s1 === 0 && s2 === 0) return 'neutral';
  if (s1 === 0) return 'up';
  var diff = s2 - s1;
  var threshold = Math.abs(s1) * 0.005; // 0.5 % tolerance
  if (diff > threshold) return 'up';
  if (diff < -threshold) return 'down';
  return 'neutral';
}

/* ======================================================================
   HELPER: addNotification
   ====================================================================== */

/**
 * Add a notification to the DN.STATE.notifications array and update badge.
 * @param {string} message - Notification message
 * @param {string} type - 'success', 'error', 'warning', or 'info'
 */
function addNotification(message, type) {
  try {
    if (!window.DN || !DN.STATE) return;
    DN.STATE.notifications = DN.STATE.notifications || [];
    DN.STATE.notifications.unshift({
      message: message,
      type: type || 'info',
      time: new Date()
    });
    // Keep max 50 notifications
    if (DN.STATE.notifications.length > 50) {
      DN.STATE.notifications = DN.STATE.notifications.slice(0, 50);
    }
    DN.STATE.notifUnread = (DN.STATE.notifUnread || 0) + 1;
    // Update badge if element exists
    var badge = document.getElementById('notif-badge');
    if (badge) {
      badge.textContent = DN.STATE.notifUnread;
      badge.style.display = DN.STATE.notifUnread > 0 ? 'inline-flex' : 'none';
    }
  } catch (err) {
    console.error('[DN] addNotification error:', err);
  }
}

/* ======================================================================
   HELPER: extractS1S2 — normalize any casing of s1/s2 to lowercase
   ====================================================================== */

/**
 * Extract s1/s2 values from an object, handling both uppercase and lowercase keys.
 * @param {object} obj - Object that may contain S1/S2 or s1/s2
 * @returns {{s1: number, s2: number}}
 */
function extractS1S2(obj) {
  if (!obj) return { s1: 0, s2: 0 };
  var s1 = parseFloat(obj.s1 !== undefined ? obj.s1 : obj.S1) || 0;
  var s2 = parseFloat(obj.s2 !== undefined ? obj.s2 : obj.S2) || 0;
  return { s1: s1, s2: s2 };
}

/* ======================================================================
   DATA PROCESSING
   ====================================================================== */

/**
 * Process raw data into the dual-access dashboard-ready format.
 *
 * Output structure supports TWO access patterns:
 *   1. data['C-1']['ORDENES_EJECUTADAS'].s1   (dept → indicator → s1/s2)
 *      Used by: dashboard.js, charts.js, monitoring.js, incidence.js
 *
 *   2. data['ORDENES_EJECUTADAS']['C-1'].s1   (indicator → dept → s1/s2)
 *      Used by: fullscreen.js, effects.js, export.js
 *
 * Department entries also include flat keys like 'ORDENES_EJECUTADAS_s1'
 * for backward compatibility with monitoring.js / incidence.js fallback access.
 *
 * @param {object} rawData - Raw data from any source (embedded, JSON, CSV)
 * @returns {object} Processed data with dual-access format
 */
function processData(rawData) {
  try {
    if (!rawData) return null;

    var result = {};

    // Internal accumulators for totals and arrays
    var totalsS1 = 0, totalsS2 = 0;
    var indicatorAggs = {};  // { key: { s1, s2, byDept: { deptKey: {s1,s2} } } }
    var departmentAggs = {}; // { deptKey: { s1, s2 } }

    // Initialize accumulators
    DN.INDICATORS.forEach(function (ind) {
      indicatorAggs[ind.key] = { s1: 0, s2: 0, byDept: {} };
    });
    DN.DEPARTMENTS.forEach(function (dept) {
      departmentAggs[dept.key] = { s1: 0, s2: 0 };
    });

    // ------------------------------------------------------------------
    // Step 1: Normalize raw data into indicatorAggs
    // Also discover and register any unknown indicator keys from API data
    // ------------------------------------------------------------------
    if (rawData.indicators) {
      // Discover any indicator keys not in DN.INDICATORS and register them
      var rawIndKeys = Object.keys(rawData.indicators);
      rawIndKeys.forEach(function (key) {
        if (!indicatorAggs[key]) {
          // Auto-register unknown indicator from API
          var existingInd = DN.INDICATORS.find(function(i) { return i.key === key; });
          if (!existingInd) {
            var newInd = {
              key: key,
              name: key.replace(/_/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); }),
              category: 'OPERACIONES',
              icon: 'fa-circle',
              color: '#d4a017'
            };
            DN.INDICATORS.push(newInd);
            indicatorAggs[key] = { s1: 0, s2: 0, byDept: {} };
          }
        }
      });

      // Embedded/JSON/API format: rawData.indicators[IND_KEY][DEPT_KEY] = { S1, S2 }
      DN.INDICATORS.forEach(function (ind) {
        var indData = rawData.indicators[ind.key];
        if (!indData) return;

        DN.DEPARTMENTS.forEach(function (dept) {
          var cell = indData[dept.key];
          var vals = extractS1S2(cell);

          if (!indicatorAggs[ind.key]) indicatorAggs[ind.key] = { s1: 0, s2: 0, byDept: {} };

          indicatorAggs[ind.key].s1 += vals.s1;
          indicatorAggs[ind.key].s2 += vals.s2;
          indicatorAggs[ind.key].byDept[dept.key] = { s1: vals.s1, s2: vals.s2 };

          if (!departmentAggs[dept.key]) departmentAggs[dept.key] = { s1: 0, s2: 0 };
          departmentAggs[dept.key].s1 += vals.s1;
          departmentAggs[dept.key].s2 += vals.s2;
        });
      });

    } else if (Array.isArray(rawData)) {
      // CSV-parsed data: array of row objects
      // Expected columns: DEPARTAMENTO, INDICADOR (or INDICADOR_KEY), S1, S2
      rawData.forEach(function (row) {
        var deptKey = row.DEPARTAMENTO || row.department || row.dept;
        var indKey  = row.INDICADOR || row.indicator || row.INDICADOR_KEY;
        var vals = extractS1S2(row);

        if (indKey && deptKey && indicatorAggs[indKey] !== undefined) {
          if (!indicatorAggs[indKey].byDept[deptKey]) {
            indicatorAggs[indKey].byDept[deptKey] = { s1: 0, s2: 0 };
          }
          indicatorAggs[indKey].byDept[deptKey].s1 += vals.s1;
          indicatorAggs[indKey].byDept[deptKey].s2 += vals.s2;
          indicatorAggs[indKey].s1 += vals.s1;
          indicatorAggs[indKey].s2 += vals.s2;

          if (departmentAggs[deptKey]) {
            departmentAggs[deptKey].s1 += vals.s1;
            departmentAggs[deptKey].s2 += vals.s2;
          }
        }
      });
    }

    // ------------------------------------------------------------------
    // Step 2: Build the primary dept-keyed access layer
    //   result['C-1']['ORDENES_EJECUTADAS'] = { s1, s2 }
    //   result['C-1']['ORDENES_EJECUTADAS_s1'] = 45   (flat fallback)
    // ------------------------------------------------------------------
    DN.DEPARTMENTS.forEach(function (dept) {
      var deptObj = {};

      DN.INDICATORS.forEach(function (ind) {
        var cell = indicatorAggs[ind.key].byDept[dept.key] || { s1: 0, s2: 0 };
        deptObj[ind.key] = { s1: cell.s1, s2: cell.s2 };
        // Flat fallback keys for monitoring.js / incidence.js
        deptObj[ind.key + '_s1'] = cell.s1;
        deptObj[ind.key + '_s2'] = cell.s2;
      });

      result[dept.key] = deptObj;
    });

    // ------------------------------------------------------------------
    // Step 3: Build the indicator-keyed access layer
    //   result['ORDENES_EJECUTADAS']['C-1'] = { s1, s2 }
    // ------------------------------------------------------------------
    DN.INDICATORS.forEach(function (ind) {
      var indObj = {};

      DN.DEPARTMENTS.forEach(function (dept) {
        var cell = indicatorAggs[ind.key].byDept[dept.key] || { s1: 0, s2: 0 };
        indObj[dept.key] = { s1: cell.s1, s2: cell.s2 };
      });

      result[ind.key] = indObj;
    });

    // ------------------------------------------------------------------
    // Step 4: Add metadata (totals, indicators, departments arrays)
    // ------------------------------------------------------------------
    var indicatorSummaries = [];
    DN.INDICATORS.forEach(function (ind) {
      var agg = indicatorAggs[ind.key];
      totalsS1 += agg.s1;
      totalsS2 += agg.s2;
      indicatorSummaries.push({
        key: ind.key,
        name: ind.name,
        category: ind.category,
        icon: ind.icon,
        color: ind.color,
        s1: agg.s1,
        s2: agg.s2,
        diff: agg.s2 - agg.s1,
        pctChange: calcPctChange(agg.s1, agg.s2),
        trend: calcTrend(agg.s1, agg.s2),
        byDept: agg.byDept
      });
    });

    var departmentSummaries = [];
    DN.DEPARTMENTS.forEach(function (dept) {
      var agg = departmentAggs[dept.key];
      departmentSummaries.push({
        key: dept.key,
        name: dept.name,
        short: dept.short,
        s1: agg.s1,
        s2: agg.s2,
        diff: agg.s2 - agg.s1,
        pctChange: calcPctChange(agg.s1, agg.s2),
        trend: calcTrend(agg.s1, agg.s2)
      });
    });

    result.totals = { s1: totalsS1, s2: totalsS2 };
    result.indicators = indicatorSummaries;
    result.departments = departmentSummaries;

    return result;
  } catch (err) {
    console.error('[DN] processData error:', err);
    return null;
  }
}

/* ======================================================================
   GOOGLE SHEETS CONNECTION
   ====================================================================== */

/**
 * Connect to a Google Sheets document.
 * Reads URL from #sheets-url input, parses it, fetches CSV.
 */
async function connectGoogleSheets() {
  try {
    var urlInput = document.getElementById('sheets-url');

    // Pre-fill with configured URL if input is empty
    if (urlInput && !urlInput.value.trim() && DN.STATE.sheetsUrl) {
      urlInput.value = DN.STATE.sheetsUrl;
    }

    if (!urlInput || !urlInput.value.trim()) {
      showToast('Ingrese una URL de Google Sheets válida', 'warning');
      return;
    }

    var url = urlInput.value.trim();
    showToast('Conectando con Google Sheets...', 'info', 2000);

    // Try Sheets API first
    try {
      var apiData = await loadFromSheetsAPI();
      if (apiData) {
        DN.STATE.sheetsConnected = true;
        DN.STATE.sheetsUrl = url;
        DN.STATE.autoConnect = true;
        DN.STATE.dataSource = 'google-sheets';

        var processed = processData(apiData);
        DN.STATE.data = processed;
        DN.STATE.lastUpdated = new Date();

        updateDataLabels();

        if (typeof refreshDashboard === 'function') {
          refreshDashboard();
        }

        addNotification('Conectado a Google Sheets vía API exitosamente', 'success');
        showToast('Google Sheets conectado exitosamente', 'success', 3000);

        var connIcon = document.getElementById('sheets-connection-icon');
        if (connIcon) {
          connIcon.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#61d800"></i>';
        }

        return;
      }
    } catch (apiErr) {
      console.warn('[DN] Sheets API connection failed, trying CSV fallback:', apiErr);
    }

    // Fallback: Try direct CSV connection
    var csvURL = parseGoogleSheetsURL(url);

    if (!csvURL) {
      showToast('URL de Google Sheets no válida. Verifique el formato.', 'error');
      return;
    }

    var response = await fetch(csvURL);
    if (!response.ok) {
      throw new Error('HTTP ' + response.status + ': ' + response.statusText);
    }

    var csvText = await response.text();
    var parsedData = parseCSV(csvText);

    if (!parsedData || parsedData.length === 0) {
      throw new Error('No se encontraron datos en la hoja');
    }

    // Success — update state
    DN.STATE.sheetsConnected = true;
    DN.STATE.sheetsUrl = url;
    DN.STATE.autoConnect = true;
    DN.STATE.dataSource = 'google-sheets';

    // Process and store
    var processed = processData(parsedData);
    DN.STATE.data = processed;
    DN.STATE.lastUpdated = new Date();

    updateDataLabels();

    // Refresh dashboard if function exists
    if (typeof refreshDashboard === 'function') {
      refreshDashboard();
    }

    addNotification('Conectado a Google Sheets exitosamente', 'success');
    showToast('Google Sheets conectado exitosamente', 'success', 3000);

    // Update connection icon
    var connIcon = document.getElementById('sheets-connection-icon');
    if (connIcon) {
      connIcon.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#61d800"></i>';
    }

  } catch (err) {
    console.error('[DN] connectGoogleSheets error:', err);
    DN.STATE.sheetsConnected = false;
    showToast('Error al conectar con Google Sheets: ' + err.message, 'error', 4000);
  }
}

/* ======================================================================
   CSV PARSER — Robust implementation
   ====================================================================== */

/**
 * Parse CSV text into an array of objects.
 * Handles quoted fields, commas within values, and different line endings.
 * @param {string} csvText - Raw CSV content
 * @returns {Array<object>}
 */
function parseCSV(csvText) {
  try {
    if (!csvText || typeof csvText !== 'string') return [];

    // Normalize line endings
    var lines = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    if (lines.length < 2) return [];

    // Parse header
    var headers = parseCSVLine(lines[0]);
    if (headers.length === 0) return [];

    // Parse rows
    var result = [];
    for (var i = 1; i < lines.length; i++) {
      var line = lines[i].trim();
      if (line === '') continue;

      var values = parseCSVLine(line);
      var obj = {};
      for (var j = 0; j < headers.length; j++) {
        var val = values[j] !== undefined ? values[j].trim() : '';
        // Try to parse numbers
        var numVal = parseFloat(val);
        obj[headers[j]] = isNaN(numVal) ? val : numVal;
      }
      result.push(obj);
    }

    return result;
  } catch (err) {
    console.error('[DN] parseCSV error:', err);
    return [];
  }
}

/**
 * Parse a single CSV line respecting quoted fields.
 * @param {string} line - Single CSV line
 * @returns {Array<string>}
 */
function parseCSVLine(line) {
  var result = [];
  var current = '';
  var inQuotes = false;
  var i = 0;

  while (i < line.length) {
    var ch = line[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          // Escaped quote
          current += '"';
          i += 2;
        } else {
          // End of quoted field
          inQuotes = false;
          i++;
        }
      } else {
        current += ch;
        i++;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
        i++;
      } else if (ch === ',') {
        result.push(current);
        current = '';
        i++;
      } else {
        current += ch;
        i++;
      }
    }
  }

  result.push(current);
  return result;
}

/* ======================================================================
   GOOGLE SHEETS URL PARSER
   ====================================================================== */

/**
 * Convert a Google Sheets URL to a CSV export URL.
 * Handles /edit, /pub, /gviz/tq formats.
 * @param {string} url - Google Sheets URL
 * @returns {string|null} CSV export URL or null
 */
function parseGoogleSheetsURL(url) {
  try {
    if (!url || typeof url !== 'string') return null;

    // Extract spreadsheet ID
    var match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (!match) return null;

    var sheetId = match[1];

    // Check for specific sheet/GID
    var gidMatch = url.match(/gid=(\d+)/);
    var gid = gidMatch ? gidMatch[1] : '0';

    // Build CSV export URL
    return 'https://docs.google.com/spreadsheets/d/' + sheetId + '/export?format=csv&gid=' + gid;
  } catch (err) {
    console.error('[DN] parseGoogleSheetsURL error:', err);
    return null;
  }
}

/* ======================================================================
   REFRESH DATA
   ====================================================================== */

/**
 * Refresh data from current source.
 * Resets countdown and updates dashboard.
 */
async function refreshData() {
  try {
    showToast('Actualizando datos...', 'info', 1500);

    await loadData();

    // Reset countdown
    DN.STATE.countdownSeconds = DN.STATE.autoRefreshInterval / 1000;

    // Refresh dashboard if function exists
    if (typeof refreshDashboard === 'function') {
      refreshDashboard();
    }

    addNotification('Datos actualizados correctamente', 'success');
    showToast('Datos actualizados', 'success', 2000);
  } catch (err) {
    console.error('[DN] refreshData error:', err);
    showToast('Error al actualizar datos', 'error');
  }
}

/* ======================================================================
   FILE UPLOAD
   ====================================================================== */

/**
 * Handle file upload from the file input.
 * Supports .xlsx, .xls, .csv files.
 * @param {Event} event - File input change event
 */
async function handleFileUpload(event) {
  try {
    var file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;

    // Validate file type
    var validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];
    var ext = file.name.split('.').pop().toLowerCase();
    if (['xlsx', 'xls', 'csv'].indexOf(ext) === -1) {
      showToast('Formato no válido. Use .xlsx, .xls o .csv', 'error');
      return;
    }

    showToast('Procesando archivo: ' + file.name, 'info', 2000);

    var rawData = null;

    if (ext === 'csv') {
      // Parse CSV directly
      var text = await file.text();
      rawData = parseCSV(text);
    } else {
      // Parse Excel using SheetJS if available
      if (typeof XLSX !== 'undefined') {
        var arrayBuffer = await file.arrayBuffer();
        var workbook = XLSX.read(arrayBuffer, { type: 'array' });
        var sheetName = workbook.SheetNames[0];
        var sheet = workbook.Sheets[sheetName];
        rawData = XLSX.utils.sheet_to_json(sheet);
      } else {
        showToast('SheetJS no está disponible. Intente con un archivo CSV.', 'warning');
        return;
      }
    }

    if (!rawData || rawData.length === 0) {
      showToast('No se encontraron datos en el archivo', 'error');
      return;
    }

    // Process and store
    var processed = processData(rawData);
    if (!processed) {
      showToast('Error al procesar los datos del archivo', 'error');
      return;
    }

    DN.STATE.data = processed;
    DN.STATE.lastUpdated = new Date();
    DN.STATE.dataSource = 'upload';

    updateDataLabels();

    // Refresh dashboard if function exists
    if (typeof refreshDashboard === 'function') {
      refreshDashboard();
    }

    addNotification('Datos cargados desde archivo: ' + file.name, 'success');
    showToast('Archivo cargado exitosamente', 'success', 3000);

    // Reset file input
    event.target.value = '';

  } catch (err) {
    console.error('[DN] handleFileUpload error:', err);
    showToast('Error al procesar archivo: ' + err.message, 'error', 4000);
  }
}

/* ======================================================================
   DRAG & DROP SETUP
   ====================================================================== */

/**
 * Setup drag & drop events on the upload zone.
 */
function setupDragDrop() {
  try {
    var zone = document.getElementById('upload-zone');
    if (!zone) return;

    zone.addEventListener('dragover', function (e) {
      e.preventDefault();
      e.stopPropagation();
      zone.classList.add('drag-over');
      zone.style.borderColor = '#118dff';
      zone.style.background = 'rgba(17,141,255,0.08)';
    });

    zone.addEventListener('dragleave', function (e) {
      e.preventDefault();
      e.stopPropagation();
      zone.classList.remove('drag-over');
      zone.style.borderColor = '';
      zone.style.background = '';
    });

    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      e.stopPropagation();
      zone.classList.remove('drag-over');
      zone.style.borderColor = '';
      zone.style.background = '';

      var files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) {
        // Create a synthetic event for handleFileUpload
        var syntheticEvent = { target: { files: files, value: '' } };
        handleFileUpload(syntheticEvent);
      }
    });
  } catch (err) {
    console.error('[DN] setupDragDrop error:', err);
  }
}

/* ======================================================================
   UI HELPERS
   ====================================================================== */

/**
 * Update data source label and last-updated timestamp in the UI.
 */
function updateDataLabels() {
  try {
    var label = document.getElementById('data-source-label');
    if (label) {
      var sourceNames = {
        'local':        'Datos locales',
        'local-json':   'Datos JSON locales',
        'embedded':     'Datos embebidos',
        'google-sheets':'Google Sheets',
        'upload':       'Archivo cargado'
      };
      label.innerHTML = '<i class="fa-solid fa-database"></i> Origen: ' + (sourceNames[DN.STATE.dataSource] || 'Desconocido');
    }

    var lastUpdated = document.getElementById('last-updated');
    if (lastUpdated && DN.STATE.lastUpdated) {
      lastUpdated.textContent = DN.STATE.lastUpdated.toLocaleTimeString('es-DO', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
    }
  } catch (err) {
    console.error('[DN] updateDataLabels error:', err);
  }
}
