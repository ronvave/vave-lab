/* Pacific connections, Delete scholar and Recently deleted, inside the country Admin.
   Used by all 16 country Admins (data-country on the script tag). Owner sign-in only.
   Every delete or move is shown first and a full copy is kept, so it can be brought back. */
(function () {
  'use strict';
  var CODE = document.currentScript.dataset.country, API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/scholar-links', GH = 'https://api.github.com/repos/ronvave/vave-lab/actions/workflows/';
  var PLACES = { WSM: ['Samoa', 'wsm'], TUV: ['Tuvalu', 'tuv'], KIR: ['Kiribati', 'kir'], FJI: ['Fiji', 'fji'], TON: ['Tonga', 'ton'], SLB: ['Solomon Islands', 'slb'], VUT: ['Vanuatu', 'vut'], PNG: ['Papua New Guinea', 'png'], COK: ['Cook Islands', 'cok'], FSM: ['Federated States of Micronesia', 'fsm'], MHL: ['Marshall Islands', 'mhl'], PLW: ['Palau', 'plw'], NRO: ['Naoero', 'nro'], ASM: ['American Samoa', 'asm'], HAW: ['Hawaiʻi', 'haw'], NZL: ['New Zealand', 'nzl'],
    NIU: ['Niue'], TKL: ['Tokelau'], GUM: ['Guam'], MNP: ['Northern Mariana Islands'], PYF: ['French Polynesia'], NCL: ['New Caledonia'], WLF: ['Wallis and Futuna'], RAP: ['Rapa Nui'], PCN: ['Pitcairn Islands'], TLS: ['Timor-Leste'], WPA: ['West Papua'] };
  var OURS = { KIR: ['kirlab_gh_token', 'KirSubmissionAdmin', 'refresh-kir-master-file.yml'], TUV: ['tuvlab_gh_token', 'TuvSubmissionAdmin', 'refresh-tuv-master-file.yml'], WSM: ['samoalab_gh_token', 'SamoaSubmissionAdmin', 'refresh-samoa-master-file.yml'],
    FJI: ['vavelab_gh_token', '', 'refresh-master-file.yml'],
    TON: ['tonganlab_gh_token', 'TongaSubmissionAdmin', 'refresh-tongan-master-file.yml'],
    COK: ['cooklab_gh_token', 'CookSubmissionAdmin', 'refresh-cook-master-file.yml'],
    ASM: ['asmlab_gh_token', 'AsmSubmissionAdmin', 'refresh-asm-master-file.yml'],
    SLB: ['solomonlab_gh_token', 'SolomonSubmissionAdmin', 'refresh-solomon-master-file.yml'],
    VUT: ['vanuatulab_gh_token', 'VanuatuSubmissionAdmin', 'refresh-vanuatu-master-file.yml'],
    PNG: ['pnglab_gh_token', 'PngSubmissionAdmin', 'refresh-png-master-file.yml'],
    FSM: ['fsmlab_gh_token', 'FsmSubmissionAdmin', 'refresh-fsm-master-file.yml'],
    HAW: ['hawaiilab_gh_token', 'HawaiiSubmissionAdmin', 'refresh-hawaii-master-file.yml'],
    NZL: ['nzlab_gh_token', 'NzSubmissionAdmin', 'refresh-nz-master-file.yml'],
    MHL: ['mhllab_gh_token', 'MhlSubmissionAdmin', 'refresh-mhl-master-file.yml'],
    NRO: ['nrolab_gh_token', 'NroSubmissionAdmin', 'refresh-nro-master-file.yml'],
    PLW: ['plwlab_gh_token', 'PlwSubmissionAdmin', 'refresh-plw-master-file.yml'] };
  var KINDS = ['Heritage', 'Born or raised there', 'Worked or studied there', 'Other'];
  var REASONS = ["Belongs in another country's database", 'Added by mistake', 'Duplicate record', 'Not eligible for the database', 'Asked to be removed', 'Other'];
  var box, sid = '', info = null, rows = [], same = {}, saved = '', busy = false, turn = 0;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(cls, text, fn) { var b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
  function name(c) { return PLACES[c] ? PLACES[c][0] : c; }
  function flag(c) { var f = PLACES[c] && PLACES[c][1]; if (!f) return el('span'); var i = el('img', 'sl-flag'); i.src = (CODE === 'FJI' ? '../' : '') + 'img/regional/flags/' + f + '.png'; i.alt = ''; return i; }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function n(count, one, many) { return count + ' ' + (count === 1 ? one : many || one + 's'); }
  // Only the Owner gets an answer from this service, so this is Ron's browser: the Find postgraduates pages then leave his searches out of the record.
  function ownBrowser() { try { if (!localStorage.getItem('vavelab_test_mode')) localStorage.setItem('vavelab_test_mode', 'on'); } catch (e) {} }
  function secret() { var w = window.adminWriteback; if (!w) return ''; return (w.getOwnerKey ? w.getOwnerKey() : w.getSecret && w.getSecret()) || ''; }
  async function call(request) {
    var res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ country: CODE, secret: secret(), clientTs: Date.now(), request: request }) });
    var j = await res.json().catch(function () { return {}; });
    if (j.status !== 'ok') throw new Error(j.status === 'unauthorized' ? 'Your sign-in was not accepted. Sign in again with the Owner password.' : j.reason || 'The service did not answer. Nothing was changed.');
    return j;
  }
  async function work(b, out, fn) {
    if (busy) return; busy = true; var t = b.textContent; b.disabled = true; b.textContent = 'Please wait'; out.textContent = ''; out.className = 'sl-msg';
    try { await fn(); } catch (e) { out.textContent = e.message === 'Failed to fetch' ? 'Could not reach the service. Check your internet and try again.' : e.message; out.className = 'sl-msg is-bad'; }
    busy = false; b.textContent = t; b.disabled = b.dataset.hold === '1';
  }
  function when(t) {
    var d = new Date(t), k = d.getDate(), th = k % 10 === 1 && k !== 11 ? 'st' : k % 10 === 2 && k !== 12 ? 'nd' : k % 10 === 3 && k !== 13 ? 'rd' : 'th', h = d.getHours();
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ', ' + k + th + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear() + ', ' + (h % 12 || 12) + '.' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? 'am' : 'pm');
  }
  function drop(ids) { if (window.VaveLabAdminDrop) window.VaveLabAdminDrop(ids); }
  // Asks each changed country's dashboard and Regional to refresh. Regional reads the database itself, so it need not wait.
  async function refresh(codes) {
    if (CODE === 'FJI') return 'The Fiji dashboard will show this after you press Publish now, or at its next automatic refresh. The other dashboards will show it within about 2 and a half hours.';
    var ok = true, token = ''; try { token = localStorage.getItem(OURS[CODE][0]) || ''; } catch (e) { token = ''; }
    for (var c of codes.concat('ALL')) {
      if (c === CODE) { if (!await window[OURS[c][1]].refresh({ silent: true })) ok = false; continue; }
      try { var r = await fetch(GH + (OURS[c] ? OURS[c][2] : 'rebuild-regional-dashboard.yml') + '/dispatches', { method: 'POST', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: 'main' }) }); if (r.status !== 204) ok = false; } catch (e) { ok = false; }
    }
    return ok ? 'The dashboards are refreshing now and will show this in about 10 minutes.' : 'The dashboards will show this within about 2 and a half hours, at their next automatic refresh.';
  }

  // ---- windows ----
  function dialog(title, red) {
    var d = el('dialog', 'sl-dialog' + (red ? ' is-red' : '')), h = el('h2', '', title), b = el('div', 'sl-body'), m = el('p', 'sl-msg'), f = el('div', 'sl-foot');
    m.setAttribute('role', 'status'); h.id = 'sl-title'; d.setAttribute('aria-labelledby', 'sl-title'); d.append(h, b, m, f); document.body.appendChild(d);
    d.addEventListener('keydown', function (e) { e.stopPropagation(); }); d.addEventListener('cancel', function (e) { if (busy) e.preventDefault(); }); d.addEventListener('close', function () { d.remove(); });
    d.showModal(); return { d: d, body: b, msg: m, foot: f, close: btn('sl-plain', 'Cancel', function () { if (!busy) d.close(); }) };
  }
  function done(w, title, lines) {
    w.d.classList.remove('is-red'); w.d.querySelector('h2').textContent = title; w.body.textContent = ''; w.msg.textContent = ''; lines.forEach(function (t) { w.body.appendChild(el('p', '', t)); });
    w.close.textContent = 'Close'; w.foot.textContent = ''; w.foot.appendChild(w.close); w.close.focus();
  }

  // ---- delete ----
  async function openDelete() {
    var b = $('sl-delete'), out = $('sl-delete-msg');
    await work(b, out, async function () {
      var id = sid, p = await call({ action: 'delete', scholarId: id }); if (id !== sid) return;
      var c = p.counts, w = dialog('Delete ' + p.me.name + ' from ' + name(CODE) + '?', true), t = el('p');
      t.append('This removes the profile, ', el('strong', '', n(c.degrees, 'degree')), ', ', el('strong', '', n(c.positions, 'position')), ' and ', el('strong', '', n(c.links, 'publication link')), ' from the ' + name(CODE) + ' and Regional dashboards.'); w.body.appendChild(t);
      var more = []; if (c.awards) more.push(n(c.awards, 'award')); if (c.news) more.push(n(c.news, 'news story', 'news stories')); if (more.length) w.body.appendChild(el('p', '', 'It also removes ' + list(more) + '.'));
      if (c.shared || c.sharedNews) w.body.appendChild(el('p', '', list([].concat(c.shared ? n(c.shared, 'publication') : [], c.sharedNews ? n(c.sharedNews, 'news story', 'news stories') : [])) + ' shared with other scholars will stay for them.'));
      var others = info ? info.records.concat(info.maybe) : [];
      if (others.length) w.body.appendChild(el('p', 'sl-note', (info.maybe.length ? 'The same name is also in ' : 'This scholar is also in ') + list(others.map(function (r) { return name(r.country) + ' (' + r.id + ')'; })) + '. ' + (others.length > 1 ? 'Those records' : 'That record') + ' will not be touched.'));
      var two = el('div', 'sl-two'), a = el('div'), z = el('div'), la = el('label', '', 'Reason'), lz = el('label', '', 'Type the scholar’s name to confirm'), s = el('select'), q = el('input');
      s.id = 'sl-reason'; la.htmlFor = s.id; q.id = 'sl-typed'; lz.htmlFor = q.id; q.autocomplete = 'off'; q.placeholder = p.me.name; s.add(new Option('Choose', '')); REASONS.forEach(function (r) { s.add(new Option(r, r)); });
      a.append(la, s); z.append(lz, q); two.append(a, z); w.body.append(two, el('p', '', 'You can bring this scholar back from the Recently deleted list on the Scholar profiles tab.'));
      var go = btn('sl-red', 'Delete scholar', function () {
        work(go, w.msg, async function () {
          var r = await call({ action: 'delete', scholarId: id, confirm: 'yes', token: p.token, reason: s.value, typed: q.value });
          drop([id]); loadRemoved(); done(w, p.me.name + ' was deleted from ' + name(CODE), [await refresh(r.changed), 'To undo this, use Bring back in the Recently deleted list.']);
        });
      });
      function check() { var ok = s.value && plain(q.value) === plain(p.me.name); go.dataset.hold = ok ? '' : '1'; go.disabled = !ok; }
      s.onchange = q.oninput = check; check(); w.foot.append(w.close, go); s.focus();
    });
  }
  function plain(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f\u2018\u2019\u02bb\u02bc'`]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }

  // ---- move ----
  function openMove(b, out) {
    var id = sid, photo = ($('pf-photo') || {}).value || ''; if (!/^img\/scholars\/[A-Za-z0-9._-]+$/.test(photo)) photo = '';
    work(b, out, async function () {
      var p = await call({ action: 'move', scholarId: id, photo: photo }); if (id !== sid) return;
      var home = name(p.home), w = dialog('Move ' + p.me.name + ' to ' + home + '?'), made = p.steps.some(function (s) { return s.made; }), froms = p.steps.map(function (s) { return name(s.from) + ' (' + s.fromId + ')'; });
      w.body.appendChild(el('p', '', (made ? 'This creates one ' + home + ' record (' + p.steps[0].target + ')' : 'This adds to the ' + home + ' record (' + p.steps[0].target + ')') + ', then removes ' + list(froms) + '. Nothing has changed yet.'));
      var LAB = { degrees: 'Degrees', positions: 'Positions', publications: 'Publications', awards: 'Awards', funding: 'Scholarships and funding', news: 'News stories' };
      w.body.appendChild(el('h3', '', 'Added to ' + home));
      var any = false; Object.keys(LAB).forEach(function (k) {
        var all = []; p.steps.forEach(function (s) { all = all.concat(s.added[k]); }); if (!all.length) return; any = true;
        var d = el('details'), u = el('ul'); d.open = k === 'degrees'; d.append(el('summary', '', LAB[k] + ' (' + all.length + ')'), u); all.forEach(function (t) { u.appendChild(el('li', '', t)); }); w.body.appendChild(d);
      });
      if (!any) w.body.appendChild(el('p', '', 'Nothing new. Everything is already in the ' + home + ' record.'));
      var u = el('ul'), had = {}; p.steps.forEach(function (s) { if (s.made) return; Object.keys(LAB).forEach(function (k) { if (s.had[k]) had[k] = (had[k] || 0) + s.had[k]; }); });
      var hk = Object.keys(had); if (hk.length) u.appendChild(el('li', '', 'In more than one of the records, so added only once: ' + list(hk.map(function (k) { return had[k] + ' ' + LAB[k].toLowerCase(); })) + '.'));
      if (p.steps.some(function (s) { return s.raised; })) u.appendChild(el('li', '', 'The ' + home + ' record is on its part-heritage list now, which is not counted. Moving makes it a full scholar record that is shown and counted on the ' + home + ' dashboard.'));
      u.appendChild(el('li', '', 'Home places (island, village and the family lines) do not move, because each country records them differently. Please fill them in on the ' + home + ' record.'));
      u.appendChild(el('li', '', 'Study locations on publications, and any AI summary and keywords typed in this Admin, do not move.'));
      var blank = [].concat.apply([], p.steps.map(function (s) { return s.blank; })); if (blank.length) u.appendChild(el('li', '', 'Left blank for you to choose: ' + blank.map(function (t) { return t.charAt(0).toLowerCase() + t.slice(1); }).join('; ') + '.'));
      if (p.stay.length) u.appendChild(el('li', '', 'Stays where it is for now, because moving is not switched on there yet: ' + list(p.stay.map(function (r) { return name(r.country) + ' (' + r.id + ')'; })) + '.'));
      u.appendChild(el('li', '', 'A full copy of each removed record is kept in Recently deleted.'));
      w.body.append(el('h3', '', 'Please note'), u);
      var go = btn('sl-main', 'Move to ' + home, function () {
        work(go, w.msg, async function () {
          var r = await call({ action: 'move', scholarId: id, photo: photo, confirm: 'yes', token: p.token });
          if (p.steps.some(function (s) { return s.from === CODE; })) drop([id]); loadRemoved();
          done(w, p.me.name + ' is now in ' + home, ['The ' + home + ' record is ' + r.target + '. Open it in the ' + home + ' Admin to add home places.', await refresh(r.changed)]);
        });
      });
      w.foot.append(w.close, go); w.d.scrollTop = 0; w.close.focus();
    });
  }

  // ---- ranked countries ----
  function key() { return JSON.stringify([$('sl-tick').checked ? rows : [], same]); }
  function draw() {
    var on = $('sl-tick').checked, body = $('sl-open'); body.hidden = !on; body.textContent = ''; if (!info) return;
    if (on) {
      var hd = el('div', 'sl-hd'); ['Rank', '', 'Country', '', 'Connection', 'Where this is stated', ''].forEach(function (t) { hd.appendChild(el('span', '', t)); }); body.appendChild(hd);
      rows.forEach(function (r, i) {
        var d = el('div', 'sl-row' + (i ? '' : ' is-home')), c = el('select'), k = el('select'), s = el('input'), mv = el('span', 'sl-mv'), real = el('optgroup'), other = el('optgroup');
        real.label = 'Countries with a database'; other.label = 'Other Pacific places'; c.add(new Option('Choose', ''));
        Object.keys(PLACES).sort(function (a, b) { return name(a).localeCompare(name(b)); }).forEach(function (p) { if (p !== r.place && rows.some(function (x) { return x.place === p; })) return; (PLACES[p][1] ? real : other).appendChild(new Option(name(p), p)); }); c.append(real, other); c.value = r.place; c.setAttribute('aria-label', 'Country ' + (i + 1));
        k.add(new Option('Choose', '')); KINDS.forEach(function (x) { k.add(new Option(x, x)); }); k.value = r.kind; k.setAttribute('aria-label', 'Connection ' + (i + 1));
        s.type = 'url'; s.value = r.source; s.placeholder = 'https://'; s.setAttribute('aria-label', 'Link ' + (i + 1));
        c.onchange = function () { r.place = c.value; draw(); }; k.onchange = function () { r.kind = k.value; foot(); }; s.oninput = function () { r.source = s.value.trim(); foot(); };
        [['▲', 'Move up', i - 1], ['▼', 'Move down', i + 1]].forEach(function (m) { var b = btn('', m[0], function () { rows.splice(m[2], 0, rows.splice(i, 1)[0]); draw(); }); b.setAttribute('aria-label', m[1]); b.disabled = m[2] < 0 || m[2] >= rows.length; mv.appendChild(b); });
        var x = btn('', '✕', function () { rows.splice(i, 1); draw(); }); x.setAttribute('aria-label', 'Remove'); mv.appendChild(x);
        d.append(el('span', 'sl-n', i + 1), r.place ? flag(r.place) : el('span'), c, i ? el('span') : el('span', 'sl-pill', 'HOME'), k, s, mv); body.appendChild(d);
      });
      if (rows.length < 15) body.appendChild(btn('sl-add', '+ Add a country', function () { rows.push({ place: '', kind: '', source: '' }); draw(); }));
      var seen = info.records.concat(info.maybe);
      if (seen.length) {
        var w = el('div', 'sl-same'); w.appendChild(el('strong', '', 'The same name is in these databases. Tick it if it is the same person.'));
        seen.forEach(function (r) { var id = r.country + ':' + r.id, l = el('label'), t = el('input'); t.type = 'checkbox'; t.checked = !!same[id]; t.onchange = function () { same[id] = t.checked; foot(); }; l.append(t, flag(r.country), name(r.country) + ': ' + r.name + ' (' + r.id + ')' + (r.inst ? ', ' + r.inst : '')); w.appendChild(l); }); body.appendChild(w);
      }
    }
    var f = el('div'); f.id = 'sl-end'; body.appendChild(f); foot();
  }
  function foot() {
    var f = $('sl-end'), ch = key() !== saved, on = $('sl-tick').checked; if (!f) return; f.textContent = '';
    var out = $('sl-save-msg'), sv = $('sl-save'); $('sl-saverow').hidden = !on && !ch; sv.dataset.hold = ch ? '' : '1'; if (!busy) sv.disabled = !ch; if (ch && !busy) { out.textContent = ''; out.className = 'sl-msg'; }
    if (!on || ch || !info.places.length) return;
    var home = info.places[0].place, mine = [{ country: CODE, id: sid }].concat(info.records), away = mine.filter(function (r) { return r.country !== home && info.ready.indexOf(r.country) >= 0; }), has = mine.some(function (r) { return r.country === home; }); if (!away.length) return;
    var b = el('div', 'sl-warn'), where = list(away.map(function (r) { return name(r.country); }));
    if (info.ready.indexOf(home) < 0) { b.append(PLACES[home][1] ? 'Home is ' + name(home) + '. Moving into ' + name(home) + ' is not switched on yet, so this scholar stays in ' + where + ' for now.' : 'Home is ' + name(home) + ', which has no database yet, so this scholar stays in ' + where + '.'); f.appendChild(b); return; }
    var m = el('p', 'sl-msg'), g = btn('sl-main', 'Preview the move to ' + name(home), function () { openMove(g, m); });
    b.append(el('strong', '', has ? 'This scholar is in ' + name(home) + ' and also in ' + where + '.' : 'This scholar is not in the ' + name(home) + ' database yet.'), (has ? ' Moving will add anything missing to the ' + name(home) + ' record, then remove the ' + where + (away.length > 1 ? ' records.' : ' record.') : ' The record is in ' + where + '. Moving will create one ' + name(home) + ' record with the full details, then remove the ' + where + (away.length > 1 ? ' records.' : ' record.')) + ' You will see a preview first.', el('br'), g, m); f.appendChild(b);
  }
  function save() {
    work($('sl-save'), $('sl-save-msg'), async function () {
      var id = sid, a = [], z = [], on = $('sl-tick').checked; info.records.concat(info.maybe).forEach(function (r) { (same[r.country + ':' + r.id] ? a : z).push({ country: r.country, id: r.id }); });
      await call({ action: 'save', scholarId: id, places: on ? rows : [], same: on ? a : [], different: on ? z : [] }); if (id !== sid) return;
      await read(id); var o = $('sl-save-msg'); o.textContent = 'Saved.'; o.className = 'sl-msg is-ok';
    });
  }
  async function read(id) {
    var my = ++turn, j = await call({ action: 'read', scholarId: id }); ownBrowser(); if (my !== turn || id !== sid) return;
    info = j; rows = j.places.map(function (p) { return { place: p.place, kind: p.kind, source: p.source }; }); same = {};
    j.records.forEach(function (r) { same[r.country + ':' + r.id] = true; }); j.maybe.forEach(function (r) { same[r.country + ':' + r.id] = false; });
    $('sl-tick').checked = rows.length > 0; $('sl-tick').disabled = false; saved = key(); var o = $('sl-save-msg'); o.textContent = ''; o.className = 'sl-msg'; draw();
  }
  function build() {
    var body = document.querySelector('#edit-modal .modal-body'), foot_ = document.querySelector('#edit-modal .modal-footer'), first = $('modal-count-summary');
    box = el('fieldset', 'fieldset section-border-black'); box.id = 'sl-box'; box.appendChild(el('legend', '', 'Pacific connections'));
    var l = el('label', 'sl-tick'), t = el('input'), open = el('div'), r = el('div', 'sl-saverow'), m = el('span', 'sl-msg'), s = btn('sl-main', 'Save connections', save); t.type = 'checkbox'; t.id = 'sl-tick'; open.id = 'sl-open'; r.id = 'sl-saverow'; m.id = 'sl-save-msg'; m.setAttribute('role', 'status'); s.id = 'sl-save';
    t.onchange = function () { if (t.checked && !rows.length) rows = [{ place: CODE, kind: '', source: '' }, { place: '', kind: '', source: '' }]; draw(); };
    l.append(t, 'This scholar is connected to more than one Pacific Island country'); r.append(s, m); box.append(l, open, r); if (first && first.parentNode === body) first.after(box); else body.prepend(box);
    var d = btn('sl-red', 'Delete scholar', openDelete), dm = el('span', 'sl-msg'); d.id = 'sl-delete'; dm.id = 'sl-delete-msg'; dm.setAttribute('role', 'status'); foot_.prepend(d, dm);
    new MutationObserver(opened).observe($('modal-sid'), { childList: true, characterData: true, subtree: true });
  }
  function opened() {
    var id = $('modal-sid').textContent.trim(), ok = !!secret() && /^[A-Z]+-[A-Z]+-?\d+$/.test(id); box.hidden = $('sl-delete').hidden = !ok; $('sl-delete-msg').textContent = ''; if (!ok) { sid = ''; return; }
    sid = id; info = null; rows = []; same = {}; $('sl-tick').checked = false; $('sl-tick').disabled = true; $('sl-open').hidden = true; $('sl-saverow').hidden = true;
    read(id).catch(function (e) { if (id !== sid) return; $('sl-saverow').hidden = false; $('sl-save').disabled = true; var o = $('sl-save-msg'); o.textContent = e.message; o.className = 'sl-msg is-bad'; });
  }

  // ---- recently deleted ----
  async function loadRemoved() {
    var j; try { j = await call({ action: 'removed' }); } catch (e) { return; } ownBrowser();
    drop(j.list.map(function (r) { return r.id; }));
    var c = $('sl-removed'); if (!c) { c = el('details', 'card'); c.id = 'sl-removed'; $('tab-scholars').appendChild(c); } c.hidden = !j.list.length; c.textContent = '';
    c.appendChild(el('summary', '', 'Recently deleted (' + j.list.length + ')')); if (!j.list.length) return;
    j.list.forEach(function (r) {
      var d = el('div', 'sl-gone'), t = el('div'), m = el('p', 'sl-msg'), k = r.counts; t.append(el('strong', '', r.name), ' ' + r.id, el('br'), (r.what === 'Moved' ? 'Moved to ' + r.movedTo : 'Deleted. Reason: ' + r.reason) + '. ' + when(r.at) + '. ' + n(k.degrees, 'degree') + ', ' + n(k.positions, 'position') + ', ' + n(k.links, 'publication link') + '.', m);
      d.append(t, btn('sl-plain', 'Bring back', function () {
        var w = dialog('Bring back ' + r.name + '?'); w.body.appendChild(el('p', '', 'This puts ' + r.id + ' back in ' + name(CODE) + ' exactly as it was.'));
        if (r.what === 'Moved') w.body.appendChild(el('p', 'sl-note', 'The ' + r.movedTo + ' record will also stay, so this scholar will be in both databases until you delete one.'));
        var go = btn('sl-main', 'Bring back', function () { work(go, w.msg, async function () { await call({ action: 'restore', key: r.key }); loadRemoved(); done(w, r.name + ' is back in ' + name(CODE), [await refresh([CODE]), 'The name returns to this Admin list after that refresh.']); }); }); w.foot.append(w.close, go); w.close.focus();
      })); c.appendChild(d);
    });
  }
  function start() { build(); opened(); var tries = 0, t = setInterval(function () { if (secret() && document.querySelector('#scholars-tbody tr')) { clearInterval(t); loadRemoved(); } else if (++tries > 1800) clearInterval(t); }, 1000); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
