// lc-history.js — Overtime history, filters and month filter
// Part of Leave Count (split from single index.html, content unchanged).
// ========== OT HISTORY FILTER ==========
let activeOTFilter = 'cbc'; // default: CBC Filler
let activeOTMonth  = null;  // null = show all months

/* ---------- Month filter toggle ---------- */
function toggleOTMonthFilter() {
  const dropdown = document.getElementById('otMonthDropdown');
  const btn      = document.getElementById('otMonthToggleBtn');
  if (!dropdown || !btn) return;
  const isOpen = dropdown.classList.contains('open');
  dropdown.classList.toggle('open', !isOpen);
  btn.classList.toggle('active', !isOpen);
}

function setOTMonth(month) {
  activeOTMonth = month;
  // Update chip styles
  document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(chip => {
    chip.classList.toggle('selected', chip.textContent.trim() === month.slice(0, 3));
  });
  // Update button label
  const lbl = document.getElementById('otMonthBtnLabel');
  if (lbl) lbl.textContent = month;
  // Auto-close dropdown after selection (better mobile UX)
  const dropdown = document.getElementById('otMonthDropdown');
  const btn      = document.getElementById('otMonthToggleBtn');
  if (dropdown) dropdown.classList.remove('open');
  if (btn) {
    btn.classList.remove('active');    // close indicator
    btn.classList.add('filtering');    // active-filter indicator (green)
    btn.style.fontWeight = '';         // clear any stale inline style
  }
  renderOTHist();
  updateOTStats();
  calcDutyEarnings();
}

function clearOTMonth() {
  activeOTMonth = null;
  document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(chip => chip.classList.remove('selected'));
  const lbl = document.getElementById('otMonthBtnLabel');
  if (lbl) lbl.textContent = 'All Months';
  // Close dropdown + fully reset button state
  const dropdown = document.getElementById('otMonthDropdown');
  const btn      = document.getElementById('otMonthToggleBtn');
  if (dropdown) dropdown.classList.remove('open');
  if (btn) {
    btn.classList.remove('active', 'filtering');
    btn.style.fontWeight = '';
  }
  renderOTHist();
  updateOTStats();
  calcDutyEarnings();
}


function updateOTCounts() {
  const allRecs = getOTRecs();
  ['cbc','modul','extra','skell','blank','qad'].forEach(k => {
    // BUG FIX v1.4: Count should also respect the active month filter so the
    // badge number matches what is actually visible in the history list.
    const cnt = allRecs
      .filter(r => {
        if ((r.dutyType || 'modul') !== k) return false;
        if (activeOTMonth && r.month !== activeOTMonth) return false;
        return true;
      })
      .reduce((sum, r) => {
        const hours = Number(r.hours) || 0;
        const dc = r.dutyCount
          ? r.dutyCount
          : (hours > 8 ? Math.ceil(hours / 8) : (Array.isArray(r.runnings) ? r.runnings.length : 1));
        return sum + dc;
      }, 0);
    const el = document.getElementById('count-' + k);
    if (el) el.textContent = cnt + ' টা';
  });
}

function setOTFilter(key) {
  activeOTFilter = key;

  // Update duty-type button styles
  const filterStyles = {
    cbc:   { border:'#7c3aed', bg:'#7c3aed', color:'white', inactiveBg:'#ede9fe', inactiveColor:'#7c3aed', inactiveBorder:'#ede9fe' },
    modul: { border:'#1a56db', bg:'#1a56db', color:'white', inactiveBg:'#dbeafe', inactiveColor:'#1a56db', inactiveBorder:'#dbeafe' },
    extra: { border:'#d97706', bg:'#d97706', color:'white', inactiveBg:'#fef3c7', inactiveColor:'#d97706', inactiveBorder:'#fef3c7' },
    skell: { border:'#65a30d', bg:'#65a30d', color:'white', inactiveBg:'#ecfccb', inactiveColor:'#65a30d', inactiveBorder:'#ecfccb' },
    blank: { border:'#db2777', bg:'#db2777', color:'white', inactiveBg:'#fce7f3', inactiveColor:'#db2777', inactiveBorder:'#fce7f3' },
    qad:   { border:'#0891b2', bg:'#0891b2', color:'white', inactiveBg:'#cffafe', inactiveColor:'#0891b2', inactiveBorder:'#cffafe' }
  };

  ['cbc','modul','extra','skell','blank','qad'].forEach(k => {
    const btn = document.getElementById('filter-' + k);
    if (!btn) return;
    const s = filterStyles[k];
    if (k === key) {
      btn.style.background   = s.bg;
      btn.style.color        = s.color;
      btn.style.borderColor  = s.border;
      btn.style.boxShadow    = '0 4px 12px rgba(0,0,0,0.18)';
      btn.style.transform    = 'scale(1.04)';
    } else {
      btn.style.background   = s.inactiveBg;
      btn.style.color        = s.inactiveColor;
      btn.style.borderColor  = s.inactiveBorder;
      btn.style.boxShadow    = 'none';
      btn.style.transform    = 'scale(1)';
    }
  });

  renderOTHist();
}

// Format date: 2026-06-01 → 01-June-2026
function formatOTDate(dateStr) {
  if (!dateStr) return dateStr;
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const day   = parts[2];
  const month = monthNames[parseInt(parts[1], 10) - 1] || parts[1];
  const year  = parts[0];
  return day + '-' + month + '-' + year;
}

// Helper: renders nature badge + duty count label for a OT record
function renderOTNatureLabel(r) {
  const nature = r.dutyNature || 'normal';
  const isHoliday = nature === 'holiday';
  const natureLbl = `<span class="${isHoliday ? 'nature-badge-holiday' : 'nature-badge-normal'}">${isHoliday ? '🔴 Holiday' : '🟢 Normal'}</span>`;
  const hours = Number(r.hours) || 0;
  const dc = r.dutyCount || (hours > 8 ? Math.ceil(hours / 8) : (Array.isArray(r.runnings) ? r.runnings.length : 1));
  // v2.5: Holiday records show only the hours + Holiday label (no DOUBLE DUTY / "N duties" badge)
  const dblLbl = '';
  const countLbl = (dc > 1 && !isHoliday) ? `<span class="duty-count-badge">${dc} duties</span>` : '';
  return `<div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;">${natureLbl}${dblLbl}${countLbl ? '<div>' + countLbl + '</div>' : ''}</div>`;
}

function renderOTHist() {
  updateOTCounts();
  const allRecs = getOTRecs();
  // Apply duty-type filter first, then optional month filter
  const recs = allRecs.filter(r => {
    if ((r.dutyType || 'modul') !== activeOTFilter) return false;
    if (activeOTMonth && r.month !== activeOTMonth) return false;
    return true;
  });
  const el   = document.getElementById('otHist');
  if (!recs.length) {
    const emptyMsg = activeOTMonth
      ? `No overtime records found for <strong>${activeOTMonth}</strong>.`
      : 'No overtime records yet. Add your first one above.';
    el.innerHTML = `<div class="empty-state">
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
      </svg>
      <p>${emptyMsg}</p>
    </div>`; return;
  }

  const shiftStyle = {
    white:  { bg:'#f1f5f9', color:'#475569' },
    yellow: { bg:'#fef9c3', color:'#854d0e' },
    blue:   { bg:'#dbeafe', color:'#1e40af' },
    green:  { bg:'#dcfce7', color:'#15803d' }
  };
  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const runStyle = {
    morning: { bg:'#fef3c7', color:'#92400e' },
    evening: { bg:'#ede9fe', color:'#5b21b6' },
    night:   { bg: isDark ? '#1e293b' : '#0f172a', color:'#93c5fd' }
  };

  el.innerHTML = [...recs].reverse().map(r => {
    const sc = shiftStyle[r.shift] || shiftStyle.white;
    // backward compat: old records have r.running (string), new have r.runnings (array)
    const runList   = r.runnings || [r.running || 'morning'];
    // backward compat: old records have r.shift (string), new have r.shifts (array)
    const shiftList = r.shifts  || [r.shift || 'white'];
    const pairChips = shiftList.map((sh, i) => {
      const sc2 = shiftStyle[sh] || shiftStyle.white;
      const rn = runList[i];
      const rc = rn ? (runStyle[rn] || runStyle.morning) : null;
      const runChip = rc ? `<span class="chip" style="background:${rc.bg};color:${rc.color};">${cap(rn)}</span>` : '';
      return `<span style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:3px;margin-right:6px;">
        <span class="chip" style="background:${sc2.bg};color:${sc2.color};">${cap(sh)}</span>
        ${runChip}
      </span>`;
    }).join('');
    const shiftChips = pairChips;
    const runChips = '';
    const dutyColors = { modul:'#1a56db', cbc:'#7c3aed', extra:'#d97706', skell:'#65a30d', blank:'#db2777', qad:'#0891b2' };
    const dutyBgs    = { modul:'#dbeafe', cbc:'#ede9fe', extra:'#fef3c7', skell:'#ecfccb', blank:'#fce7f3', qad:'#cffafe' };
    const dutyLabel  = { modul:'Modul Man', cbc:'CBC Filler', extra:'Extra Others', skell:'Supervisor', blank:'Blank Filter & Slide', qad:'Q.A.D' };
    // BUG FIX v1.6: Old records without dutyType default to 'modul' for display,
    // consistent with how calcDutyEarnings() and renderOTHist() filtering treat them.
    // Previously old records showed no duty chip — now they show "💼 Modul Man".
    const dtKey = r.dutyType || 'modul';
    const dutyChip = `<span class="chip" style="background:${dutyBgs[dtKey]||'#f1f5f9'};color:${dutyColors[dtKey]||'#475569'};">💼 ${dutyLabel[dtKey]||dtKey}</span>`;
    // Support both new moduleNumbers array and legacy single moduleNumber field
    const mnArr = Array.isArray(r.moduleNumbers) && r.moduleNumbers.length > 0
      ? r.moduleNumbers
      : (r.moduleNumber != null ? [r.moduleNumber] : []);
    const moduleDisplay = mnArr.length > 0
      ? `<div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:2px;">${mnArr.map(n =>
          `<span style="display:inline-flex;align-items:center;font-size:10px;font-weight:800;color:var(--accent);background:var(--accent-light);border-radius:20px;padding:2px 7px;letter-spacing:0.2px;">📦 ${escHtml(String(n))}</span>`
        ).join('')}</div>`
      : '';
    return `
      <div class="hist-item">
        <div class="hist-icon" style="background:${sc.bg};color:${sc.color};">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>
        <div class="hist-info">
          <div class="hist-main">${formatOTDate(r.date)}</div>
          <div class="hist-sub">
            <div style="display:flex;flex-direction:row;flex-wrap:nowrap;gap:4px;align-items:flex-start;">${shiftChips}</div>
            <div>${dutyChip}</div>
            ${moduleDisplay}
          </div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px;flex-shrink:0;">
          <div class="hist-value" style="color:var(--success);">${fmtNum(r.hours)}h</div>
          ${renderOTNatureLabel(r)}
        </div>
        <button class="del-btn" onclick="delOT(${r.id})">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>`;
  }).join('');
}

function resetOT() {
  showConfirm('সব Overtime ডেটা Reset করবেন?', function() {
    putOTRecs([]);
    activeOTMonth = null;
    document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(c => c.classList.remove('selected'));
    const lbl2 = document.getElementById('otMonthBtnLabel');
    if (lbl2) lbl2.textContent = 'All Months';
    const dd2 = document.getElementById('otMonthDropdown');
    const b2  = document.getElementById('otMonthToggleBtn');
    if (dd2) dd2.classList.remove('open');
    if (b2)  { b2.classList.remove('active', 'filtering'); b2.style.fontWeight = ''; }
    updateOTStats(); renderOTHist(); calcDutyEarnings();
    toast('Overtime ডেটা reset হয়েছে');
  });
}
