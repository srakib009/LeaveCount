// lc-core.js — State, navigation, back button, theme, toast
// Part of Leave Count (split from single index.html, content unchanged).
// ========== STATE ==========
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
// Yearly leave limits used by the Leave Usage breakdown + over-limit warning (below)
const LEAVE_LIMITS = { annual: 17, casual: 10, medical: 14 };
let curShifts   = new Set();
let curRunnings = new Set();
let curDutyNature = 'normal'; // 'normal' or 'holiday'
// Track selection ORDER for numbered badges
let shiftOrder   = [];
let runningOrder = [];

function getTotal() {
  try {
    const d = JSON.parse(localStorage.getItem('lc_emp') || '{}');
    const t = parseFloat(d.totalLeave);
    return (!isNaN(t) && t > 0) ? t : 41;
  } catch(e) { return 41; }
}

// ========== NAVIGATION ==========
let navStack = ['splash'];

function goHome() {
  // Replace splash in stack with home
  if (navStack[navStack.length - 1] === 'splash') navStack[navStack.length - 1] = 'home';
  showPage('home');
  // Push a SENTINEL entry below so the very first back press fires popstate
  // instead of exiting the app (Android needs ≥2 history entries for this).
  safePush('home'); // entry #2 — popstate target
}

function showPage(id, pushState = true) {
  // Remove stale ripple elements before switching pages
  document.querySelectorAll('.ripple').forEach(r => r.remove());

  // BUG FIX 3: Close OT month dropdown when navigating away from overtime page
  //            (Fix 4 — prevents dropdown remaining open on return)
  const otDropdown = document.getElementById('otMonthDropdown');
  const otToggleBtn = document.getElementById('otMonthToggleBtn');
  if (otDropdown && otDropdown.classList.contains('open')) {
    otDropdown.classList.remove('open');
    if (otToggleBtn) otToggleBtn.classList.remove('active');
  }

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById(id).classList.add('active');

  // BUG FIX 3 (cont): Reset scroll position on every page visit so users
  //                   never land on a stale scroll position when re-entering a page.
  const pc = document.getElementById(id)?.querySelector('.page-content');
  if (pc) pc.scrollTop = 0;

  if (id === 'leave')    { buildMonthGrid(); renderLeaveHist(); updateLeaveStats(); }
  if (id === 'overtime') {
    renderOTHist(); updateOTStats(); calcDutyEarnings();
    // Auto-fill today's month & date every time the overtime page opens
    setOTToday();
  }
  if (id === 'dataio') {
    updateLastBackupDisplay();
    autoDetectClipboardBackup();
  }

  if (pushState) {
    // Only push history & navStack if navigating to a different page
    if (navStack[navStack.length - 1] !== id) {
      navStack.push(id);
      if (navStack.length > 20) navStack = navStack.slice(-10);
      safePush(id); // sentinel
      safePush(id); // current — back button pops this, fires popstate
    }
  }
}

// ── BACK BUTTON FIX ─────────────────────────────────────────────────────────
// Always use History API regardless of protocol (file://, content://, https://).
// hopweb / Android WebView supports pushState on all protocols.
// Strategy: keep one "sentinel" entry below current so back always fires popstate
// instead of exiting the app. When on home, re-push so next back stays in app.

function safePush(page) {
  try { history.pushState({ page: page }, ''); } catch(e) {}
}
function safeReplace(page) {
  try { history.replaceState({ page: page }, ''); } catch(e) {}
}

// Hardware / browser back button
window.addEventListener('popstate', function(e) {
  const current = navStack[navStack.length - 1];

  // Already at home or splash → block exit: push TWO entries so the
  // next back press also fires popstate (Android exits if stack hits 0).
  if (!current || current === 'splash' || current === 'home' || navStack.length <= 1) {
    safePush(current || 'home'); // sentinel
    safePush(current || 'home'); // current
    return;
  }

  // Normal back: pop stack and go to previous page
  navStack.pop();
  const prev = navStack[navStack.length - 1];
  const safePrev = (!prev || prev === 'splash') ? 'home' : prev;
  if (navStack[navStack.length - 1] !== safePrev) navStack[navStack.length - 1] = safePrev;

  showPage(safePrev, false);
  // Keep two entries so the next back press also fires popstate
  safePush(safePrev); // sentinel
  safePush(safePrev); // current — user will pop this on next back
});
// ────────────────────────────────────────────────────────────────────────────

// Set initial history entry so back button has something to intercept
safeReplace('splash');

// ========== THEME ==========
function setTheme(t) {
  document.body.setAttribute('data-theme', t);
  localStorage.setItem('lc_theme', t);
  ['light','dark','glass'].forEach(name => {
    const btn = document.getElementById('btn-theme-' + name);
    if (!btn) return;
    if (name === t) {
      btn.style.background = 'var(--accent)';
      btn.style.color = 'white';
      btn.style.borderColor = 'var(--accent)';
    } else {
      btn.style.background = 'var(--input-bg)';
      btn.style.color = 'var(--text)';
      btn.style.borderColor = 'var(--border)';
    }
  });
  // BUG FIX 5: Re-render OT history when theme changes.
  // renderOTHist() reads isDark at render-time to set night-shift chip colours.
  // Without this call, chip colours stay stale until the user manually navigates away and back.
  const otHistEl = document.getElementById('otHist');
  if (otHistEl) renderOTHist();
}
function loadTheme() {
  const t = localStorage.getItem('lc_theme') || 'light';
  setTheme(t);
}
// ========== TOAST ==========
let _toastTimer = null;
function toast(msg, icon, duration) {
  const el = document.getElementById('toast');
  el.textContent = (icon ? icon + ' ' : '') + msg;
  el.classList.add('show');
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => { el.classList.remove('show'); _toastTimer = null; }, duration || 2600);
}
