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
 *   PhD       "Thesis link needed"
 *   Master's  "Thesis link needed, or confirm if by coursework" (blinking;
 *             not shown when the Study Mode is coursework)
 * Degrees still in progress get no flag. Coursework degrees are not
 * publications, so card publication counts are unchanged.
 *
 * Configured from its own <script> tag:
 *   data-src  snapshot URL (plaintext name; the gate maps it to .enc)
 *   data-pubs Publications snapshot; a thesis title links to the matching
 *             thesis record's URL or DOI (matched by Thesis Publication ID,
 *             or by scholar and title). No link when no record matches.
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
  function thesisLink(g) {
    var id = val(g, 'Thesis Publication ID');
    if (id && THESIS.id[id]) return THESIS.id[id];
    var t = norm(val(g, 'Thesis / Research Title'));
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
    'nauru': 'NRU', 'cook islands': 'COK', 'niue': 'NIU', 'marshall islands': 'MHL', 'palau': 'PLW', 'federated states of micronesia': 'FSM',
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

  function stage(g) {
    var s = val(g, 'Degree Stage');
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
      var lab = st === 'phd' ? 'PhD /<br>Doctorate' : 'Master\u2019s';
      var uni = val(g, 'C_Uni name'), yr = year(g);
      var cc = iso3(val(g, 'Country'));
      var head = (uni ? '<b>' + esc(uni) + '</b>' + (cc ? ' <span class="cdeg-cc" title="' + esc(val(g, 'Country')) + '">' + cc + '</span>' : '') : '') + (uni && yr ? ' \u00b7 ' : '') + (yr ? esc(yr) : '');
      var q = val(g, 'Degree / Qualification');
      if (/^(phd|phd doctorate|doctorate|master s|masters|master)$/.test(norm(q))) q = ''; // same as the stage block
      var t = val(g, 'Thesis / Research Title'), tl = t ? thesisLink(g) : '';
      // No thesis link: PhDs are by research, so ask for the link; a Master's
      // may be by coursework, so ask for the link or a coursework confirmation.
      // Degrees still in progress have no thesis yet, so they get no flag.
      var md = mode(g), flag = '', ip = inProgress(g);
      if (ip) flag = '';
      else if (!tl && st === 'phd') flag = '<button type="button" class="cdeg-flag" data-cdeg-flag title="Add the thesis link through Update info">Thesis link needed</button>';
      else if (!tl && st === 'ms' && md !== 'cw' && md !== 'cwr') flag = '<button type="button" class="cdeg-flag is-blink" data-cdeg-flag title="Add the thesis link, or confirm the degree was by coursework, through Update info">Thesis link needed, or confirm if by coursework</button>';
      return '<li class="cdeg-item is-' + st + '"><div class="cdeg-item__stage">' + CAP + '<span>' + lab + '</span></div>' +
        '<div class="cdeg-item__body">' + (head ? '<div class="cdeg-item__head">' + head + '</div>' : '') +
        flag +
        (q ? '<div class="cdeg-item__qual">' + esc(q) + '</div>' : '') +
        (t ? '<div class="cdeg-item__thesis">' + (tl ? '<a href="' + esc(tl) + '" target="_blank" rel="noopener" title="Open the thesis">' + esc(t) + '</a>' : esc(t)) + '</div>' : '') +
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
