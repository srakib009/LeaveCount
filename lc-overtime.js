// lc-overtime.js — Duty nature, shift/running pickers, module chips, add/delete overtime records
// Part of Leave Count (split from single index.html, content unchanged).
// ========== DUTY NATURE (Normal / Holiday) ==========
const HOLIDAY_HOURS = 16;       // Holiday = Double Duty = 16 hours
let _normalHoursStash = '';     // hours typed for Normal, restored when switching back from Holiday
function setDutyNature(nature) {
  const prevNature = curDutyNature;
  curDutyNature = nature;
  const hrsEl = document.getElementById('otHours');
  if (hrsEl) {
    if (nature === 'holiday') {
      // v2.5: Holiday defaults to 16 hours but the field stays editable (e.g. 8h or any other value).
      // The default is applied only when switching INTO Holiday, so a typed value is never reset.
      if (prevNature !== 'holiday') {
        _normalHoursStash = hrsEl.value;
        hrsEl.value = HOLIDAY_HOURS;
      }
      hrsEl.readOnly = false;
      hrsEl.style.opacity = '';
    } else {
      if (prevNature === 'holiday') hrsEl.value = _normalHoursStash;
      hrsEl.readOnly = false;
      hrsEl.style.opacity = '';
    }
  }
  const nBtn = document.getElementById('nature-normal');
  const hBtn = document.getElementById('nature-holiday');
  if (!nBtn || !hBtn) return;
  nBtn.className = 'duty-nature-btn' + (nature === 'normal' ? ' active-normal' : '');
  hBtn.className = 'duty-nature-btn' + (nature === 'holiday' ? ' active-holiday' : '');
}

// ========== SHIFT / RUNNING PICKERS ==========
function renderShiftBadges() {
  const labels = { white:'White', yellow:'Yellow', blue:'Blue', green:'Green' };
  ['white','yellow','blue','green'].forEach(x => {
    const el = document.getElementById('st-' + x);
    if (!el) return;
    const isActive = curShifts.has(x);
    el.classList.toggle('active', isActive);
    const old = el.querySelector('.sel-order-badge');
    if (old) old.remove();
    el.textContent = labels[x];
    if (isActive) {
      const pos = shiftOrder.indexOf(x);
      if (pos !== -1) {
        const badge = document.createElement('span');
        badge.className = 'sel-order-badge';
        badge.textContent = pos + 1;
        el.appendChild(badge);
      }
    }
  });
}

function toggleShift(s) {
  if (curShifts.has(s)) {
    if (curShifts.size > 1) {
      curShifts.delete(s);
      shiftOrder = shiftOrder.filter(v => v !== s);
    } else {
      toast('কমপক্ষে ১টি Shift Type বেছে রাখতে হবে।', '', 2000);
      return;
    }
  } else {
    curShifts.add(s);
    shiftOrder.push(s);
  }
  renderShiftBadges();
  autoCalcHours();
}

function renderRunningBadges() {
  const labels = { morning:'Morning', evening:'Evening', night:'Night' };
  ['morning','evening','night'].forEach(x => {
    const el = document.getElementById('rs-' + x);
    if (!el) return;
    const isActive = curRunnings.has(x);
    el.classList.toggle('active', isActive);
    const old = el.querySelector('.sel-order-badge');
    if (old) old.remove();
    el.textContent = labels[x];
    if (isActive) {
      const pos = runningOrder.indexOf(x);
      if (pos !== -1) {
        const badge = document.createElement('span');
        badge.className = 'sel-order-badge';
        badge.textContent = pos + 1;
        el.appendChild(badge);
      }
    }
  });
}

function autoCalcHours() {
  const el = document.getElementById('otHours');
  if (!el) return;
  // BUG FIX v2.4: in Holiday mode the hours (default 16, user-editable) must not be overwritten
  // when a Running Shift is toggled.
  if (curDutyNature === 'holiday') return;
  const current = parseFloat(el.value);
  // Auto-fill only if field is empty, or current value is a clean multiple of 8 (was auto-filled before)
  const isAutoFilled = !el.value || (!isNaN(current) && current > 0 && current % 8 === 0);
  if (isAutoFilled && curRunnings.size > 0) el.value = curRunnings.size * 8;
}
function toggleRunning(r) {
  if (curRunnings.has(r)) {
    if (curRunnings.size > 1) {
      curRunnings.delete(r);
      runningOrder = runningOrder.filter(v => v !== r);
    } else {
      toast('কমপক্ষে ১টি Running Shift বেছে রাখতে হবে।', '', 2000);
      return;
    }
  } else {
    curRunnings.add(r);
    runningOrder.push(r);
  }
  renderRunningBadges();
  autoCalcHours();
}

// ========== MODULE NUMBER CHIPS ==========
let moduleChips = [];

function renderModuleChips() {
  const wrap = document.getElementById('moduleChipsWrap');
  if (!wrap) return;
  wrap.querySelectorAll('.mod-chip').forEach(c => c.remove());
  const inp = document.getElementById('otModuleInput');
  moduleChips.forEach((num, i) => {
    const chip = document.createElement('span');
    chip.className = 'mod-chip';
    chip.style.cssText = 'display:inline-flex;align-items:center;gap:3px;background:var(--accent-light);color:var(--accent);border-radius:20px;padding:3px 9px 3px 7px;font-size:11px;font-weight:800;white-space:nowrap;';
    // Safe text node — no innerHTML for user content
    chip.appendChild(document.createTextNode('📦 ' + String(num)));
    const xBtn = document.createElement('button');
    xBtn.type = 'button';
    xBtn.textContent = '×';
    xBtn.style.cssText = 'border:none;background:none;color:var(--accent);cursor:pointer;padding:0;margin-left:2px;font-size:13px;font-weight:900;line-height:1;opacity:0.7;touch-action:manipulation;';
    xBtn.addEventListener('click', function(e) { e.stopPropagation(); removeModuleChip(i); });
    chip.appendChild(xBtn);
    wrap.insertBefore(chip, inp);
  });
}

function addModuleChip() {
  const inp = document.getElementById('otModuleInput');
  if (!inp) return;
  const raw = inp.value.trim();
  if (raw === '') { inp.focus(); return; }
  if (moduleChips.length >= 10) { toast('সর্বোচ্চ ১০টি Module Number যোগ করা যাবে।', '', 2000); inp.value = ''; return; }
  // Save the whole string as one chip (e.g. "18-39-40" is one module code)
  moduleChips.push(raw);
  renderModuleChips();
  inp.value = '';
  inp.focus();
}

function removeModuleChip(idx) {
  moduleChips.splice(idx, 1);
  renderModuleChips();
}

function clearModuleChips() {
  moduleChips = [];
  renderModuleChips();
  const inp = document.getElementById('otModuleInput');
  if (inp) inp.value = '';
}

function handleModuleKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    addModuleChip();
  }
}

// ========== OVERTIME RECORDS ==========
function getOTRecs() {
  try { return JSON.parse(localStorage.getItem('lc_ot_' + getActiveYear()) || '[]'); }
  catch(e) { console.warn('OT records corrupted, resetting.', e); return []; }
}
function putOTRecs(r) {
  // BUG FIX v1.5: Returns true on success, false on failure.
  // Callers can now check the return value and avoid clearing the form
  // when data couldn't be saved (e.g. storage is full).
  try {
    localStorage.setItem('lc_ot_' + getActiveYear(), JSON.stringify(r));
    return true;
  } catch(e) {
    toast('ডেটা সেভ হয়নি! Storage ভরা আছে। পুরনো data মুছুন।');
    return false;
  }
}

let _addOTLock = false;
function addOT() {
  if (_addOTLock) return;
  _addOTLock = true;

  const month = document.getElementById('otMonth').value;
  const date  = document.getElementById('otDate').value;
  // v2.5: Holiday defaults to 16 hours (pre-filled) but the typed/edited value is used for both natures
  const hours = parseFloat(document.getElementById('otHours').value);

  if (!month || !date || isNaN(hours) || hours <= 0) {
    _addOTLock = false;
    toast('সব field সঠিকভাবে পূরণ করুন'); return;
  }
  if (hours > 24) {
    _addOTLock = false;
    toast('Hours ২৪-এর বেশি হতে পারবে না।'); return;
  }

  // Validate: date must belong to selected month
  const selectedDate = new Date(date + 'T00:00:00');
  const dateMonthName = MONTHS[selectedDate.getMonth()];
  if (dateMonthName !== month) {
    _addOTLock = false;
    toast(`⚠️ তারিখ ও মাস মিলছে না! Date-এ "${dateMonthName}" কিন্তু Month "${month}" বেছেছেন।`, '', 3800);
    return;
  }

  // BUG FIX v1.3: Validate date year matches active year.
  // Prevents accidentally saving a record under the wrong year (e.g. typing 2026 date while active year is 2025).
  const dateYear = selectedDate.getFullYear().toString();
  if (dateYear !== getActiveYear()) {
    _addOTLock = false;
    toast(`⚠️ তারিখের সাল (${dateYear}) সক্রিয় সালের (${getActiveYear()}) সাথে মিলছে না!`, '', 3800);
    return;
  }

  if (curShifts.size === 0 || curRunnings.size === 0) {
    _addOTLock = false;
    toast('⚠️ অন্তত ১টি Shift Type ও ১টি Running Shift বেছে নিন।', '', 3800);
    return;
  }

  if (curShifts.size !== curRunnings.size) {
    _addOTLock = false;
    toast(`⚠️ ঠিক করুন! Shift Type (${curShifts.size}টা) ও Running Shift (${curRunnings.size}টা) সমান হতে হবে।`, '', 3800);
    return;
  }

  if (!curDutyType || !DUTY_KEYS.includes(curDutyType)) {
    _addOTLock = false;
    toast('⚠️ Duty Type বেছে নিন (Modul Man / CBC Filler / Extra Others / Supervisor / Blank Filter & Slide / Q.A.D)।', '', 3800);
    return;
  }

  const runnings = [...runningOrder];
  const shifts   = [...shiftOrder];
  // Smart duty count: >8h → count as multiple duties
  // Holiday = exactly 2 regular-duty equivalents (payment = rate × dutyCount, so 2× applied once)
  // v2.5: same rule for Holiday and Normal (16h -> 2 duties, exactly as before for the default Holiday value)
  const dutyCount = (hours > 8 ? Math.ceil(hours / 8) : Math.max(1, runnings.length));
  // Build moduleNumbers without mutating global moduleChips state
  const moduleNumbers = [...moduleChips];
  const pendingMod = document.getElementById('otModuleInput')?.value?.trim();
  if (pendingMod && moduleNumbers.length < 10) {
    moduleNumbers.push(pendingMod);
  }
  const recs = getOTRecs();
  recs.push({ id: Date.now(), month, date, shift: shifts[0], shifts, running: runnings[0], runnings, hours, dutyType: curDutyType, dutyNature: curDutyNature, dutyCount, ...(moduleNumbers.length > 0 && { moduleNumbers }) });

  // BUG FIX v1.5: Check if save succeeded before clearing the form.
  // If storage is full, putOTRecs returns false — don't clear fields so user doesn't lose data.
  const saved = putOTRecs(recs);
  if (!saved) {
    _addOTLock = false;
    return; // toast was already shown by putOTRecs
  }

  document.getElementById('otMonth').value = '';
  document.getElementById('otDate').value  = '';
  document.getElementById('otHours').value = '';
  _normalHoursStash = '';
  clearModuleChips();

  // Restore today's month & date for the next entry
  setOTToday();

  // Reset shift/running selections back to no selection
  curShifts = new Set();
  shiftOrder = [];
  curRunnings = new Set();
  runningOrder = [];
  renderShiftBadges();
  renderRunningBadges();
  // Reset duty nature to normal
  curDutyNature = 'normal';
  setDutyNature('normal');

  updateOTStats(); renderOTHist();
  calcDutyEarnings();
  selectDutyType(null);
  // Reset the active year OT date range
  const y2 = getActiveYear();
  const dEl = document.getElementById('otDate');
  if (dEl) { dEl.min = y2 + '-01-01'; dEl.max = y2 + '-12-31'; }
  toast('Overtime রেকর্ড যোগ হয়েছে ✅');
  setTimeout(() => { _addOTLock = false; }, 800);
}

function delOT(id) {
  putOTRecs(getOTRecs().filter(r => r.id !== id));
  updateOTStats(); renderOTHist(); calcDutyEarnings();
  toast('রেকর্ড মুছে গেছে');
}

function clearAllOT() {
  showConfirm('সব Overtime রেকর্ড মুছে ফেলবেন?', function() {
    putOTRecs([]);
    // Reset month filter so the empty state is not confusingly month-scoped
    activeOTMonth = null;
    document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(c => c.classList.remove('selected'));
    const lbl = document.getElementById('otMonthBtnLabel');
    if (lbl) lbl.textContent = 'All Months';
    const dropdown = document.getElementById('otMonthDropdown');
    const btn      = document.getElementById('otMonthToggleBtn');
    if (dropdown) dropdown.classList.remove('open');
    if (btn) { btn.classList.remove('active', 'filtering'); btn.style.fontWeight = ''; }
    updateOTStats(); renderOTHist(); calcDutyEarnings();
    toast('সব overtime রেকর্ড মুছে গেছে');
  });
}

function updateOTStats() {
  // Respect the active month filter so this matches the visible history list
  // (previously summed ALL months regardless of the selected month).
  const t = getOTRecs()
    .filter(r => !activeOTMonth || r.month === activeOTMonth)
    .reduce((s,r) => s + (Number(r.hours) || 0), 0);
  document.getElementById('otTotal').textContent = fmtNum(t);
}
