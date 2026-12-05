// lc-home.js — Home leave summary (read-only display)
// Part of Leave Count (split from single index.html, content unchanged).
/* ===== Home Leave Summary (v3.0 UI) — READ-ONLY display =====
   Reads the existing leave data (getTotal / LEAVE_LIMITS / lc_monthly_<year>) and fills the
   summary card on the Home page. It never writes any data and does not touch existing functions. */
(function () {
  function $(id) { return document.getElementById(id); }
  function fmt(n) { return (typeof fmtNum === 'function') ? fmtNum(n) : String(Math.round(n * 100) / 100); }
  function renderHomeSummary() {
    try {
      var total = (typeof getTotal === 'function') ? getTotal() : 41;
      var lim = (typeof LEAVE_LIMITS !== 'undefined') ? LEAVE_LIMITS : { annual: 17, casual: 10, medical: 14 };
      var year = (typeof getActiveYear === 'function') ? getActiveYear() : new Date().getFullYear();
      var monthly = {};
      try { monthly = JSON.parse(localStorage.getItem('lc_monthly_' + year) || '{}') || {}; } catch (e) { monthly = {}; }
      var used = 0;
      Object.keys(monthly).forEach(function (k) {
        var d = monthly[k] || {};
        used += (+d.annual || 0) + (+d.casual || 0) + (+d.medical || 0);
      });
      var remain = Math.max(0, total - used);
      var pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
      var set = function (id, v) { var e = $(id); if (e) e.textContent = v; };
      set('hsTotal', fmt(total));
      set('hsAnnual', fmt(lim.annual));
      set('hsMedical', fmt(lim.medical));
      set('hsCasual', fmt(lim.casual));
      set('hsUsed', fmt(used));
      set('hsRemain', fmt(remain));
      var bar = $('hsBar'); if (bar) bar.style.width = pct + '%';
    } catch (e) { /* display only — never break the app */ }
  }
  window.renderHomeSummary = renderHomeSummary;
  renderHomeSummary();
  var home = $('home');
  if (home && window.MutationObserver) {
    new MutationObserver(function () { if (home.classList.contains('active')) renderHomeSummary(); })
      .observe(home, { attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('storage', renderHomeSummary);
})();
