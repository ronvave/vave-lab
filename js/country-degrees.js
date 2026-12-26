/* "Degrees" tab on country dashboard scholar cards.
 *
 * Reads the encrypted Graduate Degrees snapshot through the page's passcode
 * gate and adds a "Degrees" toggle to every scholar card that has Master's or
 * PhD records. Each degree shows the qualification, university and graduation
 * year (or "In progress"), with a study-mode pill:
 *   By coursework  Study Mode starts with "Coursework" (recorded in the Master)
 *   By thesis      Study Mode is "Thesis", or a thesis title is recorded
 * No pill is shown when the mode is not recorded.
 * A degree without a thesis link gets a red flag that opens Update info:
 *   PhD       "Need weblink to thesis" ("Thesis title and link needed" when no
 *             title is recorded either)
 *   Master's  the same; with no title, plus ", or confirm if by coursework" (blinking;
 *             not shown when the Study Mode is coursework)
 * Professional doctorates with no PhD thesis are labelled "Medical degree"
 * (MBChB, MBBS, MD) or "Professional doctorate" (JD, OD, dental, pharmacy,
 * veterinary) and get no flag. Keep practiceDegree() in step with
 * practice_degree() in scripts/regional_directory.py.
 * A Master's or PhD still in progress with no thesis title gets a blinking "Thesis title
 * needed" (a Master's adds ", or confirm if by coursework"). No link is asked for yet.
 *
 * Update info form (all six countries): the first Masters and PhD sections
 * get a thesis title field, a red note when the degree has no thesis link,
 * and (Masters) a study-mode choice plus a degree certificate / diploma
 * upload. Changing the mode to coursework without attaching the certificate
 * blocks submission. The new values are also copied into the submitter's
 * notes so reviewers see them in Admin. Fiji's form is enhanced on its
 * 'scholar-form-ready' event; the portal forms call
 * CountryDegrees.enhanceForm(form, {sid, addFile, addField, certificate}). Coursework degrees are not
 * publications, so card publication counts are unchanged.
 *
 * Configured from its own <script> tag:
 *   data-src  snapshot URL (plaintext name; the gate maps it to .enc)
 *   data-pubs Publications snapshot; a thesis title links to the degree's
 *             own Thesis / Repository URL when one is recorded (Admin or an
 *             approved Update info), otherwise to the matching thesis
 *             record's URL or DOI (matched by Thesis Publication ID, or by
 *             scholar and title). No link, and the red flag, when neither.
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var SRC = (me && me.dataset.src) || '';
  var PUBS = (me && me.dataset.pubs) || '';
  if (!SRC) return;

  var D = null, bySid = {}, loading = null, THESIS = { id: {}, key: {}, title: {}, pre: {} };
  function norm(t) { return String(t || '').toLowerCase().replace(/[\u2018\u2019'"`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function pubLink(p) {
    var u = String(p.URL || p['Primary URL'] || '').trim(), d = String(p.DOI || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    if (d) return /^https?:\/\//i.test(d) ? d : 'https://doi.org/' + d.replace(/^doi:\s*/i, '');
    return '';
  }
  function indexPubs(list) {
    (Array.isArray(list) ? list : []).forEach(function (p) {
      var isThesis = /thesis|dissertation/i.test([p['Publication Type'], p['Entry Type'], p['Thesis Level'], p.Type].join(' '));
      if (!isThesis) return;
      var link = pubLink(p); if (!link) return;
      var id = String(p['Publication ID / BibTeX Key'] || p['Publication ID'] || '').trim();
      if (id) THESIS.id[id] = link;
      var sid = String(p['Auth_Lead Scholar ID'] || '').trim().toUpperCase(), t = norm(p.Title);
      if (sid && t) THESIS.key[sid + '|' + t] = link;
      if (t) { THESIS.title[t] = THESIS.title[t] && THESIS.title[t] !== link ? '-' : link;
        var pre = t.slice(0, 50); if (pre.length >= 30) THESIS.pre[pre] = THESIS.pre[pre] && THESIS.pre[pre] !== link ? '-' : link; }
    });
  }
  // Placeholder titles such as "Not yet verified" count as no title.
  function titleOf(g) {
    var t = val(g, 'Thesis / Research Title');
    return /^(not yet verified|not verified|n\/?a|none|unknown|tbc|tba|-+)$/i.test(t) ? '' : t;
  }
  // The degree's own thesis link (Admin field or an approved Update info
  // submission): an http(s) URL, or a DOI turned into a doi.org link.
  function ownLink(g) {
    var keys = ['Thesis / Repository URL', 'Thesis URL / Handle', 'Repository URL', 'DOI/Handle'];
    for (var i = 0; i < keys.length; i++) {
      var v = g[keys[i]] == null ? '' : String(g[keys[i]]).trim();
      if (/^https?:\/\//i.test(v)) return v;
      if (/^(doi:\s*)?10\.\d{4,9}\/\S+$/i.test(v)) return 'https://doi.org/' + v.replace(/^doi:\s*/i, '');
    }
    return '';
  }
  function thesisLink(g) {
    var own = ownLink(g); if (own) return own;
    var id = val(g, 'Thesis Publication ID');
    if (id && THESIS.id[id]) return THESIS.id[id];
    var t = norm(titleOf(g));
    if (!t) return '';
    var k = THESIS.key[val(g, 'Scholar ID').toUpperCase() + '|' + t];
    if (k) return k;
    // Fallbacks: the same title on exactly one thesis record, then the same
    // opening words (subtitle or punctuation differences) on exactly one.
    var u = THESIS.title[t]; if (u && u !== '-') return u;
    var pre = t.slice(0, 50); u = pre.length >= 30 ? THESIS.pre[pre] : '';
    return u && u !== '-' ? u : '';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // ISO 3166-1 alpha-3 codes for the degree Country column.
  var ISO3 = { 'fiji': 'FJI', 'australia': 'AUS', 'new zealand': 'NZL', 'aotearoa new zealand': 'NZL', 'united kingdom': 'GBR',
    'united states': 'USA', 'united states of america': 'USA', 'usa': 'USA', 'canada': 'CAN', 'japan': 'JPN', 'china': 'CHN', 'taiwan': 'TWN',
    'south korea': 'KOR', 'republic of korea': 'KOR', 'korea': 'KOR', 'india': 'IND', 'indonesia': 'IDN', 'malaysia': 'MYS', 'philippines': 'PHL',
    'thailand': 'THA', 'singapore': 'SGP', 'sweden': 'SWE', 'norway': 'NOR', 'denmark': 'DNK', 'finland': 'FIN', 'netherlands': 'NLD',
    'germany': 'DEU', 'france': 'FRA', 'italy': 'ITA', 'spain': 'ESP', 'portugal': 'PRT', 'malta': 'MLT', 'ireland': 'IRL', 'belgium': 'BEL',
    'switzerland': 'CHE', 'austria': 'AUT', 'russia': 'RUS', 'israel': 'ISR', 'south africa': 'ZAF', 'trinidad and tobago': 'TTO', 'jamaica': 'JAM',
    'papua new guinea': 'PNG', 'tonga': 'TON', 'samoa': 'WSM', 'solomon islands': 'SLB', 'vanuatu': 'VUT', 'kiribati': 'KIR', 'tuvalu': 'TUV',
    'nauru': 'NRU', 'cook islands': 'COK', 'niue': 'NIU', 'marshall islands': 'MHL', 'palau': 'PLW', 'federated states of micronesia': 'FSM', 'american samoa': 'ASM',
    'micronesia': 'FSM', 'guam': 'GUM', 'new caledonia': 'NCL', 'french polynesia': 'PYF', 'cuba': 'CUB', 'brazil': 'BRA', 'mexico': 'MEX' };
  function iso3(c) { return ISO3[String(c || '').trim().toLowerCase()] || ''; }
  // Solomon and Vanuatu Masters use different column names for the same fields.
  var ALIAS = { 'Degree Stage': ['Stage', 'Degree Level'], 'Degree / Qualification': ['Degree Name'],
    'C_Uni name': ['Institution Name (Current)', 'Canonical University Name (C_Uni)', 'Institution Name (Original)'],
    'Thesis / Research Title': ['Thesis Title', 'Thesis / Dissertation Title'], 'Country': ['University Country'],
    'Finish / Completion Year': ['Graduation Year', 'Completion Year', 'End Year'] };
  function val(g, k) {
    var v = g[k] == null ? '' : String(g[k]).trim();
    if (!v && ALIAS[k]) for (var i = 0; i < ALIAS[k].length && !v; i++) v = g[ALIAS[k][i]] == null ? '' : String(g[ALIAS[k][i]]).trim();
    return v;
  }

  // Practice degrees with no PhD thesis: 'md' medical, 'pro' law, optometry,
  // dentistry, pharmacy, veterinary. Any other professional doctorate (such as
  // an EdD, which has a dissertation) returns '' and is handled as a doctorate.
  function practiceDegree(g) {
    var q = val(g, 'Degree / Qualification');
    if (/juris doctor|optometry|dental|dentistry|pharmacy|veterinary/i.test(q)) return 'pro';
    return /\bmedic(ine|al)\b|\bM\.?B\.?\s?(Ch\.?B|B\.?S)|\bM\.?D\b/i.test(q) ? 'md' : '';
  }
  function stage(g) {
    var s = val(g, 'Degree Stage');
    var pd = /professional/i.test(s) ? practiceDegree(g) : '';
    if (pd) return pd;
    if (/phd|doctor/i.test(s)) return 'phd';
    if (/master/i.test(s)) return 'ms';
    return '';
  }
  function mode(g) {
    var m = val(g, 'Study Mode');
    if (/^coursework/i.test(m)) return /research|project|dissertation/i.test(m) ? 'cwr' : 'cw';
    if (/^thesis/i.test(m) || val(g, 'Thesis / Research Title')) return 'th';
    return '';
  }
  function inProgress(g) { return /in progress/i.test(val(g, 'Completion Status')); }
  function year(g) {
    if (inProgress(g)) return 'In progress';
    var y = val(g, 'Finish / Completion Year') || val(g, 'Year / Status');
    return /^\d{4}$/.test(y) ? y : '';
  }

  function load() {
    if (D) return Promise.resolve(D);
    if (loading) return loading;
    var gate = window.dbGate || window.demoGate;
    if (!gate || typeof gate.fetchJson !== 'function') return Promise.reject(new Error('no gate'));
    var pubs = PUBS ? gate.fetchJson(PUBS).then(indexPubs, function () {}) : Promise.resolve();
    loading = Promise.all([gate.fetchJson(SRC), pubs]).then(function (res) {
      var rows = res[0];
      if (!Array.isArray(rows)) throw new Error('bad degrees snapshot');
      D = rows; bySid = {};
      rows.forEach(function (g) {
        var sid = val(g, 'Scholar ID').toUpperCase();
        if (!sid || !stage(g)) return;
        (bySid[sid] = bySid[sid] || []).push(g);
      });
      return D;
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }

  function sortRows(rows) {
    return rows.slice().sort(function (a, b) {
      var pa = inProgress(a) ? 1 : 0, pb = inProgress(b) ? 1 : 0;
      if (pa !== pb) return pb - pa;                       // in progress first
      var ya = parseInt(year(a), 10) || 0, yb = parseInt(year(b), 10) || 0;
      return yb - ya;                                      // newest first
    });
  }

  var PILL = {
    cw: '<span class="cdeg-pill is-cw">By coursework</span>',
    mscw: '<span class="cdeg-pill is-cw">Masters by course work</span>',
    cwr: '<span class="cdeg-pill is-cw">By coursework and research project</span>',
    th: '<span class="cdeg-pill is-th">By thesis</span>'
  };

  function cardHtml(sid, rows) {
    var id = 'cdeg-' + sid.replace(/[^A-Za-z0-9_-]/g, '_');
    var nCw = rows.filter(function (g) { var m = mode(g); return m === 'cw' || m === 'cwr'; }).length;
    var CAP = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20 7 37 15 20 23 3 15Z"/><path fill="currentColor" opacity=".85" d="M10 19v7c0 3 4.5 6 10 6s10-3 10-6v-7l-10 4.7Z"/><rect x="32.5" y="15" width="2.2" height="11" rx="1.1" fill="currentColor"/></svg>';
    var items = sortRows(rows).map(function (g) {
      var st = stage(g);
      var lab = ({ phd: 'PhD /<br>Doctorate', md: 'Medical<br>degree', pro: 'Professional<br>doctorate' })[st] || 'Master\u2019s';
      var uni = val(g, 'C_Uni name'), yr = year(g);
      var cc = iso3(val(g, 'Country'));
      var head = (uni ? '<b>' + esc(uni) + '</b>' + (cc ? ' <span class="cdeg-cc" title="' + esc(val(g, 'Country')) + '">' + cc + '</span>' : '') : '') + (uni && yr ? ' \u00b7 ' : '') + (yr ? esc(yr) : '');
      var q = val(g, 'Degree / Qualification');
      if (/^(phd|phd doctorate|doctorate|master s|masters|master)$/.test(norm(q))) q = ''; // same as the stage block
      var t = titleOf(g), tl = t ? thesisLink(g) : '', traw = val(g, 'Thesis / Research Title');
      // No thesis link: PhDs are by research, so ask for the link; a Master's
      // may be by coursework, so ask for the link or a coursework confirmation.
      // Degrees still in progress have no thesis to link to, so ask only for the title.
      var md = mode(g), flag = '', ip = inProgress(g);
      var need = t ? 'Need weblink to thesis' : 'Thesis title and link needed';
      if (ip) {
        if (!t && (st === 'phd' || (st === 'ms' && md !== 'cw' && md !== 'cwr'))) flag = '<button type="button" class="cdeg-flag is-blink" data-cdeg-flag="ip" title="Add the thesis title through Update info">Thesis title needed' + (st === 'ms' ? ', or confirm if by coursework' : '') + '</button>';
      }
      else if (!tl && st === 'phd') flag = '<button type="button" class="cdeg-flag" data-cdeg-flag title="Add the thesis details through Update info">' + need + '</button>';
      else if (!tl && st === 'ms' && md !== 'cw' && md !== 'cwr') flag = '<button type="button" class="cdeg-flag is-blink" data-cdeg-flag title="Add the thesis details, or confirm the degree was by coursework, through Update info">' + need + (t ? '' : ', or confirm if by coursework') + '</button>';
      return '<li class="cdeg-item is-' + (st === 'ms' ? 'ms' : 'phd') + '"><div class="cdeg-item__stage">' + CAP + '<span>' + lab + '</span></div>' +
        '<div class="cdeg-item__body">' + (head ? '<div class="cdeg-item__head">' + head + '</div>' : '') +
        flag +
        (q ? '<div class="cdeg-item__qual">' + esc(q) + '</div>' : '') +
        (traw ? '<div class="cdeg-item__thesis">' + (tl ? '<a href="' + esc(tl) + '" target="_blank" rel="noopener" title="Open the thesis">' + esc(traw) + '</a>' : esc(traw)) + '</div>' : '') +
        (PILL[mode(g)] ? '<div class="cdeg-item__pill">' + (st === 'ms' && mode(g) === 'cw' ? PILL.mscw : PILL[mode(g)]) + '</div>' : '') + '</div></li>';
    }).join('');
    return '<button type="button" class="db-scholar-card__insight-btn cdeg-btn" aria-expanded="false" aria-controls="' + id + '"' +
      ' data-total="' + rows.length + '" data-cw="' + nCw + '">' +
      '<span class="db-scholar-card__insight-btn-label">Degrees</span>' +
      '<span class="db-scholar-card__insight-btn-tag">(' + rows.length + ')</span>' +
      '<span class="db-scholar-card__insight-btn-chev" aria-hidden="true">\u25be</span></button>' +
      '<div class="db-scholar-card__insight cdeg-panel" id="' + id + '" hidden>' +
      '<div class="cdeg-heading"><span>Degrees recorded in the Master file</span></div>' +
      '<ul class="cdeg-list">' + items + '</ul></div>';
  }

  // Order on the card: Explain, Positions, Degrees, In the news, then stats.
  function place(card, wrap) {
    var pos = card.querySelector(':scope > .cpos-wrap');
    var news = card.querySelector(':scope > .cnews-wrap');
    var stats = card.querySelector(':scope > .db-scholar-card__stats');
    var after = pos;
    if (after) { if (after.nextSibling !== wrap) card.insertBefore(wrap, after.nextSibling); return; }
    var before = news || stats;
    if (before) { if (wrap.nextSibling !== before) card.insertBefore(wrap, before); }
    else if (wrap.parentNode !== card) card.appendChild(wrap);
  }

  function decorate(card) {
    if (card.hasAttribute('data-cdeg')) return;
    card.setAttribute('data-cdeg', '');
    var sid = (card.dataset.scholarId || '').toUpperCase();
    var rows = sid && bySid[sid];
    if (!rows || !rows.length) return;
    var wrap = document.createElement('div');
    wrap.className = 'cdeg-wrap';
    wrap.innerHTML = cardHtml(sid, rows);
    place(card, wrap);
    var btn = wrap.querySelector('.cdeg-btn'), panel = wrap.querySelector('.cdeg-panel');
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
    });
    // Red thesis-link flags open the card's own Update info form.
    panel.addEventListener('click', function (ev) {
      var f = ev.target.closest && ev.target.closest('[data-cdeg-flag]');
      if (!f) return;
      ev.preventDefault(); ev.stopPropagation();
      var u = card.querySelector('[data-submit-info]');
      if (u) u.click();
    });
  }

  function decorateAll() {
    if (!D) return;
    document.querySelectorAll('.db-scholar-card[data-scholar-id]:not([data-cdeg])').forEach(decorate);
    document.querySelectorAll('.db-scholar-card > .cdeg-wrap').forEach(function (w) { place(w.parentNode, w); });
  }

  function start() {
    load().then(decorateAll).catch(function () { /* gate locked or file missing: show nothing */ });
  }


  // ---- Update info form: thesis title, study mode and certificate --------
  var MODES = [['', 'Choose one'], ['By thesis (research)', 'By thesis (research)'], ['By coursework', 'By coursework'],
    ['By coursework and research project', 'By coursework and research project']];
  var MODE_OF = { th: 'By thesis (research)', cw: 'By coursework', cwr: 'By coursework and research project' };
  function mk(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function pickRow(rows, st, fs) {
    var list = rows.filter(function (g) { return stage(g) === st; });
    if (!list.length) return null;
    var uniIn = fs.querySelector('input[name$="_university"]'), u = norm(uniIn && uniIn.value);
    if (u) for (var i = 0; i < list.length; i++) {
      if (norm(val(list[i], 'C_Uni name')) === u || norm(val(list[i], 'O_Uni name')) === u) return list[i];
    }
    return list.filter(function (g) { return !inProgress(g); })[0] || list[0];
  }
  function field(label, control, help, req) {
    var w = mk('label', 'dfx dfx-field wide');
    var lt = mk('span', 'dfx-label', label); w.appendChild(lt);
    if (req) { lt.appendChild(document.createTextNode(' ')); lt.appendChild(mk('span', 'dfx-req', req)); }
    w.appendChild(control);
    if (help) w.appendChild(mk('small', 'dfx-help', help));
    return w;
  }
  function enhanceForm(form, opts) {
    opts = opts || {};
    if (!form) return;
    var sid = String(opts.sid || '').toUpperCase();
    form.querySelectorAll('.dfx').forEach(function (n) { n.remove(); });
    form._dfx = [];
    var run = function () {
      var rows = (sid && bySid[sid]) || [];
      var legends = Array.prototype.slice.call(form.querySelectorAll('fieldset > legend'));
      [['ms', /^\s*Masters\s*$/i], ['phd', /^\s*PhD\s*$/i]].forEach(function (pair) {
        var st = pair[0], lg = legends.filter(function (l) { return pair[1].test(l.textContent); })[0];
        if (!lg) return;
        var fs = lg.parentElement, url = fs.querySelector('input[name$="_thesis_url"]');
        if (!url) return;
        var prefix = url.name.replace(/_thesis_url$/, ''), g = pickRow(rows, st, fs);
        var t = g ? titleOf(g) : '', tl = g ? (t ? thesisLink(g) : '') : '';
        var md = g ? mode(g) : '', ip = g ? inProgress(g) : false;
        // Same rule as the card flag, so the note and the flag always agree.
        var flagged = g && !ip && !tl && (st === 'phd' || (md !== 'cw' && md !== 'cwr'));
        var ipAsk = g && ip && !t && (st === 'phd' || (md !== 'cw' && md !== 'cwr'));
        var cert = st === 'ms' && opts.certificate !== false;
        var first = lg.nextSibling, put = function (n) { fs.insertBefore(n, first); };
        if (flagged) {
          var note = mk('div', 'dfx dfx-note wide');
          if (st === 'phd') {
            note.innerHTML = '<b>PhDs are by research, so a thesis is expected.</b> ' +
              (t ? 'Please add a link to the thesis.' : 'Please add the thesis title and a link to the thesis.');
          } else {
            note.innerHTML = '<b>This Master\u2019s degree has no thesis ' + (t ? 'link' : 'title or link') + ' yet.</b><br>' +
              'If it was <b>by thesis (research)</b>, please add the thesis ' + (t ? 'link' : 'title and a link to the thesis') + '.<br>' +
              'If it was <b>by coursework</b>, choose \u201cBy coursework\u201d below' +
              (cert ? ' and upload a screenshot or PDF of your degree certificate or diploma.' : '.');
          }
          put(note);
        }
        if (ipAsk) {
          var ipNote = mk('div', 'dfx dfx-note wide');
          ipNote.innerHTML = '<b>This ' + (st === 'phd' ? 'PhD' : 'Master\u2019s') + ' is in progress and has no thesis title yet.</b> Please add the working title of the thesis' +
            (st === 'phd' ? '.' : ', or choose \u201cBy coursework\u201d below.');
          put(ipNote);
        }
        var entry = { st: st, prefix: prefix, label: st === 'ms' ? 'Masters' : 'PhD' };
        if (st === 'ms') {
          var sel = mk('select'); sel.name = prefix + '_study_mode';
          MODES.forEach(function (m) { var o = mk('option', null, m[1]); o.value = m[0]; sel.appendChild(o); });
          sel.value = g && MODE_OF[md] && val(g, 'Study Mode') ? MODE_OF[md] : '';
          put(field('How was this Master\u2019s completed?', sel));
          entry.mode = sel; entry.modeInit = sel.value;
          if (opts.addField) opts.addField(sel, sel.name);
        }
        var ti = mk('input'); ti.type = 'text'; ti.name = prefix + '_thesis_title'; ti.placeholder = 'Full title of the thesis'; ti.value = t;
        put(field(entry.label + ' \u2014 Thesis title', ti, st === 'ms' ? 'Needed if the degree was by thesis or included a research project.' : ''));
        entry.title = ti; entry.titleInit = ti.value;
        if (opts.addField) opts.addField(ti, ti.name);
        // Fiji's form: fill an empty year from the Master record.
        var yr = fs.querySelector('input[name="' + prefix + '_year"]');
        if (opts.fillYear && yr && !yr.value && g && /^\d{4}$/.test(year(g))) yr.value = year(g);
        if (cert) {
          var fi = mk('input'); fi.type = 'file'; fi.name = prefix + '_degree_certificate'; fi.accept = opts.certificateAccept || 'image/*,.pdf,application/pdf';
          var box = mk('div', 'dfx-file'); box.appendChild(fi);
          var cf = field('Degree certificate or diploma', box, 'A screenshot or PDF of the certificate. It is seen only by the Vave Lab review team to confirm the degree, and is never shown on the dashboard.', 'Required if by coursework');
          var err = mk('p', 'dfx-error'); err.hidden = true; cf.appendChild(err);
          fs.appendChild(cf);
          entry.file = fi; entry.err = err;
          fi.addEventListener('change', function () { err.hidden = true; });
          if (opts.addFile) opts.addFile(fi, fi.name);
        }
        form._dfx.push(entry);
      });
      // Fiji's form submits only fields that differ from its opening baseline.
      var base = form._scholarSubmissionBaseline;
      if (base) form._dfx.forEach(function (e) { [e.mode, e.title].forEach(function (n) { if (n) base[n.name] = String(n.value || '').trim(); }); });
    };
    if (D) run(); else load().then(run, function () {});
  }
  // Runs before the form's own submit handler: block a coursework change with
  // no certificate, then copy the new degree details into the notes.
  document.addEventListener('submit', function (ev) {
    var form = ev.target, list = form && form._dfx;
    if (!list || !list.length) return;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e.mode || !e.file) continue;
      var cw = /^By coursework/.test(e.mode.value);
      if (cw && e.mode.value !== e.modeInit && !(e.file.files && e.file.files.length)) {
        ev.preventDefault(); ev.stopImmediatePropagation(); ev.stopPropagation();
        e.err.textContent = 'Please attach a screenshot or PDF of your degree certificate or diploma, or change how the degree was completed.';
        e.err.hidden = false;
        e.file.closest('.dfx-field').scrollIntoView({ block: 'center', behavior: 'smooth' });
        try { e.file.focus({ preventScroll: true }); } catch (x) {}
        return;
      }
    }
    var lines = [];
    list.forEach(function (e) {
      if (e.mode && e.mode.value && e.mode.value !== e.modeInit) lines.push(e.label + ' study mode: ' + e.mode.value);
      if (e.title && e.title.value.trim() && e.title.value.trim() !== e.titleInit) lines.push(e.label + ' thesis title: ' + e.title.value.trim());
      if (e.file && e.file.files && e.file.files.length) lines.push(e.label + ' degree certificate attached');
    });
    var notes = form.querySelector('#db-sf-notes') || Array.prototype.slice.call(form.querySelectorAll('textarea')).pop();
    if (notes) {
      var v = String(notes.value || '').replace(/\n*\[Degree details\][\s\S]*$/, '');
      notes.value = lines.length ? (v ? v + '\n\n' : '') + '[Degree details] ' + lines.join('. ') + '.' : v;
    }
  }, true);
  document.addEventListener('scholar-form-ready', function (ev) {
    var form = ev.target, modal = document.getElementById('db-submit-modal');
    if (form && form.id === 'db-submit-form') enhanceForm(form, { sid: modal && modal.dataset.scholarId, fillYear: true });
  }, true);
  // Map popup helper (B2): true when the scholar's Master's at this university
  // is recorded as coursework in the Master file. Loads the data on first use.
  function courseworkMastersRow(sid, uni) {
    sid = String(sid || '').toUpperCase();
    if (!D) { load().catch(function () {}); return null; }
    var ms = (bySid[sid] || []).filter(function (g) { return stage(g) === 'ms'; });
    if (!ms.length) return null;
    var u = norm(uni), at = u ? ms.filter(function (g) { return norm(val(g, 'C_Uni name')) === u || norm(val(g, 'O_Uni name')) === u; }) : [];
    var rows = at.length ? at : ms;
    if (!at.length && !rows.every(function (g) { return mode(g) === 'cw'; })) return null;
    return rows.filter(function (g) { return mode(g) === 'cw'; })[0] || null;
  }
  function isCourseworkMasters(sid, uni) { return !!courseworkMastersRow(sid, uni); }
  // Degree name as shown on the Degrees tab ("Master of Business Analytics");
  // '' when the Master file only says "Master's".
  function courseworkMastersDegree(sid, uni) {
    var g = courseworkMastersRow(sid, uni);
    if (!g) return null;
    var q = val(g, 'Degree / Qualification');
    return /^(phd|phd doctorate|doctorate|master s|masters|master)$/.test(norm(q)) ? '' : q;
  }
  window.CountryDegrees = { enhanceForm: enhanceForm, isCourseworkMasters: isCourseworkMasters, courseworkMastersDegree: courseworkMastersDegree };

  var queued = false;
  var mo = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var added = muts[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        var n = added[j];
        if (n.nodeType === 1 && (n.matches('.db-scholar-card, .cpos-wrap, .cnews-wrap') ||
            (n.querySelector && n.querySelector('.db-scholar-card')))) {
          if (queued) return;
          queued = true;
          setTimeout(function () { queued = false; if (D) decorateAll(); else start(); }, 0);
          return;
        }
      }
    }
  });
  function boot() {
    mo.observe(document.body, { childList: true, subtree: true });
    if (document.querySelector('.db-scholar-card')) start();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
