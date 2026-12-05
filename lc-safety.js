// lc-safety.js — Data safety layer — MUST load first (mirrors lc_* data, auto-restores missing/corrupt keys)
// Part of Leave Count (split from single index.html, content unchanged).
// ========== DATA SAFETY LAYER (v1.7) ==========
// Protects saved data from silent loss. Runs BEFORE the app boots.
//  1. Mirrors every lc_* key into a second copy (localStorage 'bk_snap' + IndexedDB).
//  2. At startup, any lc_* key that is missing or corrupt is restored from that copy.
//  3. If localStorage was wiped completely but IndexedDB survived, data is restored from it.
//  4. Asks the browser/WebView for persistent storage so it is not evicted.
//  5. Reminds the user to take a clipboard backup when none exists / it is old.
// Deliberate changes (Clear All, Reset, Restore) go through setItem/removeItem too,
// so the copy always follows them — only UNEXPECTED loss is recovered.
(function () {
  var SNAP = 'bk_snap', IDB_NAME = 'lc_safety', IDB_STORE = 's';
  var DATA_KEY = /^lc_(emp|monthly|ot|leave)/;
  var JSON_KEY = /^lc_(emp|monthly|ot|leave|duty_rates)/;
  var _set, _rem, _get;
  try {
    _set = Storage.prototype.setItem;
    _rem = Storage.prototype.removeItem;
    _get = Storage.prototype.getItem;
  } catch (e) { return; }

  function isAppKey(k) { return typeof k === 'string' && k.indexOf('lc_') === 0; }
  function validJSON(v) { try { JSON.parse(v); return true; } catch (e) { return false; } }

  function liveData() {
    var d = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (isAppKey(k)) d[k] = _get.call(localStorage, k);
    }
    return d;
  }
  function hasRealData(d) {
    return Object.keys(d).some(function (k) { return DATA_KEY.test(k); });
  }

  // ---- IndexedDB (second, independent store) ----
  function idbOpen(cb) {
    try {
      var rq = indexedDB.open(IDB_NAME, 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore(IDB_STORE); };
      rq.onsuccess = function () { cb(rq.result); };
      rq.onerror = function () { cb(null); };
    } catch (e) { cb(null); }
  }
  function idbPut(str) {
    idbOpen(function (db) {
      if (!db) return;
      try { db.transaction(IDB_STORE, 'readwrite').objectStore(IDB_STORE).put(str, 'snap'); } catch (e) {}
    });
  }
  function idbGet(cb) {
    idbOpen(function (db) {
      if (!db) return cb(null);
      try {
        var g = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get('snap');
        g.onsuccess = function () { cb(g.result || null); };
        g.onerror = function () { cb(null); };
      } catch (e) { cb(null); }
    });
  }

  // ---- Snapshot writer ----
  var _idbTimer = null;
  function snapNow() {
    try {
      var str = JSON.stringify({ t: Date.now(), d: liveData() });
      try { _set.call(localStorage, SNAP, str); } catch (e) { /* quota — never break the app */ }
      clearTimeout(_idbTimer);
      _idbTimer = setTimeout(function () { idbPut(str); }, 400);
    } catch (e) {}
  }

  // ---- Restore missing / corrupt keys from a snapshot ----
  function restoreFrom(snapObj) {
    var n = 0;
    if (!snapObj || typeof snapObj !== 'object') return 0;
    Object.keys(snapObj).forEach(function (k) {
      if (!isAppKey(k)) return;
      var live = _get.call(localStorage, k);
      var bad = (live === null) || (JSON_KEY.test(k) && !validJSON(live));
      if (bad && typeof snapObj[k] === 'string') {
        try { _set.call(localStorage, k, snapObj[k]); n++; } catch (e) {}
      }
    });
    return n;
  }

  // ---- Patch storage so every lc_* change is mirrored ----
  Storage.prototype.setItem = function (k, v) {
    _set.call(this, k, v);               // may throw (quota) — app's own try/catch still works
    if (this === localStorage && isAppKey(k)) snapNow();
  };
  Storage.prototype.removeItem = function (k) {
    _rem.call(this, k);
    if (this === localStorage && isAppKey(k)) snapNow();
  };

  // ---- 1) Synchronous repair at startup (before init()) ----
  var repaired = 0, hadLocalSnap = false;
  try {
    var raw = _get.call(localStorage, SNAP);
    if (raw) {
      hadLocalSnap = true;
      var parsed = JSON.parse(raw);
      repaired = restoreFrom(parsed && parsed.d);
    }
  } catch (e) {}

  // ---- 2) Ask for persistent storage ----
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  // ---- 3) Async fallback: localStorage wiped, IndexedDB copy survived ----
  window.addEventListener('load', function () {
    if (!hasRealData(liveData())) {
      idbGet(function (str) {
        try {
          if (!str) return;
          var p = JSON.parse(str);
          if (!p || !hasRealData(p.d || {})) return;
          if (hasRealData(liveData())) return;      // user already entered new data — don't touch
          if (restoreFrom(p.d) > 0) {
            snapNow();
            if (typeof reloadAllData === 'function') reloadAllData();
            setTimeout(function () {
              try { if (typeof empEditMode !== 'undefined' && empEditMode) toggleEmpEdit(); } catch (e) {}
              toast('আপনার সেভ করা ডেটা ফিরিয়ে আনা হয়েছে ✅', null, 4500);
            }, 700);
          }
        } catch (e) {}
      });
    } else {
      // keep the second copy fresh even if nothing was written this session
      snapNow();
    }

    // ---- 4) Local-restore notice + backup reminder ----
    setTimeout(function () {
      try {
        if (repaired > 0) toast('কিছু হারানো ডেটা স্বয়ংক্রিয়ভাবে ফিরিয়ে আনা হয়েছে ✅', null, 4500);
      } catch (e) {}
    }, 900);
    // Backup reminder toast — DISABLED by user request (v1.8).
    // The auto-popup "⚠️ ডেটা সুরক্ষায় Backup পেজ থেকে ব্যাকাপ কপি করে রাখুন"
    // no longer shows. Backup/Restore page itself is unchanged — users can still
    // back up manually from there anytime.
    setTimeout(function () {
      // intentionally empty — reminder turned off
    }, 5500);
  });
})();
