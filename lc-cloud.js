// lc-cloud.js — Google login + Firebase cloud sync (ES module)
// Part of Leave Count (split from single index.html, content unchanged).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, setDoc, onSnapshot }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);
const cfg = window.FIREBASE_CONFIG;
const configured = cfg && cfg.apiKey && !String(cfg.apiKey).startsWith('PASTE');

// sync metadata keys (lc_ prefix নেই, তাই backup/restore-এ ঢুকবে না)
const K_TS = 'sync_ts', K_DIRTY = 'sync_dirty', K_UID = 'sync_uid';
const rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem;
const rawGet = Storage.prototype.getItem;

function msg(text, ok) {
  const el = $('cloudMsg'); if (!el) return;
  el.style.display = text ? 'block' : 'none';
  el.style.color = ok ? 'var(--success)' : 'var(--danger)';
  el.textContent = text || '';
}
function status(text) { const el = $('cloudStatus'); if (el) el.textContent = text; }
function localData() {
  const d = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith('lc_')) d[k] = rawGet.call(localStorage, k);
  }
  return d;
}

// শুধু আসল data (Leave / Overtime / Employee / Duty rate) আছে কি না — theme বা year সেটিং ধরা হয় না
const REAL_KEY = /^lc_(emp|monthly|ot|leave|duty_rates)/;
function hasRealData(d) {
  return Object.keys(d || {}).some(k => REAL_KEY.test(k) && !['', '{}', '[]', 'null'].includes(String(d[k] == null ? '' : d[k]).trim()));
}

if (!configured) {
  const b = $('gLoginBtn');
  if (b) { b.disabled = true; b.style.opacity = '.5'; }
  msg('⚠️ Firebase config এখনও বসানো হয়নি।', false);
  window.cloudLogin = window.cloudLogout = window.cloudSyncNow = function () {};
} else {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  let prevUid = null;
  let user = null, unsub = null, applying = false, timer = null, uploading = false, again = false, seq = 0;

  const isDirty = () => rawGet.call(localStorage, K_DIRTY) === '1';

  // lc_ key বদলালেই debounce করে আপলোড
  function markDirty() {
    if (applying) return;
    seq++;                                   // প্রতিটি বদলের নম্বর — আপলোড চলাকালীন বদল হলে ধরা পড়বে
    rawSet.call(localStorage, K_DIRTY, '1');
    if (user) { clearTimeout(timer); timer = setTimeout(upload, 1500); }
  }
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === localStorage && typeof k === 'string' && k.startsWith('lc_')) markDirty();
  };
  Storage.prototype.removeItem = function (k) {
    rawRemove.call(this, k);
    if (this === localStorage && typeof k === 'string' && k.startsWith('lc_')) markDirty();
  };

  async function upload() {
    if (!user) return;
    if (uploading) { again = true; return; } // আগের আপলোড শেষ হয়নি (যেমন নেট নেই) — শেষ হলে আবার পাঠানো হবে
    uploading = true; again = false;
    const mySeq = seq;
    try {
      const data = localData();
      if (new Blob([JSON.stringify(data)]).size > 900000) {   // Firestore একটি ডকুমেন্ট ~1MB এর বেশি নিতে পারে না
        status('⚠️ ডেটা খুব বড় — ক্লাউডে সেভ হচ্ছে না। Backup Copy করে রাখুন');
        return;
      }
      const ts = Date.now();
      status('⏳ আপলোড হচ্ছে...');
      await setDoc(doc(db, 'users', user.uid), {
        data, updatedAt: ts,
        profile: { name: user.displayName || '', email: user.email || '', photo: user.photoURL || '' }
      });
      rawSet.call(localStorage, K_TS, String(ts));
      if (mySeq === seq) rawRemove.call(localStorage, K_DIRTY);   // মাঝখানে নতুন বদল হলে dirty থাকবে
      status('✅ ক্লাউডে সেভ হয়েছে • ' + new Date(ts).toLocaleTimeString());
    } catch (e) {
      status('⚠️ সিঙ্ক হয়নি — নেট এলে আবার চেষ্টা হবে');
      console.error(e);
    } finally {
      uploading = false;
      if (again || seq !== mySeq) { again = false; clearTimeout(timer); timer = setTimeout(upload, 300); }  // নতুন বদল বাকি থাকলে আবার পাঠাও
    }
  }

  function applyRemote(remote) {
    applying = true;
    try {
      Object.keys(localData()).forEach(k => rawRemove.call(localStorage, k));
      Object.keys(remote.data || {}).forEach(k => { if (k.startsWith('lc_')) rawSet.call(localStorage, k, remote.data[k]); });
      rawSet.call(localStorage, K_TS, String(remote.updatedAt || Date.now()));
      rawRemove.call(localStorage, K_DIRTY);
    } finally { applying = false; }
    if (typeof window.reloadAllData === 'function') window.reloadAllData();
  }

  let first = true;
  function listen() {
    if (unsub) unsub();
    unsub = onSnapshot(doc(db, 'users', user.uid), snap => {
      if (snap.metadata.hasPendingWrites) return;
      const localTs = Number(rawGet.call(localStorage, K_TS) || 0);
      const hasLocal = hasRealData(localData());
      const isFirst = first; first = false;

      if (!snap.exists()) {            // ক্লাউড খালি → লোকাল data আপলোড
        if (hasLocal) upload(); else status('✅ লগইন হয়েছে');
        return;
      }
      const remote = snap.data();
      const sameUser = prevUid === user.uid;

      if (!hasLocal) {
        if (hasRealData(remote.data)) { applyRemote(remote); toast('ক্লাউড থেকে data ফিরে এসেছে ☁️'); status('✅ ক্লাউড থেকে data নামানো হয়েছে'); }
        else status('✅ সিঙ্ক আছে');
        return;
      }

      if (isFirst && (!sameUser || (isDirty() && (remote.updatedAt || 0) > localTs))) {
        // এই ফোনে ও ক্লাউডে — দুই জায়গাতেই আলাদা data আছে
        const useCloud = confirm('ক্লাউডে আপনার আগের data আছে।\n\nOK = ক্লাউডের data নিন (এই ফোনের data বদলে যাবে)\nCancel = এই ফোনের data রাখুন (ক্লাউডের data বদলে যাবে)');
        if (useCloud) { applyRemote(remote); status('✅ ক্লাউডের data লোড হয়েছে'); }
        else upload();
        return;
      }
      if ((remote.updatedAt || 0) > localTs && !isDirty()) { applyRemote(remote); status('✅ অন্য ডিভাইসের আপডেট এসেছে'); return; }
      if (isDirty()) { upload(); return; }
      status('✅ সিঙ্ক আছে');
    }, err => { console.error(err); status('⚠️ ক্লাউডের সাথে সংযোগ হয়নি'); });
  }

  function render() {
    $('cloudOut').style.display = user ? 'none' : 'block';
    $('cloudIn').style.display = user ? 'block' : 'none';
    if (user) {
      $('cloudName').textContent = user.displayName || 'User';
      $('cloudEmail').textContent = user.email || '';
      if (user.photoURL) $('cloudPhoto').src = user.photoURL;
    }
  }

  onAuthStateChanged(auth, u => {
    user = u; render();
    if (u) { first = true; prevUid = rawGet.call(localStorage, K_UID); rawSet.call(localStorage, K_UID, u.uid); listen(); }
    else if (unsub) { unsub(); unsub = null; }
  });
  getRedirectResult(auth).catch(e => msg('লগইন ব্যর্থ: ' + (e.code || e.message), false));

  window.cloudLogin = async function () {
    msg('');
    try {
      const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      await signInWithPopup(auth, p);
    } catch (e) {
      if (e.code === 'auth/popup-blocked') { try { await signInWithRedirect(auth, new GoogleAuthProvider()); return; } catch (_) {} }
      if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request')
        msg('❌ লগইন হয়নি: ' + (e.code || e.message), false);
    }
  };
  window.cloudLogout = async function () {
    if (!confirm('লগআউট করবেন? এই ফোনের data ফোনেই থাকবে।')) return;
    clearTimeout(timer);
    if (isDirty()) await upload();
    await signOut(auth); rawRemove.call(localStorage, K_UID);
    msg('লগআউট হয়েছে।', true);
  };
  window.cloudSyncNow = async function () { msg(''); await upload(); };
}

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
