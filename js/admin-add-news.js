/* "Add a news story" for every country Admin and collaborator review page.
 * Sits at the top of the News Story Submissions tab (#news-queue). The signed-in
 * person fills in one story and it is saved to that country's News records.
 * #news-queue needs data-news-code (the country's code in the save service) and data-place.
 * Nothing here stores credentials: they come from window.adminWriteback. Collaborator pages and Fiji
 * send the request themselves (adminWriteback.newsService); the other owner pages use the saved password. */
(function () {
  'use strict';
  var queue = document.getElementById('news-queue');
  if (!queue) return;
  var PLACE = queue.getAttribute('data-place') || queue.getAttribute('data-news-place') || '';
  var TYPES = [['News', 'News story'], ['Thesis', 'New thesis'], ['Publication', 'New publication'], ['Event', 'Event (including webinars and thesis defenses)']];
  var CATS = ['Award', 'Appointment', 'Graduation', 'Milestone', 'Publication', 'Research', 'News'];
  var OPEN = { Thesis: 1, Publication: 1 };
  var chosen = [], people = null, busy = false, loading = false, sure = '';

  function el(tag, text, parent, cls) { var n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; if (parent) parent.appendChild(n); return n; }
  function fold(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bb\u02bc']/g, '').toLowerCase(); }
  function web(u) { try { var x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (_) { return ''; } }
  var CODE = queue.getAttribute('data-news-code') || '', API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/country-news';
  function wb() { var w = window.adminWriteback; if (!w || (w.isConfigured && !w.isConfigured())) throw new Error('Sign in with the owner password first.'); return w; }
  async function service(request) {
    var w = wb();
    if (w.newsService) return w.newsService(CODE, request);
    var who = w.credentials ? w.credentials() : { secret: w.getSecret(), clientTs: Date.now() };
    var r = await fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', body: JSON.stringify(Object.assign({ country: CODE, request: request }, who)), signal: AbortSignal.timeout(60000) });
    try { return await r.json(); } catch (_) { throw new Error('The save service did not answer. Please try again.'); }
  }

  var box = el('div', null, null, 'an-box');
  queue.parentNode.insertBefore(box, queue);
  var open = el('button', '+ Add a news story', box, 'an-open'); open.type = 'button'; open.setAttribute('aria-expanded', 'false');
  var form = el('form', null, box, 'an-form'); form.hidden = true; form.noValidate = true;
  el('h3', 'Add a news story', form);

  function field(parent, label, type, o) {
    o = o || {};
    var w = el('label', null, parent, 'an-f' + (o.wide ? ' an-f--wide' : ''));
    el('span', label, w);
    var i = el(type === 'select' || type === 'textarea' ? type : 'input', null, w);
    if (type === 'select') o.options.forEach(function (x) { el('option', x[1], i).value = x[0]; });
    else if (type === 'textarea') i.rows = 3; else i.type = type;
    if (o.ph) i.placeholder = o.ph;
    if (o.hint) el('small', o.hint, w);
    return i;
  }
  function step(n, t) { var h = el('h4', null, form, 'an-step'); el('b', String(n), h); el('span', t, h); return el('div', null, form, 'an-grid'); }

  var g1 = step(1, 'Paste the link');
  var url = field(g1, 'Link to the story', 'url', { wide: true, ph: 'https://' });
  var fillRow = el('div', null, g1, 'an-f--wide an-fill');
  var fill = el('button', 'Fill details from the link', fillRow); fill.type = 'button';
  var fillMsg = el('span', 'Reads the title, picture, outlet and date, and suggests scholars.', fillRow);

  var g2 = step(2, 'Choose the scholars in the story');
  var pw = el('div', null, g2, 'an-f an-f--wide an-pick');
  el('span', 'Type a first, middle or last name', pw).id = 'an-pick-l';
  var pick = el('input', null, pw); pick.type = 'search'; pick.autocomplete = 'off'; pick.setAttribute('aria-labelledby', 'an-pick-l');
  var list = el('ul', null, pw, 'an-list'); list.hidden = true;
  var chips = el('div', null, pw, 'an-chips');

  var g3 = step(3, 'Check the details');
  var type = field(g3, 'Type', 'select', { options: TYPES });
  var cat = field(g3, 'Category', 'select', { options: [['', 'Choose']].concat(CATS.map(function (c) { return [c, c]; })) });
  var head = field(g3, 'Headline', 'text', { wide: true });
  var outlet = field(g3, 'Outlet, university, journal or publisher', 'text');
  var date = field(g3, 'Date', 'date');
  var when = field(g3, 'Event time', 'text', { ph: '20 Nov 2026, 12:00 pm' });
  var where = field(g3, 'Event location', 'text', { ph: 'Zoom, or a venue' });
  var shown = field(g3, 'Author name(s), if not in the database', 'text', { wide: true });
  var img = field(g3, 'Picture link (optional)', 'url');
  var credit = field(g3, 'Picture credit (optional)', 'text');
  var sum = field(g3, 'Summary (one or two sentences in your own words)', 'textarea', { wide: true });
  var thumb = el('img', null, g3, 'an-thumb'); thumb.alt = 'Story picture'; thumb.hidden = true;

  var acts = el('div', null, form, 'an-acts');
  var save = el('button', 'Add to the dashboard', acts, 'an-save'); save.type = 'submit';
  var cancel = el('button', 'Cancel', acts); cancel.type = 'button';
  var msg = el('p', '', form, 'an-msg'); msg.setAttribute('role', 'status');

  function say(t, kind) { msg.textContent = t; msg.className = 'an-msg' + (kind ? ' is-' + kind : ''); }
  function sync() {
    var t = type.value;
    cat.closest('label').hidden = t !== 'News';
    when.closest('label').hidden = where.closest('label').hidden = t !== 'Event';
    shown.closest('label').hidden = !OPEN[t];
  }
  function prepare(r) { return r.map(function (x) { return { id: x.id, name: x.name, inst: x.inst || '', words: fold(x.name + ' ' + (x.aliases || '')).split(/[^a-z0-9]+/) }; }); }
  function roster() { return people || []; }
  function loadPeople() {
    if (people || loading) return; loading = true;
    var here = []; try { here = typeof window.VaveLabAdminRoster === 'function' ? window.VaveLabAdminRoster() || [] : []; } catch (_) {}
    if (here.length) people = prepare(here);
    // The country's own records are the newest list; the list already on the page is the fallback.
    (CODE === 'fiji' ? Promise.resolve(null) : service({ action: 'newsRoster' })).then(function (r) {
      if (r && r.status === 'ok') people = prepare(r.roster); else if (r) throw new Error(r.reason || r.error || r.status);
    }).catch(function (e) { if (!people) say('Could not load the scholar list: ' + e.message, 'bad'); }).then(function () { loading = false; if (pick.value) pick.dispatchEvent(new Event('input')); });
  }
  function drawChips() {
    chips.textContent = '';
    chosen.forEach(function (p) {
      var c = el('span', p.name, chips, 'an-chip'), x = el('button', '\u00d7', c); x.type = 'button'; x.setAttribute('aria-label', 'Remove ' + p.name);
      x.addEventListener('click', function () { chosen = chosen.filter(function (q) { return q.id !== p.id; }); drawChips(); });
    });
  }
  function choose(p) { if (!chosen.some(function (q) { return q.id === p.id; })) chosen.push(p); pick.value = ''; list.hidden = true; drawChips(); }
  pick.addEventListener('input', function () {
    var t = fold(pick.value).split(/[^a-z0-9]+/).filter(Boolean); list.textContent = '';
    if (!t.length) { list.hidden = true; return; }
    var hit = roster().filter(function (p) { return t.every(function (k) { return p.words.some(function (w) { return w.indexOf(k) === 0; }); }); }).slice(0, 10);
    if (!hit.length) el('li', loading && !people ? 'Loading the scholar list\u2026' : 'No scholar matches this name.', list, 'an-none');
    hit.forEach(function (p) { var li = el('li', null, list); el('strong', p.name, li); el('span', p.id + (p.inst ? ' \u00b7 ' + p.inst : ''), li); li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(p); }); });
    list.hidden = false;
  });
  pick.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var f = list.querySelector('li:not(.an-none)'); if (f && !list.hidden) f.dispatchEvent(new MouseEvent('mousedown', { cancelable: true })); } else if (e.key === 'Escape') list.hidden = true; });
  pick.addEventListener('blur', function () { setTimeout(function () { list.hidden = true; }, 120); });
  img.addEventListener('input', function () { var s = web(img.value); thumb.hidden = !s; if (s) thumb.src = s; });
  type.addEventListener('change', sync); sync();

  fill.addEventListener('click', function () {
    if (!web(url.value)) { fillMsg.textContent = 'Paste the full link first, starting with https://'; return; }
    fill.disabled = true; fillMsg.textContent = 'Reading the page\u2026';
    Promise.resolve().then(function () { return wb().previewNewsLink(url.value.trim(), ''); }).then(function (r) {
      if (!r || r.status !== 'ok') throw new Error((r && (r.reason || r.error)) || 'No response');
      if (r.headline && !head.value) head.value = r.headline;
      if (r.outlet && !outlet.value) outlet.value = r.outlet;
      if (r.date && !date.value) date.value = r.date;
      if (r.image && !img.value) { img.value = r.image; img.dispatchEvent(new Event('input')); if (!credit.value) credit.value = r.outlet || ''; }
      var c = r.candidates || []; if (c.length === 1) choose({ id: String(c[0].id), name: c[0].name });
      fillMsg.textContent = 'Filled from the page. Check every field.';
    }).catch(function (e) { fillMsg.textContent = 'Could not read the page: ' + e.message + ' Enter the details by hand.'; }).then(function () { fill.disabled = false; });
  });
  function toggle(on) { form.hidden = !on; open.hidden = on; open.setAttribute('aria-expanded', String(on)); if (on) { loadPeople(); url.focus(); } }
  function clear() { form.reset(); chosen = []; drawChips(); thumb.hidden = true; sure = ''; save.textContent = 'Add to the dashboard'; sync(); }
  open.addEventListener('click', function () { say(''); toggle(true); });
  cancel.addEventListener('click', function () { clear(); toggle(false); });
  form.addEventListener('input', function () { if (msg.classList.contains('is-bad')) say(''); });
  url.addEventListener('input', function () { sure = ''; save.textContent = 'Add to the dashboard'; });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    var t = type.value, miss = [];
    if (!web(url.value)) miss.push('full link'); if (!chosen.length && !(OPEN[t] && shown.value.trim())) miss.push(OPEN[t] ? 'scholar or author name' : 'scholar');
    if (t === 'News' && !cat.value) miss.push('category'); if (!head.value.trim()) miss.push('headline'); if (!date.value) miss.push('date');
    if (miss.length) { say('Please add the ' + miss.join(', ') + '.', 'bad'); return; }
    busy = true; save.disabled = true; say('Saving\u2026');
    Promise.resolve().then(function () {
      return service({ action: 'addNews', allowDuplicate: sure === url.value.trim(), story: { articleUrl: url.value.trim(), scholarIds: chosen.map(function (p) { return p.id; }), type: t, category: t === 'News' ? cat.value : '', headline: head.value.trim(), outlet: outlet.value.trim(), date: date.value,
        eventTime: t === 'Event' ? when.value.trim() : '', eventLocation: t === 'Event' ? where.value.trim() : '', displayName: OPEN[t] ? shown.value.trim() : '', imageUrl: img.value.trim(), imageCredit: credit.value.trim(), summary: sum.value.trim() } });
    }).then(function (r) {
      if (r && r.status === 'duplicate') {
        var x = (r.existing || [])[0];
        say(x ? 'Not saved. This link is already in the database: \u201c' + x.headline + '\u201d' + (x.scholars ? ' (' + x.scholars + ')' : '') + '. Press Add anyway only if this is a different story on the same page.' : 'Not saved. This link is already waiting in the list below. Approve it there instead, or press Add anyway.', 'bad');
        sure = url.value.trim(); save.textContent = 'Add anyway'; return;
      }
      if (!r || r.status !== 'ok' || !r.saved) throw new Error((r && (r.reason || r.error)) || 'No response');
      clear(); say(CODE === 'fiji' ? 'Saved. The story will show after you press Publish now, or at the next Fiji refresh.' : 'Saved. The story will show after the next ' + PLACE + ' refresh.', 'good');
    }).catch(function (x) { say('Not saved: ' + x.message, 'bad'); }).then(function () { busy = false; save.disabled = false; });
  });
})();
