/* Add records tab for the country Admins (data-country on #ar-root). Adapted from fiji-admin/js/add-records.js.
   The forms and lists come from the country-add-records service, so each country has its own places and wording.
   Nothing is saved until it has been checked. */
(function () {
  'use strict';
  var YES = [['TRUE', 'Yes'], ['FALSE', 'No']], opts = null, authors = [], degreeId = '', person = null, busy = false;
  var state = { scholar: { v: 0 }, degree: { v: 0 }, publication: { v: 0 } }, now = 'scholar';
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(text, fn, main) { var b = el('button', main ? 'pf2-main' : '', text); b.type = 'button'; b.onclick = fn; return b; }
  function $(id) { return document.getElementById(id); }
  var ROOT = document.getElementById('ar-root'), CODE = ROOT.dataset.country, API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/country-add-records';
  var FORMS = { scholar: { noun: 'scholar', different: 'This is a different person' }, degree: { noun: 'degree', different: 'This is a different degree' }, publication: { noun: 'publication', different: 'This is a different publication' } };
  var KINDS = Object.keys(FORMS), roster = [], used = '';
  var fold = function (t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bb\u02bc'`]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  function secret() { return (window.adminWriteback && window.adminWriteback.getSecret && window.adminWriteback.getSecret()) || ''; }
  // Tonga collaborators sign in with Google instead of the Owner password.
  function google() { var w = window.adminWriteback; return !!(w && w.isGoogle && w.isGoogle()); }
  async function call(request) {
    var key = secret(); if (!key && !google()) throw new Error('Please sign in to this Admin with the Owner password first.');
    var res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ country: CODE, request: request }, google() ? window.adminWriteback.credentials() : { secret: key, clientTs: Date.now() })) });
    var j = await res.json().catch(function () { throw new Error('The service did not answer properly.'); });
    if (j.status === 'unauthorized') throw new Error('Your sign-in was not accepted. Copy what you typed, then sign in again' + (google() ? '.' : ' with the Owner password.'));
    return j;
  }
  function find(q) { var w = fold(q).split(' ').filter(Boolean); if (!w.length) return []; return roster.filter(function (s) { var n = ' ' + fold(s.name + ' ' + s.full + ' ' + s.alt); return w.every(function (x) { return n.indexOf(' ' + x) >= 0; }) || s.id.toLowerCase() === q.trim().toLowerCase(); }).slice(0, 12); }
  function grouped(n, items) { // items: [value, label, heading]
    var box = n, head = ''; items.forEach(function (x) { if (x[2] !== head) { head = x[2]; box = head ? n.appendChild(Object.assign(document.createElement('optgroup'), { label: head })) : n; } box.appendChild(new Option(x[1], x[0])); });
  }

  // ---- name search ----
  function picker(id, label, onPick) {
    var box = el('div', 'pf2-find'), l = el('label', '', label), q = el('input'), hits = el('div', 'ar-hits'), found = [];
    q.id = id; q.type = 'search'; q.autocomplete = 'off'; q.placeholder = 'Start typing a name'; l.htmlFor = id; hits.hidden = true; box.append(l, q, hits);
    function choose(s) { q.value = ''; hits.hidden = true; onPick(s); }
    q.addEventListener('input', function (e) {
      e.stopPropagation(); found = find(q.value); hits.textContent = ''; hits.hidden = !q.value.trim();
      if (!found.length) hits.appendChild(el('p', '', 'No scholar matches that name.'));
      found.forEach(function (s) { var b = btn('', function () { choose(s); }); b.append(el('strong', '', s.name), ' ' + s.id + (s.inst ? ' · ' + s.inst : '')); hits.appendChild(b); });
    });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (found.length && !hits.hidden) choose(found[0]); } if (e.key === 'Escape') hits.hidden = true; });
    box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) hits.hidden = true; });
    return box;
  }

  // ---- building the forms ----
  function field(kind, f, i) {
    var w = el('div', 'ar-f' + (f[5] ? ' is-wide' : '')), id = 'ar-' + kind + '-' + i, l = el('label', '', f[1]), n, t = f[2];
    l.htmlFor = id; w.dataset.field = f[0];
    if (f[6]) l.appendChild(el('span', 'ar-need', ' (needed)'));
    if (t === 'select' || t === 'group' || t === 'place') {
      n = el('select'); n.add(new Option('Choose', ''));
      (t === 'select' ? f[3] : []).forEach(function (o) { n.add(Array.isArray(o) ? new Option(o[1], o[0]) : new Option(o, o)); });
      if (t === 'group') Object.keys(opts.groups).forEach(function (g) { n.add(new Option(g, g)); });
      if (t === 'place') { var gs = Object.keys(opts.groups); grouped(n, gs.flatMap(function (g) { return opts.groups[g].map(function (p) { return [p, p, gs.length > 1 ? g : '']; }); })); }
    } else if (t === 'area') { n = el('textarea'); n.rows = 2; }
    else { n = el('input'); n.type = t === 'url' ? 'url' : 'text'; n.autocomplete = 'off'; if (t === 'url') n.placeholder = 'https://'; if (t === 'year') { n.inputMode = 'numeric'; n.maxLength = 4; n.placeholder = 'YYYY'; } if (t === 'list') n.setAttribute('list', 'ar-dl-' + f[3]); if (t === 'places') n.setAttribute('list', 'ar-dl-places'); }
    n.id = id; n.dataset.f = f[0]; n.setAttribute('aria-describedby', id + '-e'); if (f[6]) n.setAttribute('aria-required', 'true');
    w.append(l, n); if (f[4]) w.appendChild(el('small', '', f[4]));
    var e = el('p', 'ar-err'); e.id = id + '-e'; e.dataset.err = f[0]; w.appendChild(e); return w;
  }
  function placeBox(g) {
    var heads = opts.places.map(function (p) { return p[2]; }).filter(function (h, i, a) { return h && a.indexOf(h) === i; }), long = opts.places.length > 30;
    function tick(box, value, label, p) { var l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = value; if (p) c.dataset.p = '1'; else c.id = 'ar-national'; l.append(c, ' ' + label); box.appendChild(l); return c; }
    (heads.length ? heads : ['']).forEach(function (h) {
      var list = opts.places.filter(function (p) { return p[2] === h; }), box = el('div', 'ar-provs'), wrap = el(long ? 'details' : 'div', 'ar-group'), top = h && el(long ? 'summary' : 'h4', '', h);
      if (top) { wrap.appendChild(top); if (long) { var n = el('span', 'ar-count'); top.append(' (' + list.length + ')', n); wrap.addEventListener('change', count); wrap.addEventListener('ar-count', count); } }
      function count() { var k = box.querySelectorAll('input:checked').length; top.lastChild.textContent = k ? ' — ' + k + ' ticked' : ''; }
      list.forEach(function (p) { tick(box, p[0], p[1], true); }); wrap.appendChild(box); g.appendChild(wrap);
    });
    var last = el('div', 'ar-provs is-last'), nat = tick(last, 'national', opts.national); g.appendChild(last);
    nat.addEventListener('change', function () { g.querySelectorAll('[data-p]').forEach(function (c) { c.disabled = nat.checked; if (nat.checked) c.checked = false; }); recount(); });
  }
  function recount() { document.querySelectorAll('#ar-provs details').forEach(function (d) { d.dispatchEvent(new Event('ar-count')); }); }
  function errLine(key) { var e = el('p', 'ar-err'); e.dataset.err = key; return e; }
  function build(kind) {
    var form = el('div', 'ar-form'), n = 0; form.id = 'ar-' + kind; form.hidden = kind !== now;
    var inputs = el('div'); inputs.id = 'ar-in-' + kind; form.appendChild(inputs);
    if (kind === 'publication' && window.DoiFill) inputs.appendChild(DoiFill.section({ fields: { type: 'publication_type', title: 'title', year: 'year', journal: 'journal_book_title', publisher: 'publisher_institution_school', volume: 'volume', issue: 'issue', pages: 'pages', isbn: 'handle_isbn', doi: 'doi', url: 'url', source: 'record_source' }, get: function (f) { return get(kind, f); }, roster: function () { return roster; }, authors: function () { return authors; }, setAuthors: function (a) { authors = a; drawAuthors(); }, lock: lock, after: function () { layout(kind); touched(kind); errors(kind, {}); } }));
    opts.forms[kind].forEach(function (s, si) {
      var sec = el('section', 'pf2-sec'); sec.appendChild(el('h3', '', (si + 1) + '. ' + s[0])); if (s[1]) sec.appendChild(el('p', 'ar-note', s[1]));
      if (s[2] === 'person') { sec.classList.add('is-who'); sec.appendChild(picker('ar-person-q', 'Type a first, middle or last name', function (p) { setPerson(p); touched('degree'); })); var w = el('p', 'ar-chosen', 'No scholar chosen yet.'); w.id = 'ar-person'; w.setAttribute('role', 'status'); sec.append(w, errLine('Scholar')); }
      else if (s[2] === 'authors') authorBox(sec);
      else if (s[2] === 'provinces') { var g = el('div'); g.id = 'ar-provs'; placeBox(g); sec.append(g, errLine('Provinces')); }
      else { var grid = el('div', 'ar-grid'); s[2].forEach(function (f) { grid.appendChild(field(kind, f, n++)); }); sec.appendChild(grid); }
      inputs.appendChild(sec);
    });
    var last = el('section', 'pf2-sec is-who ar-check'); last.appendChild(el('h3', '', (opts.forms[kind].length + 1) + '. Check, then save'));
    last.appendChild(el('p', 'ar-note', 'Checking saves nothing. Save opens after a clean check. If you change anything, check again.'));
    var out = el('div', 'ar-out'), row = el('div', 'pf2-row'), c = btn('Check before saving', function () { send(kind, true); }, true), s2 = btn('Save this ' + FORMS[kind].noun, function () { send(kind, false); }, true), x = btn('Clear form', async function () { if (!dirty(kind) || await window.confirm('Clear everything typed in this form?')) { reset(kind); clearDone(); } });
    out.id = 'ar-out-' + kind; out.setAttribute('role', 'status'); out.tabIndex = -1; c.id = 'ar-check-' + kind; s2.id = 'ar-save-' + kind; s2.disabled = true; row.append(c, s2, x); last.append(row, out); form.appendChild(last);
    inputs.addEventListener('input', function () { touched(kind); }); inputs.addEventListener('change', function (e) { changed(kind, e.target); touched(kind); });
    return form;
  }
  function get(kind, f) { return document.querySelector('#ar-in-' + kind + ' [data-f="' + f + '"]'); }
  function val(kind, f) { return get(kind, f).value.trim(); }
  function show(kind, f, on) { var n = get(kind, f); n.closest('.ar-f').hidden = !on && !n.value.trim(); }
  function relabel(f, text) { get('publication', f).closest('.ar-f').querySelector('label').textContent = text; }
  function changed(kind, t) {
    if (kind === 'degree' && t && t.dataset.f === 'university_as_recorded' && opts) { var k = t.value.trim().toLowerCase(), u = opts.universities.find(function (x) { return x.n.toLowerCase() === k; }); if (u) { if (!val(kind, 'country')) get(kind, 'country').value = u.c || ''; if (!val(kind, 'city') && val(kind, 'country') === (u.c || '')) get(kind, 'city').value = u.t || ''; var st = get(kind, 'region'); if (st && !st.value && u.c === 'United States') st.value = u.r || ''; } }
    layout(kind);
  }
  function layout(kind) {
    if (kind === 'degree') show(kind, 'finish_completion_year', !/progress|not known/.test(val(kind, 'completion_status')));
    if (kind !== 'publication') return;
    var ty = val(kind, 'publication_type'), thesis = /Thesis$/.test(ty), book = ty === 'Book Chapter';
    ['volume', 'issue'].forEach(function (f) { show(kind, f, !thesis && ty !== 'Book'); }); show(kind, 'journal_book_title', !thesis && ty !== 'Book');
    relabel('journal_book_title', book ? 'Book title (needed)' : ty === 'Journal Article' ? 'Journal (needed)' : 'Journal or book title'); relabel('publisher_institution_school', thesis ? 'University (needed)' : 'Publisher');
    var j = get(kind, 'journal_book_title'), p = get(kind, 'publisher_institution_school');
    if (book) j.removeAttribute('list'); else j.setAttribute('list', 'ar-dl-journals'); if (thesis) p.setAttribute('list', 'ar-dl-universities'); else p.removeAttribute('list');
  }
  function setPerson(p) { person = p; var w = $('ar-person'); w.textContent = p ? '' : 'No scholar chosen yet.'; if (p) w.append('Chosen: ', el('strong', '', p.name), ' (' + p.id + ')' + (p.inst ? ' · ' + p.inst : '')); }

  // ---- authors ----
  function authorBox(sec) {
    var list = el('ol', 'ar-authors'), two = el('div', 'ar-two'), other = el('div', 'pf2-find'), l = el('label', '', 'Or type an author who is not a scholar here'), row = el('div', 'pf2-row'), q = el('input');
    list.id = 'ar-authors'; q.id = 'ar-other'; q.placeholder = 'Smith, John'; q.autocomplete = 'off'; l.htmlFor = q.id;
    function add() { var v = q.value.trim(); if (!v) return; pushNames(v); q.value = ''; q.focus(); }
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } }); q.addEventListener('input', function (e) { e.stopPropagation(); });
    row.append(q, btn('Add author', add)); other.append(l, row, el('small', '', 'To add several at once, separate them with semicolons.'));
    two.append(picker('ar-author-q', 'Add a scholar by name', function (s) { if (authors.some(function (a) { return a.scholarId === s.id; })) return window.alert(s.name + ' is already in the author list.'); authors.push({ name: s.full || s.name, scholarId: s.id, who: s.name }); drawAuthors(); touched('publication'); }), other);
    sec.append(two, list, errLine('Authors'));
  }
  function pushNames(v) { v.split(/[;\n]/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { authors.push({ name: x, scholarId: '' }); }); drawAuthors(); touched('publication'); }
  function drawAuthors() {
    var list = $('ar-authors'); list.textContent = '';
    if (!authors.length) { list.appendChild(el('li', 'is-empty', 'No authors yet.')); return; }
    authors.forEach(function (a, i) {
      var li = el('li'), n = el('input'), acts = el('div', 'ar-acts');
      n.value = a.name; n.setAttribute('aria-label', 'Author ' + (i + 1) + ' name as printed'); n.addEventListener('input', function () { a.name = n.value; });
      function move(d) { return function () { var j = i + d; authors.splice(j, 0, authors.splice(i, 1)[0]); drawAuthors(); touched('publication'); }; }
      var up = btn('Up', move(-1)), dn = btn('Down', move(1)); up.disabled = !i; dn.disabled = i === authors.length - 1; up.setAttribute('aria-label', 'Move author ' + (i + 1) + ' up'); dn.setAttribute('aria-label', 'Move author ' + (i + 1) + ' down');
      var rm = btn('Remove', function () { authors.splice(i, 1); drawAuthors(); touched('publication'); }); rm.setAttribute('aria-label', 'Remove author ' + (i + 1));
      acts.append(up, dn, rm); li.append(el('span', 'ar-num', String(i + 1)), n, el('span', a.scholarId ? 'ar-tag is-on' : 'ar-tag', a.scholarId ? 'Linked to ' + a.who + ' (' + a.scholarId + ')' : 'Not linked to a scholar'), acts); list.appendChild(li);
    });
  }

  // ---- check and save ----
  function collect(kind) {
    var f = {}; document.querySelectorAll('#ar-in-' + kind + ' [data-f]').forEach(function (n) { if (n.value.trim()) f[n.dataset.f] = n.value.trim(); });
    var r = { action: 'addRecord', kind: kind, fields: f };
    if (kind === 'degree') r.scholarId = person ? person.id : '';
    if (kind === 'publication') { r.authors = authors.map(function (a) { return { name: a.name, scholarId: a.scholarId }; }); r.provinces = [].map.call(document.querySelectorAll('#ar-provs input[data-p]:checked'), function (x) { return x.value; }); r.national = !!($('ar-national') || {}).checked; if (degreeId) r.degreeId = degreeId; }
    return r;
  }
  function dirty(kind) { var r = collect(kind); return !!(Object.keys(r.fields).length || r.scholarId || (r.authors || []).length || (r.provinces || []).length || r.national); }
  function touched(kind) { var s = state[kind]; s.v++; if (s.result) { s.result = null; $('ar-out-' + kind).textContent = 'You changed something. Check again before saving.'; } $('ar-save-' + kind).disabled = true; }
  function errors(kind, map) {
    var root = $('ar-' + kind), first = null;
    root.querySelectorAll('[data-err]').forEach(function (e) { var m = map[e.dataset.err] || '', w = e.closest('.ar-f'); e.textContent = m; if (w) { w.classList.toggle('is-bad', !!m); if (m) w.hidden = false; w.querySelector('[data-f]').setAttribute('aria-invalid', m ? 'true' : 'false'); } if (m && !first) first = w ? w.querySelector('[data-f]') : e; });
    return first;
  }
  function reset(kind) {
    document.querySelectorAll('#ar-in-' + kind + ' [data-f]').forEach(function (n) { n.value = ''; });
    document.querySelectorAll('#ar-in-' + kind + ' input[type=search], #ar-in-' + kind + ' #ar-other').forEach(function (n) { n.value = ''; });
    document.querySelectorAll('#ar-in-' + kind + ' .ar-hits').forEach(function (n) { n.hidden = true; });
    if (kind === 'degree') setPerson(null);
    if (kind === 'publication') { authors = []; degreeId = ''; drawAuthors(); if ($('ar-doi')) $('ar-doi').clear(); document.querySelectorAll('#ar-provs input').forEach(function (x) { x.checked = false; x.disabled = false; }); recount(); }
    state[kind].result = null; state[kind].v++; $('ar-out-' + kind).textContent = ''; $('ar-save-' + kind).disabled = true; errors(kind, {}); layout(kind);
  }
  function lock(on) { busy = on; document.querySelectorAll('#ar-root .ar-form, #ar-pick').forEach(function (n) { n.inert = on; }); }
  function pending(kind) { var s = state[kind]; return s.result ? (s.result.confirm || []).filter(function (id) { return !s.ack.has(id); }) : ['x']; }
  async function send(kind, dry) {
    if (busy) return; var s = state[kind], out = $('ar-out-' + kind), req = collect(kind);
    if (kind === 'publication' && $('ar-other').value.trim()) { out.textContent = 'An author is typed but not added yet. Press Add author, or clear that box.'; $('ar-other').focus(); return; }
    if (!dry && (!s.result || pending(kind).length)) return;
    req.dryRun = dry; req.different = dry ? [] : Array.from(s.ack); clearDone(); lock(true); out.textContent = dry ? 'Checking…' : 'Saving…';
    try {
      var r = await call(req);
      if (r.saved) return await done(kind, r, req);
      if (!r.errors) throw new Error(r.reason || r.status);
      s.result = r; s.ack = new Set(); draw(kind, r, !dry);
    } catch (e) {
      s.result = null; $('ar-save-' + kind).disabled = true;
      out.textContent = (dry ? 'The check did not finish: ' : 'The save was not confirmed: ') + (/fetch|network/i.test(e.message) ? 'no connection.' : e.message) + (dry ? '' : ' Press Check before saving. If it did save, it will be listed as already recorded.');
    } finally { lock(false); }
    if (s.result) { var bad = errors(kind, s.result.errors); if (bad) { if (bad.focus && bad.matches('input,select,textarea')) bad.focus(); else bad.scrollIntoView({ block: 'center' }); } }
  }
  function draw(kind, r, late) {
    var out = $('ar-out-' + kind), s = state[kind], save = $('ar-save-' + kind), n = Object.keys(r.errors).length; out.textContent = '';
    var head = el('p', 'ar-verdict'); out.appendChild(head);
    function sync() {
      var left = pending(kind).length, ok = !n && r.status !== 'duplicate' && !left; save.disabled = !ok;
      head.className = 'ar-verdict ' + (ok ? 'is-ok' : 'is-stop');
      head.textContent = (late ? 'Not saved. Something changed since your check. ' : '') + (n ? n + (n === 1 ? ' answer needs' : ' answers need') + ' fixing. Look for the red notes above.' : r.status === 'duplicate' ? 'Already recorded, so this cannot be saved again.' : left ? 'Look at the possible matches below. Tick each one that is different.' : 'Ready to save as ' + r.id + '.');
    }
    if (n && r.duplicates.length) out.appendChild(el('p', 'ar-note', 'Possible matches are listed below too.'));
    r.duplicates.forEach(function (d, i) {
      var c = el('div', 'ar-dup' + (d.block ? ' is-block' : '')); c.append(el('div', 'ar-why', d.why), el('strong', '', d.title), el('p', '', [d.id, d.detail].filter(Boolean).join(' · ')));
      if (d.linked && d.linked.length) c.appendChild(el('p', '', 'Linked scholars: ' + d.linked.join('; ')));
      var acts = el('div', 'pf2-row');
      if (d.canLink && d.canLink.length) acts.appendChild(btn('Add ' + d.canLink.map(function (a) { return a.name; }).join('; ') + ' to this existing record', function () { link(d); }));
      if (acts.children.length) c.appendChild(acts);
      if ((r.confirm || []).indexOf(d.id) >= 0) { var l = el('label', 'ar-tick'), t = el('input'); t.type = 'checkbox'; t.addEventListener('change', function () { if (t.checked) s.ack.add(d.id); else s.ack.delete(d.id); sync(); }); l.append(t, ' ' + FORMS[kind].different); c.appendChild(l); }
      out.appendChild(c);
    });
    r.suggest.forEach(function (g) {
      var c = el('div', 'ar-hint'); c.appendChild(el('p', '', 'Author ' + (g.index + 1) + ', ' + g.author + ', may be ' + g.name + ' (' + g.scholarId + ').'));
      c.appendChild(btn('Yes, link this scholar', function () { var a = authors[g.index]; a.scholarId = g.scholarId; a.who = g.name; drawAuthors(); touched(kind); send(kind, true); })); out.appendChild(c);
    });
    if (r.notes.length) { var ul = el('ul', 'ar-notes'); r.notes.forEach(function (x) { ul.appendChild(el('li', '', x)); }); out.appendChild(ul); }
    if (!n) { var de = el('details'), tb = el('table', 'ar-table'); de.open = r.status !== 'duplicate'; de.appendChild(el('summary', '', 'What will be saved')); r.values.forEach(function (v) { var tr = tb.insertRow(); tr.appendChild(el('th', '', v[0])); tr.insertCell().textContent = v[1]; }); de.appendChild(tb); out.appendChild(de); }
    sync();
  }
  function clearDone() { $('ar-done').textContent = ''; $('ar-done').hidden = true; }
  // New people reach the dashboards and the Scholar profiles tab at the next refresh, so offer it here.
  function api() { return window[(CODE === 'TON' ? 'Tonga' : CODE === 'COK' ? 'Cook' : CODE === 'WSM' ? 'Samoa' : CODE === 'SLB' ? 'Solomon' : CODE === 'VUT' ? 'Vanuatu' : CODE === 'HAW' ? 'Hawaii' : CODE === 'NZL' ? 'Nz' : CODE.charAt(0) + CODE.slice(1).toLowerCase()) + 'SubmissionAdmin']; }
  var LATER = ' It will show on the dashboard and the Scholar profiles tab after the next refresh.';
  function updateBtn() { var a = api(); if (!a || !a.refresh) return null; var b = btn('Refresh the dashboard now', async function () { b.disabled = true; b.textContent = 'Starting the refresh…'; var ok = false; try { ok = await a.refresh({ silent: true }); } catch (e) { ok = false; } b.textContent = ok === false ? google() ? 'Not started. It will update by itself within 2 hours' : 'Not started. Open Data source & GitHub and save your GitHub token' : 'Refresh started. It takes a few minutes'; }); return b; }
  async function refresh() { try { var r = await call({ action: 'addOptions' }); if (r.status !== 'ok') throw 0; roster = r.roster; return ''; } catch (e) { return ' The name list here could not refresh. Reload the page before adding more.'; } }
  function say(text, buttons) { var b = $('ar-done'), row = el('div', 'pf2-row'); b.textContent = ''; b.hidden = false; b.appendChild(el('p', '', text)); buttons.forEach(function (x) { if (x) row.appendChild(x); }); if (row.children.length) b.appendChild(row); b.scrollIntoView({ block: 'center' }); b.focus(); }
  async function fresh(kind) { if (dirty(kind) && !await window.confirm('The ' + FORMS[kind].noun + ' form already has something typed in it. Clear it and start again?')) return false; reset(kind); choose(kind); return true; }
  function byId(id) { return roster.find(function (s) { return s.id === id; }); }
  function degreeFor(id) { return btn('Add a degree', async function () { if (await fresh('degree')) { setPerson(byId(id)); clearDone(); } }); }
  function pubFor(id) { return btn('Add a publication', async function () { if (await fresh('publication')) { var s = byId(id); authors = [{ name: s.full || s.name, scholarId: id, who: s.name }]; drawAuthors(); clearDone(); } }); }
  async function done(kind, r, req) {
    var get = function (k) { var v = r.values.find(function (x) { return x[0] === k; }); return v ? v[1] : ''; }, f = req.fields, uni = r.university, extra;
    reset(kind); extra = await refresh();
    if (kind === 'scholar') return say('Saved in the main records: ' + f['given_names'] + ' ' + f['family_name'] + ' (' + r.id + ').' + LATER + extra, extra ? [] : [degreeFor(r.id), pubFor(r.id), updateBtn()]);
    if (kind === 'publication') return say('Saved in the main records: ' + f['title'] + ' (' + r.id + ').' + LATER + extra, [updateBtn()]);
    var thesis = f['thesis_research_title'] && f['completion_status'] === 'Completed' && !extra && btn('Add the thesis as a publication', async function () {
      if (!await fresh('publication')) return; var s = byId(r.scholarId), set = function (k, v) { document.querySelector('#ar-in-publication [data-f="' + k + '"]').value = v || ''; };
      authors = [{ name: s.full || s.name, scholarId: s.id, who: s.name }]; degreeId = r.id; drawAuthors();
      set('publication_type', f['degree_stage'] === "Master's" ? "Master's Thesis" : 'PhD Thesis'); set('title', f['thesis_research_title']); set('year', f['finish_completion_year']); set('publisher_institution_school', uni); set('url', f['thesis_repository_url']); layout('publication'); clearDone();
    }, true);
    say('Saved in the main records: ' + f['degree_qualification'] + ' for ' + get('Scholar') + ' (' + r.id + ').' + LATER + extra, extra ? [] : [thesis, degreeFor(r.scholarId), updateBtn()]);
  }
  async function link(d) {
    if (busy || !await window.confirm('Add ' + d.canLink.map(function (a) { return a.name; }).join('; ') + ' to the existing record “' + d.title + '”? The form will then be cleared.')) return;
    lock(true); var out = $('ar-out-publication');
    try { var r = await call({ action: 'linkAuthors', publicationId: d.id, authors: d.canLink }); if (r.status !== 'ok') throw new Error(r.reason || r.status); reset('publication'); var x = await refresh(); say((r.added.length ? 'Added to the existing publication: ' + r.added.map(function (a) { return a.name + (a.position ? ' (author ' + a.position + ')' : ' (author position not found)'); }).join('; ') + '.' : 'Those scholars were already linked.') + x, [updateBtn()]); }
    catch (e) { state.publication.result = null; $('ar-save-publication').disabled = true; out.textContent = 'The scholars were not added: ' + e.message + '. Check again.'; }
    finally { lock(false); }
  }
  function choose(kind) { now = kind; KINDS.forEach(function (k) { $('ar-' + k).hidden = k !== kind; }); document.querySelectorAll('#ar-pick button').forEach(function (b) { var on = b.dataset.kind === kind; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); }
  function lists(r) { var L = { universities: r.universities, countries: r.countries, fields: r.fields, broad: r.broad, journals: r.journals, institutions: r.institutions, wards: r.wards, places: Object.values(r.groups).flat() }; Object.assign(L, r.lists || {}); Object.keys(L).forEach(function (k) { var d = el('datalist'); d.id = 'ar-dl-' + k; (L[k] || []).forEach(function (x) { d.appendChild(new Option('', typeof x === 'string' ? x : x.n)); }); ROOT.appendChild(d); }); }
  async function load() {
    var key = secret(), m = $('ar-msg'); if (opts && key === used) return;
    if (opts) { used = key; return; } if (load.busy) return; load.busy = true; m.textContent = 'Loading the lists…'; $('ar-pick').hidden = true;
    try {
      var r = await call({ action: 'addOptions' }); if (r.status !== 'ok') throw new Error(r.reason || r.status); opts = r; used = key; roster = r.roster;
      lists(r); KINDS.forEach(function (k) { ROOT.appendChild(build(k)); }); drawAuthors(); layout('degree'); layout('publication'); choose(now); $('ar-pick').hidden = false; m.textContent = '';
    } catch (e) { m.textContent = 'The form could not be opened. ' + (/fetch|network/i.test(e.message) ? 'There is no connection.' : e.message) + ' Then open this tab again.'; }
    load.busy = false;
  }
  document.addEventListener('DOMContentLoaded', function () {
    $('ar-pick').hidden = true; document.querySelectorAll('#ar-pick button').forEach(function (b) { b.onclick = function () { choose(b.dataset.kind); }; });
    document.querySelector('.tab-btn[data-tab="add-records"]').addEventListener('click', load);
    window.addEventListener('beforeunload', function (e) { if (opts && KINDS.some(dirty)) e.preventDefault(); });
  });
})();
