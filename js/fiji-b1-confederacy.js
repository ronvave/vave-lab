/* Fiji Panel B1, "By Confederacy & Province" view (Dec 2026).
   Three confederacies, separate Rotuma and Untagged boxes, and a By Province
   table with positions and two dropdowns (provinces; completed / in progress /
   both). The dropdowns change only the By Province table and the note.

   Scholars are matched to their province by Scholar ID, never by name.
   Completed degrees are every one in the database: those on the B1 map
   (itaukei-master-worldpoints.json) plus its `unplaced` list, which has no
   known university yet or is kept off the map. In-progress ones come from
   the Graduate Degrees rows. */
(function () {
  'use strict';

  var CONF = {
    Tovata: { color: '#FFC928', provinces: ['Bua', 'Cakaudrove', 'Lau', 'Macuata'] },
    Burebasaga: { color: '#FF3358', provinces: ['Kadavu', 'Nadroga/Navosa', 'Namosi', 'Rewa', 'Serua'] },
    Kubuna: { color: '#00C8FF', provinces: ['Ba', 'Lomaiviti', 'Naitasiri', 'Ra', 'Tailevu'] }
  };
  var CONFS = Object.keys(CONF);
  var ROTUMA = 'Rotuma', ROTUMA_COLOR = '#8f9fb8';
  var CONF_OF = {};
  CONFS.forEach(function (c) { CONF[c].provinces.forEach(function (p) { CONF_OF[p] = c; }); });
  var PROVINCES = Object.keys(CONF_OF);
  var AREAS = PROVINCES.concat(ROTUMA);
  var STATUS = { done: 'Completed degrees', prog: 'In progress', both: 'Both' };
  var COLS = { name: 'Province', masters: 'Master’s', phd: 'PhD', total: 'Total' };
  var IMG = 'img/fiji/b1/';
  var SORT_ICON = '<svg class="b2t__sort-icon" viewBox="0 0 10 14" aria-hidden="true">' +
    '<path class="b2t__sort-up" d="M5 1 9 5.5H1z"/><path class="b2t__sort-down" d="M5 13 1 8.5h8z"/></svg>';
  var CHEV = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';

  // Choices survive switching to another view and back.
  var st = {
    sel: new Set(AREAS), status: 'done', open: '', expanded: new Set(),
    prov: { key: 'total', dir: 'desc' }, conf: { key: 'total', dir: 'desc' }
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ordinal(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function stageOf(s) { return /master/i.test(s || '') ? 'masters' : (/phd|doctor/i.test(s || '') ? 'phd' : ''); }
  function blank() { return { masters: 0, phd: 0 }; }

  // -> { done: {area: {masters, phd}}, prog: {...}, untagged: {masters, phd},
  //      people: {rotuma, untagged} (scholars on this dashboard, not degrees) }, or null
  function count(master) {
    var points = master && master.masterWorldPoints && master.masterWorldPoints.worldPoints;
    if (!Array.isArray(points) || !points.length || !Array.isArray(master.scholars)) return null;
    var provinceById = new Map(master.scholars.map(function (s) {
      return [String(s['Scholar ID'] || '').trim(), String(s['Province Paternal'] || '').trim()];
    }));
    var out = { done: {}, prog: {}, untagged: blank(), people: { rotuma: 0, untagged: 0 } };
    provinceById.forEach(function (p) {
      if (p === ROTUMA) out.people.rotuma += 1;
      else if (!CONF_OF[p]) out.people.untagged += 1;
    });
    AREAS.forEach(function (a) { out.done[a] = blank(); out.prog[a] = blank(); });
    points.concat({ degrees: master.masterWorldPoints.unplaced }).forEach(function (p) {
      (p.degrees || []).forEach(function (d) {
        var stage = stageOf(d.stage);
        if (!stage) return;
        (out.done[provinceById.get(String(d.scholarId || '').trim())] || out.untagged)[stage] += 1;
      });
    });
    (master.gradDegrees || []).forEach(function (g) {
      var stage = stageOf(g['Degree Stage']);
      if (!stage || !/^(in progress|current|ongoing)/i.test(String(g['Completion Status'] || '').trim())) return;
      var row = out.prog[provinceById.get(String(g['Scholar ID'] || '').trim())];
      if (row) row[stage] += 1;
    });
    return out;
  }

  function sortRows(rows, s) {
    var m = s.dir === 'asc' ? 1 : -1;
    return rows.sort(function (a, b) {
      if (s.key === 'name') return m * a.name.localeCompare(b.name);
      return m * (a[s.key] - b[s.key]) || b.total - a.total || a.name.localeCompare(b.name);
    });
  }
  function head(table, first, s) {
    var cols = [['name', first], ['masters', COLS.masters], ['phd', COLS.phd], ['total', COLS.total]];
    return '<div class="b2t__head" role="row">' +
      (table === 'prov' ? '<span class="b2t__th b2t__th--posn" role="columnheader" title="Position">Posn</span>' : '') +
      cols.map(function (c) {
        var on = s.key === c[0];
        return '<button type="button" role="columnheader" class="b2t__th b2t__th--' + c[0] + (on ? ' is-sorted is-' + s.dir : '') +
          '" data-fb1-sort="' + table + ':' + c[0] + '" aria-sort="' + (on ? s.dir + 'ending' : 'none') + '" title="Sort by ' + c[1] + '"><span>' +
          c[1] + '</span>' + SORT_ICON + '</button>';
      }).join('') + '</div>';
  }
  function rowHtml(r, posn) {
    return '<div class="b2t__row b2t__row--group" role="row">' +
      (posn == null ? '' : '<span class="fb1-posn">' + posn + '</span>') +
      '<span class="b2t__name-cell b2t__group-name"><span class="b2t__swatch" aria-hidden="true" style="background:' + r.color + '"></span>' + (r.name === ROTUMA ? '<em style="font-style:italic">*' + ROTUMA + '</em>' : esc(r.name)) + '</span>' +   // Rotuma is not exactly a province
      '<span class="b2t__num">' + r.masters + '</span><span class="b2t__num">' + r.phd + '</span><span class="b2t__total">' + r.total + '</span></div>';
  }
  function tables(rows, headHtml, rowFn) {
    var half = Math.ceil(rows.length / 2);
    return [rows.slice(0, half), rows.slice(half)].filter(function (p) { return p.length; }).map(function (part) {
      return '<div class="b2t" role="table">' + headHtml + part.map(rowFn).join('') + '</div>';
    }).join('');
  }

  function allOf(c) { return CONF[c].provinces.every(function (p) { return st.sel.has(p); }); }
  function anyOf(c) { return CONF[c].provinces.some(function (p) { return st.sel.has(p); }); }
  function selection() {
    var names = PROVINCES.filter(function (p) { return st.sel.has(p); }).sort();
    return { names: names, rotuma: st.sel.has(ROTUMA), full: CONFS.filter(allOf),
      whole: names.length > 0 && CONFS.every(function (c) { return allOf(c) || !anyOf(c); }) };
  }
  function listText(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function areaLabel() {
    var s = selection(), n = s.names.length;
    if (n === PROVINCES.length) return s.rotuma ? 'All provinces & Rotuma' : 'All ' + n + ' provinces';
    if (!n) return s.rotuma ? 'Rotuma' : 'None selected';
    var t = s.whole ? s.full.join(' & ') : (n === 1 ? s.names[0] : n + ' provinces');
    return t + (s.rotuma ? ' & Rotuma' : '');
  }
  function noteText(rows) {
    if (!rows.length) return 'No province is selected. Tick at least one in the first dropdown.';
    var s = selection(), n = s.names.length, where = '';
    if (n === PROVINCES.length) where = 'all ' + n + ' provinces';
    else if (s.whole) where = 'the ' + n + ' provinces of ' + listText(s.full) + ' (' + s.names.join(', ') + ')';
    else if (n) where = s.rotuma ? s.names.join(', ') : listText(s.names);
    if (s.rotuma) where += (where ? ' and ' : '') + ROTUMA;
    var m = 0, p = 0;
    rows.forEach(function (r) { m += r.masters; p += r.phd; });
    return 'The By Province table shows ' + { done: 'completed degrees', prog: 'degrees in progress', both: 'completed and in-progress degrees' }[st.status] +
      ' for ' + where + ': ' + m + ' Master’s and ' + p + ' PhD, ' + (m + p) + ' in total. Untagged scholars are not included.';
  }

  // The panel title names who the By Province table counts: Fijian for iTaukei
  // and Rotuman together, iTaukei when Rotuma is unticked, Rotuman for Rotuma alone.
  function drawTitle(host) {
    var view = host.closest('[data-world-list-view]');
    var title = view && view.querySelector('[data-world-list-title]');
    var explain = view && view.querySelector('[data-world-list-explain]');
    if (!title || !explain) return;
    var s = selection();
    var who = s.names.length && !s.rotuma ? 'iTaukei' : (!s.names.length && s.rotuma ? 'Rotuman' : 'Fijian');
    var text = { Fijian: '“Fijian” here means iTaukei and Rotuman scholars counted together. Untick Rotuma in the By Province dropdown to see iTaukei only.',
      iTaukei: 'The By Province table is filtered to iTaukei scholars only. The totals at the top of this panel still include Rotuman scholars.',
      Rotuman: 'The By Province table is filtered to Rotuman scholars only. The totals at the top of this panel still include iTaukei scholars.' }[who];
    title.textContent = who + ' graduates by Confederacy · Province';
    var note = explain.querySelector('.fb1-title-note');
    if (!note) {
      note = document.createElement('span');
      note.className = 'fb1-title-note';
      explain.insertBefore(note, explain.firstChild);
    }
    note.innerHTML = '<b>Note:</b> ' + text + ' ';
  }

  function check(attr, value, label, color) {
    return '<label><input type="checkbox" ' + attr + '="' + esc(value) + '">' + (color ? '<i style="background:' + color + '"></i>' : '') + esc(label) + '</label>';
  }
  function areaMenu() {
    return '<div class="fb1-menu__top"><button type="button" data-fb1-all="1">Select all</button><button type="button" data-fb1-all="0">Clear all</button></div>' +
      CONFS.map(function (c) {
        return '<div class="fb1-item fb1-item--conf">' + check('data-fb1-conf', c, c, CONF[c].color) +
          '<button type="button" class="fb1-expand" data-fb1-expand="' + c + '"></button></div>' +
          '<div data-fb1-children="' + c + '">' + CONF[c].provinces.map(function (p) {
            return '<div class="fb1-item fb1-item--prov">' + check('data-fb1-area', p, p) + '</div>';
          }).join('') + '</div>';
      }).join('') +
      '<div class="fb1-menu__sep"></div><div class="fb1-item fb1-item--conf">' + check('data-fb1-area', ROTUMA, ROTUMA, ROTUMA_COLOR) + '</div>';
  }
  function statusMenu() {
    return Object.keys(STATUS).map(function (k) {
      return '<div class="fb1-item"><label><input type="radio" name="fb1-status" data-fb1-status="' + k + '">' + STATUS[k] + '</label></div>';
    }).join('');
  }
  function dropdown(id, label, menu) {
    return '<div class="fb1-dd" data-fb1-dd="' + id + '"><button type="button" class="fb1-dd__btn" data-fb1-open="' + id + '" aria-haspopup="true" aria-label="' + label + '"><span></span>' + CHEV + '</button>' +
      '<div class="fb1-menu fb1-menu--' + id + '" role="group" aria-label="' + label + '">' + menu + '</div></div>';
  }
  function card(kind, name, art, cap, c, people) {
    function stat(l, v) { return '<span class="fb1-card__stat"><img src="' + IMG + cap + '" alt=""><span>' + l + '</span><b>' + v + '</b></span>'; }
    return '<div class="fb1-card fb1-card--' + kind + '"><img class="fb1-card__art" src="' + IMG + art + '" alt=""><span class="fb1-card__name"><span>' + name + '<b title="' + people + ' scholars in total" aria-label="' + people + ' scholars in total">' + people + '</b></span></span>' +
      stat('Master’s', c.masters) + stat('PhD', c.phd) + '</div>';
  }

  function render(host, master) {
    var B = window.B2StudyTable;
    var data = B && B.ribbon ? count(master) : null;
    if (!host || !data) return false;
    var q = function (sel) { return host.querySelector(sel); };
    var each = function (sel, fn) { Array.prototype.forEach.call(host.querySelectorAll(sel), fn); };

    var confRows = CONFS.map(function (c) {
      var r = { name: c, color: CONF[c].color, masters: 0, phd: 0 };
      CONF[c].provinces.forEach(function (p) { r.masters += data.done[p].masters; r.phd += data.done[p].phd; });
      r.total = r.masters + r.phd;
      return r;
    });
    var sum = function (k) { return confRows.reduce(function (a, r) { return a + r[k]; }, 0); };

    host.innerHTML = '<div class="fb1">' +
      B.ribbon('By Confederacy', [['Total', sum('total'), B.icons.scholars], ['Master’s', sum('masters'), B.icons.cap], ['PhD', sum('phd'), B.icons.cap]]) +
      '<div class="b2t-groups b2t-host" data-fb1-conf-table></div>' +
      '<div class="fb1-cards"><div>' + B.ribbon('Rotuma', '') + card('rotuma', ROTUMA, 'palm.webp', 'cap-teal.webp', data.done[ROTUMA], data.people.rotuma) + '</div><div>' + B.ribbon('Untagged', '') + card('untagged', 'Untagged', 'people.webp', 'cap-brown.webp', data.untagged, data.people.untagged) + '</div></div>' +
      B.ribbon('By Province', ' ') +
      '<div class="b2t-groups b2t-host fb1-prov" data-fb1-prov-table></div>' +
      '<p class="fb1-star" data-fb1-star hidden><em style="font-style:italic">*' + ROTUMA + '</em> is not one of Fiji’s 14 provinces, but is included in this table alongside them.</p>' +
      '<div class="fb1-note" aria-live="polite"><b>Note:</b><span data-fb1-note></span></div></div>';
    var bar = host.querySelectorAll('.b1-ribbon')[3];
    bar.classList.add('fb1-bar');
    bar.insertAdjacentHTML('beforeend', '<div class="fb1-ctl">' + dropdown('area', 'Choose confederacies and provinces', areaMenu()) + dropdown('status', 'Choose completed or in-progress degrees', statusMenu()) + '</div>');

    function drawConf() {
      q('[data-fb1-conf-table]').innerHTML = tables(sortRows(confRows.slice(), st.conf), head('conf', 'Confederacy', st.conf), function (r) { return rowHtml(r); });
    }
    function drawProv() {
      var rows = AREAS.filter(function (a) { return st.sel.has(a); }).map(function (a) {
        var r = { name: a, color: a === ROTUMA ? ROTUMA_COLOR : CONF[CONF_OF[a]].color, masters: 0, phd: 0 };
        ['done', 'prog'].forEach(function (k) {
          if (st.status !== 'both' && st.status !== k) return;
          r.masters += data[k][a].masters; r.phd += data[k][a].phd;
        });
        r.total = r.masters + r.phd;
        return r;
      });
      sortRows(rows, st.prov);
      // Position follows the sorted figure, highest first. Ties share it and the next
      // province takes the next number (10th, 10th, 11th).
      var rank = st.prov.key === 'name' ? 'total' : st.prov.key;
      var posn = function (r) { return r[rank] ? ordinal(1 + new Set(rows.map(function (x) { return x[rank]; }).filter(function (v) { return v > r[rank]; })).size) : '–'; };
      q('[data-fb1-prov-table]').innerHTML = rows.length ? tables(rows, head('prov', 'Province', st.prov), function (r) { return rowHtml(r, posn(r)); }) : '';
      bar.querySelector('.b1-ribbon__info').textContent = (st.prov.dir === 'asc' ? 'Ascending' : 'Descending') + ' by ' + COLS[st.prov.key];
      q('[data-fb1-star]').hidden = !st.sel.has(ROTUMA);
      q('[data-fb1-note]').textContent = noteText(rows);
      drawTitle(host);
    }
    function drawMenus() {
      each('[data-fb1-dd]', function (d) {
        var on = d.dataset.fb1Dd === st.open;
        d.classList.toggle('is-open', on);
        d.querySelector('.fb1-dd__btn').setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      q('[data-fb1-open="area"] span').textContent = areaLabel();
      q('[data-fb1-open="status"] span').textContent = STATUS[st.status];
      each('[data-fb1-conf]', function (e) { var c = e.dataset.fb1Conf; e.checked = allOf(c); e.indeterminate = !allOf(c) && anyOf(c); });
      each('[data-fb1-area]', function (e) { e.checked = st.sel.has(e.dataset.fb1Area); });
      each('[data-fb1-status]', function (e) { e.checked = e.dataset.fb1Status === st.status; });
      each('[data-fb1-children]', function (e) { e.hidden = !st.expanded.has(e.dataset.fb1Children); });
      each('[data-fb1-expand]', function (e) {
        var on = st.expanded.has(e.dataset.fb1Expand);
        e.textContent = on ? '–' : '+';
        e.setAttribute('aria-expanded', on ? 'true' : 'false');
        e.setAttribute('aria-label', (on ? 'Hide' : 'Show') + ' provinces of ' + e.dataset.fb1Expand);
      });
    }

    var root = q('.fb1');
    root.addEventListener('click', function (ev) {
      var b = ev.target.closest('button');
      if (!b) return;
      var d = b.dataset;
      if (d.fb1Sort) {
        var part = d.fb1Sort.split(':'), s = st[part[0]];
        if (s.key === part[1]) s.dir = s.dir === 'asc' ? 'desc' : 'asc';
        else { s.key = part[1]; s.dir = part[1] === 'name' ? 'asc' : 'desc'; }
        if (part[0] === 'conf') drawConf(); else drawProv();
        q('[data-fb1-sort="' + d.fb1Sort + '"]').focus({ preventScroll: true });
      } else if (d.fb1Open) { st.open = st.open === d.fb1Open ? '' : d.fb1Open; drawMenus(); }
      else if (d.fb1Expand) { if (!st.expanded.delete(d.fb1Expand)) st.expanded.add(d.fb1Expand); drawMenus(); }
      else if (d.fb1All) { st.sel = new Set(d.fb1All === '1' ? AREAS : []); drawMenus(); drawProv(); }
    });
    root.addEventListener('change', function (ev) {
      var e = ev.target, d = e.dataset;
      var set = function (a) { if (e.checked) st.sel.add(a); else st.sel.delete(a); };
      if (d.fb1Conf) CONF[d.fb1Conf].provinces.forEach(set);
      else if (d.fb1Area) set(d.fb1Area);
      else if (d.fb1Status) st.status = d.fb1Status;
      drawMenus(); drawProv();
    });
    root.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape' || !st.open) return;
      ev.stopPropagation();
      var btn = q('[data-fb1-open="' + st.open + '"]');
      st.open = ''; drawMenus(); btn.focus();
    });
    close = function () { if (st.open && root.isConnected) { st.open = ''; drawMenus(); } };
    st.open = '';
    drawConf(); drawMenus(); drawProv();
    return true;
  }

  var close = null;
  document.addEventListener('click', function (ev) {
    if (close && !(ev.target.closest && ev.target.closest('.fb1-dd'))) close();
  });

  window.FijiB1Confederacy = { render: render };
})();
