// lc-leave.js — Employee info, monthly leave tracker, save month, reset leave
// Part of Leave Count (split from single index.html, content unchanged).
// ========== EMPLOYEE INFO ==========
const EMP_FIELDS = ['companyName', 'empName', 'cardNo', 'deptName', 'totalLeave'];
let empEditMode = false;

function toggleEmpEdit() {
  empEditMode = !empEditMode;
  const btn = document.getElementById('empEditBtn');

  EMP_FIELDS.forEach(id => {
    const el = document.getElementById(id);
    if (empEditMode) {
      el.removeAttribute('readonly');
      el.style.pointerEvents = '';
      el.style.borderColor = '';
    } else {
      el.setAttribute('readonly', '');
    }
  });

  if (empEditMode) {
    btn.className = 'emp-edit-btn save-mode';
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg> Save`;
    // Focus on first field (desktop only — mobile auto-focus triggers keyboard popup)
    if (!('ontouchstart' in window)) document.getElementById('companyName').focus();
  } else {
    saveEmpInfo();
    updateLeaveStats();
    btn.className = 'emp-edit-btn edit-mode';
    btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Edit`;
    toast('Employee তথ্য সেভ হয়েছে ✅');
  }
}

function saveEmpInfo() {
  try {
    localStorage.setItem('lc_emp', JSON.stringify({
      company:    document.getElementById('companyName').value,
      name:       document.getElementById('empName').value,
      card:       document.getElementById('cardNo').value,
      dept:       document.getElementById('deptName').value,
      totalLeave: document.getElementById('totalLeave').value
    }));
    updateGreeting();
  } catch(e) { toast('Employee info সেভ হয়নি! Storage ভরা।'); }
}
function loadEmpInfo() {
  try {
    const d = JSON.parse(localStorage.getItem('lc_emp') || '{}');
    if (d.company)    document.getElementById('companyName').value = d.company;
    if (d.name)       document.getElementById('empName').value     = d.name;
    if (d.card)       document.getElementById('cardNo').value      = d.card;
    if (d.dept)       document.getElementById('deptName').value    = d.dept;
    if (d.totalLeave) document.getElementById('totalLeave').value  = d.totalLeave;

    updateGreeting();

    // If no info saved yet, auto-open edit mode so user can fill in
    const hasData = d.company || d.name || d.card || d.dept || d.totalLeave;
    if (!hasData) {
      // Small delay so page renders first
      setTimeout(() => { if (!empEditMode) toggleEmpEdit(); }, 400);
    }
  } catch(e) {
    console.warn('Employee info corrupted, skipping load.', e);
  }
}

function updateGreeting() {
  const greetEl = document.getElementById('homeGreeting');
  if (!greetEl) return;
  const name = document.getElementById('empName')?.value?.trim();
  greetEl.textContent = name ? 'Hello, ' + name : 'Hello, Welcome Back';
}

// NOTE: Individual leave records (lc_leave_*) are no longer used.
// Leave tracking is done entirely via the monthly grid (lc_monthly_*).
// clearAllLeave() still removes lc_leave_* for full cleanup of any old data.



function clearAllLeave() {
  showConfirm('সব Leave ডেটা মুছে ফেলবেন?', function() {
    const y = getActiveYear();
    localStorage.removeItem('lc_leave_' + y);
    localStorage.removeItem('lc_monthly_' + y);
    buildMonthGrid();
    updateLeaveStats();
    renderLeaveHist();
    toast('সব leave ডেটা মুছে গেছে');
  });
}

function updateLeaveStats() {
  // Monthly tracker totals
  const monthly = (() => {
    try { return JSON.parse(localStorage.getItem('lc_monthly_' + getActiveYear()) || '{}'); }
    catch(e) { return {}; }
  })();
  let annual = 0, casual = 0, medical = 0;
  Object.values(monthly).forEach(function(d) {
    annual  += (d.annual  || 0);
    casual  += (d.casual  || 0);
    medical += (d.medical || 0);
  });

  const used   = annual + casual + medical;
  const TOTAL  = getTotal();
  const remain = Math.max(0, TOTAL - used);
  const pct    = TOTAL > 0 ? Math.min(100, Math.round((used / TOTAL) * 100)) : 0;

  document.getElementById('statTotal').textContent  = TOTAL;
  document.getElementById('statUsed').textContent   = fmtNum(used);
  document.getElementById('statRemain').textContent = fmtNum(remain);
  document.getElementById('progFill').style.width   = pct + '%';
  document.getElementById('progPct').textContent    = pct + '%';

  document.getElementById('bdAnnual').textContent  = fmtNum(annual)  + ' days';
  document.getElementById('bdCasual').textContent  = fmtNum(casual)  + ' days';
  document.getElementById('bdMedical').textContent = fmtNum(medical) + ' days';

  document.getElementById('bdAnnualLimit').textContent  = LEAVE_LIMITS.annual  + ' days';
  document.getElementById('bdCasualLimit').textContent  = LEAVE_LIMITS.casual  + ' days';
  document.getElementById('bdMedicalLimit').textContent = LEAVE_LIMITS.medical + ' days';
  renderLeaveLimitWarnings(annual, casual, medical);
}

// Shows a red warning line for every leave type whose used days exceed its yearly limit
// (LEAVE_LIMITS above); hides the whole box when nothing is over.
function renderLeaveLimitWarnings(annual, casual, medical) {
  const box = document.getElementById('leaveLimitWarning');
  if (!box) return;
  const rows = [
    ['Annual',  annual,  LEAVE_LIMITS.annual],
    ['Casual',  casual,  LEAVE_LIMITS.casual],
    ['Medical', medical, LEAVE_LIMITS.medical]
  ];
  const lines = [];
  rows.forEach(function(r) {
    const over = r[1] - r[2];
    if (over > 0) {
      lines.push('⚠️ Warning: ' + r[0] + ' Leave limit exceeded by ' + fmtNum(over) + (over === 1 ? ' day.' : ' days.'));
    }
  });
  if (!lines.length) {
    box.style.display = 'none';
    box.innerHTML = '';
    return;
  }
  box.innerHTML = lines.map(function(l) { return '<div class="leave-limit-warning-line">' + l + '</div>'; }).join('');
  box.style.display = 'block';
}

function renderLeaveHist() {
  const el = document.getElementById('leaveHist');
  const activeYear = getActiveYear();

  let monthly = {};
  try { monthly = JSON.parse(localStorage.getItem('lc_monthly_' + activeYear) || '{}'); }
  catch(e) { monthly = {}; }
  const activeMonths = MONTHS.filter(m => {
    const d = monthly[m];
    return d && (d.annual || d.casual || d.medical);
  });

  if (!activeMonths.length) {
    el.innerHTML = `<div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
      </svg>
      <p>No leave records yet. Add your first one above.</p>
    </div>`; return;
  }

  let html = `<div class="year-section"><div class="year-badge">${activeYear}</div>`;
  activeMonths.forEach(m => {
    const d = monthly[m];
    const annual  = d.annual  || 0;
    const casual  = d.casual  || 0;
    const medical = d.medical || 0;
    const total   = annual + casual + medical;
    html += `
      <div class="hist-item">
        <div class="hist-icon" style="background:#dbeafe;color:#1e40af;">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
        </div>
        <div class="hist-info">
          <div class="hist-main">${m}</div>
          <div class="hist-sub">
            ${annual  ? `<span class="chip chip-annual">A:${fmtNum(annual)}</span>`  : ''}
            ${casual  ? `<span class="chip chip-casual">C:${fmtNum(casual)}</span>`  : ''}
            ${medical ? `<span class="chip chip-medical">M:${fmtNum(medical)}</span>` : ''}
          </div>
        </div>
        <div class="hist-value">${fmtNum(total)}d</div>
      </div>`;
  });
  html += `</div>`;
  el.innerHTML = html;
}

// ========== MONTHLY TRACKER ==========
function buildMonthGrid() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('lc_monthly_' + getActiveYear()) || '{}'); }
  catch(e) { saved = {}; }
  document.getElementById('monthGrid').innerHTML = MONTHS.map(m => {
    const d = saved[m] || {};
    return `
    <div class="month-item">
      <div class="month-header">
        <div class="month-name">${m}</div>
        <button class="month-save-btn" type="button" onclick="saveMonthlyMonth('${m}', this)" title="Save ${m}" aria-label="Save ${m} leave data">
          <span>Save</span>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
        </button>
      </div>
      <div class="month-type-row">
        <div class="month-type-dot" style="background:#1e40af;"></div>
        <span class="month-type-label">Annual</span>
        <input class="month-input annual" id="ml-${m}-annual" type="number" min="0" step="0.5" placeholder="0" value="${d.annual || ''}">
      </div>
      <div class="month-type-row">
        <div class="month-type-dot" style="background:#15803d;"></div>
        <span class="month-type-label">Casual</span>
        <input class="month-input casual" id="ml-${m}-casual" type="number" min="0" step="0.5" placeholder="0" value="${d.casual || ''}">
      </div>
      <div class="month-type-row">
        <div class="month-type-dot" style="background:#9d174d;"></div>
        <span class="month-type-label">Medical</span>
        <input class="month-input medical" id="ml-${m}-medical" type="number" min="0" step="0.5" placeholder="0" value="${d.medical || ''}">
      </div>
    </div>`;
  }).join('');
}

// ========== SAVE SINGLE MONTH (v1.8) ==========
// Saves ONLY the given month's 3 leave values (annual / casual / medical)
// without touching any other month's data. Triggered by the small Save button
// in each month card header. Other months remain exactly as they were.
function saveMonthlyMonth(m, btnEl) {
  const annualEl  = document.getElementById('ml-' + m + '-annual');
  const casualEl  = document.getElementById('ml-' + m + '-casual');
  const medicalEl = document.getElementById('ml-' + m + '-medical');
  if (!annualEl || !casualEl || !medicalEl) return;

  const a   = annualEl.value  ? parseFloat(annualEl.value)  : 0;
  const c   = casualEl.value  ? parseFloat(casualEl.value)  : 0;
  const med = medicalEl.value ? parseFloat(medicalEl.value) : 0;

  if (isNaN(a) || isNaN(c) || isNaN(med)) {
    toast('⚠️ সঠিক সংখ্যা দিন।');
    return;
  }
  if (a < 0 || c < 0 || med < 0) {
    toast('নেগেটিভ সংখ্যা দেওয়া যাবে না। সঠিক মান দিন।');
    return;
  }

  const year = getActiveYear();
  let data = {};
  try { data = JSON.parse(localStorage.getItem('lc_monthly_' + year) || '{}'); }
  catch(e) { data = {}; }

  // If all three are zero / empty, drop the month entry to keep storage clean.
  if (a || c || med) {
    data[m] = { annual: a, casual: c, medical: med };
  } else {
    delete data[m];
  }

  try {
    localStorage.setItem('lc_monthly_' + year, JSON.stringify(data));
    updateLeaveStats();
    renderLeaveHist();
    // Brief flash on the button so the user sees the save registered
    if (btnEl) {
      btnEl.classList.remove('flash');
      // force reflow so the animation can restart on rapid re-saves
      void btnEl.offsetWidth;
      btnEl.classList.add('flash');
    }
    toast(m + ' মাসের ডেটা সেভ হয়েছে ✅');
  } catch(e) {
    toast('ডেটা সেভ হয়নি! Storage ভরা আছে। পুরনো data মুছুন।');
  }
}

// ========== RESET LEAVE ==========
function resetLeave() {
  showConfirm('সব Leave ও Monthly ডেটা Reset করবেন?\n(Employee info অক্ষত থাকবে)', function() {
    const y = getActiveYear();
    ['lc_leave_'+y,'lc_monthly_'+y].forEach(k => localStorage.removeItem(k));
    buildMonthGrid(); updateLeaveStats(); renderLeaveHist();
    toast('Leave ডেটা reset হয়েছে');
  });
}
