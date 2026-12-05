// lc-effects.js — Ripple effect (event delegation) and copy-backup wrapper
// Part of Leave Count (split from single index.html, content unchanged).
// ===== RIPPLE EFFECT — event delegation (works on dynamic content) =====
function addRipple(e) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left - size / 2;
  const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top  - size / 2;
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.cssText = `width:${size}px;height:${size}px;left:${x}px;top:${y}px;`;
  el.appendChild(ripple);
  setTimeout(() => ripple.remove(), 550);
}
// Attach to static elements on load
document.querySelectorAll('.nav-card,.btn,.icon-btn,.shift-opt,.running-opt,.duty-type-btn').forEach(el => {
  el.addEventListener('touchstart', addRipple, { passive: true });
});
// Event delegation for dynamically rendered elements (del-btn inside history etc.)
document.addEventListener('touchstart', function(e) {
  const el = e.target.closest('.del-btn,.month-save-btn');
  if (el) addRipple.call(el, { currentTarget: el, touches: e.touches, clientX: e.clientX, clientY: e.clientY }); // v2.4: spreading a native Event drops touches/clientX, so the ripple lost its touch position
}, { passive: true });

// ===== FAST CLICK (remove 300ms delay) =====
document.addEventListener('touchstart', function() {}, { passive: true });

// ===== PREVENT PULL-TO-REFRESH IN WEBVIEW / APK =====
let _touchStartY = 0;
document.addEventListener('touchstart', function(e) {
  _touchStartY = e.touches[0].clientY;
}, { passive: true });
document.addEventListener('touchmove', function(e) {
  const el = e.target.closest('.page-content, #home, #yearList');
  if (!el) return;
  if (el.scrollTop <= 0 && e.touches[0].clientY > _touchStartY) {
    e.preventDefault();
  }
}, { passive: false });

// ===== ESCAPE KEY CLOSES MODALS =====
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Escape') return;
  const yearModal = document.getElementById('yearPickerModal');
  const confModal = document.getElementById('confirmModal');
  if (yearModal && yearModal.style.display !== 'none') { closeYearPicker(); return; }
  if (confModal && confModal.style.display !== 'none') { confirmCancel(); return; }
});

// ===== DEBOUNCED saveEmpInfo for better performance =====
let _empSaveTimer = null;
const _origSaveEmpInfo = saveEmpInfo;
// Patch inputs to use a debounced save (500ms) instead of saving on every keystroke.
document.querySelectorAll('#companyName,#empName,#cardNo,#deptName').forEach(el => {
  el.removeAttribute('oninput');
  el.addEventListener('input', function() {
    updateGreeting();
    clearTimeout(_empSaveTimer);
    _empSaveTimer = setTimeout(_origSaveEmpInfo, 500);
  });
});
// totalLeave needs to also update stats immediately
const _tlEl = document.getElementById('totalLeave');
if (_tlEl) {
  _tlEl.removeAttribute('oninput');
  _tlEl.addEventListener('input', function() {
    clearTimeout(_empSaveTimer);
    _empSaveTimer = setTimeout(function() { _origSaveEmpInfo(); updateLeaveStats(); }, 500);
  });
}

// ===== COPY BACKUP BUTTON LOADING STATE =====
const _origCopyBackup = copyBackup;
window.copyBackup = function() {
  const btn = document.getElementById('copyBackupBtn');
  if (btn) {
    btn.style.opacity = '0.7';
    btn.style.pointerEvents = 'none';
    setTimeout(() => { btn.style.opacity = ''; btn.style.pointerEvents = ''; }, 1500);
  }
  _origCopyBackup();
};
