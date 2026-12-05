// lc-boot.js — App start: init() and initDutyCalc() — MUST load after all lc-*.js app files
// Part of Leave Count (split from single index.html, content unchanged).
// ========== INIT ==========
function init() {
  migrateOldData();
  loadTheme();
  loadEmpInfo();
  updateYearBadges();
  buildMonthGrid();
  updateLeaveStats();
  renderLeaveHist();
  updateOTStats();
  // BUG FIX v1.4: Removed duplicate renderOTHist() call here.
  // setOTFilter() below already calls renderOTHist() internally,
  // so calling it here caused a double render on every page load.
  const y = getActiveYear();
  const dateEl = document.getElementById('otDate');
  if (dateEl) { dateEl.min = y + '-01-01'; dateEl.max = y + '-12-31'; }
  // Auto-fill OT form with today's month & date on startup
  setOTToday();
  // Default Overtime History view to the current running month instead of "All Months".
  // Set this BEFORE setOTFilter('cbc') (which already triggers the one renderOTHist()
  // call below) so we don't cause a second/duplicate render at startup.
  const _curOTMonth = MONTHS[new Date().getMonth()];
  activeOTMonth = _curOTMonth;
  document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(chip => {
    chip.classList.toggle('selected', chip.textContent.trim() === _curOTMonth.slice(0, 3));
  });
  const _otLbl = document.getElementById('otMonthBtnLabel');
  if (_otLbl) _otLbl.textContent = _curOTMonth;
  const _otBtn = document.getElementById('otMonthToggleBtn');
  if (_otBtn) { _otBtn.classList.remove('active'); _otBtn.classList.add('filtering'); _otBtn.style.fontWeight = ''; }
  // Set default OT filter button styling (also triggers the single renderOTHist() call)
  setOTFilter('cbc');
  // Re-run now that the current-month default above is set, so the hero
  // "Total Overtime Hours" figure matches the selected month from first load
  // (the earlier updateOTStats() call ran before activeOTMonth was set).
  updateOTStats();
}

// ========== BOOT — runs once when scripts execute ==========
// Critical: without this call, NO saved data loads and year badges/month grid are empty.
init();
/* ---------- INIT ---------- */
function initDutyCalc() {
  loadDutyState();
  selectDutyType(null);
  renderShiftBadges();
  renderRunningBadges();
}

// initDutyCalc() runs AFTER init() (which was called above) — correct order
initDutyCalc();
