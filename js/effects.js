'use strict';

/* ==================================================================
   effects.js — Visual effects and interactions
   DN Z45 Operatividad Dashboard
   ================================================================== */

// ------------------------------------------------------------------
// 3D tilt effect on priority cards
// ------------------------------------------------------------------
function initTiltEffect() {
  var cards = document.querySelectorAll('.priority-card');
  cards.forEach(function (card) {
    card.addEventListener('mousemove', function (e) {
      var rect = card.getBoundingClientRect();
      var x = e.clientX - rect.left;
      var y = e.clientY - rect.top;
      var centerX = rect.width / 2;
      var centerY = rect.height / 2;
      var rotateX = ((y - centerY) / centerY) * -8;  // max 8deg
      var rotateY = ((x - centerX) / centerX) * 8;

      requestAnimationFrame(function () {
        card.style.transform =
          'perspective(600px) rotateX(' + rotateX + 'deg) rotateY(' + rotateY + 'deg) scale3d(1.02,1.02,1.02)';
      });
    });

    card.addEventListener('mouseleave', function () {
      requestAnimationFrame(function () {
        card.style.transform = 'perspective(600px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)';
        card.style.transition = 'transform 0.4s ease-out';
      });
    });

    card.addEventListener('mouseenter', function () {
      card.style.transition = 'transform 0.1s ease-out';
    });
  });
}

// ------------------------------------------------------------------
// Glow effect on hover
// ------------------------------------------------------------------
function initGlowEffect() {
  var targets = document.querySelectorAll('.glass-card, .kpi-metric-card');
  targets.forEach(function (el) {
    el.addEventListener('mouseenter', function () {
      var accentColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--accent-gold').trim() || '#d4a017';
      el.style.boxShadow = '0 0 20px rgba(' + hexToRgb(accentColor) + ',0.25), 0 0 40px rgba(' + hexToRgb(accentColor) + ',0.1)';
    });
    el.addEventListener('mouseleave', function () {
      el.style.boxShadow = '';
    });
  });
}

/** Helper: hex colour to "r,g,b" string */
function hexToRgb(hex) {
  hex = hex.replace('#', '');
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
  }
  var r = parseInt(hex.substring(0, 2), 16);
  var g = parseInt(hex.substring(2, 4), 16);
  var b = parseInt(hex.substring(4, 6), 16);
  return r + ',' + g + ',' + b;
}

// ------------------------------------------------------------------
// GSAP-like entrance animations (vanilla JS)
// ------------------------------------------------------------------
var _scrollObserver = null;

function initScrollReveal() {
  var elements = document.querySelectorAll('.reveal-on-scroll');
  if (!elements.length) return;

  if (_scrollObserver) _scrollObserver.disconnect();

  _scrollObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        var el = entry.target;
        // Stagger children if present
        var children = el.querySelectorAll('.animate-slide-up, .kpi-metric-card, .priority-card, .glass-card');
        if (children.length) {
          children.forEach(function (child, i) {
            animateEntrance(child, i * 80);
          });
        }
        el.classList.add('revealed');
        _scrollObserver.unobserve(el);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  elements.forEach(function (el) {
    _scrollObserver.observe(el);
  });
}

// ------------------------------------------------------------------
// Calculate department ranking score
// ------------------------------------------------------------------
function calculateDeptScore(deptKey) {
  if (!window.DN || !DN.INDICATORS || !DN.STATE || !DN.STATE.data) return 0;

  var indicators = DN.INDICATORS;
  var data = DN.STATE.data;
  var totalS1 = 0, totalS2 = 0, positiveTrends = 0, totalChange = 0, count = 0;

  indicators.forEach(function (ind) {
    var deptData = data[ind.key] && data[ind.key][deptKey];
    if (!deptData) return;

    var s1 = parseFloat(deptData.s1) || 0;
    var s2 = parseFloat(deptData.s2) || 0;
    totalS1 += s1;
    totalS2 += s2;

    var change = s1 > 0 ? ((s2 - s1) / s1) * 100 : 0;
    totalChange += change;
    if (s2 >= s1) positiveTrends++;
    count++;
  });

  if (count === 0) return 0;

  var avgChange = totalChange / count;
  var totalOps = totalS1 + totalS2;

  // Weighted score (0-100)
  var trendScore = (positiveTrends / count) * 40;           // max 40
  var changeScore = Math.min(Math.max(avgChange + 50, 0), 100) * 0.3; // max 30
  var opsScore = Math.min(totalOps / 10, 100) * 0.3;       // max 30

  return Math.round(trendScore + changeScore + opsScore);
}

// ------------------------------------------------------------------
// Get ranking list (sorted departments)
// ------------------------------------------------------------------
function getRankingList() {
  if (!window.DN || !DN.DEPARTMENTS) return [];

  var list = DN.DEPARTMENTS.map(function (dept) {
    var score = calculateDeptScore(dept.key);
    // Determine trend based on score thresholds
    var trend = score >= 60 ? 'up' : score >= 35 ? 'neutral' : 'down';
    return {
      key: dept.key,
      name: dept.name,
      short: dept.short,
      score: score,
      trend: trend
    };
  });

  list.sort(function (a, b) { return b.score - a.score; });
  return list;
}

// ------------------------------------------------------------------
// Animate element entrance
// ------------------------------------------------------------------
function animateEntrance(element, delay) {
  if (typeof delay === 'undefined') delay = 0;

  element.style.opacity = '0';
  element.style.transform = 'translateY(16px)';
  element.style.transition = 'none';

  setTimeout(function () {
    element.style.transition = 'opacity 0.5s ease-out, transform 0.5s ease-out';
    requestAnimationFrame(function () {
      element.style.opacity = '1';
      element.style.transform = 'translateY(0)';
    });
  }, delay);
}

// ------------------------------------------------------------------
// Sparkline generator
// ------------------------------------------------------------------
function generateSparklineSVG(values, color) {
  if (!values || values.length < 2) return '';

  color = color || '#d4a017';
  var width = 120;
  var height = 30;
  var padding = 2;

  var min = Math.min.apply(null, values);
  var max = Math.max.apply(null, values);
  var range = max - min || 1;

  var points = values.map(function (v, i) {
    var x = padding + (i / (values.length - 1)) * (width - padding * 2);
    var y = height - padding - ((v - min) / range) * (height - padding * 2);
    return { x: x, y: y };
  });

  // Smooth bezier curve
  var d = 'M ' + points[0].x + ' ' + points[0].y;
  for (var i = 1; i < points.length; i++) {
    var prev = points[i - 1];
    var curr = points[i];
    var cpx = (prev.x + curr.x) / 2;
    d += ' C ' + cpx + ' ' + prev.y + ', ' + cpx + ' ' + curr.y + ', ' + curr.x + ' ' + curr.y;
  }

  // Area fill path
  var areaD = d +
    ' L ' + points[points.length - 1].x + ' ' + height +
    ' L ' + points[0].x + ' ' + height + ' Z';

  return '<svg width="100%" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="none" style="display:block">' +
    '<defs><linearGradient id="spk-' + color.replace('#', '') + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.3"/>' +
    '<stop offset="100%" stop-color="' + color + '" stop-opacity="0.02"/>' +
    '</linearGradient></defs>' +
    '<path d="' + areaD + '" fill="url(#spk-' + color.replace('#', '') + ')"/>' +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linecap="round"/>' +
    '</svg>';
}

// ------------------------------------------------------------------
// Number counter animation
// ------------------------------------------------------------------
function animateValue(element, start, end, duration) {
  if (typeof duration === 'undefined') duration = 800;
  if (!element) return;

  var startTime = null;

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function formatNumber(n) {
    if (Math.abs(n) >= 1000) {
      return n.toLocaleString('en-US');
    }
    return n.toString();
  }

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    var progress = Math.min((timestamp - startTime) / duration, 1);
    var easedProgress = easeOutCubic(progress);
    var current = Math.round(start + (end - start) * easedProgress);
    element.textContent = formatNumber(current);
    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

// ------------------------------------------------------------------
// Comparison tooltip on priority card hover
// ------------------------------------------------------------------
var _compTooltip = null;
var _tooltipDebounce = null;

function initComparisonTooltips() {
  // Create tooltip element once
  if (!_compTooltip) {
    _compTooltip = document.createElement('div');
    _compTooltip.className = 'comparison-tooltip';
    _compTooltip.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;opacity:0;' +
      'background:rgba(14,18,30,0.96);border:1px solid rgba(255,255,255,0.12);' +
      'border-radius:10px;padding:12px 16px;min-width:220px;font-size:0.82rem;color:#e0e0e0;' +
      'box-shadow:0 8px 32px rgba(0,0,0,0.4);transition:opacity 0.2s ease;backdrop-filter:blur(12px)';
    document.body.appendChild(_compTooltip);
  }

  var cards = document.querySelectorAll('.priority-card');
  cards.forEach(function (card) {
    card.addEventListener('mouseenter', function (e) {
      clearTimeout(_tooltipDebounce);
      _tooltipDebounce = setTimeout(function () {
        showComparisonTooltip(card, e);
      }, 150);
    });
    card.addEventListener('mousemove', function (e) {
      positionTooltip(e);
    });
    card.addEventListener('mouseleave', function () {
      clearTimeout(_tooltipDebounce);
      _compTooltip.style.opacity = '0';
    });
  });
}

function showComparisonTooltip(card, e) {
  var indicatorKey = card.getAttribute('data-indicator') || card.getAttribute('data-key');
  if (!indicatorKey || !window.DN || !DN.INDICATORS) {
    _compTooltip.style.opacity = '0';
    return;
  }

  var indicator = DN.INDICATORS.find(function (ind) { return ind.key === indicatorKey; });
  if (!indicator) {
    _compTooltip.style.opacity = '0';
    return;
  }

  var data = DN.STATE && DN.STATE.data && DN.STATE.data[indicatorKey];
  var totalS1 = 0, totalS2 = 0;

  if (data && DN.DEPARTMENTS) {
    DN.DEPARTMENTS.forEach(function (dept) {
      if (data[dept.key]) {
        totalS1 += parseFloat(data[dept.key].s1) || 0;
        totalS2 += parseFloat(data[dept.key].s2) || 0;
      }
    });
  }

  var diff = totalS2 - totalS1;
  var pctChange = totalS1 > 0 ? ((diff / totalS1) * 100).toFixed(1) : '0.0';
  var trendIcon = diff > 0 ? '<i class="fa-solid fa-arrow-up" style="color:#61d800"></i>' :
                  diff < 0 ? '<i class="fa-solid fa-arrow-down" style="color:#fd625e"></i>' :
                  '<i class="fa-solid fa-minus" style="color:#b0b0b0"></i>';

  _compTooltip.innerHTML =
    '<div style="font-weight:600;margin-bottom:6px;color:' + (indicator.color || '#d4a017') + '">' +
      '<i class="' + (indicator.icon || 'fa-solid fa-circle') + '"></i> ' + indicator.name +
    '</div>' +
    '<div style="display:flex;gap:8px;align-items:center;margin-bottom:4px">' +
      '<span style="color:#118dff">S1: ' + totalS1.toLocaleString() + '</span>' +
      '<span style="color:#61d800">S2: ' + totalS2.toLocaleString() + '</span>' +
    '</div>' +
    '<div style="display:flex;gap:6px;align-items:center">' +
      trendIcon + ' ' +
      '<span>' + (diff >= 0 ? '+' : '') + diff.toLocaleString() + ' (' + pctChange + '%)</span>' +
    '</div>';

  positionTooltip(e);
  _compTooltip.style.opacity = '1';
}

function positionTooltip(e) {
  if (!_compTooltip) return;
  var x = e.clientX + 14;
  var y = e.clientY + 14;
  // Keep in viewport
  var tw = _compTooltip.offsetWidth || 220;
  var th = _compTooltip.offsetHeight || 80;
  if (x + tw > window.innerWidth - 10) x = e.clientX - tw - 10;
  if (y + th > window.innerHeight - 10) y = e.clientY - th - 10;
  _compTooltip.style.left = x + 'px';
  _compTooltip.style.top = y + 'px';
}

// ------------------------------------------------------------------
// Marquee alert slot update
// ------------------------------------------------------------------
function updateMarqueeAlert(message) {
  var slot1 = document.getElementById('marquee-alert-slot');
  var slot2 = document.getElementById('marquee-alert-slot2');
  var html = '<i class="fa-solid fa-circle-exclamation" style="color:#fd625e"></i> <span style="color:#fd625e;font-weight:600">' + message + '</span>';

  if (slot1) slot1.innerHTML = html;
  if (slot2) slot2.innerHTML = html;
}

// ------------------------------------------------------------------
// Auto-initialize effects when DOM ready
// ------------------------------------------------------------------
function initAllEffects() {
  try { initTiltEffect(); } catch (e) { console.warn('[effects] initTiltEffect error:', e); }
  try { initGlowEffect(); } catch (e) { console.warn('[effects] initGlowEffect error:', e); }
  try { initScrollReveal(); } catch (e) { console.warn('[effects] initScrollReveal error:', e); }
  try { initComparisonTooltips(); } catch (e) { console.warn('[effects] initComparisonTooltips error:', e); }
}

// Expose globally
window.initTiltEffect = initTiltEffect;
window.initGlowEffect = initGlowEffect;
window.initScrollReveal = initScrollReveal;
window.calculateDeptScore = calculateDeptScore;
window.getRankingList = getRankingList;
window.animateEntrance = animateEntrance;
window.generateSparklineSVG = generateSparklineSVG;
window.animateValue = animateValue;
window.initComparisonTooltips = initComparisonTooltips;
window.updateMarqueeAlert = updateMarqueeAlert;
window.initAllEffects = initAllEffects;
window.hexToRgb = hexToRgb;
