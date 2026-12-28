/* Panel A2 tally rows on every country dashboard: scholars and degrees,
 * academic rank and university leadership.
 *
 * Counts:
 *   scholars, medical doctors  scholars on this dashboard's roster
 *   Master's, PhDs             completed degrees, copied from the Panel B1
 *                              totals so the two panels always agree
 *   degrees (top row card)     Master's + PhDs, so the card equals the sum of
 *                              the two tiles beneath it
 *   ranks and leadership       unique scholars per role in the Positions
 *                              snapshot, same rules as "University careers":
 *                              ever held, with current holders in the strip
 *   country pills              current holders by country of the position. Each
 *                              person counts once per role, under their latest
 *                              current position, so pills add up to "Current"
 * Every number shows a dash until its data has loaded.
 *
 * Configured from its own <script> tag:
 *   data-adj     e.g. "iTaukei"  -> "iTaukei scholars"
 *   data-people  e.g. "Tongans"  -> "Scholars and degrees by Tongans"
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var ADJ = (me && me.dataset.adj) || '';
  var PEOPLE = (me && me.dataset.people) || ADJ;
  // Long names (over 12 letters) take three lines so they stay inside the card.
  var TITLE = ADJ.length > 12 ? ADJ.replace(/ (\S+)$/, ' <br>$1') : ADJ;
  var NB = '\u2011'; // non-breaking hyphen
  var ROWS = [
    { h: 'Scholars and degrees', cls: 'a2t--sum', c: [
      ['pink', 'i-users', 'scholars', TITLE + ' <br>scholars'],
      ['teal', 'md', 'md', 'Medical <br>Doctors'],
      ['blue', 'i-cap', 'masters', 'Master\u2019s <br>completed'],
      ['purple', 'i-cap', 'phd', 'PhDs <br>completed']] },
    { h: 'Academic rank (ever held)', cls: 'a2t--pos', c: [
      ['teal', 'i-book', 'asstlec', 'Assistant <br>Lecturers and <br>Tutors'],
      ['rust', 'i-book', 'lec', 'Lecturers'],
      ['olive', 'i-book', 'senlec', 'Senior <br>Lecturers'],
      ['amber', 'i-book', 'asst', 'Assistant <br>Professors'],
      ['blue', 'i-book', 'assoc', 'Associate <br>Professors'],
      ['purple', 'i-book', 'prof', 'Professors']] },
    { h: 'University leadership (ever held)', cls: 'a2t--pos', c: [
      ['teal', 'i-building', 'head', 'Heads of School <br>or Department'],
      ['rust', 'i-building', 'assocdean', 'Associate and <br>Deputy Deans'],
      ['olive', 'i-building', 'dean', 'Deans'],
      ['amber', 'i-award', 'pvc', 'Pro and Deputy <br>Vice' + NB + 'Chancellors'],
      ['blue', 'i-award', 'vc', 'Vice' + NB + 'Chancellors <br>and Presidents'],
      ['purple', 'i-star', 'chancellor', 'Chancellors and <br>Pro' + NB + 'Chancellors']] }
  ];

  function card(c, pos) {
    var icon = c[1] === 'md' ? '<img src="img/medical-doctor-icon.png" alt="">' : '<svg><use href="#' + c[1] + '"/></svg>';
    return '<div class="db-kpi db-kpi--solid db-kpi--' + c[0] + '">' +
      (pos ? '' : '<div class="db-kpi__icon" aria-hidden="true">' + icon + '</div>') +
      '<div class="db-kpi__body"><div class="db-kpi__num" data-a2t="' + c[2] + '">\u2014</div>' +
      '<div class="db-kpi__label"><span>' + c[3] + '</span></div></div>' +
      (pos ? '<div class="a2t-cur"><b data-a2t="' + c[2] + ':cur">\u2014</b><span class="a2t-cur__l">Current</span><div class="a2t-cc" data-a2t-cc="' + c[2] + '"></div></div>' : '') + '</div>';
  }

  function build() {
    var top = document.querySelector('.db-section--itaukei > .db-kpis');
    if (!top || document.querySelector('.a2t')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = ROWS.map(function (r) {
      return '<h3 class="a2t-h">' + r.h + ' by ' + PEOPLE + '</h3><div class="db-kpis a2t ' + r.cls + '">' +
        r.c.map(function (c) { return card(c, r.cls === 'a2t--pos'); }).join('') + '</div>';
    }).join('');
    var at = top;
    [].slice.call(wrap.children).forEach(function (n) { at.insertAdjacentElement('afterend', n); at = n; });
  }

  // Fills every copy, so single-scholar pages that clone Panel A2 stay in step.
  function set(k, n) {
    document.querySelectorAll('[data-a2t="' + k + '"]').forEach(function (e) {
      var t = typeof n === 'number' ? n.toLocaleString() : n;
      if (e.textContent !== t) e.textContent = t;
      e.classList.toggle('a2t-big', t.length > 2); // three digits: smaller number
    });
  }

  function roster(master) {
    var ids = {}, md = {};
    ((master && master.scholars) || []).forEach(function (s) {
      var id = String(s['Scholar ID'] || '').trim(); if (!id) return;
      ids[id] = 1;
      if (/^(true|yes|y|1|x)$/i.test(String(s['Medical Doctor'] == null ? '' : s['Medical Doctor']).trim())) md[id] = 1;
    });
    if (!Object.keys(ids).length) return;
    set('scholars', Object.keys(ids).length);
    set('md', Object.keys(md).length);
  }

  var deg = {};
  function degrees() {
    [['masters', 'masters'], ['phd', 'phd']].forEach(function (p) {
      var src = document.querySelector('[data-b2-kpi="' + p[0] + '"]'); if (!src) return;
      var copy = function () {
        var t = src.textContent.trim();
        if (!/^[\d,]+$/.test(t)) return;
        set(p[1], deg[p[1]] = Number(t.replace(/,/g, '')));
        if ('masters' in deg && 'phd' in deg) set('degrees', deg.masters + deg.phd);
      };
      copy();
      new MutationObserver(copy).observe(src, { childList: true, characterData: true, subtree: true });
    });
  }

  // One fixed colour per country on every dashboard, as [background, lettering];
  // any other country is grey. USA and China are near-identical reds by choice,
  // so China keeps yellow lettering to tell them apart.
  var PILL = {
    FJI: ['#6adffc', '#06264a'],
    NZL: ['#111111', '#ffffff'],
    AUS: ['#ffd100', '#003d1c'],
    USA: ['#db2616', '#ffffff'],
    CHN: ['#ee1c25', '#ffff00'],
    GBR: ['#1f3df5', '#ffffff'],
    GUM: ['#a21cf0', '#ffffff'],
    FSM: ['#00c9a7', '#06264a'],
    PNG: ['#ff8a00', '#1a0d00'],
    WSM: ['#ff3fa4', '#1f0012'],
    TON: ['#8a0f45', '#ffffff'],
    SLB: ['#008a2e', '#ffffff'],
    VUT: ['#a8f000', '#142600'],
    COK: ['#006d77', '#ffffff'],
    ASM: ['#4a148c', '#ffffff'],
    PLW: ['#0086d6', '#000000'],
    CAN: ['#ffffff', '#c4001a'],
    JPN: ['#ffb8d9', '#7a0030']
  };
  var GREY = ['#56606b', '#ffffff'];

  function pill(text, title, c) {
    var e = document.createElement('span');
    e.className = 'a2t-pill'; e.textContent = text; e.title = title; e.style.background = c[0]; e.style.color = c[1];
    if (c[0] === '#ffffff') e.style.boxShadow = 'inset 0 0 0 1.5px ' + c[1]; // white pill needs an outline
    return e;
  }

  // byP: scholar -> their latest current position in this role
  function pills(k, byP, code) {
    var n = {}, name = {};
    Object.keys(byP).forEach(function (sid) {
      var c = String(byP[sid].country || '').trim();
      var id = !c ? 'N/R' : (code(c) || c.slice(0, 3).toUpperCase());
      n[id] = (n[id] || 0) + 1; name[id] = name[id] || c || 'Country not recorded';
    });
    var L = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || a.localeCompare(b); });
    var top = L.length > 4 ? L.slice(0, 3) : L, rest = L.slice(top.length);
    document.querySelectorAll('[data-a2t-cc="' + k + '"]').forEach(function (box) {
      box.textContent = '';
      box.classList.toggle('a2t-cc--four', L.length > 3);
      top.forEach(function (id) { box.appendChild(pill(id + ': ' + n[id], name[id] + ': ' + n[id], PILL[id] || GREY)); });
      if (rest.length) box.appendChild(pill('+' + rest.length + ' more', rest.map(function (id) { return name[id] + ': ' + n[id]; }).join(', '), GREY));
    });
  }

  // Cream strips side by side share the tallest one's height.
  function level() {
    document.querySelectorAll('.a2t--pos').forEach(function (row) {
      var S = [].slice.call(row.querySelectorAll('.a2t-cur')), by = {};
      S.forEach(function (e) { e.style.minHeight = ''; });
      S.forEach(function (e) {
        var y = Math.round(e.parentNode.getBoundingClientRect().top);
        (by[y] = by[y] || []).push(e);
      });
      Object.keys(by).map(function (y) {
        return [by[y], Math.max.apply(null, by[y].map(function (e) { return e.offsetHeight; }))];
      }).forEach(function (g) { if (g[1]) g[0].forEach(function (e) { e.style.minHeight = g[1] + 'px'; }); });
    });
  }
  function watch() {
    level();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(level);
    if (!window.ResizeObserver) { window.addEventListener('resize', level); return; }
    var w = 0, row = document.querySelector('.a2t--pos'); if (!row) return;
    new ResizeObserver(function () {
      if (row.clientWidth !== w) { w = row.clientWidth; requestAnimationFrame(level); }
    }).observe(row);
  }

  function year(r) { return parseInt(r.start || r.end, 10) || 0; }

  function positions() {
    var CP = window.VaveCountryPositions; if (!CP) return;
    CP.load().then(function (P) {
      if (!P.rows.length) return; // nothing recorded yet is not the same as zero
      var ever = {}, cur = {};
      P.rows.forEach(function (r) {
        if (r.hide) return;
        (r.roles || []).forEach(function (k) {
          (ever[k] = ever[k] || {})[r.sid] = 1;
          if (!r.cur) return;
          var C = cur[k] = cur[k] || {}, o = C[r.sid];
          if (!o || year(r) > year(o)) C[r.sid] = r;
        });
      });
      ROWS.slice(1).forEach(function (row) {
        row.c.forEach(function (c) {
          set(c[2], Object.keys(ever[c[2]] || {}).length);
          set(c[2] + ':cur', Object.keys(cur[c[2]] || {}).length);
          pills(c[2], cur[c[2]] || {}, CP.code || function () { return ''; });
        });
      });
      watch();
    }).catch(function () { /* dashes stay */ });
  }

  var done = false;
  function fill(master) {
    if (done) return; done = true;
    build(); roster(master); degrees(); positions();
  }
  build();
  window.addEventListener('vavelab:master-hydrated', function (e) { fill(e.detail && e.detail.master); });
  // Single-scholar shared pages stop before the full dashboard hydrates; they
  // send this once the copied Panel A2 is on the page.
  window.addEventListener('vavelab:profile-ready', function (e) { fill(e.detail && e.detail.master); });
  if (window.__vavelabProfileMaster) fill(window.__vavelabProfileMaster);
  if (window.__masterHydrated && window.__vavelabDbState) fill(window.__vavelabDbState.master);
})();
