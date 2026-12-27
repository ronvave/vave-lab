/* Publish now, for Ron only. Other users get no button, no message and no request.
   Opening fiji-admin/#publish-setup after login turns it on or off for this browser.
   The service checks the code on every request, so hiding the button is not the protection. */
(function () {
  'use strict';
  var URL_ = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/fiji-publish', KEY = 'fijiPublishPass', HASH = '#publish-setup';
  var pw = '', box = null, last = null, timer = 0, asking = false, again = false, grace = 0, toastBtn = null;
  var css = document.createElement('style');
  css.textContent = '.pub{display:flex;align-items:center;gap:10px;margin-right:6px}.pub-note{font-size:.84rem;line-height:1.25;color:#fff;text-align:right}.pub-note small{display:block;font-size:.76rem;opacity:.85}' +
    'header.topbar .pub button,.toast button.pub-toast{background:#ffcb05;color:#3b0f1e;border:1px solid #ffcb05;border-radius:6px;font-family:inherit;font-weight:700;font-size:.92rem;padding:10px 18px;cursor:pointer}' +
    'header.topbar .pub button:hover,.toast button.pub-toast:hover{background:#ffd84a}header.topbar .pub button[disabled]{background:rgba(255,255,255,.16);color:rgba(255,255,255,.8);border-color:rgba(255,255,255,.3);cursor:default}' +
    '.toast button.pub-toast{margin-left:16px;padding:8px 14px}.toast.is-visible:has(.pub-toast){pointer-events:auto;display:flex;align-items:center;max-width:460px}' +
    '.pub-spin{display:inline-block;width:12px;height:12px;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;border-radius:50%;margin-right:8px;vertical-align:-2px;animation:pubspin 1s linear infinite}@keyframes pubspin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.pub-spin{animation:none}}' +
    'dialog.pub-setup{border:0;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.3);padding:22px 24px;width:min(520px,calc(100vw - 32px));box-sizing:border-box;color:#0a2f5c}dialog.pub-setup::backdrop{background:rgba(10,25,40,.5)}.pub-setup h2{font-size:1.15rem;margin:0 0 6px;color:#0a2f5c}.pub-setup p{font-size:.95rem;color:#334155;margin:0 0 14px}.pub-setup label{font-weight:700;font-size:.9rem}.pub-setup .r{display:flex;gap:10px;margin-top:6px}.pub-setup input{flex:1;min-width:0;padding:10px 12px;border:1px solid #94a3b8;border-radius:7px;font:inherit}.pub-setup button{border:1px solid #7d2140;border-radius:7px;font:inherit;font-weight:700;padding:10px 18px;cursor:pointer;background:#7d2140;color:#fff}.pub-setup button.q{background:#fff;color:#7d2140}.pub-setup .e{color:#b42318;font-weight:600;margin:12px 0 0}';
  document.head.appendChild(css);

  function pass() { try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; } }
  function keep(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); return true; } catch (_) { return false; } }
  function ready() { return !!pw && document.getElementById('dashboard').classList.contains('is-visible'); }
  async function ask(action, more) {
    var res = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ password: pw, action: action }, more)) });
    try { return await res.json(); } catch (_) { return { status: 'error', reason: 'The publishing service could not be reached.' }; }
  }
  function clock(v) {
    var d = new Date(v), f = AdminTime.format(d);
    return d.toDateString() === new Date().toDateString() ? f.split(', ').pop() : f;
  }
  function nextAuto() { var d = new Date(); d.setUTCMinutes(0, 0, 0); d.setUTCHours(d.getUTCHours() + 2 - d.getUTCHours() % 2); return clock(d); }
  function changes(n) { return n + ' change' + (n === 1 ? '' : 's'); }

  function draw(r) {
    last = r;
    if (!box) {
      box = document.createElement('div'); box.className = 'pub'; box.innerHTML = '<div class="pub-note" role="status"><span></span><small></small></div><button type="button"></button>';
      box.querySelector('button').addEventListener('click', publish);
      document.querySelector('header.topbar .actions').prepend(box);
    }
    var a = '', b = '', label = 'Publish now', off = true, spin = false, auto = 'They will go live at the next automatic update, after ' + nextAuto();
    if (r.state === 'checking') { a = 'Checking what is published'; }
    else if (r.state === 'publishing') { a = r.count ? 'Publishing ' + changes(r.count) : 'Updating the Fiji dashboard'; b = 'Started ' + clock(r.startedAt || Date.now()) + '. Usually takes about 5 minutes'; label = 'Publishing…'; spin = true; }
    else if (r.state === 'published') { a = 'Everything is published'; b = r.publishedAt ? 'Fiji updated ' + clock(r.publishedAt) + (Date.now() - Date.parse(r.publishedAt) < 15 * 60e3 ? '. Regional follows about 10 minutes later' : '') : ''; }
    else if (r.state === 'waiting') { a = changes(r.count) + ' not published'; b = r.publishedAt ? 'Last published ' + clock(r.publishedAt) : ''; off = false; }
    else if (r.state === 'failed') { a = 'Not published. Your changes are still saved'; b = auto; label = 'Try again'; off = false; }
    else { a = r.reason || 'Could not check what is published'; b = 'Your changes are still saved. ' + auto; label = 'Try again'; off = false; }
    var s = box.querySelector('span'); if (s.textContent !== a || !!s.querySelector('i') !== spin) { s.textContent = a; if (spin) { var i = document.createElement('i'); i.className = 'pub-spin'; s.prepend(i); } }
    box.querySelector('small').textContent = b;
    var btn = box.querySelector('button'); btn.textContent = label; btn.disabled = off;
    if (toastBtn && r.state === 'publishing') { toastBtn.remove(); toastBtn = null; }
  }
  function remove() { clearTimeout(timer); if (box) box.remove(); if (toastBtn) toastBtn.remove(); box = toastBtn = last = null; }
  function later(ms) { clearTimeout(timer); timer = setTimeout(function () { if (document.hidden) later(ms); else check(); }, ms); }

  async function run(action) {
    if (!ready() || !pass()) return;
    if (asking) { again = true; return; }
    asking = true; var used = pass(), r;
    try { r = await ask(action, { pass: used }); } catch (_) { r = { status: 'error', reason: 'Could not reach the publishing service' }; }
    asking = false;
    if (!ready() || pass() !== used) { again = false; return; }
    if (r.status === 'wrong_code') { keep(''); remove(); return; } // the code was changed
    if (r.status !== 'ok') r = { state: 'error', reason: r.reason };
    if (r.started) grace = Date.now() + 90e3;
    // GitHub takes a few seconds to list an update that has just been started.
    else if (Date.now() < grace && last && last.state === 'publishing' && r.state !== 'publishing' && r.state !== 'error' && r.publishedAt === last.publishedAt) r = Object.assign({}, last);
    draw(r);
    if (again) { again = false; check(); } else later(r.state === 'publishing' ? 10e3 : 120e3);
  }
  function check() { return run('status'); }
  function publish() {
    if (asking || !last || last.state === 'publishing') return;
    draw({ state: 'publishing', count: last.count, startedAt: Date.now(), publishedAt: last.publishedAt });
    return run('publish');
  }

  function setup() {
    if (location.hash !== HASH || !ready() || document.querySelector('dialog.pub-setup')) return;
    history.replaceState(null, '', location.pathname + location.search);
    var on = !!pass(), d = document.createElement('dialog'); d.className = 'pub-setup';
    d.innerHTML = on ? '<h2>Publish now is on for this computer</h2><p>Turn it off to remove the button from this browser.</p><div class="r"><button type="button" class="off">Turn off</button><button type="button" class="q">Close</button></div>'
      : '<h2>Turn on Publish now for this computer</h2><p>Enter your private publish code. The button will then appear in this browser only.</p><form><label for="pub-code">Publish code</label><div class="r"><input id="pub-code" type="password" autocomplete="off" required><button>Turn on</button><button type="button" class="q">Cancel</button></div><p class="e" role="alert" hidden></p></form>';
    document.body.appendChild(d); d.addEventListener('close', function () { d.remove(); });
    d.querySelector('.q').addEventListener('click', function () { d.close(); });
    if (on) d.querySelector('.off').addEventListener('click', function () { keep(''); remove(); d.close(); });
    else d.querySelector('form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var go = d.querySelector('form button'), err = d.querySelector('.e'), r; if (go.disabled) return;
      go.disabled = true; go.textContent = 'Checking…'; err.hidden = true;
      try { r = await ask('unlock', { code: d.querySelector('input').value }); } catch (_) { r = {}; }
      go.disabled = false; go.textContent = 'Turn on';
      if (r.status === 'ok' && keep(r.pass)) { d.close(); start(); return; }
      err.textContent = r.status === 'ok' ? 'This browser does not allow the button to be remembered.' : r.status === 'wrong_code' ? 'That is not the publish code. Try again.' : r.reason || 'Could not check the code. Try again.';
      err.hidden = false;
    });
    d.showModal();
  }
  function start() { if (pass()) { draw({ state: 'checking' }); check(); } }

  // Follow the page's own login, and look again after anything is saved.
  var w = window.adminWriteback, setPw = w.setPassword, clear = w.clear;
  w.setPassword = function (v) { pw = v; return setPw(v); };
  w.clear = function () { pw = ''; remove(); return clear(); };
  ['call', 'pasifika'].forEach(function (k) {
    var f = w[k];
    w[k] = async function (q) { var r = await f.apply(this, arguments); if (box && !/^(read|load|list|preview|review)/.test(String(q && q.action))) later(800); return r; };
  });
  w.write = function (list, opts) {
    return w.call({ action: 'write', dryRun: !!(opts && opts.dryRun), changes: list.map(function (c) { return Object.assign({}, c, { recordId: c.rowNumber }); }) });
  };
  window.FijiPublish = { on: function () { return !!box; }, saved: function () {
    if (!box || (last && last.state === 'publishing')) return;
    toastBtn = document.createElement('button'); toastBtn.type = 'button'; toastBtn.className = 'pub-toast'; toastBtn.textContent = 'Publish now';
    toastBtn.addEventListener('click', function () { if (last) last = Object.assign({}, last, { state: 'waiting' }); publish(); });
    document.getElementById('toast').appendChild(toastBtn);
  } };
  document.addEventListener('visibilitychange', function () { if (!document.hidden && box) later(300); });
  addEventListener('hashchange', setup);
  new MutationObserver(function () { if (ready()) { start(); setup(); } }).observe(document.getElementById('dashboard'), { attributes: true, attributeFilter: ['class'] });
})();
