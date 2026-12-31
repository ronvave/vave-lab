/* Ethnicity on the FSM Admin's scholar form. It is read from and saved to the database directly, with the Owner sign-in,
   and is never part of the dashboard's data file. The list is the 13 FSM groups in the 2010 census, as on the public form. */
(function () {
  'use strict';
  var API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/scholar-links';
  var LIST = ['Yapese', 'Ulithian', 'Woleaian', 'Satawalese', 'Chuukese', 'Mortlockese', 'Pohnpeian', 'Sapwuahfikese', 'Pingelapese', 'Mwoakilese', 'Nukuoroan', 'Kapingamarangian', 'Kosraean'], MORE = ['Unknown', 'Prefer not to disclose'];
  var sid = '', turn = 0, ready = false, busy = false, was = ['', ''], sel = [], txt = [], msg = [];
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function secret() { var w = window.adminWriteback; return (w && w.getSecret && w.getSecret()) || ''; }
  async function call(request) {
    var res; try { res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ country: 'FSM', secret: secret(), clientTs: Date.now(), request: request }) }); }
    catch (e) { throw new Error('Could not reach the service. Check your internet and try again.'); }
    var j = await res.json().catch(function () { return {}; });
    if (j.status !== 'ok') throw new Error(j.status === 'unauthorized' ? 'Your sign-in was not accepted. Sign in again with the Owner password.' : j.reason || 'The service did not answer. Nothing was changed.');
    return j;
  }
  function value(i) { return sel[i].value === '+' ? txt[i].value.trim() : sel[i].value; }
  function changed() { return ready && (value(0) !== was[0] || value(1) !== was[1] || [0, 1].some(function (i) { return sel[i].value === '+' && !value(i); })); }
  function say(text, bad, i) { msg.forEach(function (m, n) { m.textContent = i == null || i === n ? text : ''; m.className = 'sl-msg' + (bad ? ' is-bad' : text ? ' is-ok' : ''); }); }
  function look() { [0, 1].forEach(function (i) { txt[i].hidden = sel[i].value !== '+'; }); }
  function lock(on) { sel.concat(txt).forEach(function (n) { n.disabled = on; }); }
  function put(i, v) { was[i] = v; var known = !v || LIST.concat(MORE).indexOf(v) >= 0; sel[i].value = known ? v : '+'; txt[i].value = known ? '' : v; }
  async function save() {
    var i = [0, 1].find(function (n) { return sel[n].value === '+' && !value(n); });
    if (i != null) { say('Type the ethnicity, or choose one from the list.', true, i); txt[i].focus(); return false; }
    var id = sid; busy = true; lock(true); say('Saving…');
    try { var j = await call({ action: 'save_ethnicity', scholarId: id, first: value(0), second: value(1), was1: was[0], was2: was[1] }); if (id === sid) { put(0, j.first); put(1, j.second); look(); say('Ethnicity saved.'); } return id === sid; }
    catch (e) { if (id === sid) { say('Ethnicity not saved. ' + e.message, true); msg[0].scrollIntoView({ block: 'center' }); } return false; }
    finally { busy = false; if (id === sid) lock(false); }
  }
  function opened() {
    var id = $('modal-sid').textContent.trim(), my = ++turn, ok = !!secret() && /^FSM-/.test(id); sid = id; ready = false; put(0, ''); put(1, ''); look(); lock(true); say('');
    if (!id) return; if (!ok) { say('Sign in with the Owner password to see or change this.'); return; } say('Loading…');
    call({ action: 'ethnicity', scholarId: id }).then(function (j) { if (my !== turn) return; put(0, j.first); put(1, j.second); look(); lock(false); ready = true; say(''); }, function (e) { if (my === turn) say(e.message, true); });
  }
  function start() {
    [1, 2].forEach(function (n, i) {
      var box = $('fe-' + n), l = el('label', '', 'Community affiliation ' + n + ' ethnicity (Admin only)'), s = sel[i] = el('select'), t = txt[i] = el('input'), m = msg[i] = el('span', 'sl-msg');
      s.id = 'fe-sel-' + n; l.htmlFor = s.id; s.add(new Option('(select)', '')); LIST.forEach(function (x) { s.add(new Option(x, x)); }); s.add(new Option('Another ethnicity', '+')); MORE.forEach(function (x) { s.add(new Option(x, x)); });
      t.id = 'fe-txt-' + n; t.type = 'text'; t.maxLength = 80; t.placeholder = 'Name of the ethnicity'; t.setAttribute('aria-label', 'Name of the ethnicity, community affiliation ' + n); m.setAttribute('role', 'status');
      s.onchange = function () { look(); say(''); if (s.value === '+') t.focus(); }; t.oninput = function () { say(''); }; box.append(l, s, t, m);
    });
    // Save & push saves the ethnicity first, then carries on with everything else as usual.
    $('modal-save').addEventListener('click', async function (e) {
      if (busy) { e.stopImmediatePropagation(); return; } if (!changed()) return;
      e.stopImmediatePropagation(); var b = this; if (await save()) b.click();
    }, true);
    new MutationObserver(opened).observe($('modal-sid'), { childList: true, characterData: true, subtree: true }); look(); lock(true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
