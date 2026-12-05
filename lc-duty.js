// lc-duty.js — Duty calculator (rates, earnings)
// Part of Leave Count (split from single index.html, content unchanged).
// ========== DUTY CALCULATOR ==========

const DUTY_KEYS = ['modul', 'cbc', 'extra', 'skell', 'blank', 'qad'];
const DUTY_NAMES = { modul: 'Modul Man', cbc: 'CBC Filler', extra: 'Extra Others', skell: 'Supervisor', blank: 'Blank Filter & Slide', qad: 'Q.A.D' };
const DUTY_COLORS = { modul: '#1a56db', cbc: '#7c3aed', extra: '#d97706', skell: '#65a30d', blank: '#db2777', qad: '#0891b2' };

// State: rates only (counts come from OT records)
let dutyRates    = { modul: 0, cbc: 0, extra: 0, skell: 0, blank: 0, qad: 0 };
let rateEditMode = { modul: true, cbc: true, extra: true, skell: true, blank: true, qad: true };
let curDutyType  = null; // selected in OT form (null = nothing selected until user picks)

/* ---------- DUTY TYPE SELECTOR ---------- */
function selectDutyType(key) {
  curDutyType = key;
  DUTY_KEYS.forEach(k => {
    const btn  = document.getElementById('dt-' + k);
    const chk  = btn?.querySelector('.dt-check');
    const isActive = (k === key);
    if (btn) {
      btn.style.border        = isActive ? '2px solid var(--success)' : '2px solid var(--border)';
      btn.style.background    = isActive
        ? 'linear-gradient(135deg,rgba(5,150,105,0.12),rgba(16,185,129,0.08))'
        : 'var(--input-bg)';
    }
    if (chk) {
      chk.style.background = isActive ? 'var(--success)' : 'var(--border)';
      chk.style.color      = isActive ? 'white' : 'transparent';
    }
  });
}

/* ---------- PERSISTENCE (rates only) ---------- */
function saveDutyState() {
  try { localStorage.setItem('lc_duty_rates', JSON.stringify(dutyRates)); }
  catch(e) { console.warn('Duty save failed', e); }
}

function loadDutyState() {
  try {
    const rates = JSON.parse(localStorage.getItem('lc_duty_rates') || '{}');
    DUTY_KEYS.forEach(k => {
      if (rates[k] !== undefined) dutyRates[k] = Number(rates[k]) || 0;
      const inp = document.getElementById('rate-' + k);
      if (inp) {
        inp.value = dutyRates[k] || '';
        if (dutyRates[k] > 0) {
          inp.setAttribute('readonly', true);
          rateEditMode[k] = false;
        } else {
          inp.removeAttribute('readonly');
          rateEditMode[k] = true;
        }
      }
    });
    calcDutyEarnings();
  } catch(e) { console.warn('Duty load failed', e); }
}

/* ---------- CALCULATION (from OT records) ---------- */
function calcDutyEarnings() {
  // Each record: earnings = dutyRate × number of running shifts
  // (2 running shifts in 1 record = 2 হাজিরা = 2× rate)
  let total = 0;
  try {
    const recs = getOTRecs().filter(r => !activeOTMonth || r.month === activeOTMonth);
    recs.forEach(r => {
      // BUG FIX v1.4: Old records without dutyType default to 'modul' so they
      // are not silently skipped in the earnings calculation.
      const k = r.dutyType || 'modul';
      const domVal = parseFloat(document.getElementById('rate-' + k)?.value);
      const rate = (dutyRates[k] > 0) ? dutyRates[k] : ((!isNaN(domVal) && domVal > 0) ? domVal : 0);
      // Smart duty count: saved dutyCount takes priority; fall back to hours-based calculation
      const hours = Number(r.hours) || 0;
      const shiftCount = r.dutyCount
        ? r.dutyCount
        : (hours > 8 ? Math.ceil(hours / 8) : (Array.isArray(r.runnings) ? r.runnings.length : 1));
      total += rate * shiftCount;
    });
  } catch(e) {}

  const heroEl = document.getElementById('dutyTotalEarnings');
  if (heroEl) heroEl.textContent = '৳ ' + total.toLocaleString('en-IN');
}

/* ---------- SINGLE TOGGLE FOR ALL RATES ---------- */
let allRateEditMode = false;

function toggleAllRates() {
  allRateEditMode = !allRateEditMode;
  const btn = document.getElementById('allRateEditBtn');

  DUTY_KEYS.forEach(k => {
    const inp = document.getElementById('rate-' + k);
    const row = document.getElementById('rateRow-' + k);
    if (!inp) return;
    if (allRateEditMode) {
      // Enter edit mode
      inp.removeAttribute('readonly');
      if (row) row.style.borderColor = 'var(--accent)';
    } else {
      // Save mode — persist values
      const val = parseFloat(inp.value) || 0;
      dutyRates[k] = val;
      inp.setAttribute('readonly', true);
      if (row) row.style.borderColor = 'var(--border)';
    }
  });

  if (!allRateEditMode) {
    saveDutyState();
    calcDutyEarnings();
    toast('Rates সেভ হয়েছে ✅');
  } else {
    // Focus first input
    const first = document.getElementById('rate-modul');
    if (first) { first.removeAttribute('readonly'); first.focus(); first.select(); }
  }

  // Update button icon
  if (btn) {
    if (allRateEditMode) {
      btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`;
      btn.style.background = 'var(--success)';
      btn.style.color = 'white';
      btn.title = 'Save all rates';
    } else {
      btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
      btn.style.background = 'var(--accent-light)';
      btn.style.color = 'var(--accent)';
      btn.title = 'Edit all rates';
    }
  }
}
