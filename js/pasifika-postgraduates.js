/* Help us find Our Fiji Postgraduates (Fiji only since 25 Dec 2026): name check and submissions through the Supabase
   function `pasifika-postgrads`. This file and the page hold no scholar data. When both
   names match one scholar, the function returns that scholar's card (made by scripts/pasifika_cards.py)
   and which fields are still missing; every other reply is only possible / no / a count. */
(function () {
  'use strict';
  var API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/pasifika-postgrads';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  // Origin fields as the Fiji records hold them. Order matches scripts/pasifika_postgrads_index.py.
  var ORIGINS = ['Province', 'District (tikina)', 'Village (koro)'];
  var side = function (s) { return s === 'p' ? 'Paternal origins (father’s side)' : 'Maternal origins (mother’s side)'; };
  var GAP = { m_mode: 'Master’s pathway', m_uni: 'Master’s university', m_year: 'Master’s year', m_title: 'Master’s thesis title', m_link: 'Master’s thesis link', d_uni: 'PhD university', d_year: 'PhD year', d_title: 'PhD thesis title', d_link: 'PhD thesis link', degree: 'Master’s or PhD details', work: 'Current workplace', profile: 'Research profile links' };
  var PROVINCES = ['Ba', 'Bua', 'Cakaudrove', 'Kadavu', 'Lau', 'Lomaiviti', 'Macuata', 'Nadroga/Navosa', 'Naitasiri', 'Namosi', 'Ra', 'Rewa', 'Serua', 'Tailevu'];
  var RELATION = ['I am the scholar', 'Family member or relative', 'From the same village, district or province', 'Academic colleague', 'Former or current student', 'Friend or acquaintance', 'University or institutional representative', 'Other'];
  var COUNTRY = 'FJI', last = null;

  async function call(body) {
    var res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return res.json();
  }
  var trouble = 'We could not reach the database just now. Please try again in a minute.';
  function fail(el, msg) { el.textContent = msg; el.hidden = !msg; }

  /* ---- progress figures ---- */
  function showStats(rows) {
    var r = rows.find(function (x) { return x[0] === COUNTRY; });
    ['scholars', 'masters', 'phd'].forEach(function (k, i) { $('[data-k="' + k + '"]').textContent = r ? r[i + 1].toLocaleString() : '–'; });
  }
  function live(ok) { var p = $('#pp-live'); p.classList.toggle('is-stale', !ok); p.lastElementChild.textContent = ok ? 'Search is open' : 'Search is unavailable'; }
  call({ action: 'stats' }).then(function (r) {
    if (r.status !== 'ok' || !r.countries.length) return live(false);
    live(true); showStats(r.countries);
    var u = $('#pp-updated'); u.hidden = false;
    u.textContent = 'Last updated ' + new Date(r.updated).toLocaleString(undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }).catch(function () { live(false); });

  function clear() { $('#pp-result').innerHTML = ''; closeForm(); fail($('#pp-search-err'), ''); }
  function closeForm() { var f = $('#pp-form'); f.hidden = true; f.innerHTML = ''; }

  /* ---- search ---- */
  $('#pp-search').addEventListener('submit', function (e) { e.preventDefault(); search({}, $('.pp-btn', this)); });
  async function search(extra, btn) {
    var given = $('#q-given').value.trim(), sur = $('#q-surname').value.trim(), err = $('#pp-search-err');
    clear();
    if (given && sur ? sur.length < 2 : (given || sur).length < 2) { fail(err, 'Enter a first name or a surname, with at least two letters.'); $(sur ? '#q-surname' : '#q-given').focus(); return; }
    var word = btn.textContent; btn.disabled = true; btn.textContent = 'Checking';
    try {
      var r = await call(Object.assign({ action: 'search', country: COUNTRY, given: given, surname: sur }, extra));
      last = { given: given, surname: sur, extra: extra, ref: r.ref, gaps: r.gaps || [] };
      if (!/^(found|partial|possible|none)$/.test(r.status)) { fail(err, r.reason || trouble); return; }
      result(r); $('#pp-result').focus({ preventScroll: true });
      $('#pp-result').scrollIntoView({ block: 'nearest' });
    } catch (_) { fail(err, trouble); }
    finally { btn.disabled = false; btn.textContent = word; }
  }
  function box(cls, title, html) { $('#pp-result').innerHTML = '<div class="pp-out ' + cls + '"><h3>' + title + '</h3><div>' + html + '</div></div>'; }
  function gapLabels(gaps) {
    var out = [];
    ['p', 'm'].forEach(function (s) {
      var miss = gaps.filter(function (g) { return g[0] === s && /^\d$/.test(g[1]) && g.length === 2; });
      if (!miss.length) return;
      var lead = s === 'p' ? 'Paternal' : 'Maternal';
      out.push(lead + ': ' + miss.map(function (g) { return ORIGINS[+g[1]].replace(/ \(.*/, '').toLowerCase(); }).join(', '));
    });
    gaps.forEach(function (g) { if (GAP[g]) out.push(GAP[g]); });
    return out;
  }
  /* The scholar's own card, as on the Fiji dashboard: Degrees open, the other tabs shown but closed. */
  function profile(card, who, tags) {
    $('#pp-result').innerHTML = '<div class="pp-out is-yes"><h3>YES: this scholar is already included</h3></div><div class="pp-found"><div class="pp-card">' + card + '</div>' +
      '<aside class="pp-side"><h3>Can you add to this profile?</h3>' + (tags.length ? '<p>We are still looking for this information about ' + who + ':</p><ul class="pp-tags"><li>' + tags.map(esc).join('</li><li>') + '</li></ul>' : '<p>The key details for ' + who + ' are recorded. You can still suggest a change.</p>') +
      '<button type="button" class="pp-btn" data-open="' + (tags.length ? 'missing' : 'correction') + '">' + (tags.length ? 'Add missing information' : 'Suggest a change') + '</button>' +
      '<button type="button" class="pp-btn pp-btn--quiet" data-open="progress">Add a Master’s or PhD in progress</button></aside></div>';
    var news = $('.pp-card .cnews-wrap'), first = $('.pp-card .cpos-wrap') || $('.pp-card .cdeg-wrap');
    if (news && first) first.parentNode.insertBefore(news, first); // Degrees last, so the open list closes the tabs
    $('#pp-result').querySelectorAll('.sct-btn:not(.cdeg-btn)').forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
  }
  function share(b) {
    var u = location.href.split(/[?#]/)[0] + '?' + new URLSearchParams({ given: last.given, surname: last.surname }), s = $('span', b) || b;
    var done = function () { s.textContent = 'Link copied'; setTimeout(function () { s.textContent = 'Share'; }, 2500); };
    navigator.clipboard.writeText(u).then(done, function () { window.prompt('Copy this link', u); });
  }
  function result(r) {
    var who = '<strong>' + esc((last.given + ' ' + last.surname).trim()) + '</strong>';
    if (r.status === 'found') {
      var tags = gapLabels(r.gaps);
      if (r.card) return profile(r.card, who, tags);
      if (tags.length) {
        box('is-yes', 'YES: this scholar is already included', '<p>' + who + ' is in the database. We are still seeking the information below. Please contribute what you know.</p><ul class="pp-tags"><li>' + tags.map(esc).join('</li><li>') + '</li></ul>');
        form('missing');
      } else {
        box('is-yes', 'YES: this scholar is already included', '<p>' + who + ' is in the database. Thank you for checking. There are no obvious gaps in the key profile fields.</p><button type="button" class="pp-btn pp-btn--quiet" data-open="correction">Suggest additional information or a correction</button>');
      }
    } else if (r.status === 'partial') { // one name only: a count, then ask for the other name
      var isSur = r.part === 'surname', need = isSur ? 'First name' : 'Surname', one = r.count === 1;
      box('is-maybe', one ? '1 SCHOLAR HAS THIS NAME' : r.count.toLocaleString() + ' SCHOLARS HAVE THIS NAME', '<p>' + (one ? 'One scholar' : r.count.toLocaleString() + ' scholars') + ' with the ' + (isSur ? 'surname ' : 'first or middle name ') + who + (one ? ' is' : ' are') + ' in the Fiji list. ' +
        'Add the ' + need.toLowerCase() + ' to check whether ' + (one ? 'this is' : 'one of them is') + ' the person you know.</p><div class="pp-row"><label>' + need + '<input id="r-need" data-side="' + (isSur ? 'given' : 'surname') + '" maxlength="120" autocomplete="off"></label><label>University attended (optional)<input id="r-uni" maxlength="160" autocomplete="off" value="' + esc(last.extra.university) + '"></label><label>Year completed (optional)<input id="r-year" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(last.extra.year) + '"></label></div>' +
        '<div class="pp-actions"><button type="button" class="pp-btn" id="r-go">Check again</button><button type="button" class="pp-btn pp-btn--quiet" data-open="possible">Send what I know</button></div>');
      if (r.swapped) { last.given = isSur ? '' : last.surname || last.given; last.surname = isSur ? last.surname || $('#q-given').value.trim() : ''; }
    } else if (r.status === 'possible') {
      var again = last.extra.other || last.extra.university || last.extra.year;
      box('is-maybe', 'POSSIBLE MATCH', '<p>' + (r.elsewhere ? 'This name is not in the Fiji list, but a similar name is recorded under another Pacific country. Add another detail below, or send us what you know.' : again ? 'We still cannot be certain. Try a different detail, or send us what you know and we will check it.' : 'We may have ' + who + ' recorded, perhaps under a different form of the name. Another detail will help us check.') +
        '</p><div class="pp-row"><label>Alternative, maiden or married name<input id="r-other" maxlength="160" autocomplete="off" value="' + esc(last.extra.other) + '"></label><label>University attended<input id="r-uni" maxlength="160" autocomplete="off" value="' + esc(last.extra.university) + '"></label><label>Year a degree was completed<input id="r-year" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(last.extra.year) + '"></label></div>' +
        '<div class="pp-actions"><button type="button" class="pp-btn" id="r-go">Check again</button><button type="button" class="pp-btn pp-btn--quiet" data-open="possible">Send what I know</button></div>');
    } else {
      box('is-no', 'NO MATCH FOUND', '<p>' + who + ' may not yet be included, or may be recorded under another name. You can add them now.</p><button type="button" class="pp-btn pp-add" data-open="new">Add this scholar</button>');
    }
  }
  $('#pp-result').addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]'), up = e.target.closest('[data-submit-info], [data-cdeg-flag]'), sh = e.target.closest('[data-card-share]');
    if (sh) return share(sh);
    if (up) o = $('.pp-side [data-open]');
    if (o) { form(o.dataset.open); $('#pp-form').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
    if (e.target.id === 'r-go') {
      var need = $('#r-need'), alt = $('#r-other');
      if (need && need.value.trim()) { $('#q-given').value = need.dataset.side === 'given' ? need.value.trim() : last.given; $('#q-surname').value = need.dataset.side === 'surname' ? need.value.trim() : last.surname; }
      var x = { other: alt ? alt.value.trim() : '', university: $('#r-uni').value.trim(), year: $('#r-year').value.trim() };
      if (x.other || x.university || x.year) search(x, e.target); else if (need && need.value.trim()) search({}, e.target); else (need || alt).focus();
    }
  });
  $('#pp-result').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('#r-go').click(); } });

  /* ---- contribution form ---- */
  function input(k, label, o) { o = o || {}; return '<label' + (o.wide ? ' class="pp-wide"' : '') + '>' + label + '<input data-f="' + k + '" maxlength="500" autocomplete="off"' + (o.ph ? ' placeholder="' + o.ph + '"' : '') + (o.num ? ' inputmode="numeric"' : '') + (o.val ? ' value="' + esc(o.val) + '"' : '') + '></label>'; }
  function select(k, label, list, first) { return '<label>' + label + '<select data-f="' + k + '"><option value="">' + (first || 'Choose') + '</option><option>' + list.join('</option><option>') + '</option></select></label>'; }
  function group(title, note, html, cls) { return '<fieldset class="pp-group ' + (cls || '') + '"><legend>' + title + '</legend>' + (note ? '<p>' + note + '</p>' : '') + '<div class="pp-row">' + html + '</div></fieldset>'; }
  function origins(want) {
    return ['p', 'm'].map(function (s) {
      var f = ORIGINS.map(function (l, i) { return want && want.indexOf(s + i) < 0 ? '' : input(s + i, l); }).join('');
      return f && group(side(s), 'Voluntary. Share only if you are comfortable doing so.', f + '<label>Or choose<select data-origin="' + s + '"><option value="">I can share this</option><option>Unknown</option><option>Prefer not to disclose</option></select></label>');
    }).join('');
  }
  var MODES = ['Coursework', 'Research (thesis)', 'Mixed coursework and research', 'Unknown'], STATES = ['Completed', 'In progress', 'Not completed', 'Unknown'];
  function degree(t, want) {
    var n = t === 'm' ? 'Master’s degree' : 'PhD or doctorate', has = function (k) { return !want || want.indexOf(t + '_' + k) >= 0; };
    var h = (want ? '' : select(t + '_status', 'Status', STATES) + input(t + '_degree', 'Degree name', { ph: t === 'm' ? 'e.g. Master of Arts' : 'e.g. PhD in Education' }));
    if (has('uni')) h += input(t + '_uni', 'University') + input(t + '_country', 'Country of study');
    if (has('year')) h += input(t + '_year', 'Year completed', { num: 1 });
    if (t === 'm' && has('mode')) h += select('m_mode', 'Pathway', MODES);
    if (has('title')) h += input(t + '_title', 'Thesis title', { wide: 1 });
    if (has('link')) h += input(t + '_link', 'Thesis link or DOI', { ph: 'https://', wide: 1 });
    return h ? group(n, '', h) : '';
  }
  // A degree the scholar is studying for now, kept apart from the degrees already recorded.
  function progress() {
    return group('Master’s or PhD in progress', 'For a scholar who is still studying. Leave this blank if it does not apply.', select('ip_level', 'Degree in progress', ['Master’s', 'PhD or doctorate']) + input('ip_degree', 'Degree name', { ph: 'e.g. PhD in Education' }) + input('ip_uni', 'University') + input('ip_country', 'Country of study') + input('ip_year', 'Expected year of completion', { num: 1 }) + input('ip_title', 'Thesis title or research topic, if known', { wide: 1 }));
  }
  function form(kind) {
    var f = $('#pp-form'), g = last.gaps, miss = kind === 'missing', prog = kind === 'progress', full = kind === 'new' || kind === 'possible', h = '';
    var intro = { 'new': ['Add this scholar', 'Fill in what you know and leave the rest blank. For someone still studying, choose In progress.'], progress: ['Add a Master’s or PhD in progress', 'Fill in what you know and leave the rest blank.'], possible: ['Send what you know', 'We will check whether this scholar is already recorded.'], missing: ['Fill in the missing information', 'Fill in what you know and leave the rest blank.'], correction: ['Suggest additional information or a correction', 'Tell us what should be added or changed.'] }[kind];
    h += '<h3 class="pp-form-title">' + intro[0] + '</h3><p class="pp-note" style="margin-top:0">' + intro[1] + '</p>';
    if (full) h += group('The scholar', '', '<label>First and middle names<input id="f-given" maxlength="120" value="' + esc(last.given) + '"></label><label>Surname<input id="f-surname" maxlength="120" value="' + esc(last.surname) + '"></label>' + select('p0', 'Paternal province, if known', PROVINCES, 'Not known'));
    if (miss) h += origins(g);
    if (full || g.indexOf('degree') >= 0) h += degree('m') + degree('d');
    else if (miss) h += degree('m', g) + degree('d', g);
    if (!full) h += progress();
    var work = g.indexOf('work') >= 0, prof = g.indexOf('profile') >= 0;
    if (miss && (work || prof)) h += group('Current work and research profiles', '', (work ? input('work_place', 'Current institution or employer') + input('work_role', 'Position') : '') + (prof ? input('profile', 'Institutional profile link', { ph: 'https://' }) + input('orcid', 'ORCID') + input('scholar', 'Google Scholar link', { ph: 'https://' }) : ''));
    if (!full && !prog) h += group(miss ? 'Anything else to add or correct' : 'Information or correction', '', '<label class="pp-wide">Details<textarea data-f="correction" maxlength="3000"></textarea></label>');
    h += group('Supporting evidence', 'For example a graduation announcement, university repository page, CV or news story.', '<label class="pp-wide">Links or a short description<textarea data-f="evidence" maxlength="3000"></textarea></label>');
    h += group('About you', 'Your name and email are optional and are used only to follow up.', '<label>Your relationship to this postgraduate<select id="f-rel"><option value="">Choose (required)</option><option>' + RELATION.join('</option><option>') + '</option></select></label><label>Your name (optional)<input id="f-name" maxlength="160" autocomplete="name"></label><label>Your email (optional)<input id="f-email" type="email" maxlength="200" autocomplete="email"></label>', 'is-you');
    h += '<div class="pp-trap" aria-hidden="true"><label>Website<input id="f-web" tabindex="-1" autocomplete="off"></label></div><p class="pp-err" id="f-err" role="alert" hidden></p><div class="pp-actions" style="margin-top:18px"><button type="submit" class="pp-btn">Send for review</button></div>';
    f.innerHTML = h; f.dataset.kind = kind; f.hidden = false;
    pathway(); ['m', 'd'].forEach(studying);
  }
  function studying(t) { // a degree in progress has an expected year and no thesis link yet
    var f = $('#pp-form'), s = $('[data-f="' + t + '_status"]', f); if (!s) return;
    var on = s.value === 'In progress', y = $('[data-f="' + t + '_year"]', f), ti = $('[data-f="' + t + '_title"]', f), l = $('[data-f="' + t + '_link"]', f);
    y.parentNode.firstChild.data = on ? 'Expected year of completion' : 'Year completed';
    ti.parentNode.firstChild.data = on ? 'Thesis title or research topic, if known' : 'Thesis title';
    l.parentNode.hidden = on || (t === 'm' && $('[data-f="m_mode"]', f).value === 'Coursework');
  }
  function pathway() { // coursework-only degrees have no thesis
    var m = $('[data-f="m_mode"]', $('#pp-form')); if (!m) return;
    var hide = m.value === 'Coursework';
    ['m_title', 'm_link'].forEach(function (k) { var i = $('[data-f="' + k + '"]', $('#pp-form')); if (i) i.parentNode.hidden = hide; });
  }
  $('#pp-form').addEventListener('change', function (e) {
    fail($('#f-err'), '');
    if (/^(m_mode|[md]_status)$/.test(e.target.dataset.f)) { pathway(); studying('m'); studying('d'); }
    var s = e.target.dataset.origin;
    if (s) this.querySelectorAll('input[data-f^="' + s + '"]').forEach(function (i) { if (new RegExp('^' + s + '\\d$').test(i.dataset.f)) { i.disabled = !!e.target.value; i.value = e.target.value; } });
  });
  $('#pp-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = this, full = !!$('#f-given'), err = $('#f-err'), btn = $('button[type=submit]', f), fields = {};
    f.querySelectorAll('[data-f]').forEach(function (i) { if (i.value.trim() && !i.parentNode.hidden) fields[i.dataset.f] = i.value.trim(); });
    if (last.extra.other && full) fields.alt_names = last.extra.other;
    if (last.extra.university && full) fields.evidence = [fields.evidence, 'University given in the search: ' + last.extra.university + (last.extra.year ? ', ' + last.extra.year : '')].filter(Boolean).join('\n');
    var body = { action: 'submit', kind: f.dataset.kind === 'progress' ? 'correction' : f.dataset.kind, ref: last.ref, country: COUNTRY, given: full ? $('#f-given').value.trim() : last.given, surname: full ? $('#f-surname').value.trim() : last.surname, fields: fields, relationship: $('#f-rel').value, name: $('#f-name').value.trim(), email: $('#f-email').value.trim(), website: $('#f-web').value };
    fail(err, '');
    if (full && (!body.given || !body.surname)) { fail(err, 'Enter the scholar’s first name and surname.'); $(body.given ? '#f-surname' : '#f-given').focus(); return; }
    if (!Object.keys(fields).length) { fail(err, 'Fill in at least one detail before sending.'); return; }
    if (!body.relationship) { fail(err, 'Choose your relationship to this postgraduate.'); $('#f-rel').focus(); return; }
    btn.disabled = true; btn.textContent = 'Sending';
    try {
      var r = await call(body);
      if (r.status !== 'ok') { fail(err, r.reason || trouble); return; }
      closeForm(); $('#q-given').value = ''; $('#q-surname').value = '';
      box('is-yes', 'THANK YOU', '<p>Your information about <strong>' + esc(body.given + ' ' + body.surname) + '</strong> has been received and will be checked before anything is added to the database.</p><button type="button" class="pp-btn pp-btn--quiet" id="pp-next">Search for another scholar</button>');
      $('#pp-next').addEventListener('click', function () { clear(); $('#q-given').focus(); });
      $('#pp-result').scrollIntoView({ block: 'center' }); $('#pp-result').focus({ preventScroll: true });
    } catch (_) { fail(err, trouble); }
    finally { btn.disabled = false; btn.textContent = 'Send for review'; }
  });

  /* A shared link opens the same search. */
  var q = new URLSearchParams(location.search);
  if (q.get('given') && q.get('surname')) {
    $('#q-given').value = q.get('given').slice(0, 120); $('#q-surname').value = q.get('surname').slice(0, 120);
    search({}, $('#pp-search .pp-btn'));
  }
})();
