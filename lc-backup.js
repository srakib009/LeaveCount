// lc-backup.js — Clipboard backup/restore and profile photo
// Part of Leave Count (split from single index.html, content unchanged).
// ========== DATA BACKUP / RESTORE (Clipboard-only) ==========

// ── Copy all data to clipboard ──
function copyBackup() {
  const copyStatusEl = document.getElementById('copyStatus');
  try {
    const backup = {};
    Object.keys(localStorage).forEach(key => {
      if (key && key.startsWith('lc_')) backup[key] = localStorage.getItem(key);
    });

    if (Object.keys(backup).length === 0) {
      if (copyStatusEl) {
        copyStatusEl.style.display    = 'block';
        copyStatusEl.style.background = 'var(--warning-light)';
        copyStatusEl.style.color      = 'var(--warning)';
        copyStatusEl.textContent      = '⚠️ কোনো data পাওয়া যায়নি। আগে কিছু data add করুন।';
      }
      return;
    }

    backup['__app']      = 'LeaveCount';
    backup['__version']  = '1.0';
    backup['__exported'] = new Date().toISOString();
    const json = JSON.stringify(backup, null, 2);

    const finish = () => {
      // Track when the last successful backup was taken (local metadata only —
      // deliberately NOT prefixed with 'lc_' so it isn't bundled into the export itself).
      try { localStorage.setItem('lastBackupTs', Date.now().toString()); } catch(e) {}
      updateLastBackupDisplay();
      if (copyStatusEl) {
        copyStatusEl.style.display    = 'block';
        copyStatusEl.style.background = 'var(--success-light)';
        copyStatusEl.style.color      = 'var(--success)';
        copyStatusEl.textContent      = '✅ Backup copied successfully! Notepad-এ paste করে সেভ করুন।';
        setTimeout(() => { if (copyStatusEl) copyStatusEl.style.display = 'none'; }, 5000);
      }
      toast('✅ Backup copied successfully!');
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(json).then(finish).catch(() => legacyCopy(json, finish));
    } else {
      legacyCopy(json, finish);
    }
  } catch(e) {
    toast('Copy হয়নি। আবার চেষ্টা করুন।');
    console.error(e);
  }
}

// ── Show "last backup taken X ago" status on the Backup & Restore page ──
function updateLastBackupDisplay() {
  const el = document.getElementById('lastBackupInfo');
  if (!el) return;
  let ts = null;
  try { ts = localStorage.getItem('lastBackupTs'); } catch(e) {}
  if (!ts) {
    el.innerHTML = '⚠️ এখনো কোনো ব্যাকাপ নেওয়া হয়নি';
    el.style.color = 'var(--warning)';
    return;
  }
  const diffMs  = Date.now() - parseInt(ts, 10);
  const minutes = Math.floor(diffMs / 60000);
  const hours   = Math.floor(diffMs / 3600000);
  const days    = Math.floor(diffMs / 86400000);
  let when;
  if (minutes < 1)        when = 'এইমাত্র';
  else if (minutes < 60)  when = `${minutes} মিনিট আগে`;
  else if (hours   < 24)  when = `${hours} ঘণ্টা আগে`;
  else if (days    === 1) when = 'গতকাল';
  else                    when = `${days} দিন আগে`;
  // Nudge the user with a warning colour if it's been a while since the last backup
  el.style.color = days >= 30 ? 'var(--warning)' : 'var(--text-secondary)';
  el.innerHTML = `🕒 শেষ ব্যাকাপ: ${when}`;
}

// ── Auto-detect a Leave Count backup already sitting in the clipboard,
//    and pre-fill the Restore box so the user doesn't have to paste manually.
//    Never auto-restores data — only fills the textarea; the user still taps Restore.
function autoDetectClipboardBackup() {
  const box = document.getElementById('pasteImportBox');
  if (!box || !navigator.clipboard || !navigator.clipboard.readText) return;
  // Don't override anything the user already typed/pasted themselves
  if (box.value.trim().length > 10) return;
  navigator.clipboard.readText().then(text => {
    const t = (text || '').trim();
    if (t.length > 10 && t.startsWith('{') && t.includes('"__app"') && t.includes('LeaveCount')) {
      box.value = t;
      onPasteBoxInput(box);
      toast('📋 ক্লিপবোর্ডে ব্যাকাপ পাওয়া গেছে — নিচে Restore বাটনে চাপুন');
    }
  }).catch(() => { /* permission denied or unsupported — silently ignore */ });
}

// ── Legacy clipboard fallback (execCommand) ──
function legacyCopy(text, cb) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok && cb) cb();
    else toast('Copy হয়নি। Clipboard permission দিন অথবা ম্যানুয়ালি copy করুন।');
  } catch(e) {
    toast('Copy হয়নি। আবার চেষ্টা করুন।');
  }
}

// ── Paste box: show/hide Restore button ──
function onPasteBoxInput(ta) {
  const btn      = document.getElementById('pasteImportBtn');
  const statusEl = document.getElementById('pasteImportStatus');
  if (ta.value.trim().length > 10) {
    btn.style.display = 'block';
  } else {
    btn.style.display = 'none';
    if (statusEl) statusEl.style.display = 'none';
  }
}

// ── Shared reload helper ──
function reloadAllData() {
  loadTheme();
  loadEmpInfo();
  updateYearBadges();
  buildMonthGrid();
  updateLeaveStats();
  renderLeaveHist();
  updateOTStats();
  // Reset month filter before re-rendering so restored data is fully visible
  activeOTMonth = null;
  document.querySelectorAll('.ot-month-chip:not(.clear-chip)').forEach(c => c.classList.remove('selected'));
  const rlbl = document.getElementById('otMonthBtnLabel');
  if (rlbl) rlbl.textContent = 'All Months';
  const rdd = document.getElementById('otMonthDropdown');
  const rb  = document.getElementById('otMonthToggleBtn');
  if (rdd) rdd.classList.remove('open');
  if (rb)  { rb.classList.remove('active', 'filtering'); rb.style.fontWeight = ''; }
  // BUG FIX v1.6: Removed direct renderOTHist() call here.
  // setOTFilter() below already calls renderOTHist() internally,
  // so calling it here caused another double render (same issue fixed in init()).
  loadDutyState();
  renderShiftBadges();
  renderRunningBadges();
  // BUG FIX 7: Re-apply OT filter button visual state after restore.
  // Inline styles on filter buttons are persisted by the DOM, but after a full
  // data reload the active filter might differ from the visual state.
  setOTFilter(activeOTFilter);

  const restoredYear = getActiveYear();
  const dateEl = document.getElementById('otDate');
  if (dateEl) { dateEl.min = restoredYear + '-01-01'; dateEl.max = restoredYear + '-12-31'; dateEl.value = ''; }
  // BUG FIX v1.3: Auto-fill today's month & date after restore.
  // Without this, Month dropdown and Date field stay empty after a data restore.
  setOTToday();

  if (empEditMode) {
    empEditMode = false;
    const btn = document.getElementById('empEditBtn');
    if (btn) {
      btn.className = 'emp-edit-btn edit-mode';
      btn.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Edit`;
    }
    EMP_FIELDS.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.setAttribute('readonly', '');
    });
  }
}

// ── Restore from pasted text ──
function importFromPaste() {
  const ta       = document.getElementById('pasteImportBox');
  const statusEl = document.getElementById('pasteImportStatus');
  const text     = ta.value.trim();

  if (!text) {
    statusEl.style.display    = 'block';
    statusEl.style.background = 'var(--danger-light)';
    statusEl.style.color      = 'var(--danger)';
    statusEl.textContent      = '❌ কোনো text পাওয়া যায়নি।';
    return;
  }

  let backup;
  try {
    backup = JSON.parse(text);
  } catch(e) {
    statusEl.style.display    = 'block';
    statusEl.style.background = 'var(--danger-light)';
    statusEl.style.color      = 'var(--danger)';
    statusEl.textContent      = '❌ Invalid data। সঠিক backup text paste করুন।';
    return;
  }

  if (backup['__app'] !== 'LeaveCount') {
    statusEl.style.display    = 'block';
    statusEl.style.background = 'var(--danger-light)';
    statusEl.style.color      = 'var(--danger)';
    statusEl.textContent      = '❌ এটি সঠিক LeaveCount backup নয়।';
    return;
  }

  showConfirm('Restore করলে বর্তমান সব data মুছে যাবে এবং backup এর data আসবে। নিশ্চিত?', function() {
    const keysToRemove = Object.keys(localStorage).filter(k => k && k.startsWith('lc_'));
    keysToRemove.forEach(k => localStorage.removeItem(k));

    let count = 0;
    Object.keys(backup).forEach(k => {
      if (k.startsWith('__')) return;
      if (!k.startsWith('lc_')) return; // only restore app-owned keys
      localStorage.setItem(k, backup[k]);
      count++;
    });

    statusEl.style.display    = 'block';
    statusEl.style.background = 'var(--success-light)';
    statusEl.style.color      = 'var(--success)';
    statusEl.textContent      = '✅ Restore সফল! ' + count + ' টি data ফিরে এসেছে।';
    ta.value = '';
    document.getElementById('pasteImportBtn').style.display = 'none';
    try { statusEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch(e) {}

    reloadAllData();
    toast('Data সফলভাবে Restore হয়েছে! ✅');
  });
}
// Apply default filter button style (called in init() now)

// ========== PROFILE PHOTO ==========

