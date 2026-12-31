/* Scholar List view (2026-12-31).
 *
 * Adds a Cards | List switch to the scholar profiles panel: Panel F on every
 * country dashboard and Panel D (Regional Scholar Directory) on the regional
 * dashboard. Cards stays the default on every load. The list uses the same
 * filtered rows as the cards; sorting covers every filtered scholar, not just
 * the page on screen. Clicking a name opens that scholar's normal card under
 * the row, so tabs, Share and Update info keep working.
 *
 * Country pages: renderLeaders() calls ScholarListView.country({...}) and skips
 * the cards when it returns true. data-local on the script tag names the
 * country's own location column; data-male-label / data-female-label are
 * optional (Hawaiʻi). Regional: js/pacific-scholars-directory.js uses bar(),
 * sort(), table() and wire() directly.
 *
 * Panels that jump to a scholar card (B1, B5, D, news, ?scholar= links) type
 * the name into the panel's search box from code. That switches the panel back
 * to Cards first, so the card they look for is always drawn.
 */
(function () {
  'use strict';
  var script = document.currentScript;
  var attr = function (n, d) { return (script && script.getAttribute(n)) || d; };
  var LOCAL = attr('data-local', 'Province'), MALE = attr('data-male-label', 'Male'), FEMALE = attr('data-female-label', 'Female');
  var PAGE = 50;
  var str = function (v) { return String(v == null ? '' : v).trim(); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fold = function (s) { return str(s).normalize('NFD').replace(/[\u0300-\u036f\u02bb\u02bc\u2018\u2019'`]/g, '').toLowerCase(); };
  var clean = function (v) { var t = str(v); return /^(unclassified|unknown.*|unspecified|not recorded|n\/a|none|-|\u2014)$/i.test(t) ? '' : t; };
  var NA = '<span class="slv-na">Not recorded</span>';

  var ICON = {
    cards: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 4h8v7H3V4zm10 0h8v7h-8V4zM3 13h8v7H3v-7zm10 0h8v7h-8v-7z"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 5h2v2H3V5zm4 0h14v2H7V5zM3 11h2v2H3v-2zm4 0h14v2H7v-2zm-4 6h2v2H3v-2zm4 0h14v2H7v-2z"/></svg>',
    cap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3zm-6.82 9.62v3.87C6.94 18.06 9.3 19 12 19s5.06-.94 6.82-2.51v-3.87L12 16.34l-6.82-3.72z"/></svg>',
    sort: '<svg class="slv-sort" viewBox="0 0 10 14" aria-hidden="true"><path class="up" d="M5 1 9 6H1z"/><path class="dn" d="M5 13 1 8h8z"/></svg>'
  };
  // University and workplace country pills, same colours as the B1 and Panel D lists.
  var PILL = { US: ['#F6BB1F', '#1a1206'], NZ: ['#1E8AE0', '#fff'], AU: ['#F07A3A', '#1a0b04'], UK: ['#6A47C9', '#fff'], FJ: ['#3BB273', '#04140b'], CA: ['#E0393E', '#fff'], PG: ['#8B4A22', '#fff'], MT: ['#8FA3BF', '#0b1626'], FR: ['#4F6BED', '#fff'] };
  var FLAGS = ' ae as at au be br ca ch ck cn cu de dk es fj fm fr gb gu id ie in it jp ke ki kr mh mt my nc nl no nr nu nz pf pg ph pw sb se sg th to tv tw us vu ws za ';
  function place(cc, name) {
    var iso = str(cc).toLowerCase(); if (!/^[a-z]{2}$/.test(iso)) return ['', ''];
    var k = iso === 'gb' ? 'UK' : iso.toUpperCase(), c = PILL[k];
    if (!c) { var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) % 360; c = ['hsl(' + h + ',55%,62%)', '#0b1626']; }
    var src = FLAGS.indexOf(' ' + iso + ' ') >= 0 ? 'img/regional/flags-uni/' + iso + '.png' : 'https://flagcdn.com/w80/' + iso + '.png';
    return ['<img class="slv-flag" src="' + src + '" alt="" title="' + esc(name) + '" width="34" height="23" loading="lazy">',
      '<b class="slv-cc" style="background:' + c[0] + ';color:' + c[1] + '" title="' + esc(name) + '">' + k + '</b>'];
  }
  // Black or white lettering, whichever reads better on the pill colour.
  function ink(hex) {
    var m = /^#([0-9a-f]{6})$/i.exec(str(hex)); if (!m) return '#111';
    var l = [0, 2, 4].map(function (i) { var v = parseInt(m[1].substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    var y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    return (y + 0.05) / 0.056 > 1.05 / (y + 0.05) ? '#111' : '#fff';
  }
  var DEG = { phd: ['PhD', 6], doc: ['Doctorate', 5], masters: ["Master's", 4], md: ['Medical doctor', 3], phdip: ['PhD in progress', 2], mip: ["Master's in progress", 1] };
  function degPill(r) {
    if (!DEG[r.deg]) return NA;
    var lvl = r.deg === 'phd' || r.deg === 'doc' || r.deg === 'phdip' ? 'phd' : 'masters';
    var g = r.gender === 'male' || r.gender === 'female' ? r.gender : 'none';
    return '<span class="slv-deg slv-deg--' + g + ' slv-deg--' + lvl + '">' + ICON.cap + esc((g !== 'none' && r.glab ? r.glab + ' ' : '') + (g !== 'none' && r.glab && r.deg === 'md' ? 'medical doctor' : DEG[r.deg][0])) + '</span>';
  }

  // Columns. num columns sort highest first; blanks always go last.
  function columns(first, position) {
    return [['name', 'Scholar'], ['loc', first], ['deg', 'Highest degree', 1], ['field', 'Field']].concat(position ? [['role', 'Position']] : [],
      [['inst', 'Works at'], ['pubs', 'Publications', 1], ['fa', 'First-authored', 1]]);
  }
  function key(r, k) {
    if (k === 'deg') return DEG[r.deg] ? DEG[r.deg][1] : null;
    if (k === 'pubs' || k === 'fa') return r[k];
    if (k === 'name') return fold(r.bare || r.name);
    if (k === 'loc') return fold(r.loc && r.loc.text) || null;
    return fold(r[k]) || null;
  }
  // items stay in their incoming order (publications, or relevance) for ties.
  function sort(items, s) {
    if (!s || !s.key) return items;
    return items.map(function (r, i) { return [key(r, s.key), i, r]; }).sort(function (a, b) {
      if (a[0] == null || b[0] == null) return (a[0] == null) - (b[0] == null) || a[1] - b[1];
      var c = typeof a[0] === 'number' ? a[0] - b[0] : a[0].localeCompare(b[0]);
      return s.dir * c || a[1] - b[1];
    }).map(function (x) { return x[2]; });
  }
  function next(s, k) {
    var num = k === 'pubs' || k === 'fa' || k === 'deg';
    return s && s.key === k ? { key: k, dir: -s.dir } : { key: k, dir: num ? -1 : 1 };
  }
  var LABEL = { name: 'name', deg: 'highest degree', field: 'field', role: 'position', inst: 'workplace', pubs: 'publications', fa: 'first-authored publications' };
  function caption(s, locLabel) {
    var num = s.key === 'pubs' || s.key === 'fa' || s.key === 'deg';
    return 'Sorted by ' + (s.key === 'loc' ? locLabel.toLowerCase() : LABEL[s.key]) + ', ' + (num ? (s.dir < 0 ? (s.key === 'deg' ? 'highest first' : 'most first') : (s.key === 'deg' ? 'lowest first' : 'fewest first')) : (s.dir > 0 ? 'A to Z' : 'Z to A'));
  }
  function table(items, o) {
    var on = o.sort || {};
    var head = o.cols.map(function (c) {
      var act = on.key === c[0], st = act ? (on.dir > 0 ? 'ascending' : 'descending') : 'none', n = c[0] === 'pubs' || c[0] === 'fa';
      return '<th scope="col"' + (n ? ' class="slv-n"' : '') + ' aria-sort="' + st + '"><button type="button" data-slv-sort="' + c[0] + '" class="' + (act ? 'is-' + st : '') + '" title="Sort by ' + esc(c[1].toLowerCase()) + '">' + esc(c[1]) + ICON.sort + '</button></th>';
    }).join('');
    var cell = {
      name: function (r) {
        var w = str(r.bare || r.name).split(/\s+/).filter(function (x) { return /^\p{L}/u.test(x); });
        var ini = w.length ? (w[0][0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase() : '?';
        return '<td><span class="slv-s"><span class="slv-ph">' + esc(ini) + (r.photo ? '<img src="' + esc(r.photo) + '" alt="" width="36" height="36" loading="lazy" referrerpolicy="no-referrer">' : '') + '</span><a href="' + esc(r.href) + '" data-slv-open="' + esc(r.id) + '" aria-expanded="false" title="Open this scholar\u2019s card">' + esc(r.name) + '</a></span></td>';
      },
      loc: function (r) {
        var l = r.loc; if (!l || !l.text) return '<td>' + NA + '</td>';
        return '<td>' + (l.flag ? '<span class="slv-c"><img src="' + esc(l.flag) + '" alt="" width="36" height="24" loading="lazy">' + esc(l.text) + '</span>'
          : '<span class="slv-loc" style="background:' + esc(l.bg || '#dfe7ee') + ';color:' + ink(l.bg) + '">' + esc(l.text) + '</span>') + '</td>';
      },
      deg: function (r) { return '<td>' + degPill(r) + '</td>'; },
      field: function (r) { return '<td class="slv-t">' + (r.field ? '<span class="slv-cl" title="' + esc(r.field) + '">' + esc(r.field) + '</span>' : NA) + '</td>'; },
      role: function (r) { return '<td class="slv-t">' + (r.role ? '<span class="slv-cl" title="' + esc(r.role) + '">' + esc(r.role) + '</span>' : NA) + '</td>'; },
      inst: function (r) { if (!r.inst) return '<td>' + NA + '</td>'; var p = place(r.cc, r.country); return '<td><span class="slv-w">' + p[0] + '<span>' + esc(r.inst) + '</span>' + p[1] + '</span></td>'; },
      pubs: function (r) { return '<td class="slv-n">' + r.pubs + '</td>'; },
      fa: function (r) { return '<td class="slv-n">' + r.fa + '</td>'; }
    };
    var body = items.map(function (r, i) { return '<tr class="slv-row' + (i % 2 ? ' is-alt' : '') + '">' + o.cols.map(function (c) { return cell[c[0]](r); }).join('') + '</tr>'; }).join('');
    return '<div class="slv-box" tabindex="0" role="region" aria-label="Scholar list"><table class="slv"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  // o: open (Set of ids), card(id) -> element, onSort(key)
  function wire(host, o) {
    host.querySelectorAll('.slv-ph img').forEach(function (i) { i.addEventListener('error', function () { i.remove(); }, { once: true }); });
    var link = function (id) { return host.querySelector('[data-slv-open="' + CSS.escape(id) + '"]'); };
    var show = function (a) {
      var tr = a.closest('tr'), id = a.getAttribute('data-slv-open'), el = o.card(id); if (!el) return;
      var x = document.createElement('tr'), td = document.createElement('td'), wrap = document.createElement('div'), b = document.createElement('button');
      x.className = 'slv-open'; td.colSpan = tr.children.length; wrap.className = 'slv-cardwrap';
      b.type = 'button'; b.className = 'slv-close'; b.textContent = 'Close'; b.setAttribute('aria-label', 'Close this card');
      b.addEventListener('click', function () { hide(a); a.focus(); });
      wrap.appendChild(el); td.appendChild(wrap); td.appendChild(b); x.appendChild(td); tr.after(x);
      a.setAttribute('aria-expanded', 'true'); tr.classList.add('is-open'); o.open.add(id);
    };
    var hide = function (a) {
      var tr = a.closest('tr'), x = tr.nextElementSibling;
      if (x && x.classList.contains('slv-open')) x.remove();
      a.setAttribute('aria-expanded', 'false'); tr.classList.remove('is-open'); o.open.delete(a.getAttribute('data-slv-open'));
    };
    Array.from(o.open).forEach(function (id) { var a = link(id); if (a) show(a); else o.open.delete(id); });
    host.querySelector('.slv').addEventListener('click', function (e) {
      var s = e.target.closest('[data-slv-sort]'); if (s) { o.onSort(s.getAttribute('data-slv-sort')); return; }
      var a = e.target.closest('[data-slv-open]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (a.getAttribute('aria-expanded') === 'true') hide(a); else show(a);
    });
  }
  function bar(mode) {
    return '<span class="slv-seg" role="tablist" aria-label="Scholar view">' + [['cards', 'Cards'], ['list', 'List']].map(function (m) {
      return '<button type="button" role="tab" aria-selected="' + (mode === m[0]) + '" data-slv-mode="' + m[0] + '">' + ICON[m[0]] + m[1] + '</button>';
    }).join('') + '</span>';
  }

  // ---------------------------------------------------------------- country
  var UI = { mode: 'cards', sort: null, open: new Set(), last: '' };
  var shared = function () { return /[?&]p=/.test(location.search) || Object.keys(window).some(function (k) { return /^__\w+SharedScholar$/.test(k) && window[k]; }); };
  document.addEventListener('input', function (e) {
    if (!e.isTrusted && UI.mode === 'list' && e.target && e.target.matches && e.target.matches('[data-scholar-name-search]')) UI.mode = 'cards';
  }, true);

  function gnorm(v) {
    var g = fold(v);
    if (/^(male|m|tangata|tane|kane)$/.test(g)) return 'male';
    if (/^(female|f|fefine|fafine|wahine)$/.test(g)) return 'female';
    return '';
  }
  var cache = { m: null };
  function lookups(master) {
    if (cache.m === master && cache.n === (master.gradDegrees || []).length) return cache;
    cache = { m: master, n: (master.gradDegrees || []).length, s: new Map(), d: new Map(), f: new Map() };
    (master.scholars || []).forEach(function (s) { cache.s.set(str(s['Scholar ID']), s); });
    (master.gradDegrees || []).forEach(function (g) {
      var v = str(g['Degree Stage'] || g.Stage || g['Degree Level']), c = str(g['Completion Status']), id = str(g['Scholar ID']);
      if (/^excluded$/i.test(str(g['Verification Status']))) return;
      var lv = /professional/i.test(v) ? 'doc' : /phd|doctor/i.test(v) ? 'phd' : /master/i.test(v) ? 'masters' : ''; if (!lv) return;
      var k = /^(completed|awarded)/i.test(c) ? lv : /in progress/i.test(c) ? (lv === 'masters' ? 'mip' : 'phdip') : ''; if (!k) return;
      var cur = cache.d.get(id); if (!cur || DEG[k][1] > DEG[cur][1]) { cache.d.set(id, k); var fd = clean(g['Field / Discipline'] || g['Field/Discipline']); if (fd) cache.f.set(id, fd); }
    });
    return cache;
  }
  // o: grid, rows, state, card, colour(row), local(row), country(row), iso, pager, rerender
  function country(o) {
    var grid = o.grid, panel = grid.parentNode, box = panel.querySelector('.slv-bar');
    if (shared()) { if (box) box.remove(); UI.mode = 'cards'; grid.classList.remove('is-list'); return false; }
    if (!box) {
      box = document.createElement('div'); box.className = 'slv-bar'; panel.insertBefore(box, grid);
      box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-slv-mode]'); if (!b || b.getAttribute('data-slv-mode') === UI.mode) return;
        UI.mode = b.getAttribute('data-slv-mode'); UI.open.clear(); UI.go.state.scholarPage = 1; UI.go.rerender();
        var f = box.querySelector('[data-slv-mode="' + UI.mode + '"]'); if (f) f.focus({ preventScroll: true });
      });
    }
    UI.go = o;
    var list = UI.mode === 'list', n = o.rows.length, size = list ? PAGE : o.pageSize;
    var hint = panel.querySelector('.db-leaderboard__hint');
    if (hint) { if (!hint.dataset.cards) hint.dataset.cards = hint.textContent; hint.textContent = list ? 'Click a name to open that scholar\u2019s card.' : hint.dataset.cards; }
    var pages = Math.max(1, Math.ceil(n / size)); if (o.state.scholarPage > pages) o.state.scholarPage = pages;
    var from = (o.state.scholarPage - 1) * size, rel = !!str(o.state.scholarKeywordSearch);
    var s = UI.sort || (rel ? null : { key: 'pubs', dir: -1 });
    box.innerHTML = bar(UI.mode) + '<span class="slv-count" aria-live="polite">' + (n ? 'Showing ' + (from + 1).toLocaleString() + '\u2013' + Math.min(n, from + size).toLocaleString() + ' of ' + n.toLocaleString() + (n === 1 ? ' scholar' : ' scholars') : 'No scholars match these filters') + '</span>' +
      '<span class="slv-cap">' + (list && s ? caption(s, LOCAL) : rel ? 'Sorted by relevance' : 'Sorted by publications, most first') + '</span>';
    grid.classList.toggle('is-list', list);
    if (!list) return false;
    var L = lookups(o.state.master || {}), byId = new Map();
    var items = o.rows.map(function (r, i) {
      var id = str(r.scholarId).toUpperCase() || 'row-' + i, m = L.s.get(str(r.scholarId)) || {}, parts = str(r.name).split(',');
      var first = r.first || str(parts[1]), last = r.last || str(parts[0]), bare = (first + ' ' + last).trim(), g = gnorm(m.Gender || r.gender), c = str(o.country(r));
      byId.set(id, r);
      return { id: id, name: ((r.salutation ? r.salutation + ' ' : '') + bare).trim(), bare: bare, photo: str(r.photo), href: location.pathname + '?scholar=' + encodeURIComponent(str(r.scholarId)) + '&name=' + encodeURIComponent(bare),
        gender: g, glab: g === 'male' ? MALE : g === 'female' ? FEMALE : '', deg: L.d.get(str(r.scholarId)) || (/^(yes|true|1)$/i.test(str(m['Medical Doctor'])) ? 'md' : ''),
        loc: { text: clean(o.local(r)), bg: o.colour(r) }, field: clean(m['Primary Discipline / Field']) || L.f.get(str(r.scholarId)) || '', inst: clean(r.institution), country: c, cc: o.iso[c] || '',
        pubs: Number(r.total) || 0, fa: Number(r.firstAuthored) || 0 };
    });
    // The rows arrive in publications (or relevance) order already.
    var shown = (UI.sort ? sort(items, UI.sort) : items).slice(from, from + size);
    var old = grid.querySelector('.slv-box'), sig = [o.state.scholarPage, n, s && s.key, s && s.dir].join('|'), top = old && UI.last === sig ? old.scrollTop : 0;
    UI.last = sig;
    grid.innerHTML = shown.length ? table(shown, { cols: columns(LOCAL, false), sort: s }) : '<p class="slv-empty">No scholars match these filters.</p>';
    if (shown.length) {
      wire(grid, { open: UI.open, card: function (id) { var r = byId.get(id); return r ? o.card(r) : null; }, onSort: function (k) {
        UI.sort = next(s, k); UI.open.clear(); o.state.scholarPage = 1; o.rerender();
        var f = grid.querySelector('[data-slv-sort="' + k + '"]'); if (f) f.focus({ preventScroll: true });
      } });
      grid.querySelector('.slv-box').scrollTop = top;
    }
    o.pager(n, pages);
    return true;
  }
  window.ScholarListView = { PAGE: PAGE, country: country, bar: bar, table: table, wire: wire, sort: sort, next: next, caption: caption, columns: columns };
})();
