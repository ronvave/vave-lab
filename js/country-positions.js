/* University positions on a country dashboard (Fiji, Tonga).
 *
 * Reads the encrypted Positions snapshot written by the Master-file refresh
 * (scripts/country_positions.py) through the page's passcode gate, then:
 *   1. adds a "Positions" toggle to every Panel F scholar card that has
 *      Positions sheet records, listing each appointment (Current / Past);
 *   2. adds a "Study pathways | University positions" toggle to Panel B3.
 *      The positions view counts unique scholars per canonical role, for
 *      Ever held or Currently held, split by gender.
 *
 * Configured from its own <script> tag:
 *   data-src     snapshot URL (plaintext name; the gate maps it to .enc)
 *   data-people  e.g. "iTaukei" or "Tongan"
 *   data-b3      "off" to add the scholar card tab only (no Panel B3 toggle)
 *   data-b3-view "holders" to show Panel B3 as a list of position holders
 *                (photo, name, years, role, province, institution) instead
 *                of the gender count table; "careers" to leave Panel B3 alone
 *                and fill the page's [data-careers] box (Fiji B5 "University
 *                careers") with every role and its holders, all expanded
 * Nothing is shown until the gate has unlocked the data. Scholars with no
 * Positions records are not counted (missing coverage is not zero).
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var SRC = (me && me.dataset.src) || '';
  var PEOPLE = (me && me.dataset.people) || '';
  var B3_OFF = !!(me && me.dataset.b3 === 'off');
  var B3_HOLDERS = !!(me && me.dataset.b3View === 'holders');
  var CAREERS = !!(me && me.dataset.b3View === 'careers');
  // Optional card flag override, e.g. Hawaiʻi: data-card-flag="United States:us-hi"
  // shows the Hawaiian flag under the photo. Ribbon tallies and the country pill keep the country.
  var CARD_FLAG = (me && me.dataset.cardFlag || '').split(':');
  if (CAREERS) B3_OFF = true;
  // Home geography used for the B5 careers filter, card pill and ribbon tally.
  //   fiji     Confederacy > paternal province (default)
  //   solomon  paternal province
  //   tonga    paternal island group (Island Division)
  //   samoa    paternal island division
  //   vanuatu  paternal province
  //   none     no geography shown (no data recorded yet)
  var GEO_KEY = (me && me.dataset.geo) || 'fiji';
  var GEO = {
    fiji: { lab: 'Confederacy and province', all: 'All provinces', noun: 'province', suf: ' Province' },
    solomon: { lab: 'Province', all: 'All provinces', noun: 'province', suf: ' Province' },
    tonga: { lab: 'Island group', all: 'All island groups', noun: 'island group', suf: '' },
    samoa: { lab: 'Island division', all: 'All island divisions', noun: 'island division', suf: '' },
    vanuatu: { lab: 'Province', all: 'All provinces', noun: 'province', suf: ' Province' },
    none: null
  }[GEO_KEY] || null;
  if (!SRC) return;

  var P = null;          // snapshot
  var bySid = {};        // sid -> rows
  var loading = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function load() {
    if (P) return Promise.resolve(P);
    if (loading) return loading;
    var gate = window.dbGate || window.demoGate;
    if (!gate || typeof gate.fetchJson !== 'function') return Promise.reject(new Error('no gate'));
    loading = gate.fetchJson(SRC).then(function (doc) {
      if (!doc || !Array.isArray(doc.rows)) throw new Error('bad positions snapshot');
      P = doc; bySid = {};
      doc.rows.forEach(function (r) {
        if (/^\s*guam\s*\/\s*united states\s*$/i.test(r.country || '')) r.country = 'Guam'; // one country name for Guam
        (bySid[r.sid] = bySid[r.sid] || []).push(r);
      });
      return P;
    }).catch(function (e) { loading = null; throw e; });
    return loading;
  }
  // Shared with js/a2-tallies.js so Panel A2 counts the same snapshot.
  window.VaveCountryPositions = { load: load, code: function (c) { return ISO[c] ? ISO[c][1] : ''; } };

  // ---------------------------------------------------------------- cards
  function years(r) {
    var s = r.start, e = r.end;
    if (s && e) return s === e ? s : s + '–' + e;
    if (s) return r.cur ? 'since ' + s : 'from ' + s;
    if (e) return 'until ' + e;
    return '';
  }

  function sortRows(rows) {
    return rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      if (a[0].cur !== b[0].cur) return a[0].cur ? -1 : 1;
      var ya = parseInt(a[0].start, 10) || 0, yb = parseInt(b[0].start, 10) || 0;
      if (ya !== yb) return yb - ya;
      return a[1] - b[1];
    }).map(function (x) { return x[0]; });
  }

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
  var CC_TONE = { NZL: 'g', AUS: 'a', PNG: 'p', USA: 'b', GBR: 'n', FJI: 't', CAN: 'r', JPN: 'r' };
  function ccTone(cc) { return CC_TONE[cc] || 's'; }

  function cardHtml(sid, rows) {
    var id = 'cpos-' + sid.replace(/[^A-Za-z0-9_-]/g, '_');
    var items = sortRows(rows).map(function (r) {
      var title = [r.title, r.lead].filter(Boolean).map(esc).join('; ');
      var yr = years(r);
      var cc = iso3(r.country);
      var place = (r.inst ? '<b class="cpos-item__inst">' + esc(r.inst) + '</b>' : '') +
        (cc ? (r.inst ? ' \u00b7 ' : '') + '<span class="cpos-cc cpos-cc--' + ccTone(cc) + '" title="' + esc(r.country) + '">' + cc + '</span>' : (r.country ? (r.inst ? ' \u00b7 ' : '') + esc(r.country) : ''));
      return '<li class="cpos-item"><span class="cpos-pill ' + (r.cur ? 'is-cur">Current' : 'is-past">Past') + '</span>' +
        '<div class="cpos-item__text"><div class="cpos-item__title"><span class="cpos-item__role">' + title + '</span>' + (yr ? ' <span class="cpos-item__yr">' + esc(yr) + '</span>' : '') + '</div>' +
        (place ? '<div class="cpos-item__place">' + place + '</div>' : '') +
        (r.dept ? '<div class="cpos-item__sub">' + esc(r.dept) + '</div>' : '') + '</div></li>';
    }).join('');
    var nCur = rows.filter(function (r) { return r.cur; }).length;
    return '<button type="button" class="db-scholar-card__insight-btn cpos-btn" aria-expanded="false" aria-controls="' + id + '">' +
      '<span class="db-scholar-card__insight-btn-label">Positions</span>' +
      '<span class="db-scholar-card__insight-btn-tag">(' + rows.length + (nCur ? ', ' + nCur + ' current' : '') + ')</span>' +
      '<span class="db-scholar-card__insight-btn-chev" aria-hidden="true">\u25be</span></button>' +
      '<div class="db-scholar-card__insight cpos-panel" id="' + id + '" hidden>' +
      '<div class="db-scholar-card__insight-heading">Positions recorded in the Master file</div>' +
      '<ul class="cpos-list">' + items + '</ul></div>';
  }

  function decorate(card) {
    if (card.hasAttribute('data-cpos')) return;
    var sid = (card.dataset.scholarId || '').toUpperCase();
    card.setAttribute('data-cpos', '');
    // Positions the scholar unticked on the Update info form stay in the
    // snapshot (so the form can list them) but are not shown on the card.
    var rows = sid && (bySid[sid] || []).filter(function (r) { return !r.hide; });
    if (!rows || !rows.length) return;
    var wrap = document.createElement('div');
    wrap.className = 'cpos-wrap';
    wrap.innerHTML = cardHtml(sid, rows);
    var stats = card.querySelector('.db-scholar-card__stats');
    if (stats) card.insertBefore(wrap, stats); else card.appendChild(wrap);
    var btn = wrap.querySelector('.cpos-btn'), panel = wrap.querySelector('.cpos-panel');
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
    });
  }

  function decorateAll() {
    if (!P) return;
    document.querySelectorAll('.db-scholar-card[data-scholar-id]:not([data-cpos])').forEach(decorate);
  }

  // ---------------------------------------------------------------- B3 view
  var B3 = { built: false, mode: 'ever', sel: null };

  function counts() {
    var roles = {};   // key -> {f:Set, m:Set, all:Set}
    var any = { f: new Set(), m: new Set(), all: new Set() };
    P.rows.forEach(function (r) {
      if (B3.mode === 'cur' && !r.cur) return;
      var g = (P.scholars[r.sid] || {}).g || '';
      (r.roles || []).forEach(function (k) {
        var c = roles[k] = roles[k] || { f: new Set(), m: new Set(), all: new Set() };
        c.all.add(r.sid); if (g) c[g].add(r.sid);
        any.all.add(r.sid); if (g) any[g].add(r.sid);
      });
    });
    return { roles: roles, any: any };
  }

  function namesOf(set) {
    return Array.from(set).map(function (sid) { return (P.scholars[sid] || {}).n || sid; })
      .sort(function (a, b) { return a.localeCompare(b); });
  }

  function renderTable(view) {
    var C = counts();
    var cols = [['f', 'Women'], ['m', 'Men'], ['all', 'All']];
    var max = 1;
    Object.keys(C.roles).forEach(function (k) { max = Math.max(max, C.roles[k].all.size); });
    function cell(k, g, set) {
      var n = set ? set.size : 0;
      if (!n) return '<td class="cpos-c is-zero">–</td>';
      var a = 0.08 + 0.5 * (n / max);
      var sel = B3.sel && B3.sel.k === k && B3.sel.g === g ? ' is-sel' : '';
      return '<td class="cpos-c' + sel + '"><button type="button" data-k="' + k + '" data-g="' + g + '" style="--a:' + a.toFixed(2) + '">' + n + '</button></td>';
    }
    function group(label, list) {
      return '<tr class="cpos-group"><th colspan="4" scope="colgroup">' + label + '</th></tr>' + list.map(function (x) {
        var c = C.roles[x[0]] || {};
        return '<tr><th scope="row">' + esc(x[1]) + '</th>' + cols.map(function (g) { return cell(x[0], g[0], c[g[0]]); }).join('') + '</tr>';
      }).join('');
    }
    var h = '<table class="cpos-table"><thead><tr><th scope="col">Position</th>' +
      cols.map(function (g) { return '<th scope="col">' + g[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      group('University leadership', P.lead) + group('Academic rank', P.rank) +
      '</tbody><tfoot><tr><th scope="row">Scholars with any of these</th>' +
      cols.map(function (g) { return cell('*', g[0], C.any[g[0]]); }).join('') + '</tr>' +
      '<tr class="cpos-roster"><th scope="row">Scholars on this dashboard</th><td>' + P.gender.f + '</td><td>' + P.gender.m + '</td><td>' + P.roster + '</td></tr>' +
      '</tfoot></table>';
    view.querySelector('.cpos-tablewrap').innerHTML = h;
    renderDetail(view, C);
  }

  function renderDetail(view, C) {
    var box = view.querySelector('.cpos-detail');
    if (!B3.sel) { box.innerHTML = '<p class="cpos-detail__hint">Select a number to see who.</p>'; return; }
    C = C || counts();
    var set = B3.sel.k === '*' ? C.any[B3.sel.g] : (C.roles[B3.sel.k] || {})[B3.sel.g];
    var label = B3.sel.k === '*' ? 'Any of these positions'
      : (P.lead.concat(P.rank).filter(function (x) { return x[0] === B3.sel.k; })[0] || [0, ''])[1];
    var gl = { f: 'Women', m: 'Men', all: 'All' }[B3.sel.g];
    var names = set ? namesOf(set) : [];
    box.innerHTML = '<div class="cpos-detail__head"><strong>' + esc(label) + '</strong> · ' + gl + ' · ' +
      (B3.mode === 'cur' ? 'Currently held' : 'Ever held') + ' · ' + names.length + ' scholar' + (names.length === 1 ? '' : 's') + '</div>' +
      (names.length ? '<ol class="cpos-detail__list">' + names.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ol>' : '<p class="cpos-detail__hint">No scholars.</p>');
  }


  // ------------------------------------------------- B3 holders list view
  var H = { k: 'vc', g: 'all', all: false, prof: null };
  var ISO = {
    'Fiji': ['fj', 'FJI'], 'Australia': ['au', 'AUS'], 'New Zealand': ['nz', 'NZL'], 'Aotearoa New Zealand': ['nz', 'NZL'],
    'United Kingdom': ['gb', 'GBR'], 'United States': ['us', 'USA'], 'United States of America': ['us', 'USA'], 'USA': ['us', 'USA'],
    'Hawaii': ['us', 'USA'], 'Hawaiʻi': ['us', 'USA'], 'Samoa': ['ws', 'WSM'], 'American Samoa': ['as', 'ASM'], 'Tonga': ['to', 'TON'],
    'Solomon Islands': ['sb', 'SLB'], 'Vanuatu': ['vu', 'VUT'], 'Papua New Guinea': ['pg', 'PNG'], 'Canada': ['ca', 'CAN'],
    'Japan': ['jp', 'JPN'], 'Hong Kong': ['hk', 'HKG'], 'Kiribati': ['ki', 'KIR'], 'Marshall Islands': ['mh', 'MHL'],
    'Nauru': ['nr', 'NRU'], 'Tuvalu': ['tv', 'TUV'], 'Cook Islands': ['ck', 'COK'], 'Federated States of Micronesia': ['fm', 'FSM'],
    'Micronesia': ['fm', 'FSM'], 'FSM': ['fm', 'FSM'], 'Guam': ['gu', 'GUM'], 'Palau': ['pw', 'PLW'], 'Malaysia': ['my', 'MYS'],
    'India': ['in', 'IND'], 'Philippines': ['ph', 'PHL'], 'Thailand': ['th', 'THA'], 'China': ['cn', 'CHN'], 'Singapore': ['sg', 'SGP'],
    'Taiwan': ['tw', 'TWN'], 'South Korea': ['kr', 'KOR'], 'Indonesia': ['id', 'IDN'], 'Germany': ['de', 'DEU'], 'France': ['fr', 'FRA'],
    'New Caledonia': ['nc', 'NCL'], 'French Polynesia': ['pf', 'PYF'], 'Italy': ['it', 'ITA'], 'Spain': ['es', 'ESP'],
    'Netherlands': ['nl', 'NLD'], 'Sweden': ['se', 'SWE'], 'Norway': ['no', 'NOR'], 'Denmark': ['dk', 'DNK'], 'Switzerland': ['ch', 'CHE'],
    'Belgium': ['be', 'BEL'], 'Austria': ['at', 'AUT'], 'Ireland': ['ie', 'IRL'], 'South Africa': ['za', 'ZAF'], 'Malta': ['mt', 'MLT'],
    'Portugal': ['pt', 'PRT'], 'Trinidad and Tobago': ['tt', 'TTO'], 'Kenya': ['ke', 'KEN'], 'Vietnam': ['vn', 'VNM'], 'Bangladesh': ['bd', 'BGD'],
    'Sri Lanka': ['lk', 'LKA'], 'Pakistan': ['pk', 'PAK'], 'Timor-Leste': ['tl', 'TLS'], 'Niue': ['nu', 'NIU'], 'Tokelau': ['tk', 'TKL'],
    'Wallis and Futuna': ['wf', 'WLF'], 'Northern Mariana Islands': ['mp', 'MNP'], 'Mexico': ['mx', 'MEX'], 'Chile': ['cl', 'CHL'],
    'Brazil': ['br', 'BRA'], 'United Arab Emirates': ['ae', 'ARE'], 'Saudi Arabia': ['sa', 'SAU'], 'Israel': ['il', 'ISR']
  };

  // Photo, display name and paternal province from the page's own Master
  // adapter (already unlocked by the gate). Missing pieces are left blank.
  function profiles() {
    if (H.prof) return Promise.resolve(H.prof);
    var A = window.MasterFileAdapter;
    if (!A || typeof A.load !== 'function') { H.prof = {}; return Promise.resolve(H.prof); }
    return Promise.resolve(A.load()).then(function (d) {
      var m = (d && d.master) || d || {};
      var E = (m.adminEnrichment && m.adminEnrichment.scholars) || {};
      var out = {};
      (m.scholars || []).forEach(function (x) {
        var sid = x['Scholar ID']; if (!sid) return;
        var nm = ((x['Given Names'] || '') + ' ' + (x['Family Name'] || '')).trim() || String(x['Scholar Name'] || '').trim();
        var prov = GEO_KEY === 'fiji' ? (x.effective_paternal_province || x['Province Paternal'] || '')
          : GEO_KEY === 'solomon' ? (x['Paternal Province/City Area'] || x.effective_province_group || '')
          : GEO_KEY === 'vanuatu' ? (x['Paternal Province'] || '')
          : (GEO_KEY === 'tonga' || GEO_KEY === 'samoa') ? String(x['Paternal Island Division'] || '').replace(/[\u02bb\u2018\u2019]/g, "'")
          : '';
        prov = String(prov).trim();
        if (/unclass|unknown|not yet|^n\/?a$/i.test(prov)) prov = '';
        var dec = String(x['Alive / Deceased'] || x['Alive/Deceased'] || '').trim() === 'Deceased' || /\d{4}/.test(String(x['Year of Death'] || x['Death Year'] || '')) || !!(E[sid] || {}).yearOfDeath;
        // Solomon Islands cards read the Master Photo URL first, then the Admin
        // photo (same order as the Solomon scholar cards).
        var photo = GEO_KEY === 'solomon' ? (String(x['Photo URL'] || '').trim() || (E[sid] || {}).photo || '') : ((E[sid] || {}).photo || '');
        out[sid] = { n: nm, gn: (x['Given Names'] || '').trim(), fn: (x['Family Name'] || '').trim(), prov: prov, photo: photo, dec: dec, dept: String(x['Department'] || '').trim() };
      });
      H.prof = out; return out;
    }, function () { H.prof = {}; return H.prof; });
  }

  function holders(k, g) {
    var by = {};
    P.rows.forEach(function (r) {
      if (r.hide || (r.roles || []).indexOf(k) < 0) return;
      if (B3.mode === 'cur' && !r.cur) return;
      var sg = (P.scholars[r.sid] || {}).g;
      if (g !== 'all' && sg !== g) return;
      if (!provOk(r.sid) || !ruOk(r)) return;
      var o = by[r.sid], y = parseInt(r.start || r.end, 10) || 0;
      if (!o || (r.cur && !o.cur) || (r.cur === o.cur && y > (parseInt(o.start || o.end, 10) || 0))) by[r.sid] = r;
    });
    return Object.keys(by).map(function (s) { return by[s]; }).sort(function (a, b) {
      if (a.cur !== b.cur) return a.cur ? -1 : 1;
      return (parseInt(b.start || b.end, 10) || 0) - (parseInt(a.start || a.end, 10) || 0);
    });
  }

  function holderYears(r) {
    if (r.start && r.end) return r.start === r.end ? r.start : r.start + '–' + r.end;
    if (r.start) return r.cur ? 'Since ' + r.start : r.start;
    if (r.end) return 'Until ' + r.end;
    return '';
  }

  var HON = { adi: 1, ratu: 1, ro: 1, roko: 1, dr: 1, 'dr.': 1 };
  // First letter of a name part, skipping a leading ʻokina or apostrophe.
  function firstLetter(x) { var m = String(x || '').match(/[\p{Lu}\p{Ll}\p{Lt}\p{Lo}]/u); return m ? m[0] : ''; }
  function shortName(pr, fallback) {
    if (!CAREERS || !pr.fn || !pr.gn) return fallback;
    var w = pr.gn.split(/\s+/).filter(Boolean), keep = [];
    while (w.length && HON[w[0].toLowerCase()]) keep.push(w.shift());
    if (w.length) keep.push(w.shift());
    return keep.concat(w.map(function (x) { return firstLetter(x).toUpperCase() + '.'; }), [pr.fn]).join(' ');
  }
  // Solomon Islands: the school, faculty, department, centre or office the
  // role belongs to. Placeholders ("Not yet verified", "Academic leadership")
  // are dropped; a missing unit falls back to the Department field (minus a
  // trailing campus), then a unit named in the title, then, for a current
  // role, the scholar's Department on the Scholars sheet.
  var SLB_JUNK = /^(not yet verified|unverified|unknown|n\/?a|none|[a-z ]*leadership)$/i;
  function slbUnit(r, pr) {
    var u = String(r.unit || '').trim();
    if (SLB_JUNK.test(u)) u = '';
    if (u) return u;
    var inst = String(r.inst || '').trim().toLowerCase();
    var d = String(r.dept || '').trim().replace(/,\s*[^,]*\bcampus\b[^,]*$/i, '').trim();
    if (d && !SLB_JUNK.test(d) && !/office of the vice|vice[- ]?chancellor|registry|\bcouncil\b/i.test(d) && d.toLowerCase() !== inst) return d;
    var m = String(r.title || '').match(/\b((?:Faculty|School|Department|Centre|Center|Institute|College|Discipline|Division|Office) of [^;,()]+)/);
    if (m && !/vice[- ]?chancellor/i.test(m[1])) return m[1].trim();
    if (r.cur && pr && pr.dept && !SLB_JUNK.test(pr.dept)) return pr.dept;
    return '';
  }
  function holderCard(r, noRole, k) {
    var pr = (H.prof || {})[r.sid] || {};
    var name = pr.n || (P.scholars[r.sid] || {}).n || r.sid;
    var shown = shortName(pr, name);
    var c = ISO[r.country] || null;
    var ini = name.split(/\s+/).map(function (w) { return firstLetter(w).toUpperCase(); }).filter(Boolean).slice(0, 2).join('');
    var role = noRole ? '' : (r.lead || r.title || '');
    var unit = k && k !== 'chancellor' && k !== 'vc' && r.unit ? r.unit : '';
    if (GEO_KEY === 'solomon' && typeof k === 'string' && k !== 'chancellor' && k !== 'vc') unit = slbUnit(r, pr);
    var instHtml = CAREERS && GEO_KEY === 'solomon' && !r.inst
      ? (unit ? '<span class="cph-unit">' + esc(unit) + '</span>' : '')
      : CAREERS
      ? '<b class="cph-uni">' + esc(uniNow(r.inst)) + '</b>' + (uniNow(r.inst) !== (r.inst || '') && !UNI_SHORT[uniNow(r.inst)] && !/^the\s/i.test(r.inst || '') ? ' <span class="cph-was">(formerly ' + esc(r.inst) + ')</span>' : '') + (unit ? ', <span class="cph-unit">' + esc(unit) + '</span>' : '')
      : (unit ? '<span class="cph-unit">' + esc(unit) + '</span>, ' : '') + esc(r.inst || '');
    var provHtml = pr.prov ? (CAREERS ? (GEO ? '<div class="cph-provp"><span>' + esc(geoName(pr.prov)) + '</span></div>' : '') : '<div class="cph-prov">' + esc(pr.prov === 'Rotuma' ? pr.prov : pr.prov + ' Province') + '</div>') : '';
    // Detailed roles (everything below Vice-Chancellor) stack the photo above
    // the flag so the text can use the full width of the card.
    var stack = CAREERS && k && ['chancellor', 'pvc', 'vc'].indexOf(k) < 0;
    var ph = '<div class="cph-ph">' + (pr.photo ? '<img src="' + esc(pr.photo) + '" alt="" loading="lazy">' : '<span>' + esc(ini) + '</span>') + '</div>';
    return '<div class="cph-card' + (stack ? ' is-stack' : '') + '">' +
      '<div class="cph-l">' + (stack ? ph : '') + (c ? '<img class="cph-flag" src="https://flagcdn.com/' + (CARD_FLAG[1] && r.country === CARD_FLAG[0] ? CARD_FLAG[1] : c[0]) + '.svg" alt="" loading="lazy">' : '<span class="cph-flag"></span>') +
      '<span class="cph-pill ' + (r.cur ? 'is-cur' : 'is-for') + '">' + (r.cur ? 'Current' : 'Former') + '</span></div>' +
      '<div class="cph-m"><div class="cph-n"' + (shown !== name ? ' title="' + esc(name) + '"' : '') + '>' + (CAREERS ? '<a class="cph-link" href="?scholar=' + encodeURIComponent(r.sid) + '" data-cp-sid="' + esc(r.sid) + '" data-cp-name="' + esc(name) + '">' + esc(shown) + '</a>' : esc(shown)) + (holderYears(r) ? ' <span class="cph-y">' + esc(holderYears(r)) + '</span>' : '') + (pr.dec ? ' <span class="cph-mem">In Memoriam</span>' : '') + '</div>' +
      (role ? '<div class="cph-role">' + esc(role) + '</div>' : '') +
      provHtml +
      '<div class="cph-inst">' + instHtml + (c ? ' <span class="cph-cc">' + c[1] + '</span>' : '') + '</div></div>' +
      (stack ? '' : ph) + '</div>';
  }

  function renderHolders(view) {
    var box = view.querySelector('.cph');
    var list = holders(H.k, H.g), both = holders(H.k, 'all');
    var n = list.length, cur = list.filter(function (r) { return r.cur; }).length;
    var inst = {}; list.forEach(function (r) { inst[r.inst] = 1; }); var ni = Object.keys(inst).length;
    var nf = both.filter(function (r) { return (P.scholars[r.sid] || {}).g === 'f'; }).length;
    var nm = both.filter(function (r) { return (P.scholars[r.sid] || {}).g === 'm'; }).length;
    var gl = { all: 'Both', f: 'Women', m: 'Men' };
    var label = (P.lead.concat(P.rank).filter(function (x) { return x[0] === H.k; })[0] || [0, ''])[1];
    function seg(f, opts, val) {
      return '<div class="cph-seg" data-f="' + f + '">' + opts.map(function (o) {
        return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === val) + '" class="' + (o[0] === val ? 'is-on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function chip(x) {
      return '<button type="button" data-k="' + x[0] + '" aria-pressed="' + (x[0] === H.k) + '" class="' + (x[0] === H.k ? 'is-on' : '') + '">' +
        esc(x[1]) + ' <span class="cph-cnt">' + holders(x[0], H.g).length + '</span></button>';
    }
    var shown = H.all ? list : list.slice(0, 12);
    box.innerHTML =
      '<h3 class="cph-h">Position holders</h3>' +
      '<div class="cph-bar"><div><span class="cph-lab">Held</span>' + seg('mode', [['ever', 'Ever held'], ['cur', 'Currently held']], B3.mode) + '</div>' +
      '<div><span class="cph-lab">Gender</span>' + seg('g', [['all', 'Both'], ['f', 'Women'], ['m', 'Men']], H.g) + '</div></div>' +
      '<div class="cph-chips"><span class="cph-lab">University leadership</span>' + P.lead.map(chip).join('') +
      '<span class="cph-lab">Academic rank</span>' + P.rank.map(chip).join('') + '</div>' +
      '<div class="cph-ban"><div class="cph-ic" aria-hidden="true">&#127979;</div><div><div class="cph-t">' + esc(label) + '</div>' +
      '<div class="cph-s">' + n + ' scholar' + (n === 1 ? '' : 's') + (H.g === 'all' ? ' (' + nf + ' women, ' + nm + ' men)' : ' · ' + gl[H.g]) +
      ' · ' + ni + ' institution' + (ni === 1 ? '' : 's') + ' · ' + cur + ' current</div></div></div>' +
      (n ? '<div class="cph-grid">' + shown.map(holderCard).join('') + '</div>' : '<p class="cph-none">No scholars.</p>') +
      (n > 12 && !H.all ? '<button type="button" class="cph-more">Show all ' + n + ' →</button>' : '');
  }

  function buildB3() {
    if (B3.built) return;
    var panel = document.querySelector('[data-panel="B3"].db-panel');
    if (!panel) return;
    var title = panel.querySelector('.db-panel__title');
    var hint = panel.querySelector('.db-panel__hint');
    if (!title) return;
    B3.built = true;
    var titleStudy = title.textContent;
    var hintStudy = hint ? hint.innerHTML : '';
    var studyEls = Array.prototype.slice.call(panel.children).filter(function (el) {
      return el.classList.contains('db-panel__embed') || el.classList.contains('db-panel__embed-close');
    });

    var tg = document.createElement('div');
    tg.className = 'cpos-toggle';
    tg.setAttribute('role', 'tablist');
    tg.setAttribute('aria-label', 'Panel B2 view');
    tg.innerHTML = '<button type="button" role="tab" class="is-active" aria-selected="true" data-view="study">Study pathways</button>' +
      '<button type="button" role="tab" aria-selected="false" data-view="pos">University positions</button>';
    (hint || title).insertAdjacentElement('afterend', tg);

    var view = document.createElement('div');
    view.className = 'cpos-view';
    view.hidden = true;
    var nWith = Object.keys(P.scholars).length;
    view.innerHTML = (B3_HOLDERS ? '<div class="cph" aria-live="polite"></div>' : (
      '<div class="cpos-toggle cpos-toggle--sub" role="group" aria-label="Count positions">' +
      '<button type="button" class="is-active" aria-pressed="true" data-mode="ever">Ever held</button>' +
      '<button type="button" aria-pressed="false" data-mode="cur">Currently held</button></div>' +
      '<div class="cpos-grid"><div class="cpos-tablewrap"></div><div class="cpos-detail" aria-live="polite"></div></div>')) +
      '<p class="cpos-note">' + P.rows.length + ' position records for ' + nWith + ' of ' + P.roster + ' scholars on this dashboard, from the Positions sheet of the Master file. ' +
      'Each scholar is counted once per position. Scholars with no Positions records are not counted, so these are minimums. ' +
      'Leadership roles count only at universities and other higher-education institutions, and include acting appointments. ' +
      'Academic ranks use the recorded title; "Assistant Professor" and "Lecturer" are kept separate. The same rules are used on the Regional Pacific Scholars Dashboard.</p>';
    tg.insertAdjacentElement('afterend', view);

    var hintPos = B3_HOLDERS ? esc(PEOPLE) + ' scholars who have held each university position. Select a position to see who.'
      : 'Number of ' + esc(PEOPLE) + ' scholars who have held each university position, by gender. Select a number to see who.';

    tg.addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-view]'); if (!b) return;
      var pos = b.dataset.view === 'pos';
      tg.querySelectorAll('button').forEach(function (x) {
        var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      title.textContent = pos ? 'UNIVERSITY POSITIONS' : titleStudy;
      if (hint) hint.innerHTML = pos ? hintPos : hintStudy;
      studyEls.forEach(function (el) { el.hidden = pos; });
      view.hidden = !pos;
      if (pos) { if (B3_HOLDERS) profiles().then(function () { renderHolders(view); }); else renderTable(view); }
    });
    if (B3_HOLDERS) {
      view.querySelector('.cph').addEventListener('click', function (ev) {
        var b = ev.target.closest('button'); if (!b) return;
        if (b.classList.contains('cph-more')) H.all = true;
        else if (b.dataset.k) { H.k = b.dataset.k; H.all = false; }
        else if (b.dataset.v) {
          var f = b.parentElement.dataset.f;
          if (f === 'mode') B3.mode = b.dataset.v; else H.g = b.dataset.v;
          H.all = false;
        } else return;
        renderHolders(view);
      });
      return;
    }
    view.querySelector('.cpos-toggle--sub').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-mode]'); if (!b) return;
      B3.mode = b.dataset.mode;
      this.querySelectorAll('button').forEach(function (x) {
        var on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      renderTable(view);
    });
    view.querySelector('.cpos-tablewrap').addEventListener('click', function (ev) {
      var b = ev.target.closest('button[data-k]'); if (!b) return;
      B3.sel = { k: b.dataset.k, g: b.dataset.g };
      renderTable(view);
    });
  }


  // ------------------------------------------- University careers (Fiji B5)
  // Every leadership role, then every academic rank, each with a banner and
  // a 3-column grid of holders (first 9, then "Show all"). Nothing collapsed.
  var C = { g: 'all', pv: 'all', ru: 'all', open: {}, dd: false };
  // Fiji Province -> Confederacy (Master Lookups tab). Used for the
  // Confederacy and province dropdown; scholars with no paternal province
  // recorded are left out once a province or confederacy is chosen.
  var CONFED = {
    'Ba': 'Kubuna', 'Bua': 'Tovata', 'Cakaudrove': 'Tovata', 'Kadavu': 'Burebasaga', 'Lau': 'Tovata',
    'Lomaiviti': 'Kubuna', 'Macuata': 'Tovata', 'Nadroga/Navosa': 'Burebasaga', 'Naitasiri': 'Kubuna',
    'Namosi': 'Burebasaga', 'Ra': 'Kubuna', 'Rewa': 'Burebasaga', 'Serua': 'Burebasaga', 'Tailevu': 'Kubuna'
  };
  // Rotuma is not a province or a confederacy: shown without the word
  // "Province", but still counted beside the provinces.
  function geoName(p) { return p === 'Rotuma' ? p : p + GEO.suf; }
  function provOk(sid) {
    if (!CAREERS || C.pv === 'all') return true;
    var pr = ((H.prof || {})[sid] || {}).prov || '';
    if (GEO_KEY === 'fiji' && C.pv.indexOf('c:') === 0) return CONFED[pr] === C.pv.slice(2);
    return pr === C.pv;
  }
  function pvLabel() {
    if (C.pv === 'all') return GEO.all;
    if (GEO_KEY === 'fiji' && C.pv.indexOf('c:') === 0) return C.pv.slice(2) + ' (all provinces)';
    return geoName(C.pv);
  }
  function provDropdown() {
    if (!GEO) return '';
    if (GEO_KEY !== 'fiji') {
      var seen = {}; Object.keys(H.prof || {}).forEach(function (sid) { var v = H.prof[sid].prov; if (v && bySid[sid]) seen[v] = 1; });
      var it = function (v, label, cls) {
        return '<button type="button" role="option" data-pv="' + esc(v) + '" aria-selected="' + (C.pv === v) + '" class="' + cls + (C.pv === v ? ' is-on' : '') + '">' + esc(label) + '</button>';
      };
      return '<div class="cuc-dd"><button type="button" class="cuc-ddb" data-dd="pv" aria-haspopup="listbox" aria-expanded="' + (C.dd === 'pv') + '">' + esc(pvLabel()) + ' <span aria-hidden="true">▾</span></button>' +
        (C.dd === 'pv' ? '<div class="cuc-ddm" role="listbox" aria-label="' + esc(GEO.lab) + '">' + it('all', GEO.all, 'is-all') +
          Object.keys(seen).sort().map(function (v) { return it(v, v + GEO.suf, 'is-pv'); }).join('') + '</div>' : '') + '</div>';
    }
    var by = {};
    Object.keys(CONFED).forEach(function (p) { (by[CONFED[p]] = by[CONFED[p]] || []).push(p); });
    function item(v, label, cls) {
      return '<button type="button" role="option" data-pv="' + esc(v) + '" aria-selected="' + (C.pv === v) + '" class="' + cls + (C.pv === v ? ' is-on' : '') + '">' + esc(label) + '</button>';
    }
    return '<div class="cuc-dd"><button type="button" class="cuc-ddb" data-dd="pv" aria-haspopup="listbox" aria-expanded="' + (C.dd === 'pv') + '">' + esc(pvLabel()) + ' <span aria-hidden="true">▾</span></button>' +
      (C.dd === 'pv' ? '<div class="cuc-ddm" role="listbox" aria-label="Confederacy and province">' + item('all', 'All provinces', 'is-all') +
        ['Burebasaga', 'Kubuna', 'Tovata'].map(function (c) {
          return item('c:' + c, c + ' confederacy (all)', 'is-cf') + by[c].sort().map(function (p) { return item(p, p, 'is-pv'); }).join('');
        }).join('') + item('Rotuma', '**Rotuma', 'is-cf') + '</div>' : '') + '</div>';
  }
  // Region > Country > University. Country is the institution's country.
  var REGION = {
    'Fiji': 'Oceania', 'Papua New Guinea': 'Oceania', 'Federated States of Micronesia': 'Oceania',
    'Tuvalu': 'Oceania', 'Marshall Islands': 'Oceania', 'Samoa': 'Oceania', 'Guam': 'Oceania',
    'Guam / United States': 'Oceania', 'Tonga': 'Oceania', 'Vanuatu': 'Oceania', 'Solomon Islands': 'Oceania',
    'Kiribati': 'Oceania', 'Nauru': 'Oceania', 'Palau': 'Oceania', 'Cook Islands': 'Oceania',
    'Niue': 'Oceania', 'Tokelau': 'Oceania', 'New Caledonia': 'Oceania', 'French Polynesia': 'Oceania',
    'Wallis and Futuna': 'Oceania', 'Northern Mariana Islands': 'Oceania', 'American Samoa': 'Oceania', 'Hawaii': 'Oceania',
    'Australia': 'Oceania', 'New Zealand': 'Oceania',
    'United States': 'North America', 'Canada': 'North America', 'Mexico': 'Latin America', 'Chile': 'Latin America', 'Brazil': 'Latin America',
    'United Kingdom': 'Europe', 'Italy': 'Europe', 'Germany': 'Europe', 'France': 'Europe', 'Netherlands': 'Europe', 'Ireland': 'Europe',
    'Sweden': 'Europe', 'Norway': 'Europe', 'Denmark': 'Europe', 'Spain': 'Europe', 'Switzerland': 'Europe', 'Belgium': 'Europe',
    'Japan': 'Asia', 'China': 'Asia', 'India': 'Asia', 'Philippines': 'Asia', 'Malaysia': 'Asia', 'Singapore': 'Asia', 'Thailand': 'Asia',
    'Indonesia': 'Asia', 'South Korea': 'Asia', 'Taiwan': 'Asia', 'Sri Lanka': 'Asia', 'Pakistan': 'Asia', 'Timor-Leste': 'Asia', 'Hong Kong': 'Asia',
    'United Arab Emirates': 'Middle East', 'Saudi Arabia': 'Middle East', 'Israel': 'Middle East'
  };
  var REG_ORDER = ['Oceania', 'Australia and New Zealand', 'Asia', 'North America', 'Latin America', 'Europe', 'Middle East', 'Africa', 'Other'];
  function regOf(c) { return REGION[c] || 'Other'; }
  // Former institution names fold into the current university in the menu
  // and ribbon tallies; cards show the current name with the former name in
  // brackets. Recorded as aliases on the Master Institutions tab.
  var UNI_NOW = {
    'fiji institute of technology': 'Fiji National University',
    'fiji college of advanced education': 'Fiji National University',
    'fiji school of medicine': 'Fiji National University',
    'pacific theological college': 'Pasifika Communities University',
    'the university of fiji': 'University of Fiji',
    'the university of the south pacific': 'University of the South Pacific',
    'te herenga waka\u2014victoria university of wellington': 'Victoria University of Wellington'
  };
  // Shortened display names (not former names): no "(formerly ...)" on cards.
  var UNI_SHORT = { 'Victoria University of Wellington': 1, 'University of the South Pacific': 1 };
  function uniNow(u) { return UNI_NOW[String(u || '').trim().toLowerCase()] || u || ''; }
  var CTRY_SHORT = { 'Federated States of Micronesia': 'FSM' };
  function ctryLabel(c) { return CTRY_SHORT[c] || c; }
  function ruOk(r) {
    if (!CAREERS || C.ru === 'all') return true;
    var t = C.ru.slice(0, 2), v = C.ru.slice(2);
    if (t === 'r:') return regOf(r.country || '') === v;
    if (t === 'c:') return (r.country || '') === v;
    return (r.country || '') + '|' + uniNow(r.inst) === v;
  }
  function ruLabel() {
    if (C.ru === 'all') return 'All regions';
    var v = C.ru.slice(2);
    return C.ru.indexOf('u:') === 0 ? v.split('|')[1] : (C.ru.indexOf('c:') === 0 ? ctryLabel(v) : v);
  }
  // Scholars (not positions) per region / country / university, counting
  // only rows that pass the Held, Gender and province choices.
  function ruTree() {
    var t = {};
    P.rows.forEach(function (r) {
      if (r.hide || !(r.roles || []).length) return;
      if (B3.mode === 'cur' && !r.cur) return;
      var sg = (P.scholars[r.sid] || {}).g;
      if (C.g !== 'all' && sg !== C.g) return;
      if (!provOk(r.sid)) return;
      var c = r.country || 'Not recorded', g = regOf(r.country || ''), u = uniNow(r.inst);
      var G = t[g] = t[g] || { s: {}, c: {} };
      var K = G.c[c] = G.c[c] || { s: {}, u: {} };
      G.s[r.sid] = 1; K.s[r.sid] = 1; if (!/ministry|^institution unresolved$/i.test(u)) (K.u[u] = K.u[u] || {})[r.sid] = 1;
    });
    return t;
  }
  function ruDropdown() {
    var tree = ruTree(), n = function (o) { return Object.keys(o).length; };
    function item(v, label, cls, more) {
      return '<button type="button" role="option" data-ru="' + esc(v) + '" aria-selected="' + (C.ru === v) + '" class="' + cls + (C.ru === v ? ' is-on' : '') + '">' +
        '<span>' + esc(label) + '</span>' + (more ? '<span class="cuc-arr" aria-hidden="true">›</span>' : '') + '</button>';
    }
    var open = C.dd === 'ru';
    return '<div class="cuc-dd"><button type="button" class="cuc-ddb" data-dd="ru" aria-haspopup="listbox" aria-expanded="' + open + '">' + esc(ruLabel()) + ' <span aria-hidden="true">▾</span></button>' +
      (open ? '<div class="cuc-ddm cuc-ddm--ru" role="listbox" aria-label="Region, country and university">' + item('all', 'All regions', 'is-all') +
        REG_ORDER.filter(function (g) { return tree[g]; }).map(function (g) {
          var G = tree[g], cs = Object.keys(G.c).sort();
          return '<div class="cuc-fly">' + item('r:' + g, g + ' (' + cs.length + ')', 'is-rg', true) +
            '<div class="cuc-sub" role="group" aria-label="' + esc(g) + '">' + cs.map(function (c) {
              var K = G.c[c], us = Object.keys(K.u).sort();
              return '<div class="cuc-fly">' + item('c:' + c, ctryLabel(c) + ' (' + n(K.s) + ')', 'is-ct', true) +
                '<div class="cuc-sub cuc-sub--u" role="group" aria-label="' + esc(c) + '">' + us.map(function (u) {
                  return item('u:' + c + '|' + u, u + ' (' + n(K.u[u]) + ')', 'is-un');
                }).join('') + '</div></div>';
            }).join('') + '</div></div>';
        }).join('') + '</div>' : '') + '</div>';
  }
  var CIC = {
    lead: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 2 2 7v2h20V7L12 2zm-7 9v7h3v-7H5zm5.5 0v7h3v-7h-3zM16 11v7h3v-7h-3zM2 20v2h20v-2H2z"/></svg>',
    rank: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M12 3 1 9l11 6 9-4.9V17h2V9L12 3zm-6 9.2V16c0 2 2.7 4 6 4s6-2 6-4v-3.8l-6 3.3-6-3.3z"/></svg>'
  };
  function renderCareers(box) {
    var gl = { all: 'Both', f: 'Women', m: 'Men' }, i = 0;
    function seg(f, opts, val) {
      return '<div class="cph-seg" data-f="' + f + '">' + opts.map(function (o) {
        return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (o[0] === val) + '" class="' + (o[0] === val ? 'is-on' : '') + '">' + o[1] + '</button>';
      }).join('') + '</div>';
    }
    function provRow(L) {
      if (!GEO) return '';
      var pc = {}, unk = 0;
      L.forEach(function (r) { var p = ((H.prof || {})[r.sid] || {}).prov; if (p) pc[p] = (pc[p] || 0) + 1; else unk++; });
      var pl = Object.keys(pc).sort(function (a, b) { return pc[b] - pc[a] || a.localeCompare(b); });
      return '<div class="cuc-cc-row cuc-pv-row"><b>Scholars by ' + GEO.noun + ':</b>' + pl.map(function (p) {
        return '<span class="cuc-ccc cuc-pvc">' + esc(p) + ': ' + pc[p] + '</span>';
      }).join('') + (unk ? '<span class="cuc-ccc cuc-pvc is-unk">Unknown: ' + unk + '</span>' : '') + '</div>';
    }
    function section(title, list, kind) {
      var body = list.map(function (x) {
        var k = x[0], L = holders(k, C.g);
        if (!L.length) return '';
        var A = holders(k, 'all');
        var nf = A.filter(function (r) { return (P.scholars[r.sid] || {}).g === 'f'; }).length;
        var nm = A.filter(function (r) { return (P.scholars[r.sid] || {}).g === 'm'; }).length;
        var cur = L.filter(function (r) { return r.cur; }).length;
        var inst = {}; L.forEach(function (r) { inst[uniNow(r.inst)] = 1; }); var ni = Object.keys(inst).length;
        var cc = {};
        L.forEach(function (r) {
          var c = ISO[r.country], key = c ? c[1] : (r.country || 'Not recorded');
          (cc[key] = cc[key] || { n: 0, f: c ? c[0] : '' }).n++;
        });
        var ccl = Object.keys(cc).sort(function (a, b) { return cc[b].n - cc[a].n || a.localeCompare(b); });
        var col = (i++ % 2) ? 'is-green' : 'is-blue';
        var shown = C.open[k] ? L : L.slice(0, 9);
        return '<div class="cuc-ban ' + col + '"><div class="cuc-ic">' + CIC[kind] + '</div><div><div class="cuc-t">' + esc(x[1]) + '</div>' +
          '<div class="cuc-s">' + L.length + ' scholar' + (L.length === 1 ? '' : 's') + (C.g === 'all' ? ' (' + nf + (nf === 1 ? ' woman, ' : ' women, ') + nm + (nm === 1 ? ' man' : ' men') + (A.length - nf - nm > 0 ? ', ' + (A.length - nf - nm) + ' gender not recorded' : '') + ')' : ' · ' + gl[C.g]) +
          ' · ' + ni + ' universit' + (ni === 1 ? 'y' : 'ies') + ' in ' + ccl.length + ' countr' + (ccl.length === 1 ? 'y' : 'ies') + ' · ' + cur + ' current</div>' +
          '<div class="cuc-cc-row"><b>Scholars by country:</b>' + ccl.map(function (k2) {
            return '<span class="cuc-ccc">' + (cc[k2].f ? '<img src="https://flagcdn.com/' + cc[k2].f + '.svg" alt="" loading="lazy">' : '') + esc(k2) + ': ' + cc[k2].n + '</span>';
          }).join('') + '</div>' + provRow(L) + '</div></div>' +
          '<div class="cph-grid">' + shown.map(function (r) { return holderCard(r, true, k); }).join('') + '</div>' +
          (L.length > 9 && !C.open[k] ? '<button type="button" class="cuc-more ' + col + '" data-k="' + k + '">Show all ' + L.length + ' →</button>' : '');
      }).join('');
      return body ? '<h3 class="cuc-grp">' + title + '</h3>' + body : '';
    }
    var body = section('University leadership', P.lead, 'lead') + section('Academic rank', P.rank, 'rank');
    box.innerHTML =
      '<div class="cph-bar"><div><span class="cph-lab">Held</span>' + seg('mode', [['ever', 'Ever held'], ['cur', 'Currently held']], B3.mode) + '</div>' +
      '<div><span class="cph-lab">Gender</span>' + seg('g', [['all', 'Both'], ['f', 'Women'], ['m', 'Men']], C.g) + '</div>' +
      (GEO ? '<div><span class="cph-lab">' + esc(GEO.lab) + '</span>' + provDropdown() + '</div>' : '') +
      '<div><span class="cph-lab">Region, country and university</span>' + ruDropdown() + '</div></div>' +
      (body || '<p class="cph-none">No scholars match these choices.</p>') +
      '<p class="cpos-note">' + P.rows.length + ' position records for ' + Object.keys(P.scholars).length + ' of ' + P.roster + ' scholars on this dashboard, from the Positions sheet of the Master file. ' +
      'Each scholar appears once per position. Scholars with no Positions records are not shown, so these are minimums. ' +
      (GEO ? (GEO_KEY === 'fiji' ? 'Province is the scholar\'s paternal province; scholars with no province recorded are left out when a province or confederacy is chosen. '
        : 'The ' + GEO.noun + ' is the scholar\'s paternal ' + GEO.noun + '; scholars with none recorded are left out when one is chosen. ') : '') +
      'Countries are those of the university or institution where the position was held; regions group those countries. ' + (GEO ? 'Unknown means no ' + GEO.noun + ' is recorded yet. ' : '') + 'Middle names are shown as initials. ' +
      'Leadership roles count only at universities and other higher-education institutions, and include acting appointments. ' +
      'Academic ranks use the recorded title; "Assistant Professor" and "Lecturer" are kept separate. The same rules are used on the Regional Pacific Scholars Dashboard.</p>';
  }
  // Region list cascades to the right; if region + country + university
  // panels would run off the screen, the whole cascade opens to the left.
  function ruSide(box) {
    var m = box.querySelector('.cuc-ddm--ru'); if (!m) return;
    var r = box.querySelector('.cuc-ddb[data-dd="ru"]').getBoundingClientRect();
    if (r.left + 250 + 260 + 320 > document.documentElement.clientWidth - 8) m.classList.add('is-left');
  }
  // Name click: jump to that scholar's card in the Scholar profiles panel,
  // searching it by name first if it is not on screen (same as Panel D).
  function openProfile(sid, name) {
    var tries = 0;
    var find = function () {
      var byId = document.querySelector('[data-scholar-id="' + sid + '"]');
      if (byId) return byId;
      var want = String(name || '').toLowerCase(); if (!want) return null;
      var cards = document.querySelectorAll('[data-db-leaders] .db-scholar-card');
      for (var i = 0; i < cards.length; i++) if ((cards[i].innerText || '').toLowerCase().indexOf(want) !== -1) return cards[i];
      return null;
    };
    var input = document.querySelector('[data-scholar-name-search]');
    if (!find() && input && name) { input.value = name; input.dispatchEvent(new Event('input', { bubbles: true })); }
    var timer = setInterval(function () {
      tries += 1;
      var card = find();
      if (card || tries > 40) {
        clearInterval(timer);
        if (!card) { location.href = location.pathname + '?scholar=' + encodeURIComponent(sid) + '&name=' + encodeURIComponent(name || ''); return; }
        var off = 12, h = document.querySelector('.site-header'), bar = document.querySelector('.db-panel-menu');
        if (h) off += h.getBoundingClientRect().height;
        if (bar) off += bar.getBoundingClientRect().height;
        window.scrollTo({ top: Math.max(0, window.scrollY + card.getBoundingClientRect().top - off), behavior: 'smooth' });
        card.classList.add('pdf-flash'); setTimeout(function () { card.classList.remove('pdf-flash'); }, 2600);
      }
    }, 150);
  }
  function buildCareers() {
    var box = document.querySelector('[data-careers]');
    if (!box || box.dataset.built) return;
    box.dataset.built = '1';
    box.addEventListener('click', function (ev) {
      var a = ev.target.closest('a[data-cp-sid]');
      if (a) { if (!ev.metaKey && !ev.ctrlKey && !ev.shiftKey) { ev.preventDefault(); openProfile(a.getAttribute('data-cp-sid'), a.getAttribute('data-cp-name')); } return; }
      var b = ev.target.closest('button'); if (!b) return;
      if (b.classList.contains('cuc-ddb')) { C.dd = C.dd === b.dataset.dd ? false : b.dataset.dd; renderCareers(box); ruSide(box); if (C.dd) { var on = box.querySelector('.cuc-ddm .is-on'); if (on) on.focus(); } return; }
      if (b.dataset.pv || b.dataset.ru) { var w = b.dataset.pv ? 'pv' : 'ru'; C[w] = b.dataset[w]; C.dd = false; C.open = {}; renderCareers(box); var t = box.querySelector('.cuc-ddb[data-dd="' + w + '"]'); if (t) t.focus(); return; }
      if (b.dataset.k) C.open[b.dataset.k] = true;
      else if (b.dataset.v) {
        if (b.parentElement.dataset.f === 'mode') B3.mode = b.dataset.v; else C.g = b.dataset.v;
      } else return;
      renderCareers(box);
    });
    document.addEventListener('click', function (ev) {
      if (C.dd && !ev.target.closest('.cuc-dd')) { C.dd = false; renderCareers(box); }
    });
    box.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && C.dd) { var w = C.dd; C.dd = false; renderCareers(box); var t = box.querySelector('.cuc-ddb[data-dd="' + w + '"]'); if (t) t.focus(); }
    });
    profiles().then(function () { renderCareers(box); });
  }

  // Used by the Update info form: every position recorded for a scholar,
  // including hidden ones, current first. Resolves to [] if unavailable.
  window.countryPositions = {
    forSid: function (sid) {
      sid = String(sid || '').toUpperCase();
      return load().then(function () { return sortRows(bySid[sid] || []); }, function () { return []; });
    },
    years: years
  };

  // ---------------------------------------------------------------- boot
  function start() {
    load().then(function () {
      decorateAll();
      if (!B3_OFF) buildB3();
      if (CAREERS) buildCareers();
    }).catch(function () { /* gate locked or file not yet published: show nothing */ });
  }

  var mo = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var added = muts[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        var n = added[j];
        if (n.nodeType === 1 && (n.matches('.db-scholar-card') || n.querySelector && n.querySelector('.db-scholar-card'))) {
          if (P) decorateAll(); else start();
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
