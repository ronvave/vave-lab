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
  var NB = '\u2011'; // non-breaking hyphen
  var ROWS = [
    { h: 'Scholars and degrees', cls: 'a2t--sum', c: [
      ['pink', 'i-users', 'scholars', ADJ + ' scholars'],
      ['teal', 'md', 'md', 'Medical Doctors'],
      ['blue', 'i-cap', 'masters', 'Master\u2019s completed'],
      ['purple', 'i-cap', 'phd', 'PhDs completed']] },
    { h: 'Academic rank (ever held)', cls: 'a2t--pos', c: [
      ['teal', 'i-book', 'asstlec', '<span class="a2t-tight">Assistant Lecturers</span> and Tutors'],
      ['rust', 'i-book', 'lec', 'Lecturers'],
      ['olive', 'i-book', 'senlec', 'Senior Lecturers'],
      ['amber', 'i-book', 'asst', 'Assistant Professors'],
      ['blue', 'i-book', 'assoc', 'Associate Professors'],
      ['purple', 'i-book', 'prof', 'Professors']] },
    { h: 'University leadership (ever held)', cls: 'a2t--pos', c: [
      ['teal', 'i-building', 'head', 'Heads of School or Department'],
      ['rust', 'i-building', 'assocdean', 'Associate and Deputy Deans'],
      ['olive', 'i-building', 'dean', 'Deans'],
      ['amber', 'i-award', 'pvc', 'Pro and Deputy Vice' + NB + 'Chancellors'],
      ['blue', 'i-award', 'vc', 'Vice' + NB + 'Chancellors and Presidents'],
      ['purple', 'i-star', 'chancellor', 'Chancellors and Pro' + NB + 'Chancellors']] }
  ];

  function card(c, pos) {
    var icon = c[1] === 'md' ? '<img src="img/medical-doctor-icon.png" alt="">' : '<svg><use href="#' + c[1] + '"/></svg>';
    var one = pos && !/\s/.test(c[3]) ? ' a2t-one' : '';
    return '<div class="db-kpi db-kpi--solid db-kpi--' + c[0] + '">' +
      '<div class="db-kpi__icon" aria-hidden="true">' + icon + '</div>' +
      '<div class="db-kpi__body"><div class="db-kpi__num" data-a2t="' + c[2] + '">\u2014</div>' +
      '<div class="db-kpi__label' + one + '">' + c[3] + '</div></div>' +
      (pos ? '<div class="a2t-cur"><b data-a2t="' + c[2] + ':cur">\u2014</b><span>Current</span></div>' : '') + '</div>';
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

  function positions() {
    var CP = window.VaveCountryPositions; if (!CP) return;
    CP.load().then(function (P) {
      if (!P.rows.length) return; // nothing recorded yet is not the same as zero
      var ever = {}, cur = {};
      P.rows.forEach(function (r) {
        if (r.hide) return;
        (r.roles || []).forEach(function (k) {
          (ever[k] = ever[k] || {})[r.sid] = 1;
          if (r.cur) (cur[k] = cur[k] || {})[r.sid] = 1;
        });
      });
      ROWS.slice(1).forEach(function (row) {
        row.c.forEach(function (c) {
          set(c[2], Object.keys(ever[c[2]] || {}).length);
          set(c[2] + ':cur', Object.keys(cur[c[2]] || {}).length);
        });
      });
    }).catch(function () { /* dashes stay */ });
  }

  var done = false;
  function fill(master) {
    if (done) return; done = true;
    build(); roster(master); degrees(); positions();
  }
  build();
  window.addEventListener('vavelab:master-hydrated', function (e) { fill(e.detail && e.detail.master); });
  if (window.__masterHydrated && window.__vavelabDbState) fill(window.__vavelabDbState.master);
})();
