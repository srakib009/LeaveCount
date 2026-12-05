// lc-ui.js — Confirm dialog, year picker/system, storage check, OT date sync, live clock
// Part of Leave Count (split from single index.html, content unchanged).
// ========== CUSTOM CONFIRM ==========
let _confirmCb = null;
function showConfirm(msg, cb) {
  _confirmCb = cb;
  document.getElementById('confirmMsg').textContent = msg;
  document.getElementById('confirmModal').style.display = 'flex';
}
function confirmOk() {
  document.getElementById('confirmModal').style.display = 'none';
  if (_confirmCb) { _confirmCb(); _confirmCb = null; }
}
function confirmCancel() {
  document.getElementById('confirmModal').style.display = 'none';
  _confirmCb = null;
}

// ========== YEAR PICKER ==========
function getAllSavedYears() {
  const years = new Set([getActiveYear()]);
  Object.keys(localStorage).forEach(key => {
    if (!key) return;
    if (key.startsWith('lc_monthly_')) years.add(key.replace('lc_monthly_', ''));
    if (key.startsWith('lc_ot_'))      years.add(key.replace('lc_ot_', ''));
    if (key.startsWith('lc_leave_'))   years.add(key.replace('lc_leave_', ''));
  });
  return [...years].filter(y => /^\d{4}$/.test(y)).sort((a,b) => b - a);
}

function openYearPicker() {
  const active = getActiveYear();
  const years  = getAllSavedYears();
  const list   = document.getElementById('yearList');
  list.innerHTML = years.map(y => `
    <div onclick="switchYear('${y}')" style="
      padding:13px 16px; border-radius:10px; margin-bottom:7px; cursor:pointer;
      background:${y === active ? 'var(--accent)' : 'var(--input-bg)'};
      color:${y === active ? 'white' : 'var(--text)'};
      font-size:15px; font-weight:800;
      border:1.5px solid ${y === active ? 'var(--accent)' : 'var(--border)'};
      display:flex; justify-content:space-between; align-items:center;">
      <span>${y}</span>
      ${y === active ? '<span style="font-size:11px;opacity:0.8;">✓ সক্রিয়</span>' : ''}
    </div>`).join('');
  document.getElementById('yearPickerModal').style.display = 'flex';
}

function closeYearPicker() {
  document.getElementById('yearPickerModal').style.display = 'none';
}

function switchYear(y) {
  localStorage.setItem('lc_active_year', y);
  closeYearPicker();
  // Reset month filter — different year has different records
  activeOTMonth = null;
  document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(c => c.classList.remove('selected'));
  const swLbl = document.getElementById('otMonthBtnLabel');
  if (swLbl) swLbl.textContent = 'All Months';
  const swDd = document.getElementById('otMonthDropdown');
  const swB  = document.getElementById('otMonthToggleBtn');
  if (swDd) swDd.classList.remove('open');
  if (swB)  { swB.classList.remove('active', 'filtering'); swB.style.fontWeight = ''; }
  updateYearBadges();
  buildMonthGrid();
  updateLeaveStats();
  renderLeaveHist();
  updateOTStats();
  renderOTHist();
  calcDutyEarnings();
  const dateEl = document.getElementById('otDate');
  if (dateEl) { dateEl.min = y + '-01-01'; dateEl.max = y + '-12-31'; dateEl.value = ''; }
  toast(y + ' সালের ডেটা দেখছেন');
  // BUG FIX 6: Clear the OT form's month dropdown when switching year.
  // Without this, a month selected for the old year stays in the dropdown,
  // which confuses the date-sync and month/date mismatch validation.
  const otMonthSel = document.getElementById('otMonth');
  if (otMonthSel) otMonthSel.value = '';
  // Auto-fill today's month & date in the newly active year
  setOTToday();
}

function showNewYearConfirm() {
  closeYearPicker();
  startNewYear();
}

// ========== YEAR SYSTEM ==========
function getActiveYear() {
  return localStorage.getItem('lc_active_year') || new Date().getFullYear().toString();
}

// ========== STORAGE AVAILABILITY CHECK ==========
function isStorageAvailable() {
  try {
    const testKey = '__lc_test__';
    localStorage.setItem(testKey, '1');
    localStorage.removeItem(testKey);
    return true;
  } catch(e) { return false; }
}
if (!isStorageAvailable()) {
  document.body.innerHTML = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;padding:24px;text-align:center;background:#1e293b;color:white;gap:16px;">' +
    '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#f87171" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
    '<h2 style="font-size:20px;font-weight:900;margin:0;">Storage Unavailable</h2>' +
    '<p style="font-size:14px;opacity:0.75;line-height:1.6;margin:0;">This app requires localStorage to save your data. Please disable Private/Incognito mode or allow storage access for this page.</p>' +
    '</div>';
  throw new Error('localStorage unavailable');
}

function migrateOldData() {
  const year = getActiveYear();
  // Migrate old non-year-keyed data
  ['lc_monthly','lc_leave','lc_ot'].forEach(key => {
    try {
      const yearKey = key + '_' + year;
      if (localStorage.getItem(key) && !localStorage.getItem(yearKey)) {
        localStorage.setItem(yearKey, localStorage.getItem(key));
        localStorage.removeItem(key);
      }
    } catch(e) { console.warn('Migration failed for key:', key, e); }
  });
}

function startNewYear() {
  const curYear  = getActiveYear();
  const nextYear = (parseInt(curYear) + 1).toString();
  showConfirm(curYear + ' সালের সব ডেটা সেভ থাকবে।\n' + nextYear + ' সাল শুরু করবেন?', function() {
    localStorage.setItem('lc_active_year', nextYear);
    // Reset month filter — new year starts fresh
    activeOTMonth = null;
    document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(c => c.classList.remove('selected'));
    const lbl3 = document.getElementById('otMonthBtnLabel');
    if (lbl3) lbl3.textContent = 'All Months';
    const dd3 = document.getElementById('otMonthDropdown');
    const b3  = document.getElementById('otMonthToggleBtn');
    if (dd3) dd3.classList.remove('open');
    if (b3)  { b3.classList.remove('active', 'filtering'); b3.style.fontWeight = ''; }
    updateYearBadges();
    buildMonthGrid();
    updateLeaveStats();
    renderLeaveHist();
    updateOTStats();
    renderOTHist();
    calcDutyEarnings();
    const dateEl = document.getElementById('otDate');
    if (dateEl) { dateEl.min = nextYear + '-01-01'; dateEl.max = nextYear + '-12-31'; dateEl.value = ''; }
    // BUG FIX 6 (cont): Also reset the OT form month dropdown on new year start.
    const otMonthSelNY = document.getElementById('otMonth');
    if (otMonthSelNY) otMonthSelNY.value = '';
    // Auto-fill today's month & date in the new year context
    setOTToday();
    toast(nextYear + ' সাল শুরু! ' + curYear + ' ডেটা সেভ আছে। ✅');
  });
}

function updateYearBadges() {
  const y = getActiveYear();
  document.querySelectorAll('.active-year-badge').forEach(el => el.textContent = y);
}

// ========== OT Month → Date Sync ==========
// Behaviour:
//   • setOTToday() → auto-fills today's month + today's full date (called on load / after submit).
//   • syncOTDateToMonth() → called when user manually changes the Month dropdown.
//       - If the existing date is already in the correct month, leave it alone.
//       - Otherwise reset Date to the 1st of the selected month (v1.3 design spec).
//       - Year comes from the active year setting.
function syncOTDateToMonth() {
  const monthSel = document.getElementById('otMonth');
  const dateInp  = document.getElementById('otDate');
  if (!monthSel || !dateInp) return;

  const month = monthSel.value;
  if (!month) return;

  const idx = MONTHS.indexOf(month);
  if (idx === -1) return;

  const existingDate = dateInp.value;

  // Guard: existing date is already in the selected month → respect user's current value
  if (existingDate) {
    const existingMonthIdx = new Date(existingDate + 'T00:00:00').getMonth();
    if (existingMonthIdx === idx) return;
  }

  // Reset to the 1st day of the newly selected month.
  // Using day 01 avoids any "invalid date" edge-cases (e.g. Feb 30, Apr 31, etc.)
  const year     = parseInt(getActiveYear(), 10);
  const monthNum = idx + 1;                              // 1-based month (1–12)
  const pad      = n => String(n).padStart(2, '0');

  dateInp.value = `${year}-${pad(monthNum)}-01`;

  // Hide the "Auto" badge — user explicitly changed the month
  _updateOTDateBadge(false);
}

// ========== AUTO-FILL OT FORM WITH TODAY'S DATE ==========
// Sets Month dropdown to the current month name and Date field to today's date
// in YYYY-MM-DD format (standard HTML date input value format).
// Uses device local time — no UTC offsets — for correct timezone handling.
// The year used is the currently active year (for date range clamping),
// while month and day come from the real device clock.
// Edge-case: if today's day exceeds the max for the active-year's same month
// (e.g. active year 2025 + today Mar 31 but Feb only has 28 days in 2025),
// the day is clamped to the month's actual maximum.
function setOTToday() {
  const now        = new Date();                         // device local time
  const monthIdx   = now.getMonth();                     // 0-based (0=Jan … 11=Dec)
  const dayOfMonth = now.getDate();                      // 1–31 (local)
  const activeYear = parseInt(getActiveYear(), 10);      // may differ from current year
  const pad        = n => String(n).padStart(2, '0');

  // ── Month dropdown ──
  const monthSel = document.getElementById('otMonth');
  if (monthSel) {
    monthSel.value = MONTHS[monthIdx];                   // e.g. "May"
  }

  // ── Date input (value must always be YYYY-MM-DD) ──
  const dateInp = document.getElementById('otDate');
  if (dateInp) {
    // Clamp the day to the actual max days in this month for the active year
    // (handles Feb 28/29 across years, 30-day months, etc.)
    const maxDays    = new Date(activeYear, monthIdx + 1, 0).getDate();
    const clampedDay = Math.min(dayOfMonth, maxDays);
    dateInp.value = `${activeYear}-${pad(monthIdx + 1)}-${pad(clampedDay)}`;
  }

  // Show the "Auto" badge — will hide when user manually changes date
  _updateOTDateBadge(true);
}

// Show/hide the "📅 Auto" badge next to the Date label
function _updateOTDateBadge(isAuto) {
  const badge = document.getElementById('otDateTodayBadge');
  if (!badge) return;
  badge.style.display = isAuto ? '' : 'none';
}

// Called when user manually edits the date field
function handleOTDateInput() {
  // User is manually setting a date — hide the auto badge and sync month
  _updateOTDateBadge(false);
  // Sync month dropdown to match manually entered date
  const dateInp  = document.getElementById('otDate');
  const monthSel = document.getElementById('otMonth');
  if (!dateInp || !monthSel || !dateInp.value) return;
  try {
    const d = new Date(dateInp.value + 'T00:00:00');
    if (!isNaN(d.getTime())) {
      monthSel.value = MONTHS[d.getMonth()];
    }
  } catch(e) {}
}


function cap(s)     { return s.charAt(0).toUpperCase() + s.slice(1); }
function fmtNum(n)  { if (isNaN(n) || n == null) return '0'; return n % 1 === 0 ? n : n.toFixed(1); }
function escHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

// ========== LIVE CLOCK ==========
function updateClock() {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  let h = now.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const m = pad(now.getMinutes());
  const s = pad(now.getSeconds());
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const day = days[now.getDay()];
  const date = pad(now.getDate());
  const month = months[now.getMonth()];
  const year = now.getFullYear();
  const timeEl = document.getElementById('clockTime');
  const dateEl = document.getElementById('clockDate');
  if (timeEl) timeEl.textContent = `${h}:${m}:${s} ${ampm}`;
  if (dateEl) dateEl.textContent = `${day}, ${date} ${month} ${year}`;
}
setInterval(updateClock, 1000);
updateClock();
