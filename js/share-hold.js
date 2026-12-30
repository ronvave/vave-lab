/*
 * Press and hold Share for 2 seconds: copies a view-only profile link.
 * Used by all 16 country dashboards and the Regional dashboard.
 *
 * A quick click keeps each dashboard's normal Share behaviour. The hold works for
 * everyone and does NOT depend on any Admin key saved in the browser: a view-only
 * link gives less than the normal link, so nothing needs protecting. (It once
 * depended on the Google Sheets Admin key and stopped working, silently, when
 * Fiji moved to Supabase on 2026-12-22.)
 *
 * A Share button joins in by setting button._viewUrl = async () => url, or a page
 * registers VaveShareHold.resolver(selector, button => url).
 * Country profile pages opened with view=1 call VaveShareHold.readOnly(main).
 */
(function () {
  'use strict';
  if (window.VaveShareHold) return;
  var HOLD = 2000, resolvers = [], held = null, blockUntil = 0;

  var css = document.createElement('style');
  css.textContent =
    '@property --sh-p{syntax:"<angle>";inherits:false;initial-value:0deg}' +
    '@keyframes shHold{to{--sh-p:360deg}}' +
    '.sh-on{position:relative!important;overflow:visible!important;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
    '.sh-on.sh-holding::after{content:"";position:absolute;inset:-5px;border-radius:11px;padding:3px;background:conic-gradient(#f6c445 var(--sh-p),rgba(246,196,69,.25) 0);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:shHold 2s linear forwards;pointer-events:none}' +
    '.sh-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:min(560px,calc(100vw - 32px));background:#062f35;color:#fff;font:14px/1.4 "DM Sans",system-ui,sans-serif;padding:11px 16px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25);z-index:100002;opacity:0;pointer-events:none;transition:opacity .2s}' +
    '.sh-toast.is-on{opacity:1}.sh-toast b{color:#a7f3d0}';
  document.head.appendChild(css);

  var toastEl, toastTimer;
  function toast(title, text) {
    if (!toastEl || !toastEl.isConnected) { toastEl = document.createElement('div'); toastEl.className = 'sh-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = '';
    var b = document.createElement('b'); b.textContent = title; toastEl.append(b, ' ' + text);
    toastEl.classList.add('is-on'); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 5000);
  }

  function find(target) {
    var btn = target && target.closest && target.closest('button');
    if (!btn || btn.disabled) return null;
    if (btn._viewUrl) return { btn: btn, get: btn._viewUrl };
    for (var i = 0; i < resolvers.length; i++) if (btn.matches(resolvers[i].sel)) return { btn: btn, get: resolvers[i].fn.bind(null, btn) };
    return null;
  }

  function fallbackCopy(text) {
    var f = document.createElement('textarea'); f.value = text; f.setAttribute('readonly', ''); f.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(f); f.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (_) {} f.remove(); return ok;
  }
  async function copy(h) {
    var url;
    try { url = h.url || await h.promise; } catch (e) { url = ''; }
    if (!url) { alert('This view-only link is not available yet. Please refresh the page and try again.'); return; }
    var ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (_) { ok = fallbackCopy(url); }
    if (!ok) { window.prompt('Copy this view-only link:', url); return; }
    var b = h.btn;
    if (!b._shTimer) b._shHtml = b.innerHTML;
    clearTimeout(b._shTimer);
    b.textContent = 'Copied'; b.classList.add('is-copied', 'copied');
    b._shTimer = setTimeout(function () { b._shTimer = null; b.innerHTML = b._shHtml; b.classList.remove('is-copied', 'copied'); }, 1600);
    toast('View-only link copied.', 'It opens this scholar\u2019s profile with nothing to edit.');
  }

  function end(e) {
    var h = held; if (!h) return;
    held = null; h.btn.classList.remove('sh-holding');
    if (e.type !== 'pointerup' || Date.now() - h.at < HOLD) return;   // short press: the normal click follows
    blockUntil = Date.now() + 700;
    copy(h);
  }
  document.addEventListener('pointerover', function (e) {
    var f = find(e.target);
    if (f) f.btn.title = 'Click to copy the profile link. Hold for 2 seconds to copy a view-only link.';
  });
  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var f = find(e.target); if (!f) return;
    held = { btn: f.btn, at: Date.now(), url: '' };
    // Fetch the link while the button is held, so it is ready to copy on release.
    var h = held; h.promise = Promise.resolve().then(f.get).then(function (u) { h.url = u; return u; }); h.promise.catch(function () {});
    f.btn.classList.add('sh-on'); void f.btn.offsetWidth; f.btn.classList.add('sh-holding');
  }, true);
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  document.addEventListener('pointerout', function (e) { if (held && e.target === held.btn && !held.btn.contains(e.relatedTarget)) end(e); }, true);
  document.addEventListener('contextmenu', function (e) { if (held) e.preventDefault(); }, true);
  document.addEventListener('click', function (e) {
    if (Date.now() > blockUntil || !find(e.target)) return;
    blockUntil = 0; e.preventDefault(); e.stopImmediatePropagation();
  }, true);

  // Country profile page opened with view=1: remove everything that invites or allows editing.
  function readOnly(main) {
    main.querySelectorAll('.direct-review-badge,.scholar-update-bar,[data-submit-info]').forEach(function (n) { n.remove(); });
    var intro = main.querySelector('[class$="-portal-intro"]');
    if (intro) Array.from(intro.children).forEach(function (n) { if (!/About this database/.test(n.textContent)) n.remove(); });
    var head = main.querySelector('[class*="-publications-head"]'), list = main.querySelector('[class*="-geography-list"]');
    if (head) {
      var n = list ? list.children.length : 0;
      head.innerHTML = '<h2>Publications by this scholar</h2><p></p>';
      head.lastChild.textContent = n === 1 ? '1 publication' : n + ' publications';
    }
    main.querySelectorAll('input,select,textarea,form').forEach(function (x) { x.remove(); });
  }

  window.VaveShareHold = { resolver: function (sel, fn) { resolvers.push({ sel: sel, fn: fn }); }, readOnly: readOnly };
})();
