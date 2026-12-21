// Deule theme: light, dark or follow the device (user request 2026-12-21).
// Loaded in <head> right after cloud.js on every page, so the colours are right before the first paint.
// The choice lives in localStorage "theme" ("light" | "dark", missing = follow the device),
// so cloud.js syncs it to the user's account like every other setting.
(function () {
  'use strict';
  var d = document.documentElement, K = 'theme';
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function get() { try { var t = localStorage.getItem(K); return t === 'light' || t === 'dark' ? t : 'auto'; } catch (e) { return 'auto'; } }
  function isDark(t) { t = t || get(); return t === 'dark' || (t === 'auto' && !!(mq && mq.matches)); }
  function apply(t) {
    t = t || get();
    if (t === 'auto') d.removeAttribute('data-theme'); else d.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', isDark(t) ? '#121614' : '#1f8a5b');
    try { document.dispatchEvent(new CustomEvent('deule-theme', { detail: { theme: t, dark: isDark(t) } })); } catch (e) {}
  }
  function set(t) {
    try { if (t === 'light' || t === 'dark') localStorage.setItem(K, t); else localStorage.removeItem(K); } catch (e) {}
    apply(t === 'light' || t === 'dark' ? t : 'auto');
  }
  window.DeuleTheme = { get: get, set: set, apply: apply, isDark: isDark };
  apply();
  if (mq) { var f = function () { if (get() === 'auto') apply('auto'); }; mq.addEventListener ? mq.addEventListener('change', f) : mq.addListener && mq.addListener(f); }
  // another tab or a sync from another device changed it
  window.addEventListener('storage', function (e) { if (e.key === K || e.key === null) apply(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) apply(); });
  document.addEventListener('DOMContentLoaded', function () { apply(); });
})();
