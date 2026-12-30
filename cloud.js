// Deule cloud: login + a private copy of each user's data on a backend.
//
// How it works
// - The app keeps using localStorage exactly as before (works offline, pages stay fast).
// - This file watches every localStorage write and mirrors it to the backend as one
//   key/value row per key: (user, key, value as JSON, deleted, client time).
// - On every page load / when the app comes back to the foreground it pulls the rows
//   that changed on other devices and merges them in.
// - Keys starting with "deule-" are this file's own (session, sync state) and are never uploaded.
//
// Portability
// - Everything backend-specific lives in one adapter object (ADAPTERS.supabase below).
//   To move to Firebase or another service, write an adapter with the same methods and
//   set provider in config.js. The data is plain key/value JSON, see docs/backend/README.md.
//
// Load order: config.js, then this file, in <head>, before any script that reads localStorage.
(function () {
'use strict';
const CFG = window.DEULE_CONFIG || {};
const P = 'deule-', K_SESSION = 'deule-session', K_META = 'deule-sync';
const SP = Storage.prototype, raw = { get: SP.getItem, set: SP.setItem, del: SP.removeItem };
let ls = null; try { ls = window.localStorage; } catch (e) {}
const lget = k => { try { return raw.get.call(ls, k); } catch (e) { return null; } };
const lset = (k, v) => { try { raw.set.call(ls, k, v); } catch (e) {} };
const ldel = k => { try { raw.del.call(ls, k); } catch (e) {} };
const lkeys = () => { const a = []; try { for (let i = 0; i < ls.length; i++) a.push(ls.key(i)); } catch (e) {} return a; };
// device-only keys (reading speed, audio sync, read-aloud position, last opened story) never go to the backend
const LOCAL_ONLY = ['readMpc', 'readSync', 'shadow-', 'lastStory'];
const synced = k => typeof k === 'string' && k.indexOf(P) !== 0 && !LOCAL_ONLY.some(x => k.indexOf(x) === 0);
const jget = k => { try { return JSON.parse(lget(k) || 'null'); } catch (e) { return null; } };

// localStorage string <-> JSON value stored in the backend
function enc(s) {
  if (s === null) return null;
  try { const v = JSON.parse(s); if (v !== null && typeof v === 'object') return v; if (typeof v === 'number' && String(v) === s) return v; } catch (e) {}
  return s;
}
function dec(v) { return v === null || v === undefined ? null : typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v); }

// ---------------------------------------------------------------- adapters
// Every adapter has the same shape; a session is {uid, email, access, refresh, expires(ms)}.
//   signUp(email, pw, redirect) -> {session} or {confirm:true}
//   signIn(email, pw) -> session        refresh(session) -> session
//   signOut(session)                    resetPassword(email, redirect)
//   updatePassword(session, pw)         fromLink(locationHash) -> session|null  (e-mail links)
//   changes(session, cursor) -> {rows:[{key,deleted,clientTs}], cursor}   (no values: tiny)
//   values(session, keys) -> [{key,value}]                                (only rows that really changed)
//   push(session, rows, keepalive)      rows: [{key,value,deleted,clientTs}]
class AuthError extends Error { constructor(m, code, status) { super(m); this.code = code || ''; this.status = status || 0; } }

const ADAPTERS = {
  supabase(c) {
    const base = String(c.url || '').replace(/\/+$/, ''), key = c.key;
    const H = (s, extra) => Object.assign({ apikey: key, 'Content-Type': 'application/json' }, s ? { Authorization: 'Bearer ' + s.access } : {}, extra || {});
    async function call(path, opt) {
      let r;
      try { r = await fetch(base + path, opt); } catch (e) { throw new AuthError('offline', 'offline', 0); }
      const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
      if (!r.ok) throw new AuthError((j && (j.msg || j.error_description || j.message || j.error)) || ('HTTP ' + r.status), (j && (j.error_code || j.code || j.error)) || '', r.status);
      return j;
    }
    const toSession = j => j && j.access_token ? { uid: j.user && j.user.id, email: j.user && j.user.email, access: j.access_token, refresh: j.refresh_token, expires: Date.now() + (j.expires_in || 3600) * 1000 } : null;
    const q = redirect => redirect ? '?redirect_to=' + encodeURIComponent(redirect) : '';
    return {
      name: 'supabase',
      async signUp(email, password, redirect) {
        const j = await call('/auth/v1/signup' + q(redirect), { method: 'POST', headers: H(), body: JSON.stringify({ email, password }) });
        const s = toSession(j); return s ? { session: s } : { confirm: true };
      },
      async signIn(email, password) { return toSession(await call('/auth/v1/token?grant_type=password', { method: 'POST', headers: H(), body: JSON.stringify({ email, password }) })); },
      async refresh(s) { return toSession(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: H(), body: JSON.stringify({ refresh_token: s.refresh }) })); },
      async signOut(s) { try { await call('/auth/v1/logout', { method: 'POST', headers: H(s) }); } catch (e) {} },
      async resetPassword(email, redirect) { await call('/auth/v1/recover' + q(redirect), { method: 'POST', headers: H(), body: JSON.stringify({ email }) }); },
      async updatePassword(s, password) { await call('/auth/v1/user', { method: 'PUT', headers: H(s), body: JSON.stringify({ password }) }); },
      async fromLink(hash) {
        const p = new URLSearchParams(String(hash || '').replace(/^#/, ''));
        if (p.get('error_description')) throw new AuthError(p.get('error_description'), p.get('error_code') || 'link');
        if (!p.get('access_token')) return null;
        const s = { access: p.get('access_token'), refresh: p.get('refresh_token'), expires: Date.now() + (+p.get('expires_in') || 3600) * 1000, type: p.get('type') || '' };
        const u = await call('/auth/v1/user', { headers: H(s) }); s.uid = u.id; s.email = u.email; return s;
      },
      async changes(s, cursor) {
        const rows = [];
        // start 10 s before the last cursor: a write that committed late is not missed (duplicates are harmless)
        let cur = cursor ? new Date(Date.parse(cursor) - 10000).toISOString() : '1970-01-01T00:00:00Z';
        const from = cur;
        for (let page = 0; page < 50; page++) {
          const j = await call('/rest/v1/user_kv?select=key,deleted,client_ts,updated_at&user_id=eq.' + s.uid +
            '&updated_at=gte.' + encodeURIComponent(from) + '&order=updated_at.asc,key.asc&limit=1000&offset=' + page * 1000, { headers: H(s) });
          for (const r of j) { rows.push({ key: r.key, deleted: r.deleted, clientTs: +r.client_ts || 0 }); if (r.updated_at > cur) cur = r.updated_at; }
          if (j.length < 1000) break;
        }
        return { rows, cursor: cur };
      },
      async values(s, keys) {
        const out = [];
        for (let i = 0; i < keys.length; i += 40) {
          const list = keys.slice(i, i + 40).map(k => '"' + k.replace(/["\\]/g, '\\$&') + '"').join(',');
          out.push(...await call('/rest/v1/user_kv?select=key,value&user_id=eq.' + s.uid + '&key=in.(' + encodeURIComponent(list) + ')', { headers: H(s) }));
        }
        return out;
      },
      async push(s, rows, keepalive) {
        if (!rows.length) return;
        await call('/rest/v1/user_kv?on_conflict=user_id,key', { method: 'POST', keepalive: !!keepalive,
          headers: H(s, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
          body: JSON.stringify(rows.map(r => ({ user_id: s.uid, key: r.key, value: r.value, deleted: !!r.deleted, client_ts: r.clientTs }))) });
      }
    };
  }
  // firebase(c) { ... same methods ... }  – see docs/backend/README.md
};

// ---------------------------------------------------------------- merge rules
// Most keys: the newer write wins. Word lists and review cards are merged so that
// nothing learned on one device is lost when two devices were used offline.
function newer(a, b) { const t = x => (x.last || x.added || '') + '|' + String(x.seen || 0).padStart(6, '0'); return t(a) >= t(b) ? a : b; }
function mergeSrs(a, b) {
  if (!a) return b; if (!b) return a;
  const out = Object.assign({}, b, a), gone = Object.assign({}, b.gone, a.gone);
  const pick = (x, y, goneX, goneY) => { const o = {};
    for (const id of new Set(Object.keys(x || {}).concat(Object.keys(y || {})))) {
      const p = x && x[id], q = y && y[id];
      if (p && q) o[id] = newer(p, q);
      else if (p) { if (!(goneY && goneY[id])) o[id] = p; } // the other device deleted it
      else if (q) { if (!(goneX && goneX[id])) o[id] = q; }
    } return o; };
  out.cards = pick(a.cards, b.cards, a.gone, b.gone);
  out.gaps = pick(a.gaps, b.gaps);
  out.gone = gone;
  const days = Object.assign({}, b.days); for (const d in a.days || {}) days[d] = Math.max(days[d] || 0, a.days[d]); out.days = days;
  return out;
}
function mergeMarks(a, b) {
  const norm = v => Array.isArray(v) ? { t: 0, m: v } : v;
  a = norm(a); b = norm(b); if (!a) return b; if (!b) return a;
  const by = new Map(); for (const m of (b.m || [])) by.set(m.i, m); for (const m of (a.m || [])) by.set(m.i, Object.assign({}, by.get(m.i), m));
  return Object.assign({}, b, a, { t: Math.max(a.t || 0, b.t || 0), m: [...by.values()].sort((x, y) => x.i - y.i) });
}
function merge(key, localStr, remoteVal, localTs, remoteTs) {
  try {
    if (key === 'srs-v1') return JSON.stringify(mergeSrs(JSON.parse(localStr || 'null'), remoteVal));
    if (key.indexOf('marks-') === 0) return JSON.stringify(mergeMarks(JSON.parse(localStr || 'null'), remoteVal));
  } catch (e) {}
  return localTs >= remoteTs ? localStr : dec(remoteVal);
}

// ---------------------------------------------------------------- state
const here = (document.currentScript && document.currentScript.src) || location.href;
const BASE = new URL('.', here).href, LOGIN = BASE + 'login.html';
const adapter = CFG.provider && ADAPTERS[CFG.provider] && CFG[CFG.provider] && CFG[CFG.provider].key ? ADAPTERS[CFG.provider](CFG[CFG.provider]) : null;
// Inside the Claude preview the page may not talk to other hosts, so there the app stays local.
const preview = /claude|anthropic/i.test(location.hostname) || !!window.claude;
const helperFrame = window.name === 'import-sync';
const mode = !adapter ? 'local' : preview ? 'preview' : 'cloud';
const onLogin = /\/login\.html$/.test(location.pathname);

let session = jget(K_SESSION);
let meta = jget(K_META) || { uid: null, cursor: null, dirty: {} };
meta.seen = meta.seen || {}; // key -> client_ts of the version this device already has
const status = { busy: false, last: meta.last || 0, error: '' };
const saveMeta = () => lset(K_META, JSON.stringify(meta));
const saveSession = s => { session = s; if (s) lset(K_SESSION, JSON.stringify(s)); else ldel(K_SESSION); };
const emit = (name, detail) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch (e) {} };

function wipeLocal() { for (const k of lkeys()) if (synced(k)) ldel(k); }
// make the data on this device belong to uid (first login adopts data that has no owner yet)
function adopt(uid) {
  if (meta.uid === uid) return;
  if (meta.uid && meta.uid !== uid) { wipeLocal(); meta = { uid, cursor: null, dirty: {}, seen: {} }; }
  else { meta = { uid, cursor: null, dirty: {}, seen: {} }; for (const k of lkeys()) if (synced(k)) meta.dirty[k] = 1; } // ts 1: older than any remote row
  saveMeta();
}

async function live() {
  if (!session) return null;
  if (session.expires - 60000 > Date.now()) return session;
  try { const s = await adapter.refresh(session); s.uid = s.uid || session.uid; s.email = s.email || session.email; saveSession(s); return s; }
  catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403) { expired(); } return null; }
}
function expired() { saveSession(null); if (mode === 'cloud' && !onLogin && !helperFrame) location.replace(LOGIN + '?next=' + encodeURIComponent(location.href) + '&expired=1'); }

const PUSH_DELAY = CFG.pushDelay || 20000, PULL_EVERY = CFG.pullEvery || 15 * 60000; // ms
let timer = 0;
function onWrite(k) {
  if (mode !== 'cloud' || !session || !synced(k) || applying) return;
  meta.dirty[k] = Date.now(); saveMeta();
  // wait until writing stops for a while: a whole review session becomes one upload
  clearTimeout(timer); timer = setTimeout(() => sync(), PUSH_DELAY);
}
let applying = false;
// a write that does not change the stored value is ignored (pages re-save the same data on every open)
SP.setItem = function (k, v) { const mine = this === ls, same = mine && raw.get.call(this, k) === String(v); raw.set.call(this, k, v); if (mine && !same) onWrite(String(k)); };
SP.removeItem = function (k) { const mine = this === ls, had = mine && raw.get.call(this, k) !== null; raw.del.call(this, k); if (had) onWrite(String(k)); };

async function push(keepalive) {
  if (mode !== 'cloud') return;
  const s = keepalive ? session : await live(); if (!s) return;
  const keys = Object.keys(meta.dirty); if (!keys.length) return;
  const snap = {}, rows = keys.map(k => { snap[k] = meta.dirty[k]; const v = lget(k); return { key: k, value: enc(v), deleted: v === null, clientTs: meta.dirty[k] }; });
  try {
    await adapter.push(s, rows, keepalive);
    for (const k of keys) { meta.seen[k] = snap[k]; if (meta.dirty[k] === snap[k]) delete meta.dirty[k]; }
    status.error = ''; status.last = meta.last = Date.now(); saveMeta(); emit('deule-status', info());
  } catch (e) { status.error = e.code === 'offline' ? 'offline' : e.message; if (e.status === 401) expired(); emit('deule-status', info()); }
}

let pulling = null;
function sync() {
  if (mode !== 'cloud' || helperFrame) return Promise.resolve();
  if (pulling) return pulling;
  pulling = (async () => {
    status.busy = true; emit('deule-status', info());
    try {
      const s = await live(); if (!s) { if (session) status.error = 'offline'; return; }
      const { rows: all, cursor } = await adapter.changes(s, meta.cursor);
      // only rows this device does not have yet (its own uploads come back here and are skipped)
      const rows = all.filter(r => synced(r.key) && meta.seen[r.key] !== r.clientTs);
      const need = rows.filter(r => !r.deleted).map(r => r.key);
      const vals = {}; if (need.length) for (const v of await adapter.values(s, need)) vals[v.key] = v.value;
      const changed = []; applying = true;
      try {
        for (const r of rows) {
          const cur = lget(r.key), dirtyTs = meta.dirty[r.key];
          const rv = r.deleted ? null : (r.key in vals ? vals[r.key] : null);
          if (!r.deleted && !(r.key in vals)) continue; // vanished between the two requests
          let next;
          if (dirtyTs) { next = merge(r.key, cur, rv, dirtyTs, r.clientTs); meta.dirty[r.key] = Date.now(); }
          else next = dec(rv);
          meta.seen[r.key] = r.clientTs;
          if (next !== cur) { if (next === null) ldel(r.key); else lset(r.key, next); changed.push(r.key); }
        }
      } finally { applying = false; }
      meta.cursor = cursor; meta.lastPull = Date.now(); saveMeta();
      if (changed.length) emit('deule-sync', { changed });
      status.error = '';
      await push();
      // also when there was nothing to upload: the time of the last successful sync (user request 2026-12-30)
      if (!status.error) { status.last = meta.last = Date.now(); saveMeta(); }
    } catch (e) { status.error = e.code === 'offline' ? 'offline' : e.message; if (e.status === 401) expired(); }
    finally { status.busy = false; pulling = null; emit('deule-status', info()); }
  })();
  return pulling;
}

function info() {
  return { mode, provider: adapter && adapter.name, email: session && session.email, uid: session && session.uid,
    pending: Object.keys(meta.dirty || {}).length, last: status.last, busy: status.busy, error: status.error };
}

// ---------------------------------------------------------------- gate
if (mode === 'cloud' && !onLogin && !helperFrame) {
  if (!session) { location.replace(LOGIN + '?next=' + encodeURIComponent(location.href)); }
  else {
    adopt(session.uid);
    // opening pages does not hit the backend each time: check for other devices' changes at most every 15 min
    const stale = () => Date.now() - (meta.lastPull || 0) > PULL_EVERY;
    if (stale()) sync(); else if (Object.keys(meta.dirty).length) { timer = setTimeout(() => sync(), PUSH_DELAY); }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { clearTimeout(timer); if (Object.keys(meta.dirty).length) sync(); }
      else if (stale()) sync();
    });
    window.addEventListener('online', () => sync());
    // changes not uploaded when the page closes stay marked and go up (after a pull) on the next visit
  }
}

// ---------------------------------------------------------------- public API (login page, settings)
async function start(s) { saveSession(s); adopt(s.uid); await sync(); }
window.DeuleCloud = {
  mode, info, sync, LOGIN, BASE,
  async signIn(email, pw) { await start(await adapter.signIn(email, pw)); },
  async signUp(email, pw) { const r = await adapter.signUp(email, pw, LOGIN); if (r.session) await start(r.session); return r; },
  async resetPassword(email) { await adapter.resetPassword(email, LOGIN); },
  async updatePassword(pw) { const s = await live(); if (!s) throw new AuthError('session', 'session'); await adapter.updatePassword(s, pw); },
  async fromLink(hash) { const s = await adapter.fromLink(hash); if (s) { const type = s.type; delete s.type; await start(s); return type || 'link'; } return null; },
  // force=false refuses while changes could not be uploaded yet (e.g. offline), so nothing is lost
  async signOut(force) {
    clearTimeout(timer);
    try { await Promise.race([sync(), new Promise(r => setTimeout(r, 6000))]); } catch (e) {}
    if (!force && mode === 'cloud' && Object.keys(meta.dirty).length) throw new AuthError('pending', 'pending');
    if (session) await adapter.signOut(session);
    wipeLocal(); saveSession(null); meta = { uid: null, cursor: null, dirty: {} }; ldel(K_META);
    location.replace(LOGIN);
  },
  // every key of this user as plain JSON – a portable backup / migration file
  exportAll() { const o = {}; for (const k of lkeys()) if (synced(k)) o[k] = enc(lget(k)); return { format: 'deule-kv-1', exported: new Date().toISOString(), uid: session && session.uid, data: o }; },
  _merge: { mergeSrs, mergeMarks, merge, enc, dec }
};
})();
