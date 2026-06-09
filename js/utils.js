'use strict';

/* ========================================================================
   utils.js — General-purpose utility functions
   DN Z45 Operatividad Dashboard
   ======================================================================== */

/**
 * Debounce — delays invocation until after `delay` ms of inactivity.
 * @param {Function} fn   - Function to debounce
 * @param {number}   delay - Milliseconds to wait
 * @returns {Function}
 */
function debounce(fn, delay) {
  var timer = null;
  return function () {
    var ctx = this;
    var args = arguments;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      fn.apply(ctx, args);
    }, delay);
  };
}

/**
 * Throttle — ensures fn runs at most once every `limit` ms.
 * @param {Function} fn    - Function to throttle
 * @param {number}   limit - Minimum interval in ms
 * @returns {Function}
 */
function throttle(fn, limit) {
  var lastTime = 0;
  var timer = null;
  return function () {
    var ctx = this;
    var args = arguments;
    var now = Date.now();
    var remaining = limit - (now - lastTime);
    if (remaining <= 0) {
      if (timer) { clearTimeout(timer); timer = null; }
      lastTime = now;
      fn.apply(ctx, args);
    } else if (!timer) {
      timer = setTimeout(function () {
        lastTime = Date.now();
        timer = null;
        fn.apply(ctx, args);
      }, remaining);
    }
  };
}

/**
 * Format a number with thousand separators (commas).
 * @param {number} n
 * @returns {string}
 */
function formatNumber(n) {
  if (n === null || n === undefined || isNaN(n)) return '0';
  var parts = Number(n).toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

/**
 * Calculate trend direction based on S1 vs S2 values.
 * Returns 'up', 'down', or 'neutral'.
 * @param {number} s1 - Week 1 value
 * @param {number} s2 - Week 2 value
 * @returns {string}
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

/**
 * Calculate percentage change from S1 to S2.
 * Returns a number (can be negative or Infinity).
 * @param {number} s1 - Week 1 value
 * @param {number} s2 - Week 2 value
 * @returns {number}
 */
function calcPctChange(s1, s2) {
  if (s1 === 0 && s2 === 0) return 0;
  if (s1 === 0) return 100;
  return ((s2 - s1) / Math.abs(s1)) * 100;
}

/**
 * Get indicator definition by key.
 * @param {string} key - Indicator key e.g. 'ORDENES_EJECUTADAS'
 * @returns {object|null}
 */
function getIndicator(key) {
  if (!DN || !DN.INDICATORS) return null;
  for (var i = 0; i < DN.INDICATORS.length; i++) {
    if (DN.INDICATORS[i].key === key) return DN.INDICATORS[i];
  }
  return null;
}

/**
 * Get department definition by key.
 * @param {string} key - Department key e.g. 'C-1'
 * @returns {object|null}
 */
function getDept(key) {
  if (!DN || !DN.DEPARTMENTS) return null;
  for (var i = 0; i < DN.DEPARTMENTS.length; i++) {
    if (DN.DEPARTMENTS[i].key === key) return DN.DEPARTMENTS[i];
  }
  return null;
}

/**
 * Animate a counter element from 0 to `target` over `duration` ms.
 * Uses requestAnimationFrame for smooth animation.
 * @param {HTMLElement} element  - DOM element to update
 * @param {number}      target  - Target number
 * @param {number}      duration - Animation duration in ms (default 800)
 */
function animateCounter(element, target, duration) {
  if (!element) return;
  duration = duration || 800;

  // For percentage values (CUMPLIMIENTO), show one decimal
  var isPercent = element.id && element.id.indexOf('cumpl') !== -1;
  var start = 0;
  var startTime = null;

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    var progress = Math.min((timestamp - startTime) / duration, 1);
    // Ease-out cubic
    var eased = 1 - Math.pow(1 - progress, 3);
    var current = Math.round(start + (target - start) * eased * 100) / 100;

    if (isPercent) {
      element.textContent = current.toFixed(1) + '%';
    } else {
      element.textContent = formatNumber(Math.round(current));
    }

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      // Ensure final value is exact
      if (isPercent) {
        element.textContent = Number(target).toFixed(1) + '%';
      } else {
        element.textContent = formatNumber(Math.round(target));
      }
    }
  }

  requestAnimationFrame(step);
}

/**
 * Sanitize a string to prevent XSS (strip HTML tags).
 * @param {string} str - Raw string
 * @returns {string}
 */
function sanitize(str) {
  if (typeof str !== 'string') return '';
  var div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/**
 * Safely get a nested property from an object.
 * @param {object} obj      - Source object
 * @param {string} path     - Dot-separated path e.g. 'a.b.c'
 * @param {*}      fallback - Default value if path not found
 * @returns {*}
 */
function safeGet(obj, path, fallback) {
  if (fallback === undefined) fallback = null;
  if (!obj || typeof path !== 'string') return fallback;
  var keys = path.split('.');
  var current = obj;
  for (var i = 0; i < keys.length; i++) {
    if (current === null || current === undefined) return fallback;
    current = current[keys[i]];
  }
  return (current === undefined || current === null) ? fallback : current;
}

/**
 * Calculate ISO week number of the year for a given date.
 * @param {Date} date
 * @returns {number}
 */
function getWeekNumber(date) {
  if (!date) date = new Date();
  var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  var dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

/**
 * Get Monday and Sunday of the week containing the given date.
 * Returns { monday: Date, sunday: Date }.
 * @param {Date} date
 * @returns {object}
 */
function getWeekBounds(date) {
  if (!date) date = new Date();
  var d = new Date(date);
  var day = d.getDay();
  // Adjust so Monday = 0, Sunday = 6
  var diff = day === 0 ? 6 : day - 1;
  var monday = new Date(d);
  monday.setDate(d.getDate() - diff);
  monday.setHours(0, 0, 0, 0);
  var sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return { monday: monday, sunday: sunday };
}

/**
 * Format a date for display (DD/MM/YYYY).
 * @param {Date} date
 * @returns {string}
 */
function formatDate(date) {
  if (!date) return '';
  if (typeof date === 'string') date = new Date(date);
  if (isNaN(date.getTime())) return '';
  var d = date.getDate().toString().padStart(2, '0');
  var m = (date.getMonth() + 1).toString().padStart(2, '0');
  var y = date.getFullYear();
  return d + '/' + m + '/' + y;
}

/**
 * Trigger a file download from data.
 * @param {string} data     - File content
 * @param {string} filename - Download filename
 * @param {string} mimeType - MIME type
 */
function triggerDownload(data, filename, mimeType) {
  try {
    var blob = new Blob([data], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error('[DN] triggerDownload error:', err);
  }
}

/**
 * Deep clone an object using JSON round-trip.
 * Handles plain objects and arrays; does not handle functions, Dates, etc.
 * @param {object} obj
 * @returns {object}
 */
function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (err) {
    console.error('[DN] deepClone error:', err);
    return obj;
  }
}
