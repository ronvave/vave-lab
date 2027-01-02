/* Fiji Admin, Find postgraduate tab: a submission about a scholar who is already in the database.
   Shows the record beside what was sent, one tick box per line. Nothing is saved until Approve is clicked.
   A line whose answer the record already has is ticked but keeps the record's own answer (mine), unless "Use what was sent instead" is clicked (use). */
(function () {
  'use strict';
  var root = document.getElementById('pp-queue'); if (!root || (root.dataset.country || 'FJI') !== 'FJI') return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fold = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f\u02bb\u02bc'‘’`]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var bare = function (s) { return fold(s).replace(/^the /, '').replace(/\bmasters? (degree )?(of|in)\b/, 'master of'); };
  var blank = function (v) { return !v || /^(unclassified|unknown.*)$/i.test(v); };
  var within = function (a, b) { var w = bare(b).split(' '); return bare(a).split(' ').every(function (x) { return w.indexOf(x) >= 0; }); }; // every word of a is in b
  // one small typing slip in a long word ("Universiry") still means the same university
  var slip = function (a, b) { if (a === b) return true; if (Math.min(a.length, b.length) < 6 || Math.abs(a.length - b.length) > 1) return false; var i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; var x = a.slice(i, a.length - j), y = b.slice(i, b.length - j); return x.length <= 1 && y.length <= 1 || x.length === 2 && x === y[1] + y[0]; };
  var sameUni = function (a, b) { if (bare(a) === bare(b)) return true; var w = function (v) { return bare(v).split(' ').filter(function (q) { return q !== 'the'; }); }, x = w(a), y = w(b); return x.length === y.length && x.every(function (w, i) { return slip(w, y[i]); }); };
  var urlKey = function (u) { var s = String(u || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/#.*$/, '').replace(/\/+$/, ''), f = s.split('/').pop(); return /\.pdf$/.test(f) ? f : s; };
  var cur = null, reload = null, BLANK = 'Blank';
  var T = { who: ['The scholar', '#7a1f3d'], vanua: ['Father’s and mother’s vanua', '#7a1f3d'], work: ['Current work and positions', '#5b1a8c'] };

  var css = document.createElement('style');
  css.textContent = '.up-warn{border:2px solid #b45309;background:#fff7e6;border-radius:10px;padding:11px 15px;margin:0 0 16px}.up-warn p{margin:0}.up-warn p+p{margin-top:8px}.up-body{padding:18px 20px}.up-body table{width:100%;border-collapse:separate;border-spacing:0;margin:0 0 18px;border:1px solid var(--h);border-radius:0 0 10px 10px;table-layout:fixed}.up-body caption{background:var(--h);color:#fff;text-align:left;font-weight:700;font-size:1.02rem;padding:8px 14px;border-radius:10px 10px 0 0}.up-body th{text-align:left;font-size:.92rem;background:#eef4f5;color:#111;padding:7px 12px;text-transform:none;letter-spacing:0;border:0}.up-body td{padding:9px 12px;border:0;border-top:1px solid #d5e0e2;vertical-align:top;overflow-wrap:anywhere;color:#111;background:#fff}.up-body th:first-child,.up-body td:first-child{width:46px;text-align:center}.up-body th:nth-child(2){width:15%}.up-body td:nth-child(2){font-weight:600}.up-body th:nth-child(3){width:25%}.up-body th:nth-child(5){width:24%}.up-pill{display:inline-block;border-radius:99px;padding:3px 12px;font-weight:700;font-size:.92rem;color:#fff}.up-pill.is-keep{background:#17365d}.up-pill.is-add{background:#1d6b3a}.up-pill.is-swap{background:#9a3b00}.up-pill.is-off{background:#555}#pp-queue .up-link{display:block;margin:5px 0 0;padding:2px 0;border:0;border-radius:3px;background:none;color:#005f6b;text-decoration:underline;font-size:.92rem;font-weight:600;text-align:left;cursor:pointer}.up-own{display:block;width:max-content;max-width:100%;margin-top:7px;padding:8px 14px;border:1px solid #005f6b;border-radius:8px;color:#005f6b;background:#fff;font-weight:600;cursor:pointer}#pp-queue .up-body .up-own input{position:absolute;width:1px;height:1px;opacity:0}.up-own:focus-within{outline:3px solid #17365d;outline-offset:2px}#pp-queue .up-body input{width:20px;height:20px;padding:0;margin:1px 0 0;accent-color:#005f6b}.up-body tr.on .up-new{font-weight:700;color:#14532d}.up-why{display:block;color:#7a3e00;font-size:.92rem}.up-bad{display:block;color:#991b1b;font-weight:600;font-size:.92rem}.up-body img{display:block;width:96px;height:96px;border-radius:50%;margin-top:6px;object-fit:cover}.up-same{margin:0}#pp-queue .up-files td{width:auto;text-align:left}#pp-queue .up-files td:first-child{width:210px;font-weight:600}#pp-queue .up-files td+td{font-weight:400}.up-files .cp-bar{margin:0}.up-files tr:first-child td{border-top:0}.up-body tbody tr:last-child td:first-child{border-bottom-left-radius:9px}.up-body tbody tr:last-child td:last-child{border-bottom-right-radius:9px}' +
    '@media(max-width:640px){.up-body thead{display:none}.up-body tr{display:grid;grid-template-columns:36px 1fr;border-top:1px solid #d5e0e2;padding:8px 0}.up-body td{border:0;padding:2px 10px}.up-body td:first-child{width:auto;grid-row:1/5}#pp-queue .up-files tr{display:block}#pp-queue .up-files td{display:block;width:auto}.up-body td:nth-child(3):before{content:"Now: ";font-weight:600}.up-body td:nth-child(4):before{content:"Sent: ";font-weight:600}.up-body td:nth-child(5):before{content:"On approval: ";font-weight:600}.up-body td:last-child{padding-bottom:6px}}';
  document.head.appendChild(css);

  // ---- compare the record with the form's answers ----
  function direct(u) { try { var x = new URL(u); if (/(^|\.)google\.[a-z.]+$/.test(x.hostname) && x.pathname === '/url') { var t = x.searchParams.get('url') || x.searchParams.get('q'); if (/^https?:\/\//.test(t || '')) return t; } } catch (_) { /* kept as sent */ } return u; }
  function compare(r, D) {
    var f = r.fields, S = D.fields, secs = [], same = [], warn = [], self = /^I am the scholar/i.test(r.relationship || ''), who = self ? 'The scholar' : 'The sender';
    var g = function (k) { return String(f[k] || '').trim(); };
    var sec = function (t) { var s = secs.find(function (x) { return x.t === t; }); if (!s) secs.push(s = { t: t, rows: [] }); return s.rows; };
    // one line: x = { key, label, now, sent, changes, on, why }
    var line = function (t, x) { x.on = x.mine || x.on !== false; x.use = false; sec(t).push(x); return x; };
    var set = function (ws, id, field, old, v) { return { worksheet: ws, recordId: id, field: field, oldValue: old || '', newValue: v }; };
    function plain(t, key, label, v, field, o) {
      o = o || {}; if (!v) return; var rec = o.rec || S, ws = o.ws || 'Scholars', old = rec[field] || '', eq = o.eq || function (a, b) { return bare(a) === bare(b); };
      if (!blank(old) && eq(old, v)) { same.push(label); return; }
      var x = { key: key, label: label, now: blank(old) ? (old && old !== 'Unknown / verify' ? old : old ? 'Unknown' : BLANK) : old, sent: o.show || v, changes: [set(ws, o.id, field, old, v)].concat(o.more || []) };
      if (o.why) { x.on = false; x.why = o.why; x.fixed = o.fixed; }
      if (!blank(old)) x.mine = true;
      return line(t, x);
    }
    // who they are
    var said = g('indigenous') === 'Yes' ? 'iTaukei' : g('indigenous'), father = g('p0'), rot = said === 'Rotuman', old = S['Province Paternal'] || '';
    if (rot && !father) father = 'Rotuma';
    if (said && said === D.kin) same.push('Identity');
    else if (['iTaukei', 'Rotuman', 'Part iTaukei', 'Part Rotuman'].indexOf(said) >= 0) {
      {
        var sure = self && rot && blank(old), k = line('who', { key: 'kin', label: 'Identity', now: D.kin, sent: said, kin: said, on: sure, why: sure ? '' : 'Identity changes how this scholar is counted, so this is not ticked. Tick it only if you are sure.' });
        var from = rot ? ', with ' + (self ? 'their' : 'the') + ' father from Rotuma' : '';
        k.warn = 'your record says ' + D.kin + '. ' + who + ' says ' + said + from + '.';
        var sp = D.split; if (sp && !D.hidden && !/^Part /.test(D.kin) && !/^Part /.test(said)) k.warn += ' If you approve, this scholar moves from the ' + D.kin + ' row to the ' + said + ' row (' + (rot ? (sp[0] - 1) + ' iTaukei, ' + (sp[3] + 1) : (sp[0] + 1) + ' iTaukei, ' + (sp[3] - 1)) + ' Rotuman).';
        if (said === 'Part iTaukei') k.warn += ' Approving this keeps the scholar on the dashboard, counted under no province.';
        if (said === 'Part Rotuman') k.warn += ' Approving this hides the scholar for now: not on the dashboard, in its totals or in the public search. No email is then sent.';
      }
    } else if (said) warn.push('the form’s answer to indigeneity was “' + said + '”. Nothing here changes the identity on the record.');
    plain('who', 'salutation', 'Title', g('salutation'), 'Title / Salutation');
    if (['Female', 'Male'].indexOf(g('gender')) >= 0) plain('who', 'gender', 'Gender', g('gender'), 'Gender'); else if (g('gender') === 'Prefer not to say') warn.push('gender was answered “Prefer not to say”, so nothing changes there.'); else if (g('gender')) warn.push('gender was given as “' + g('gender') + '”. Please set it yourself in the full profile if you know it.');
    // retired and deceased. The record has no box for the year retired, so it goes at the end of Record Notes.
    var ry = g('retired') === 'Yes' ? g('retired_year') : '', rn = S['Record Notes'] || '', said1 = 'Retired in ' + ry + '.', isRet = S.Retired === 'TRUE';
    var noteIt = ry && rn.indexOf('Retired in ' + ry) < 0 ? [set('Scholars', '', 'Record Notes', rn, rn ? rn + ' ' + said1 : said1)] : [];
    if (g('retired') === 'Yes') {
      if (!isRet) line('who', { key: 'retired', label: 'Retired', now: 'No', sent: 'Yes' + (ry ? ', in ' + ry + ' (the year goes in Record notes)' : ''), changes: [set('Scholars', '', 'Retired', S.Retired || 'FALSE', 'TRUE')].concat(noteIt) });
      else if (noteIt.length) line('who', { key: 'retired', label: 'Year retired', now: 'Retired, no matching year in Record notes', sent: ry + ' (goes in Record notes)', changes: noteIt });
      else same.push('Retired');
    } else if (g('retired') === 'No') { if (isRet) warn.push('the form says this scholar is not retired, but your record says Retired. Change it in the full profile if you agree.'); else same.push('Not retired'); }
    var dy = g('deceased_year'), life = S['Alive / Deceased'] || '', yod = S['Year of Death'] || '';
    if (g('deceased') === 'Yes') {
      if (life !== 'Deceased') line('who', { key: 'deceased', label: 'Deceased', now: life || BLANK, sent: 'Yes' + (dy ? ', in ' + dy : ''), on: false, why: 'Please confirm this before you tick it.' + (self ? ' The sender also says they are the scholar.' : ''), changes: [set('Scholars', '', 'Alive / Deceased', life, 'Deceased')].concat(dy && dy !== yod ? [set('Scholars', '', 'Year of Death', yod, dy)] : []) });
      else if (dy) plain('who', 'deceased', 'Year of death', dy, 'Year of Death'); else same.push('Deceased');
    } else if (g('deceased') === 'No') {
      if (life === 'Deceased') warn.push('the form says this scholar is not deceased, but your record says Deceased. Change it in the full profile if you agree.');
      else if (life === 'Alive') same.push('Alive'); else line('who', { key: 'deceased', label: 'Alive or deceased', now: life || BLANK, sent: 'Alive', changes: [set('Scholars', '', 'Alive / Deceased', life, 'Alive')] });
    }
    var alt = g('alt_names'), had = S['Name Variants / Aliases'] || '';
    if (alt) { if (had && had.split(/[;|]/).some(function (a) { return fold(a) === fold(alt); })) same.push('Other names'); else line('who', { key: 'alt', label: 'Other names', now: had || BLANK, sent: had ? 'Add ' + alt : alt, changes: [set('Scholars', '', 'Name Variants / Aliases', had, had ? had + '; ' + alt : alt)] }); }
    if (r.files && r.files.indexOf('photo') >= 0) line('who', { key: 'photo', label: 'Photo', now: D.hasPhoto ? 'Has a photo' : 'None', sent: 'Photo sent', photo: true, mine: D.hasPhoto });
    // vanua
    [['p', 'Father’s ', 'Paternal'], ['m', 'Mother’s ', 'Maternal']].forEach(function (s) {
      ['Province', 'District', 'Village', 'Island'].forEach(function (n, i) {
        var v = s[0] === 'p' && !i ? father : g(s[0] + i), key = s[0] + i, label = s[1] + n.toLowerCase(), why = '', bad = ''; if (!v) return;
        if (!i) { var hit = D.provinces.find(function (p) { return fold(p) === fold(v); }); if (hit) v = hit; else why = bad = 'This is not in the province list. Choose it in the full profile.'; }
        if (/^Part /.test(said) && s[0] === 'p') why = i ? 'The father was not confirmed as iTaukei' + (said === 'Part Rotuman' ? ' or Rotuman.' : '.') : 'A ' + said.replace('Part', 'part') + ' scholar has no father’s province.';
        var x = plain('vanua', key, label, v, n + ' ' + s[2], { why: why, fixed: !!bad });
        var kin = secs.length && secs[0].rows.find(function (y) { return y.key === 'kin'; });
        if (x && s[0] === 'p' && kin && !/^Part /.test(said) && ((x.on && !x.mine) || (!i && !why))) { x.withKin = true; if (kin.on) { x.on = true; x.use = !!x.mine; } else if (!x.mine) { x.on = false; x.why = 'This goes with Identity, so tick both or neither.'; } }
      });
    });
    // degrees
    // every degree has its own table, so what was sent is always beside the degree it belongs to
    var titled = function (d) { return (d['Degree Stage'] === "Master's" ? 'Master’s degree: ' : 'PhD or doctorate: ') + ([d['C_Uni name'] || d['O_Uni name'], d['Degree / Qualification']].filter(Boolean).join(', ') || 'no details yet'); };
    var taken = {}, me = fold(r.given_names + ' ' + r.surname).split(' ');
    ['m', 'm2', 'm3', 'm4', 'd', 'd2', 'd3', 'd4', 'ip'].forEach(function (p) {
      var h = function (k) { return g(p + '_' + k); }, phd = p === 'ip' ? /phd|doctor/i.test(h('level')) : p[0] === 'd', stage = phd ? 'PhD/Doctorate' : "Master's", word = phd ? 'PhD' : 'Master’s', name = h('degree');
      if (!Object.keys(f).some(function (k) { return k.indexOf(p + '_') === 0; })) return;
      if (h('note')) warn.push('a note was sent with the ' + word + (name ? ' (' + name + ')' : '') + ': “' + h('note') + '”. It is not saved to the record.');
      var nw = fold(name).split(' ').filter(Boolean); if (nw.length > 1 && nw.every(function (y) { return me.indexOf(y) >= 0; })) name = '';
      if (/\b(mbbs|mb\s?chb|bachelor of medicine)\b/i.test(name)) { if (S['Medical Doctor'] === 'TRUE') same.push('Medical doctor'); else line('who', { key: 'md', label: 'Medical doctor', now: 'No', sent: 'Yes (' + [name, h('uni'), h('year')].filter(Boolean).join(', ') + ')', changes: [set('Scholars', '', 'Medical Doctor', S['Medical Doctor'] || 'FALSE', 'TRUE')] }); return; }
      if (h('status') === 'Not completed') { warn.push('the form says the ' + word + ' was not completed. Check the record yourself.'); return; }
      var going = p === 'ip' || h('status') === 'In progress', yr = (h('year').match(/^(19|20)\d\d$/) || [''])[0], mode = /^Coursework$/i.test(h('mode')) ? 'Coursework' : /^Research/i.test(h('mode')) ? 'By thesis' : '';
      if (h('mode') && !mode) warn.push('pathway for the ' + word + ' was given as “' + h('mode') + '”. The database keeps only Coursework or By thesis.');
      var mine = D.degrees.filter(function (d) { return d['Degree Stage'] === stage && !taken[d['Degree ID']]; });
      var score = function (d) { var u = h('uni') && [d['C_Uni name'], d['O_Uni name']].some(function (x) { return x && sameUni(x, h('uni')); }), y = yr && d['Year / Status'] === yr, n = name && (within(name, d['Degree / Qualification']) || within(d['Degree / Qualification'], name)); return (u ? 2 : 0) + (y ? 2 : 0) + (n ? 2 : 0) - (h('uni') && !blank(d['C_Uni name']) && !u ? 1 : 0) - (yr && /^\d{4}$/.test(d['Year / Status']) && !y ? 1 : 0); };
      var best = mine.map(function (d) { return [score(d), d]; }).sort(function (a, b) { return b[0] - a[0]; })[0], bits = ['degree', 'uni', 'year'].some(h);
      var d = best && (best[0] >= 2 || (!bits && mine.length === 1)) ? best[1] : null, t = (d ? titled(d) : (phd ? 'PhD or doctorate' : 'Master’s degree') + ' sent that is not in the database: ' + ([name, h('uni')].filter(Boolean).join(', ') || 'no details')), k0 = t, c0 = 1; while (T[t] && secs.some(function (s) { return s.t === t; })) t = k0 + ' (' + (++c0) + ')';
      T[t] = [t, phd ? '#6a1b9a' : '#016b7f'];
      if (d) {
        taken[d['Degree ID']] = 1; var o = { rec: d, ws: 'Graduate Degrees', id: d['Degree ID'] }, w = function (x) { return Object.assign({}, o, x); };
        // the same as plain(), but an answer the record already has is shown in this degree's table
        var row = function (t, key, label, v, field, o) { var n = same.length; plain(t, key, label, v, field, o); if (same.length > n) { same.length = n; sec(t).push({ info: true, key: key, label: label, now: field === 'O_Uni name' ? d['C_Uni name'] || d[field] : d[field], sent: v }); } };
        row(t, p + 'n', 'Degree', name, 'Degree / Qualification', o); row(t, p + 'u', 'University', h('uni'), 'O_Uni name', w({ eq: function (a, b) { return sameUni(a, b) || sameUni(d['C_Uni name'] || '', b); } }));
        row(t, p + 'c', 'Country', h('country'), 'Country', w({ eq: function (a, b) { return bare(a) === bare(b) || bare(a).indexOf('new zealand') >= 0 && bare(b).indexOf('new zealand') >= 0; } }));
        if (yr && !going) { var y0 = d['Year / Status']; if (y0 === yr) sec(t).push({ info: true, key: p + 'y', label: 'Year completed', now: y0, sent: yr }); else { var busy = /^(current|in progress|ongoing)/i.test(y0) || d['Completion Status'] === 'In progress'; line(t, { key: p + 'y', label: 'Year completed', now: y0 || BLANK, sent: yr, mine: /^\d{4}$/.test(y0) || busy, why: busy ? 'Your record says this degree is still in progress. Check whether it is now finished.' : '', changes: [set(o.ws, o.id, 'Year / Status', y0, yr)].concat(d['Completion Status'] === 'Completed' ? [] : [set(o.ws, o.id, 'Completion Status', d['Completion Status'], 'Completed')]) }); } }
        row(t, p + 'm', 'Pathway', mode, 'Study Mode', o); row(t, p + 'f', 'Field', h('field'), 'Field / Discipline', o);
        row(t, p + 't', 'Thesis title', h('title'), 'Thesis / Research Title', w({ eq: function (a, b) { return fold(a) === fold(b); } })); row(t, p + 'l', 'Link to the thesis', direct(h('link')), 'Thesis / Repository URL', w({ eq: function (a, b) { return urlKey(a) === urlKey(b); } }));
        var e = direct(h('proof')), slot = [1, 2].map(function (n) { return 'Evidence URL ' + n; }).find(function (k) { return !d[k]; });
        if (e) { if ([1, 2].some(function (n) { return urlKey(d['Evidence URL ' + n]) === urlKey(e); })) sec(t).push({ info: true, key: p + 'e', label: 'Evidence link', now: e, sent: e }); else if (slot) row(t, p + 'e', 'Evidence link', e, slot, o); else warn.push('another evidence link was sent for the ' + word + ', but both evidence boxes on the record are full: ' + e); }
      } else if (bits) {
        var F = { 'Degree Stage': stage, Verification: 'Not yet verified', 'Completion Status': going ? 'In progress' : yr ? 'Completed' : 'Completed / year unresolved' };
        [['Degree / Qualification', name], ['Field / Discipline', h('field')], ['O_Uni name', h('uni')], ['Country', h('country')], ['Year / Status', going ? '' : yr], ['Study Mode', mode], ['Thesis / Research Title', h('title')], ['Thesis / Repository URL', direct(h('link'))], ['Evidence URL 1', direct(h('proof'))]].forEach(function (x) { if (x[1]) F[x[0]] = x[1]; });
        var others = D.degrees.filter(function (x) { return x['Degree Stage'] === stage; });
        line(t, { key: p + '+', label: 'Add this ' + word, now: others.length ? 'Has ' + others.map(function (x) { return [x['Degree / Qualification'], x['C_Uni name'], x['Year / Status']].filter(Boolean).join(', '); }).join('; ') : 'None listed', sent: [name, h('field'), h('uni'), h('country'), going ? 'in progress' : yr || 'year not known', mode, h('title'), direct(h('link')), direct(h('proof'))].filter(Boolean).join(', '), degree: F, mine: !!others.length, swap: 'Add this as another ' + word, adds: true, why: others.length ? 'Your record already has a ' + word + '. Add this only if it is a different degree.' : '' });
      }
    });
    // degrees on the record that the form did not mention
    D.degrees.forEach(function (d) { if (taken[d['Degree ID']]) return; var t = titled(d), k = t, n = 1; while (secs.some(function (s) { return s.t === t; })) t = k + ' (' + (++n) + ')'; T[t] = [t, d['Degree Stage'] === "Master's" ? '#016b7f' : '#6a1b9a']; sec(t).push({ info: true, none: true, key: 'x' + d['Degree ID'], label: 'All details', now: [d['Degree / Qualification'], d['C_Uni name'] || d['O_Uni name'], d.Country, d['Year / Status']].filter(Boolean).join(', '), sent: 'Nothing was sent about this degree' }); });
    // work
    var pos = [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { var q = function (k) { return g('pos' + n + '_' + k); }, ok = function (v) { return v && v !== 'Other' ? v : ''; }; return { n: n, title: q('title') || ok(q('rank')) || ok(q('lead')), rank: ok(q('rank')), lead: ok(q('lead')), uni: q('uni'), unit: q('unit'), country: q('country'), now: q('now') === 'Present' || q('now') === 'Current', from: (q('from').match(/^\d{4}$/) || [''])[0], to: (q('to').match(/^\d{4}$/) || [''])[0] }; }).filter(function (p) { return p.title || p.uni; });
    var here = pos.find(function (p) { return p.now && (!g('work_place') || bare(p.uni) === bare(g('work_place'))); }), place = g('work_place') || (here && here.uni) || '', land = here && here.country;
    var fixedLand = land && /new zealand/i.test(land) ? 'New Zealand' : land, more = fixedLand && blank(S['Institution Country']) ? [set('Scholars', '', 'Institution Country', S['Institution Country'], fixedLand)] : [];
    plain('work', 'inst', 'Institution', place, 'Current Institution', { show: more.length ? place + ', ' + fixedLand : place, more: more });
    plain('work', 'unit', 'Department or unit', here && here.unit, 'Current Department / Unit'); plain('work', 'role', 'Position', g('work_role') || (here && here.title), 'Current Title / Role');
    pos.forEach(function (p) {
      var key = 'pos' + p.n, when = [p.from, p.now ? 'present' : p.to].filter(Boolean).join(' to '), text = [p.title, p.uni && bare(p.uni) !== bare(place) ? p.uni : '', when].filter(Boolean).join(', ');
      if (!p.title) { warn.push('a position was sent without a title (' + text + '). Add it in the full profile if you know the title.'); return; }
      var TT = 'Academic / Professional Title (verbatim)', at = D.positions.filter(function (x) { return bare(x.Institution) === bare(p.uni); }), hit = at.find(function (x) { return bare(x[TT]) === bare(p.title); });
      if (hit) {
        if ((!p.from || hit['Start Year'] === p.from) && (!p.to || hit['End Year'] === p.to)) same.push(p.title);
        else warn.push('the dates sent for “' + p.title + '” (' + when + ') differ from the record (' + [hit['Start Year'], hit['End Year'] || (/^current/i.test(hit['Role Status']) ? 'present' : '')].filter(Boolean).join(' to ') + '). Change them in the full profile if needed.');
        return;
      }
      var like = at.find(function (x) { var a = bare(p.title).split(' ').map(function (w) { return w.slice(0, 6); }), b = bare(x[TT]).split(' ').map(function (w) { return w.slice(0, 6); }); return a.filter(function (w) { return w.length > 3 && b.indexOf(w) >= 0; }).length > 0; });
      var F = { 'Role Status': p.now ? 'Current' : 'Historical' }; F[TT] = p.title; [['Institution', p.uni], ['Department / Unit', p.unit], ['Country', /new zealand/i.test(p.country) ? 'New Zealand' : p.country], ['Start Year', p.from], ['End Year', p.now ? '' : p.to], ['Standardized Academic Rank', p.rank], ['Leadership Title (verbatim)', p.lead]].forEach(function (x) { if (x[1]) F[x[0]] = x[1]; });
      line('work', { key: key, label: 'Add to positions list', now: like ? 'Has ' + [like[TT], like['Start Year']].filter(Boolean).join(', ') : D.positions.length ? 'Not listed' : 'None listed', sent: text, mine: !!like, swap: 'Add this position too', adds: true, why: like ? 'Your record already has a similar position there.' : '', changes: [{ op: 'appendRow', worksheet: 'Positions', newValue: text, fields: F }] });
    });
    var pu = direct(g('profile')), home = false; try { home = !!pu && /^\/?$/.test(new URL(pu).pathname) && !new URL(pu).search; } catch (_) { /* the service checks it */ }
    var sameUrl = function (a, b) { return urlKey(a) === urlKey(b); };
    plain('work', 'profile', 'Profile page', pu, 'Current Profile URL', { eq: sameUrl, why: home ? 'This is a home page, not the scholar’s own profile, so this is not ticked.' : '' });
    plain('work', 'orcid', 'ORCID', g('orcid'), 'ORCID / Researcher ID', { eq: function (a, b) { return a.replace(/[^\dx]/gi, '').slice(-16) === b.replace(/[^\dx]/gi, '').slice(-16); } }); plain('work', 'gs', 'Google Scholar page', direct(g('scholar')), 'Google Scholar URL', { eq: sameUrl });
    if (g('correction')) warn.push(who.toLowerCase() + ' wrote: “' + g('correction') + '”. This cannot be ticked. Make the change in the full profile if you agree.');
    if (g('evidence') && !/^https?:\/\/\S+$/.test(g('evidence'))) warn.push('notes, comments or feedback were sent: “' + g('evidence') + '”');
    var order = ['who', 'vanua']; secs.sort(function (a, b) { var i = function (s) { var n = order.indexOf(s.t); return n >= 0 ? n : s.t === 'work' ? 9 : /^Master/.test(s.t) ? 3 : 4; }; return i(a) - i(b); });
    return { secs: secs, same: same.filter(function (x, i, a) { return a.indexOf(x) === i; }), warn: warn };
  }

  // ---- the panel ----
  var rows = function () { return cur.c.secs.reduce(function (a, s) { return a.concat(s.rows.filter(function (x) { return !x.info; })); }, []); };
  var keeps = function (x) { return x.on && x.mine && !x.use && !(x.photo && cur.own); };
  var ticked = function () { return rows().filter(function (x) { return x.on; }); };
  var picked = function () { return rows().filter(function (x) { return x.on && !keeps(x); }); }; // only these change the record
  var ready = function () { return ticked().length || !rows().length; }; // with no lines at all, everything sent is already in the record
  function tally() {
    var p = picked(), k = ticked().length - p.length, r = p.filter(function (x) { return x.kin || x.mine && !x.adds; }).length, a = p.length - r;
    return { keep: k, add: a, swap: r, text: ['keeps ' + k + ' of yours', 'adds ' + a, 'replaces ' + r].filter(function (_, i) { return [k, a, r][i]; }).join(', ') };
  }
  // the last column: what Approve does with this line
  function does(x) {
    var pill = function (c, t) { return '<span class="up-pill ' + c + '">' + t + '</span>'; }, link = function (a, t) { return '<button type="button" class="up-link" data-swap="' + a + '" data-key="' + x.key + '">' + t + '</button>'; };
    if (!x.on) return pill('is-off', 'Left as it is');
    if (x.photo && cur.own) return pill('is-add', 'Uses your photo') + '<img src="' + cur.own + '" alt="Your cropped photo">' + link('sent', 'Use the photo sent instead');
    if (x.photo && !x.mine) return pill('is-swap', 'Uses the photo sent') + '<label class="up-own">Add my cropped photo<input type="file" accept="image/jpeg,image/png,image/webp" data-own></label>' + (cur.ownFail ? '<span class="up-bad">' + esc(cur.ownFail) + '</span>' : '');
    if (keeps(x)) return pill('is-keep', 'Keeps yours') + (x.fixed ? '' : link('use', x.swap || 'Use what was sent instead'));
    if (x.kin) return pill('is-swap', 'Changes the identity');
    return x.mine ? pill(x.adds ? 'is-add' : 'is-swap', x.adds ? 'Adds this' : 'Uses what was sent') + link('keep', 'Keep mine instead') : pill('is-add', 'Adds this');
  }
  function draw() {
    var r = cur.r, D = cur.D, c = cur.c;
    cur.el.innerHTML = '<div class="cp-hd">Update: ' + esc(r.given_names + ' ' + r.surname) + '<span>Draft only. Nothing has changed yet.</span></div><div class="up-body"><div class="up-warn" data-warn></div>' + sentFiles(r) +
      c.secs.map(function (s) { return '<table style="--h:' + T[s.t][1] + '"><caption>' + esc(T[s.t][0]) + '</caption><thead><tr><th>Use</th><th>Detail</th><th>In the database now</th><th>Sent on the form</th><th>When you approve</th></tr></thead><tbody>' + s.rows.map(function (x) {
        if (x.info) return '<tr><td></td><td>' + esc(x.label) + '</td><td>' + esc(x.now) + '</td><td>' + esc(x.sent) + '</td><td><span class="up-pill is-off">' + (x.none ? 'Left as it is' : 'Already the same') + '</span></td></tr>';
        return '<tr data-row="' + x.key + '"><td><input type="checkbox" data-use="' + x.key + '" aria-label="Use ' + esc(x.label) + '"' + (x.on ? ' checked' : '') + '></td><td>' + esc(x.label) + '</td><td>' + (x.photo && D.photo ? '<img src="' + esc(/^(data:|https?:)/i.test(D.photo) ? D.photo : '../' + D.photo) + '" alt="Photo in the database now">' : esc(x.now)) + '</td><td>' + (x.photo ? '<span data-photo>Loading the photo</span>' : '<span class="up-new">' + esc(x.sent) + '</span>') + (x.why ? '<span class="up-why">' + esc(x.why) + '</span>' : '') + '<span class="up-bad" data-bad></span></td><td data-does></td></tr>'; }).join('') + '</tbody></table>'; }).join('') +
      (rows().length ? '' : '<p><strong>There is nothing to tick.</strong> Everything sent is already in the record, or needs you to change it in the full profile. Approve marks the submission Added and changes nothing in the record.</p>') +
      (c.same.length ? '<p class="up-same"><strong>Already the same:</strong> ' + esc(c.same.join('; ')) + '.</p>' : '') + '</div><div class="cp-ft">' +
      (r.files && r.files.indexOf('cv') >= 0 ? '<p><strong>The CV is deleted when you approve or decline.</strong> Download it first, at the top of this panel, if you still need it.</p>' : '') +
      (D.hidden ? '<p>No thank-you email will be sent, because this scholar is hidden and has no card to look at.</p>' : r.contributor_email ? '<p><label class="cp-tick"><input type="checkbox" data-up-mail' + (cur.mail ? ' checked' : '') + '>Send a thank-you email to ' + esc((r.contributor_name ? r.contributor_name + ', ' : '') + r.contributor_email) + ' once the updated card can be found on the form</label></p>' : '<p>No email address was given, so no thank-you email can be sent.</p>') + (D.hidden ? '' : window.AskSender.html(r, cur.ask)) +
      '<div class="cp-bar"><button type="button" class="cp-go" data-up="approve" disabled>Approve ticked rows</button><button type="button" class="cp-quiet" data-up="save">Save draft for later</button><button type="button" class="cp-quiet" data-up="close">Close</button><span role="status" data-up-say></span></div></div>';
    window.AskSender.on(cur.el, cur.mail); face(); paint();
  }
  // The CV and photo always have a place at the top of the panel, sent or not. The Download buttons are run by pasifika-submissions.js.
  function sentFiles(r) {
    return '<table class="up-files" style="--h:#0f6650"><caption>Files sent with this form</caption><tbody>' + [['cv', 'CV'], ['photo', 'Profile photo']].map(function (k) {
      var name = r.fields['file_' + k[0]], kept = (r.files || []).indexOf(k[0]) >= 0;
      return '<tr><td>' + k[1] + '</td><td>' + (kept ? '<div class="cp-bar"><span>' + esc(name || 'File sent') + '</span><button type="button" data-get="' + k[0] + '">Download ' + (k[0] === 'cv' ? 'CV' : 'photo') + '</button><span role="status"></span></div>' + (k[0] === 'photo' ? '<span data-photo>Loading the photo</span>' : '') : name ? esc(name) + ': no file stored (deleted, or the upload did not finish)' : 'None sent') + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function face() { cur.el.querySelectorAll('[data-photo]').forEach(function (s) { s.innerHTML = cur.photo ? '<img src="' + cur.photo + '" alt="Photo sent on the form">' : esc(cur.photoFail || 'Loading the photo'); }); }
  function paint(text) {
    var n = ticked().length, sum = tally(), k = rows().find(function (x) { return x.key === 'kin'; }), w = (k ? [k.warn] : []).concat(cur.c.warn), box = cur.el.querySelector('[data-warn]'), errs = cur.errs || {}, any = Object.keys(errs).length;
    box.style.display = w.length ? '' : 'none'; box.innerHTML = w.map(function (t, i) { return '<p>' + (i ? '' : '<strong>Please check:</strong> ') + esc(i ? t[0].toUpperCase() + t.slice(1) : t) + '</p>'; }).join('');
    rows().forEach(function (x) { var tr = cur.el.querySelector('[data-row="' + x.key + '"]'); tr.classList.toggle('on', x.on && !keeps(x)); tr.querySelector('[data-does]').innerHTML = does(x); tr.querySelector('input').checked = x.on; tr.querySelector('[data-bad]').textContent = x.on && !keeps(x) && errs[x.key] || ''; });
    cur.el.querySelector('[data-up=approve]').disabled = cur.busy || cur.dirty || !ready() || !!any || !!cur.fail;
    say(text || (cur.fail ? cur.fail : any ? 'Look at the message in red, or untick that row.' : n ? n + ' ticked: ' + sum.text + '.' + (sum.keep && !sum.swap ? ' Nothing of yours is replaced.' : '') : rows().length ? 'Nothing is ticked. If you do not want to use any of these, set the status to Added in the full submission.' : 'Nothing in the record will change.'));
  }
  function say(t) { var s = cur && cur.el.querySelector('[data-up-say]'); if (s) s.textContent = t; }
  function request(dry) {
    var on = picked(), ch = []; on.forEach(function (x) { (x.changes || []).forEach(function (c) { ch.push(Object.assign({ key: x.key }, c)); }); });
    var kin = on.find(function (x) { return x.kin; }), pic = on.some(function (x) { return x.photo; }), o = { action: 'applyUpdate', submissionId: cur.r.id, changes: ch, degrees: on.filter(function (x) { return x.degree; }).map(function (x) { return { key: x.key, fields: x.degree }; }), kin: kin ? kin.kin : '', photoTicked: pic, photoReplace: pic && !!cur.D.hasPhoto, nothingToChange: !on.length, email: cur.mail, dryRun: dry,
      seen: { degrees: cur.D.degrees.map(function (d) { return d['Degree ID']; }), positions: cur.D.positions.map(function (p) { return p['Position ID']; }) } };
    if (pic && !dry) o.photo = cur.own || cur.photo; return o;
  }
  var timer = 0, turn = 0;
  function check() { cur.dirty = true; cur.errs = {}; cur.fail = ''; paint(); clearTimeout(timer); timer = setTimeout(run, 400); }
  async function run() {
    var mine = ++turn, me = cur, x; if (!picked().length) { cur.dirty = false; return paint(); }
    try { x = await FT.call(request(true)); } catch (e) { x = { status: 'error', reason: e.message }; }
    if (mine !== turn || cur !== me) return; cur.dirty = false; take(x); paint();
  }
  function take(x) {
    cur.errs = x.errors || {}; cur.fail = x.status === 'ok' || x.status === 'empty' || Object.keys(cur.errs).length ? '' : x.reason || (x.status === 'unauthorized' ? 'Please log in again.' : 'The changes could not be checked.');
    var p = picked().find(function (r) { return r.photo; }); if (p && !cur.own && !cur.photo) cur.errs = Object.assign({}, cur.errs, { photo: cur.photoFail || 'The photo is still loading.' });
  }
  async function photo(me) {
    try {
      var r = await window.adminWriteback.pasifika({ action: 'file', id: me.r.id, file: 'photo' }); if (r.status !== 'ok') throw 0; var bits = [];
      for (var u of r.urls) { var got = await fetch(u); if (!got.ok) throw 0; bits.push(await got.blob()); }
      var url = await new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(new Blob(bits, { type: bits[0].type })); });
      me.photo = await FT.square(url);
    } catch (_) { me.photoFail = 'The photo could not be opened here. Download it at the top of this panel, crop it, then add your own.'; }
    if (cur === me && cur.el.querySelector('[data-photo]')) { face(); check(); }
  }
  async function own(file) {
    var me = cur; me.ownFail = '';
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw 0;
      var url = await new Promise(function (ok, no) { var f = new FileReader(); f.onload = function () { ok(f.result); }; f.onerror = no; f.readAsDataURL(file); });
      me.own = await FT.square(url);
    } catch (_) { me.ownFail = 'That file could not be opened. Choose a JPG, PNG or WebP photo.'; }
    if (cur === me) check();
  }
  async function open(r, art) {
    if (!await window.CreateProfile.before()) return;
    var el = document.createElement('div'); el.className = 'cp'; el.innerHTML = '<div class="cp-hd">Comparing with the record</div>'; art.appendChild(el);
    var me = cur = { r: r, el: el, mail: !!r.contributor_email, busy: false, dirty: true, touched: false, errs: {}, fail: '' };
    try {
      var got = await Promise.all([FT.call({ action: 'readUpdate', submissionId: r.id }), FT.call({ action: 'readProfileDraft', submissionId: r.id })]);
      got.forEach(function (x) { if (x.status !== 'ok') throw new Error(x.reason || x.status); }); if (cur !== me) return;
      if (!got[0].open) throw new Error('This submission has already been decided. Refresh the list.');
      cur.D = got[0]; cur.c = compare(r, cur.D); var d = got[1].draft;
      if (d && d.ticks) { rows().forEach(function (x) { if (x.key in d.ticks) { x.on = !!d.ticks[x.key]; x.use = !!(x.mine && d.use && d.use[x.key]); } }); if (d.mail === false) cur.mail = false; }
      cur.ask = d && d.ask || window.AskSender.lines(r, cur.D.degrees);
      draw(); el.scrollIntoView({ block: 'start', behavior: 'smooth' }); if (rows().some(function (x) { return x.photo; })) photo(me); check();
    } catch (e) { if (cur === me) { shut(); FT.alert('The comparison could not be opened: ' + e.message); } }
  }
  function shut() { if (cur) { cur.el.remove(); cur = null; turn++; clearTimeout(timer); } }
  async function approve() {
    var r = cur.r, name = r.given_names + ' ' + r.surname, n = picked().length, me = cur, x, sum = tally(), keep = sum.keep ? ' ' + (sum.keep === 1 ? 'One detail' : sum.keep + ' details') + ' you already have will be kept.' : '';
    if (!await FT.confirm((n ? 'Save ' + (n === 1 ? 'one change' : n + ' changes') + ' to ' + name + ' (' + cur.D.id + ')?' + (sum.swap ? ' This replaces ' + (sum.swap === 1 ? 'one detail' : sum.swap + ' details') + ' already in the record.' : '') : 'Approve the submission for ' + name + ' (' + cur.D.id + ')? Nothing in the record will change.') + keep + ' The submission will be marked Added.') || cur !== me) return;
    cur.busy = true; paint('Saving');
    var ask = cur.mail && !cur.D.hidden && !picked().some(function (y) { return y.kin === 'Part Rotuman'; }) ? window.AskSender.read(cur.el, cur.ask) : [];
    try { await window.AskSender.save(r, ask); } catch (e) { cur.busy = false; paint(e.message); return; }
    try { x = await FT.call(request(false)); } catch (e) { x = { status: 'error', reason: e.message + ' Refresh the list to see whether it was saved before trying again.' }; }
    if (cur !== me) return; cur.busy = false;
    if (!x.saved) { take(x); paint(); return; }
    var t = n ? '<p><strong>' + esc(name) + ' (' + esc(x.id) + ') is updated.</strong> ' + (n === 1 ? 'One change was' : n + ' changes were') + ' saved, and the submission is marked Added.' + esc(keep.replace('will be', sum.keep === 1 ? 'was' : 'were')) + '</p>' : '<p><strong>The submission for ' + esc(name) + ' (' + esc(x.id) + ') is approved.</strong> It is marked Added, and nothing in the record changed.</p>', cv = '';
    try { var c = await window.adminWriteback.pasifika({ action: 'decide', id: r.id, to: 'Added', note: r.review_note || '' }); if (c.status !== 'ok') cv = c.reason || 'The CV could not be deleted.'; } catch (_) { cv = 'The CV could not be deleted. Use the Delete button.'; }
    t += '<p>' + (x.thanks === 'queued' ? 'The thank-you email will go out by itself once the updated card can be found on the form. This can take a few hours.' : 'No thank-you email will be sent.') + (x.thanks === 'queued' && ask.length ? ' It asks for: ' + esc(window.AskSender.said(ask)) + '.' : '') + '</p>' + (cv && r.files && r.files.indexOf('cv') >= 0 ? '<p>' + esc(cv) + '</p>' : '');
    shut(); try { await window.VaveLabAdminReload(); } catch (_) { t += '<p>Refresh the Admin to see the change in the list.</p>'; }
    await reload(); window.CreateProfile.done(t, x.id);
  }
  async function save() {
    var me = cur, ticks = {}, use = {}; rows().forEach(function (x) { ticks[x.key] = x.on; if (x.use) use[x.key] = true; });
    window.AskSender.read(cur.el, cur.ask);
    if (cur.own && !await FT.confirm('A draft cannot hold your cropped photo, so you will need to add it again when you continue. Save the draft?') || cur !== me) return; say('Saving the draft');
    try { var x = await FT.call({ action: 'saveProfileDraft', submissionId: cur.r.id, draft: { update: true, ticks: ticks, use: use, mail: cur.mail, ask: cur.ask } }); if (x.status !== 'ok') throw new Error(x.reason || x.status); if (cur !== me) return; shut(); await reload(); window.CreateProfile.done('<p><strong>The draft is saved.</strong> The submission is marked Checking. Click Continue update to carry on.</p>'); }
    catch (e) { if (cur === me) say('Not saved. ' + e.message); }
  }
  // identity and the father's line go together, because the father's line decides both
  function pair(x) {
    if (x.key !== 'kin' && !(x.key === 'p0' && x.withKin)) return; var go = x.on && !keeps(x);
    rows().forEach(function (y) { if (y === x || !(y.key === 'kin' ? x.withKin : y.withKin)) return; if (y.mine) { y.use = go; if (go) y.on = true; } else y.on = go; });
  }
  root.addEventListener('change', function (e) {
    if (!cur || !cur.el.contains(e.target)) return; var t = e.target; cur.touched = true;
    if (t.matches('[data-up-mail]')) { cur.mail = t.checked; window.AskSender.on(cur.el, cur.mail); }
    if (t.matches('[data-own]')) { if (t.files[0]) own(t.files[0]); return; }
    if (!t.dataset.use) return; var x = rows().find(function (y) { return y.key === t.dataset.use; }); x.on = t.checked; if (!x.on) x.use = false;
    pair(x); check();
  });
  root.addEventListener('click', async function (e) {
    var l = e.target.closest('[data-swap]'); if (l && cur && !cur.busy && cur.el.contains(l)) {
      var x = rows().find(function (y) { return y.key === l.dataset.key; }), key = l.dataset.key; cur.touched = true;
      if (l.dataset.swap === 'sent') cur.own = ''; else { x.use = l.dataset.swap === 'use'; pair(x); } check();
      var f = cur.el.querySelector('[data-row="' + key + '"] [data-does] button, [data-row="' + key + '"] [data-does] input'); if (f) f.focus(); return;
    }
    var b = e.target.closest('[data-up]'); if (!b) return; var art = b.closest('.ppq'), r = art.cpRow, a = b.dataset.up;
    if (a === 'open') return open(r, art);
    if (a === 'record') return window.VaveLabAdminOpen(r.scholar_id);
    if (!cur || cur.busy) return;
    if (a === 'approve') return approve();
    if (a === 'save') return save();
    if (a === 'close' && (!cur.touched || await FT.confirm('Close without saving the ticks you changed?'))) shut();
  });
  window.UpdateProfile = {
    before: async function () { if (cur && cur.touched && !await FT.confirm('An update is open and has ticks you have not saved. Close it and lose those changes?')) return false; shut(); return true; },
    dress: function (art, r, again) {
      reload = again; var first = art.querySelector('dl'), bar = document.createElement('div'), meta = art.querySelector('.meta'); bar.className = 'cp-bar';
      if (/^I am the scholar/i.test(r.relationship || '')) meta.textContent += ' · Sent by the scholar'; if (r.draft_at) meta.textContent += ' · Draft saved ' + AdminTime.format(r.draft_at);
      bar.innerHTML = '<button type="button" data-up="open">' + (r.draft_at ? 'Continue update' : 'Update profile') + '</button><button type="button" class="cp-quiet" data-cp="full" aria-expanded="false">Show full submission</button><button type="button" class="cp-quiet" data-up="record">Open current profile</button><button type="button" class="cp-no" data-cp="decline">Decline</button>';
      for (var n = first; n; n = n.nextElementSibling) { n.setAttribute('data-cp-more', ''); n.classList.add('cp-hide'); }
      first.before(bar);
    }
  };
})();
