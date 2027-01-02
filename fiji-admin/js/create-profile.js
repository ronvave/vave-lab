/* Fiji Admin, Find postgraduate tab: turn a new-scholar submission into a draft profile to check, edit and approve.
   Nothing is saved to the main records until Approve is clicked. Every check is done by the Fiji Admin service. */
(function () {
  'use strict';
  var root = document.getElementById('pp-queue'); if (!root || (root.dataset.country || 'FJI') !== 'FJI') return;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fold = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f\u02bb\u02bc'‘’`]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var opts = null, cur = null, reload = null, YES = [['FALSE', 'No'], ['TRUE', 'Yes']];
  // [name in the database, label, type, choices, wide, needed]
  var vanua = function (s) { return [['Province ' + s, 'Province', 'province'], ['District ' + s, 'District (tikina)'], ['Village ' + s, 'Village'], ['Island ' + s, 'Island']]; };
  var WHO = [
    ['The scholar', '#7a1f3d', [['Title / Salutation', 'Title', 'select', ['Dr', 'Prof', 'Rev', 'Rev Dr', 'Mr', 'Mrs', 'Ms']], ['Given Names', 'Given names', '', 0, 0, 1], ['Family Name', 'Family name', '', 0, 0, 1], ['Gender', 'Gender', 'select', ['Female', 'Male', 'Unknown / verify']], ['Name Variants / Aliases', 'Other names used'],
      ['Identity Verification Status', 'How do you know they are iTaukei?', 'select', [['Owner-confirmed', 'I confirm it myself'], ['Stated by the scholar', 'The scholar told us'], ['Stated by someone who knows them', 'Someone who knows them told us'], ['Stated in a source', 'A source says so']], 0, 1], ['Medical Doctor', 'Medical doctor?', 'select', YES],
      ['Retired', 'Retired?', 'select', YES], ['Alive / Deceased', 'Alive or deceased?', 'select', ['Alive', 'Deceased', 'Unknown']], ['Year of Death', 'Year of death, if known'],
      ['Identity Evidence', 'Evidence for identity', '', 0, 1], ['Source Basis', 'Where this record came from', '', 0, 1, 1]]],
    ['Father’s vanua', '#7a1f3d', vanua('Paternal')], ['Mother’s vanua', '#7a1f3d', vanua('Maternal')]];
  var WORK = ['Current work and links', '#5b1a8c', [['Current Institution', 'Institution or employer'], ['Current Title / Role', 'Position'], ['Current Department / Unit', 'Department or unit'], ['Institution Country', 'Country', 'countries'], ['Primary Discipline / Field', 'Main field', 'fields'], ['ORCID / Researcher ID', 'ORCID'], ['Current Profile URL', 'Profile page'], ['Google Scholar URL', 'Google Scholar page'], ['Record Notes', 'Record notes', '', 0, 1]]];
  var DEG = [['Degree / Qualification', 'Degree', '', 0, 0, 1], ['Field / Discipline', 'Field', 'fields', 0, 0, 1], ['Completion Status', 'Finished?', 'select', [['Completed', 'Completed'], ['In progress', 'In progress'], ['Completed / year unresolved', 'Completed, year not known']], 0, 1], ['Year / Status', 'Year completed'], ['O_Uni name', 'University', 'universities'], ['Country', 'Country', 'countries'], ['Study Mode', 'Pathway', 'select', ['Coursework', 'By thesis']], ['Verification', 'How sure is this?', 'select', ['Verified', 'High', 'Moderate', 'Not yet verified'], 0, 1], ['Evidence URL 1', 'Evidence link', '', 0, 1], ['Evidence URL 2', 'Second evidence link', '', 0, 1], ['Thesis / Research Title', 'Thesis title', '', 0, 1], ['Thesis / Repository URL', 'Link to the thesis', '', 0, 1]];

  var css = document.createElement('style');
  css.textContent = '.cp-dec{width:min(620px,calc(100vw - 32px))!important}.cp-dec h3{margin:0 0 10px;font-size:1.15rem}.cp-dec label{display:block;font-weight:700;margin:0 0 6px}.cp-dec .cp-tick{font-weight:400;margin:0 0 14px}.cp-dec .cp-dec-no{color:#8c1d18;font-weight:700}.cp-dec .cp-dec-no:empty{display:none}.cp-hide{display:none!important}#pp-queue .cp-ask{border:2px solid #b7791f;border-radius:10px;background:#fffaf0;padding:6px 16px 12px;margin:0 0 14px;color:#111}#pp-queue .cp-ask legend{font-weight:700;padding:0 6px}#pp-queue .cp-ask p{margin:0 0 8px}#pp-queue .cp-ask>div{display:flex;flex-wrap:wrap;gap:6px 22px;align-items:center;border-top:1px solid #e5d3ae;padding:8px 0}#pp-queue .cp-ask>div>span{flex:1 1 300px;overflow-wrap:anywhere}#pp-queue .cp-ask small{display:block;font-size:.88rem;color:#444}#pp-queue .cp-ask .cp-tick{margin:0}#pp-queue .cp-ask .cp-ask-off{margin:6px 0 0;font-weight:600}#pp-queue .cp-ask .cp-ask-off[hidden]{display:none}.cp-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 12px}#pp-queue .cp-quiet{background:#fff;color:#005f6b}#pp-queue .cp-no{background:#fff;color:#8c1d18;border-color:#8c1d18}#pp-queue .cp-go{background:#1d6b3a;border-color:#1d6b3a}#pp-queue .cp-go:disabled{background:#e3e3df;border-color:#888;color:#444;opacity:1;cursor:not-allowed}.cp-tick{display:flex;gap:8px;align-items:center;font-weight:600}#pp-queue .cp-tick input{width:18px;height:18px;padding:0;margin:0;flex:none}.cp-mail{margin:0 0 10px;font-weight:600}' +
    '.cp{border:1px solid #9bb;border-radius:14px;overflow:hidden;margin:14px 0 4px;background:#fff;color:#111}.cp-hd{background:#005f6b;color:#fff;padding:13px 20px;font-size:1.2rem;font-weight:700;display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:space-between;align-items:center}.cp-hd span{font-size:.92rem;font-weight:600;background:#fff;color:#7b2040;border-radius:99px;padding:4px 14px}.cp-two{display:grid;grid-template-columns:minmax(0,1fr) 370px;gap:20px;padding:18px 20px}.cp-side{position:sticky;top:12px;align-self:start}' +
    '.cp-sec{border:1px solid var(--h);border-radius:12px;overflow:hidden;margin:0 0 14px}.cp-sec h4{margin:0;background:var(--h);color:#fff;font-size:1.02rem;padding:8px 14px;display:flex;justify-content:space-between;align-items:center}#pp-queue .cp-sec h4 button{background:#fff;color:#8c1d18;border-color:#fff;padding:3px 10px;font-size:.85rem}.cp-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px;padding:12px 14px 14px}.cp-w{grid-column:1/-1}.cp-f label{font-weight:600;font-size:.92rem;display:flex;justify-content:space-between;gap:6px;align-items:flex-end;margin:0 0 4px}.cp-f i{font-style:normal;font-size:.78rem;font-weight:600;border-radius:99px;padding:1px 8px;white-space:nowrap;background:#dceef0;color:#0b4f5a}.cp-f i:empty{display:none}.cp-f i.calc{background:#ece3f7;color:#4a148c}.cp-f i.mine{background:#e4f1e6;color:#14532d}.cp-f i.need{background:#c62828;color:#fff}#pp-queue .cp-f input,#pp-queue .cp-f select{box-sizing:border-box;width:100%;min-width:0;border:1px solid #6d8a90;padding:8px 11px;text-overflow:ellipsis}#pp-queue .cp-f.is-bad input,#pp-queue .cp-f.is-bad select{border:2px solid #c62828;background:#fff5f4}.cp-f p{margin:4px 0 0;font-size:.88rem;font-weight:600;color:#991b1b}.cp-f p:empty{display:none}' +
    '.cp-side>div{border:1px solid #9bb;border-radius:12px;padding:14px 16px;margin:0 0 14px}.cp-side h4{margin:0 0 10px;font-size:1.05rem;color:#0b4f5a}.cp-side .cp-card{border-top:7px solid #6a1b9a}.cp-face{display:flex;gap:14px;align-items:flex-start}.cp-av{width:70px;height:70px;border-radius:50%;background:#d5ecee;color:#0b4f5a;display:grid;place-items:center;font-weight:700;font-size:1.5rem;flex:none}.cp-nm{font-size:1.3rem;font-weight:700;line-height:1.2;overflow-wrap:anywhere}.cp-pill{display:inline-block;background:#6a1b9a;color:#fff;border-radius:99px;padding:3px 12px;font-weight:600;font-size:.9rem;margin:8px 0 3px}.cp-pill.is-m{background:#016b7f}.cp-side ul{margin:0;padding:0;list-style:none}.cp-side li{padding:8px 0 8px 30px;position:relative;border-top:1px solid #dde3e3;overflow-wrap:anywhere}.cp-side li:first-child{border:0}.cp-side li:before{content:"!";position:absolute;left:0;top:9px;width:20px;height:20px;border-radius:50%;color:#fff;font-size:.82rem;font-weight:700;display:grid;place-items:center;background:#a34f00}.cp-side li.ok:before{content:"✓";background:#1d6b3a}.cp-side li.stop:before{background:#c62828}.cp-side li .cp-tick{margin:6px 0 0}.cp-ft{padding:14px 20px;background:#eef5f5;border-top:1px solid #9bb}.cp-ft .cp-bar{margin:0}.cp-ft p{margin:0 0 10px}' +
    '.cp-show>div{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:12px 14px 14px}.cp-show label{display:flex;gap:10px;align-items:flex-start;border:1px solid #6d8a90;border-radius:10px;padding:10px 12px;cursor:pointer}.cp-show label:has(:checked){border:2px solid #0e7490;background:#e8f5f8;padding:9px 11px}.cp-show strong{display:block}#pp-queue .cp-show input{width:18px;height:18px;padding:0;margin:3px 0 0;flex:none}.cp-show.is-bad{border:2px solid #c62828}.cp-show p{grid-column:1/-1;margin:0;font-weight:600;color:#991b1b}.cp-show p:empty{display:none}@media(max-width:640px){.cp-show>div{grid-template-columns:minmax(0,1fr)}}' +
    '#cp-done{border:2px solid #15803d;border-radius:12px;background:#f0fdf4;color:#111;padding:14px 18px;margin:0 0 16px}#cp-done p{margin:0 0 10px}#cp-done button{font:inherit;padding:8px 14px;border-radius:8px;border:1px solid #005f6b;background:#005f6b;color:#fff;font-weight:600;cursor:pointer;margin-right:8px}@media(max-width:1000px){.cp-two{grid-template-columns:minmax(0,1fr)}.cp-side{position:static}}@media(max-width:640px){.cp-g{grid-template-columns:minmax(0,1fr)}}';
  document.head.appendChild(css);

  // ---- ask the sender for what is missing about a degree: coursework or thesis, and a link or official evidence ----
  // One line for each Master's and PhD on the form, and for each one already on the record. The ticked lines go in the thank-you email.
  var EMPTY = function (v) { return !v || /^unknown/i.test(v); };
  window.AskSender = {
    lines: function (r, degrees) {
      var f = r.fields, out = [];
      ['m', 'm2', 'm3', 'm4', 'd', 'd2', 'd3', 'd4'].forEach(function (t) {
        var g = function (k) { return String(f[t + '_' + k] || '').trim(); }; if (!['degree', 'field', 'uni', 'year', 'title', 'mode', 'link', 'proof'].some(g) || /^In progress/.test(g('status'))) return;
        out.push({ set: t[0], label: [g('degree'), g('uni'), g('year')].filter(Boolean).join(', '), from: 'Sent on this form', mode: EMPTY(g('mode')), proof: !g('link') && !g('proof') && !Object.keys(f).some(function (k) { return k.indexOf('file_' + t + '_a') === 0; }) });
      });
      (degrees || []).forEach(function (d) {
        var m = /^Master/.test(d['Degree Stage']); if (!m && !/^PhD|^Doct/.test(d['Degree Stage']) || /^In progress/.test(d['Completion Status'] || '')) return;
        // The same degree is also on the form: ask once, on the form's line.
        var twin = ['', '2', '3', '4'].some(function (n) { var t = (m ? 'm' : 'd') + n + '_', y = f[t + 'year'], u = fold(f[t + 'uni']); return (y && y === d['Year / Status']) || (!!u && u === fold(d['O_Uni name'])); });
        // A PhD, and a Master's with a thesis title, already show as by thesis on the card, so the pathway is not ticked for them.
        out.push({ set: m ? 'm' : 'd', label: [d['Degree / Qualification'], d['O_Uni name'], d['Year / Status']].filter(function (v) { return v && !/^Unknown/.test(v); }).join(', '), from: 'Already on the record',
          mode: m && EMPTY(d['Study Mode']) && !d['Thesis / Research Title'] && !twin, proof: !twin && !d['Thesis / Repository URL'] && !d['Evidence URL 1'] && !d['Evidence URL 2'] });
      });
      return out;
    },
    html: function (r, lines) {
      if (!r.contributor_email || !lines.length) return '';
      return '<fieldset class="cp-ask"><legend>Ask the sender for missing degree information</legend><p>Anything ticked is added to the thank-you email, with a link that opens the form at this scholar. Lines with something missing are already ticked.</p>' + lines.map(function (x, i) {
        return '<div data-ask="' + i + '"><span><strong>' + (x.set === 'm' ? 'Master’s' : 'PhD') + '</strong>' + (x.label ? ': ' + esc(x.label) : '') + '<small>' + x.from + '</small></span><label class="cp-tick"><input type="checkbox" data-ask-mode' + (x.mode ? ' checked' : '') + '>Coursework or thesis</label><label class="cp-tick"><input type="checkbox" data-ask-proof' + (x.proof ? ' checked' : '') + '>Thesis link or official evidence</label></div>'; }).join('') + '<p class="cp-ask-off" hidden>Turn on the thank-you email to ask for these.</p></fieldset>';
    },
    // keeps the ticks when the panel is drawn again
    read: function (el, lines) { el.querySelectorAll('[data-ask]').forEach(function (d) { var x = lines[+d.dataset.ask]; x.mode = d.querySelector('[data-ask-mode]').checked; x.proof = d.querySelector('[data-ask-proof]').checked; }); return lines.filter(function (x) { return x.mode || x.proof; }); },
    on: function (el, yes) { var a = el.querySelector('.cp-ask'); if (!a) return; a.querySelectorAll('input').forEach(function (i) { i.disabled = !yes; }); a.querySelector('.cp-ask-off').hidden = yes; },
    save: async function (r, list) {
      if (!list.length && !r.ask) return; var x = await window.adminWriteback.pasifika({ action: 'ask', id: r.id, ask: list.map(function (a) { return { set: a.set, label: a.label, mode: a.mode, proof: a.proof }; }) });
      if (x.status !== 'ok') throw new Error(x.reason || 'The request to the sender could not be saved, so nothing was approved. Please try again.');
      r.ask = list.length ? list : null;
    },
    said: function (list) { return (list || []).map(function (a) { return (a.set === 'm' ? 'Master’s' : 'PhD') + (a.label ? ' (' + a.label + ')' : '') + ': ' + [a.mode && 'coursework or thesis', a.proof && 'thesis link or official evidence'].filter(Boolean).join(', and '); }).join('; '); }
  };

  // ---- from the form's answers to a draft ----
  function direct(u) { // a link copied from Google search results becomes the page itself
    try { var x = new URL(u); if (/(^|\.)google\.[a-z.]+$/.test(x.hostname) && x.pathname === '/url') { var t = x.searchParams.get('url') || x.searchParams.get('q'); if (/^https?:\/\//.test(t || '')) return t; } } catch (_) { /* kept as sent */ }
    return u;
  }
  function draftFrom(r) {
    var f = r.fields, S = {}, tags = {}, notes = [], degrees = [], self = /^I am the scholar/i.test(r.relationship || '');
    var day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Pacific/Honolulu' }).format(new Date(r.created_at));
    var put = function (o, pre, k, v, how) { v = String(v == null ? '' : v).trim(); if (v) { o[k] = v; tags[pre + k] = how || 'form'; } };
    put(S, 's:', 'Given Names', r.given_names); put(S, 's:', 'Family Name', r.surname);
    [['salutation', 'Title / Salutation'], ['gender', 'Gender'], ['alt_names', 'Name Variants / Aliases'], ['p0', 'Province Paternal'], ['p1', 'District Paternal'], ['p2', 'Village Paternal'], ['p3', 'Island Paternal'], ['m0', 'Province Maternal'], ['m1', 'District Maternal'], ['m2', 'Village Maternal'], ['m3', 'Island Maternal'], ['work_place', 'Current Institution'], ['work_role', 'Current Title / Role'], ['profile', 'Current Profile URL'], ['orcid', 'ORCID / Researcher ID'], ['scholar', 'Google Scholar URL']].forEach(function (x) { put(S, 's:', x[1], x[0] === 'profile' || x[0] === 'scholar' ? direct(f[x[0]] || '') : f[x[0]]); });
    if (S.Gender === 'Prefer not to say') { notes.push('Gender: they chose “Prefer not to say”, so it is saved as Unknown.'); S.Gender = 'Unknown / verify'; }
    else if (S.Gender && ['Female', 'Male'].indexOf(S.Gender) < 0) { notes.push('Gender was given as “' + S.Gender + '”. Please choose it yourself if you know it.'); delete S.Gender; }
    put(S, 's:', 'Medical Doctor', 'FALSE', 'calc');
    put(S, 's:', 'Retired', f.retired === 'Yes' ? 'TRUE' : 'FALSE', f.retired ? 'form' : 'calc');
    put(S, 's:', 'Alive / Deceased', f.deceased === 'Yes' ? 'Deceased' : 'Alive', f.deceased ? 'form' : 'calc');
    if (f.deceased === 'Yes') put(S, 's:', 'Year of Death', f.deceased_year);
    if (f.deceased === 'Yes' && self) notes.push('The sender says they are the scholar, but also answered Yes to Deceased. Please check before you approve.');
    if (f.retired === 'Yes' && f.retired_year) { put(S, 's:', 'Record Notes', 'Retired in ' + f.retired_year + '.'); notes.push('OK:The year retired (' + f.retired_year + ') is in Record notes.'); }
    if (r.relationship && r.relationship !== 'Other') put(S, 's:', 'Identity Verification Status', self ? 'Stated by the scholar' : 'Stated by someone who knows them', 'calc');
    put(S, 's:', 'Identity Evidence', (self ? 'Stated by the scholar' : 'Stated by the person who sent the details' + (r.relationship ? ' (' + r.relationship.toLowerCase() + ')' : '')) + ' on the Find postgraduates form, ' + day, 'calc');
    put(S, 's:', 'Source Basis', 'Find postgraduates form, ' + day, 'calc');
    var ev = (String(f.evidence || '').match(/https?:\/\/[^\s,;]+/g) || []), clean = ev.map(direct); if (clean.join() !== ev.join()) notes.push('OK:The Google link was changed to the direct link.');
    if (f.evidence && !ev.length) notes.push('Notes/Comments/Feedback: “' + f.evidence + '”.');
    var me = fold(r.given_names + ' ' + r.surname).split(' ');
    [['m', "Master's"], ['m2', "Master's"], ['m3', "Master's"], ['m4', "Master's"], ['d', 'PhD/Doctorate'], ['d2', 'PhD/Doctorate'], ['d3', 'PhD/Doctorate'], ['d4', 'PhD/Doctorate'], ['ip', /phd|doctor/i.test(f.ip_level || '') ? 'PhD/Doctorate' : "Master's"]].forEach(function (x) {
      var p = x[0], g = function (k) { return String(f[p + '_' + k] || '').trim(); }, word = x[1] === "Master's" ? 'Master’s' : 'PhD', name = g('degree'), w = fold(name).split(' ').filter(Boolean);
      var sent = Object.keys(f).filter(function (k) { return k.indexOf('file_' + p + '_a') === 0; }).length; // evidence files stay private, with the submission
      if (sent) notes.push((sent === 1 ? 'An evidence file was' : sent + ' evidence files were') + ' sent for the ' + word + (name ? ' (' + name + ')' : '') + '. Download ' + (sent === 1 ? 'it' : 'them') + ' from the full submission to check.');
      if (!Object.keys(f).some(function (k) { return k.indexOf(p + '_') === 0; })) return;
      if (g('month')) notes.push('OK:The ' + word + ' was completed in ' + g('month') + (g('year') ? ' ' + g('year') : '') + '. The database keeps only the year.');
      if (g('note')) notes.push('Note sent with the ' + word + (name ? ' (' + name + ')' : '') + ': “' + g('note') + '”. It is not saved to the record.');
      if (w.length > 1 && w.every(function (y) { return me.indexOf(y) >= 0; })) { notes.push('The ' + word + ' degree box contains the scholar’s own name' + (g('uni') || g('year') ? ', so the degree name was left out.' : ', so no ' + word + ' was added.')); name = ''; }
      if (/\b(mbbs|mb\s?chb|bachelor of medicine)\b/i.test(name)) { S['Medical Doctor'] = 'TRUE'; S['Record Notes'] = [S['Record Notes'], [name, g('uni'), g('year')].filter(Boolean).join(', ')].filter(Boolean).join(' '); tags['s:Record Notes'] = 'form'; notes.push('“' + name + '” is a bachelor’s medical degree. The scholar is marked as a medical doctor and the degree is in Record notes.'); return; }
      if (!name && !g('uni') && !g('year') && !g('title') && !g('level')) return;
      if (g('status') === 'Not completed') { notes.push('The form says the ' + word + ' was not completed, so it was not added.'); return; }
      var i = degrees.length, D = { 'Degree Stage': x[1] }, pre = i + ':', yr = (g('year').match(/^(19|20)\d\d$/) || [''])[0], going = p === 'ip' || g('status') === 'In progress';
      put(D, pre, 'Degree / Qualification', name); put(D, pre, 'Field / Discipline', g('field')); put(D, pre, 'Evidence URL 1', direct(g('proof'))); put(D, pre, 'O_Uni name', g('uni')); put(D, pre, 'Country', g('country'));
      if (going) { put(D, pre, 'Completion Status', 'In progress'); if (g('year')) notes.push('Expected year for the ' + word + ': ' + g('year') + '. The database keeps no year until the degree is completed.'); }
      else { put(D, pre, 'Year / Status', yr); if (g('status') !== 'Unknown') put(D, pre, 'Completion Status', yr ? 'Completed' : 'Completed / year unresolved', yr ? 'form' : 'calc'); }
      if (/^Coursework$/i.test(g('mode'))) put(D, pre, 'Study Mode', 'Coursework'); else if (/^Research/i.test(g('mode'))) put(D, pre, 'Study Mode', 'By thesis'); else if (g('mode')) notes.push('Pathway for the ' + word + ' was given as “' + g('mode') + '”.');
      put(D, pre, 'Thesis / Research Title', g('title')); put(D, pre, 'Thesis / Repository URL', direct(g('link'))); put(D, pre, 'Verification', 'Not yet verified', 'calc');
      degrees.push(D);
    });
    // the general evidence links fill the first degree's free evidence boxes; a list of graduates sent with that degree stays first
    var spare = []; clean.forEach(function (u, i) { var D = degrees[0], k = D && [1, 2].map(function (n) { return 'Evidence URL ' + n; }).find(function (n) { return !D[n] || D[n] === u; }); if (k) { D[k] = u; tags['0:' + k] = u === ev[i] ? 'form' : 'calc'; } else spare.push(u); });
    if (spare.length) notes.push('More evidence links were sent: ' + spare.join(' '));
    var main = degrees.length && degrees[degrees.length - 1]['Field / Discipline']; if (main) put(S, 's:', 'Primary Discipline / Field', main, 'calc');
    if (/^Part /.test(f.indigenous)) { // a father's village sent with "Don't know" is shown, never filled in
      var dadAt = ['Village', 'District', 'Island', 'Province'].map(function (n) { var k = n + ' Paternal', v = S[k]; delete S[k]; delete tags['s:' + k]; return v; }).filter(Boolean).join(', ');
      if (dadAt) notes.push('Father’s side was sent as “' + dadAt + '”, but the father was not confirmed as iTaukei' + (f.indigenous === 'Part Rotuman' ? ' or Rotuman' : '') + ', so it is left out.');
    }
    if (f.indigenous === 'Part iTaukei') notes.push('Marked Part iTaukei: leave the father’s province blank, so no confederacy is counted.');
    if (Object.keys(f).some(function (k) { return /^pos\d_/.test(k); })) notes.push('Positions were sent. They are not added here. Add them in the full profile after you approve.');
    if (f.correction) notes.push('Note from the sender: “' + f.correction + '”');
    if (f.file_photo) notes.push('A photo was sent. Download it from the full submission and add it in the full profile after you approve.');
    return { fields: S, degrees: degrees, tags: tags, notes: notes, different: [] };
  }

  // ---- the panel ----
  function get(k) { var c = k.indexOf(':'), p = k.slice(0, c), n = k.slice(c + 1); return p === 's' ? cur.d.fields[n] || '' : (cur.d.degrees[+p] || {})[n] || ''; }
  function put(k, v) { var c = k.indexOf(':'), p = k.slice(0, c), n = k.slice(c + 1), o = p === 's' ? cur.d.fields : cur.d.degrees[+p]; if (v) o[n] = v; else delete o[n]; }
  function box(pre, x) {
    var k = pre + x[0], v = get(k), id = 'cp-' + k.replace(/[^A-Za-z0-9]+/g, '-'), t = x[2], h, list = t === 'province' ? (opts.vanua || opts.provinces || []) : t === 'select' ? x[3] : null;
    if (list) h = '<select id="' + id + '" data-k="' + esc(k) + '"><option value="">Choose</option>' + list.map(function (o) { var a = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(a[0]) + '"' + (a[0] === v ? ' selected' : '') + '>' + esc(a[1]) + '</option>'; }).join('') + '</select>';
    else h = '<input id="' + id + '" data-k="' + esc(k) + '" value="' + esc(v) + '" autocomplete="off"' + (t ? ' list="cp-dl-' + t + '"' : '') + '>';
    return '<div class="cp-f' + (x[4] ? ' cp-w' : '') + '" data-box="' + esc(k) + '"' + (x[5] ? ' data-need' : '') + '><label for="' + id + '">' + esc(x[1]) + '<i></i></label>' + h + '<p></p></div>';
  }
  var sec = function (t, c, pre, list, extra) { return '<section class="cp-sec" style="--h:' + c + '"><h4>' + t + (extra || '') + '</h4><div class="cp-g">' + list.map(function (x) { return box(pre, x); }).join('') + '</div></section>'; };
  var kin = function (r) { var a = r.fields.indigenous; return a === 'Rotuman' ? 'Rotuman' : a === 'Part iTaukei' ? 'part iTaukei' : a === 'Part Rotuman' ? 'part Rotuman' : 'iTaukei'; };
  // Part iTaukei only: Ron decides, person by person, whether the scholar is hidden or shown like Dr Aporosa.
  // Part Rotuman is always shown, labelled Part Rotuman Scholar and counted with the Rotumans (Ron, 1 Jan 2027).
  var rotu = function () { return cur.r.fields.indigenous === 'Part Rotuman'; }, part = function () { return cur.r.fields.indigenous === 'Part iTaukei' || rotu(); }, off = function () { return part() && !rotu() && cur.d.display === 'hide'; };
  function choice() {
    if (rotu()) return '<section class="cp-sec cp-show" style="--h:#5b2a9d" data-part><h4>Part Rotuman: shown and counted</h4><div style="display:block"><strong>On the dashboard with the Part Rotuman Scholar label.</strong> Counted in the Rotuman total, and so in the Fiji total. The card shows the mother’s side.</div></section>';
    var o = function (v, t, s) { return '<label><input type="radio" name="cp-display" value="' + v + '"' + (cur.d.display === v ? ' checked' : '') + '><span><strong>' + t + '</strong>' + s + '</span></label>'; };
    return '<section class="cp-sec cp-show" style="--h:#0e7490" data-part><h4>Part iTaukei: hide or show this scholar?</h4><div role="radiogroup" aria-label="Hide or show this scholar">' +
      o('hide', 'Hide for now', 'Kept in the database only. Not on the dashboard, and not in the public search.') + o('show', 'Show, like Dr Aporosa', 'On the dashboard with the Fijian Scholar label. Not counted under any province or confederacy.') + '<p></p></div></section>';
  }
  function draw() {
    var r = cur.r, d = cur.d;
    ['Province Paternal', 'Province Maternal'].forEach(function (k) { var v = d.fields[k]; if (!v) return; var hit = (opts.vanua || opts.provinces || []).find(function (p) { return fold(p) === fold(v); }); if (hit) d.fields[k] = hit; else { d.notes.push(k.replace(' ', ' (').toLowerCase().replace(/^p/, 'P') + '): “' + v + '” is not in the province list. Please choose it.'); delete d.fields[k]; } });
    cur.el.innerHTML = '<div class="cp-hd">Draft profile: ' + esc(r.given_names + ' ' + r.surname) + '<span>Draft only. Nothing is in the database yet.</span></div><div class="cp-two"><div>' + (part() ? choice() : '') +
      WHO.map(function (s) { return sec(s[0], s[1], 's:', s[2].map(function (x) { return x[0] === 'Identity Verification Status' ? [x[0], 'How do you know they are ' + kin(r) + '?'].concat(x.slice(2)) : x; })); }).join('') +
      d.degrees.map(function (g, i) { var m = g['Degree Stage'] === "Master's"; return sec(m ? 'Master’s degree' : 'PhD or doctorate', m ? '#016b7f' : '#6a1b9a', i + ':', DEG, '<button type="button" data-cp="cut" data-i="' + i + '">Remove</button>'); }).join('') +
      '<div class="cp-bar"><button type="button" class="cp-quiet" data-cp="add" data-stage="Master\'s">Add a Master’s</button><button type="button" class="cp-quiet" data-cp="add" data-stage="PhD/Doctorate">Add a PhD</button></div>' +
      sec(WORK[0], WORK[1], 's:', WORK[2]) + '</div><div class="cp-side"><div class="cp-card"><h4>How the card will look</h4><div data-face></div></div><div><h4>Checks</h4><ul data-checks aria-live="polite"></ul></div></div></div>' +
      '<div class="cp-ft">' + (r.files && r.files.indexOf('cv') >= 0 ? '<p><strong>The CV is deleted when you approve or decline.</strong> Download it first from the full submission if you still need it.</p>' : '') +
      (r.contributor_email ? '<p data-nomail class="cp-hide">No thank-you email will be sent, because a hidden scholar has no card to look at.</p><p data-mailrow><label class="cp-tick"><input type="checkbox" data-mail' + (cur.mail ? ' checked' : '') + '>Send a thank-you email to ' + esc((r.contributor_name ? r.contributor_name + ', ' : '') + r.contributor_email) + ' once the scholar card can be found on the form</label></p>' : '<p>No email address was given, so no thank-you email can be sent.</p>') + '<div data-askbox>' + window.AskSender.html(r, cur.ask) + '</div>' +
      '<div class="cp-bar"><button type="button" class="cp-go" data-cp="approve" disabled>Approve and add to database</button><button type="button" class="cp-quiet" data-cp="save">Save draft for later</button><button type="button" class="cp-no" data-cp="decline">Decline</button><button type="button" class="cp-quiet" data-cp="close">Close</button><span role="status" data-say></span></div></div>' +
      ['fields', 'universities', 'countries'].map(function (k) { return '<datalist id="cp-dl-' + k + '">' + (opts[k] || []).map(function (o) { return '<option value="' + esc(o.n || o) + '">'; }).join('') + '</datalist>'; }).join('');
    window.AskSender.on(cur.el, cur.mail); paint(); check();
  }
  function hidden(k) { var i = k.split(':')[0], n = k.slice(i.length + 1); if (k === 's:Year of Death') return get('s:Alive / Deceased') !== 'Deceased'; return i !== 's' && ((/^Thesis/.test(n) && get(i + ':Study Mode') === 'Coursework') || (n === 'Year / Status' && /^In progress|unresolved/.test(get(i + ':Completion Status')))); }
  function paint() {
    var d = cur.d, x = cur.last, errs = (x && x.errors) || {}, need = 0;
    cur.el.querySelectorAll('[data-box]').forEach(function (b) {
      var k = b.dataset.box, v = get(k), e = errs[k.indexOf('s:') ? k : k.slice(2)] || '', off = hidden(k), miss = !off && !v && (b.hasAttribute('data-need') || (/:Year \/ Status$/.test(k) && get(k.split(':')[0] + ':Completion Status') === 'Completed') || (!!e && !v)), t = b.querySelector('i');
      b.classList.toggle('cp-hide', off); if (off) return; if (miss || e) need++;
      b.classList.toggle('is-bad', miss || !!e); t.className = miss ? 'need' : d.tags[k] || ''; t.textContent = miss ? 'Needs you' : v ? { form: 'From the form', calc: 'Filled in for you', mine: 'Your edit' }[d.tags[k]] || '' : '';
      b.querySelector('p').textContent = e && v ? e : '';
    });
    if (part() && !rotu()) { var miss = !d.display, w = cur.el.querySelector('[data-part]'); if (miss) need++; w.classList.toggle('is-bad', miss); w.querySelector('p').textContent = miss ? 'Choose one before you approve.' : ''; }
    if (cur.el.querySelector('[data-mailrow]')) { cur.el.querySelector('[data-mailrow]').classList.toggle('cp-hide', off()); cur.el.querySelector('[data-nomail]').classList.toggle('cp-hide', !off()); }
    cur.el.querySelector('.cp-card h4').textContent = off() ? 'Hidden: no card on the dashboard' : 'How the card will look';
    var look, S = d.fields, nm = [S['Given Names'], S['Family Name']].filter(Boolean).join(' '), ini = [S['Given Names'], S['Family Name']].map(function (w) { return (w || '')[0] || ''; }).join('').toUpperCase();
    cur.el.querySelector('[data-face]').innerHTML = '<div style="' + (look = S['Province Paternal'] === 'Rotuma' || rotu() ? 'background:#5b2a9d' : !opts.confed || !opts.confed[S['Province Paternal']] ? 'background:#0e7490' : 'background:#f1ece2;color:#111') + ';' + (look.indexOf('color:#111') < 0 ? 'color:#fff;' : '') + 'padding:6px 12px;border-radius:8px;margin:0 0 12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;font-size:.9rem">' + (S['Province Paternal'] === 'Rotuma' ? 'Rotuman Scholar' : opts.confed && opts.confed[S['Province Paternal']] ? opts.confed[S['Province Paternal']] + ' Confederacy' : rotu() ? 'Part Rotuman Scholar' : part() ? 'Fijian Scholar' : 'iTaukei Scholar') + '</div><div class="cp-face"><div class="cp-av">' + esc(ini) + '</div><div><div class="cp-nm">' + esc(nm || 'No name yet') + '</div>' + [S['Current Title / Role'], S['Current Institution']].filter(Boolean).map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') +
      d.degrees.map(function (g) { var m = g['Degree Stage'] === "Master's", y = g['Completion Status'] === 'In progress' ? 'in progress' : g['Completion Status'] === 'Completed' ? g['Year / Status'] || '' : ''; return '<div><span class="cp-pill' + (m ? ' is-m' : '') + '">' + (m ? 'Master’s ' : 'PhD ') + esc(y) + '</span></div><div>' + esc([g['O_Uni name'], g.Country].filter(Boolean).join(', ')) + '</div>'; }).join('') +
      '<div>' + esc((rotu() ? ['M: ' + [S['Village Maternal'] && S['Village Maternal'] + ' vlg', S['District Maternal'] && S['District Maternal'] + ' District', 'Rotuma.'].filter(Boolean).join(', ')] : part() && !S['Village Paternal'] && !S['Province Paternal'] && (S['Village Maternal'] || S['Province Maternal']) ? ['M: ' + [S['Village Maternal'] && S['Village Maternal'] + ' vlg', S['Province Maternal'] && S['Province Maternal'] + ' Province.'].filter(Boolean).join(', ')] : [S['Village Paternal'], S['Province Paternal'] === 'Rotuma' && S['District Paternal'], S['Province Paternal']]).filter(Boolean).join(', ')) + '</div></div></div>';
    var li = [], add = function (c, h) { li.push('<li class="' + c + '">' + h + '</li>'); }, dups = (x && x.duplicates) || [];
    if (!x) add('', 'Checking'); else if (x.fail) add('stop', esc(x.fail));
    else {
      if (!dups.length) add('ok', 'No scholar with this name is in the Fiji database.');
      dups.forEach(function (p) { add('stop', '<strong>' + esc(p.why) + ':</strong> ' + esc(p.title) + ' (' + esc(p.id) + ')' + (p.detail ? '. ' + esc(p.detail) : '') + (p.block ? '<br>This ORCID is already in the database, so this scholar cannot be added again.' : '<label class="cp-tick"><input type="checkbox" data-diff="' + esc(p.id) + '"' + (d.different.indexOf(p.id) >= 0 ? ' checked' : '') + '>This is a different person</label>') + '<div style="margin-top:8px"><button type="button" class="cp-quiet" data-cp="see" data-id="' + esc(p.id) + '">Open the existing record</button></div>'); });
      (x.notes || []).forEach(function (n) { add('', esc(n)); });
    }
    d.notes.forEach(function (n) { if (n.indexOf('OK:') === 0) add('ok', esc(n.slice(3))); else add('', esc(n)); });
    if (!d.degrees.length) add('', 'There is no degree in this draft. Add one, unless this scholar is a medical doctor.');
    // a problem with no box of its own on the page (two degrees too alike) still has to be named, or Approve stays grey without a reason
    var boxes = [].map.call(cur.el.querySelectorAll('[data-box]'), function (b) { return b.dataset.box; });
    Object.keys(errs).forEach(function (k) { if (boxes.indexOf(k) >= 0 || boxes.indexOf('s:' + k) >= 0) return; if (k === 'Display' && part()) return; var m = /^(\d+):/.exec(k); add('stop', (m ? 'Degree ' + (+m[1] + 1) + ': ' : '') + esc(errs[k]) + (m ? '. Change it, or remove it if it is the same degree.' : '')); });
    if (need) add('stop', need === 1 ? 'One answer is needed before you can approve.' : need + ' answers are needed before you can approve.');
    var ready = !!x && x.status === 'ok' && !cur.dirty && !need; if (ready) add('ok', 'Ready to approve.');
    cur.el.querySelector('[data-checks]').innerHTML = li.join(''); cur.el.querySelector('[data-cp=approve]').disabled = !ready || cur.busy;
  }
  function request(dry) {
    var deg = cur.d.degrees.map(function (g, i) { var o = {}; Object.keys(g).forEach(function (k) { if (!hidden(i + ':' + k)) o[k] = g[k]; }); return o; });
    var who = Object.assign({}, cur.d.fields); if (hidden('s:Year of Death')) delete who['Year of Death'];
    return { action: 'createProfile', submissionId: cur.r.id, fields: who, degrees: deg, different: cur.d.different, display: part() ? cur.d.display || '' : '', email: cur.mail && !off(), dryRun: dry };
  }
  var timer = 0, turn = 0;
  function check() { if (!cur) return; cur.dirty = true; clearTimeout(timer); timer = setTimeout(run, 500); paint(); }
  async function run() {
    var mine = ++turn, me = cur, x;
    try { x = await FT.call(request(true)); if (!/^(ok|rejected|duplicate|needs_confirmation)$/.test(x.status)) x = { fail: x.reason || (x.status === 'unauthorized' ? 'Please log in again.' : 'The draft could not be checked.') }; } catch (e) { x = { fail: 'The draft could not be checked. ' + e.message }; }
    if (mine !== turn || cur !== me) return; cur.last = x; cur.dirty = false; paint();
  }
  var say = function (t) { var s = cur && cur.el.querySelector('[data-say]'); if (s) s.textContent = t || ''; };
  async function open(r, art) {
    if (cur && cur.touched && cur.r.id !== r.id && !await FT.confirm('Another draft is open and has changes you have not saved. Close it and lose those changes?')) return;
    if (window.UpdateProfile && !await window.UpdateProfile.before()) return;
    shut(); var el = document.createElement('div'); el.className = 'cp'; el.innerHTML = '<div class="cp-hd">Preparing the draft</div>'; art.appendChild(el);
    var me = cur = { r: r, el: el, mail: !!r.contributor_email, last: null, dirty: true, busy: false, touched: false, d: { fields: {}, degrees: [], tags: {}, notes: [], different: [] } };
    try {
      if (!opts) { var o = await FT.call({ action: 'addOptions' }); if (o.status !== 'ok') throw new Error(o.reason || o.status); opts = o; }
      var s = await FT.call({ action: 'readProfileDraft', submissionId: r.id }); if (s.status !== 'ok') throw new Error(s.reason || s.status);
      if (cur !== me) return; cur.d = s.draft || draftFrom(r); if (s.draft && s.draft.mail === false) cur.mail = false; cur.ask = s.draft && s.draft.ask || window.AskSender.lines(r); draw(); el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) { if (cur === me) { shut(); FT.alert('The draft could not be opened: ' + e.message); } }
  }
  function shut() { if (cur) { cur.el.remove(); cur = null; turn++; clearTimeout(timer); } }
  function done(html, id) {
    var old = document.getElementById('cp-done'); if (old) old.remove(); var b = document.createElement('div'); b.id = 'cp-done'; b.setAttribute('role', 'status'); b.innerHTML = html + (id ? '<button type="button" data-open>Open full profile</button>' : '') + '<button type="button" data-shut style="background:#fff;color:#005f6b">Close message</button>';
    root.parentNode.insertBefore(b, root); b.addEventListener('click', function (e) { if (e.target.matches('[data-open]')) window.VaveLabAdminOpen(id); if (e.target.matches('[data-shut]')) b.remove(); }); b.scrollIntoView({ block: 'center' });
  }
  async function approve() {
    var r = cur.r, name = get('s:Given Names') + ' ' + get('s:Family Name'), n = cur.d.degrees.length;
    if (!await FT.confirm('Add ' + name + (n ? ' and ' + (n === 1 ? 'one degree' : n + ' degrees') : '') + ' to the Fiji database?' + (off() ? ' This scholar will be hidden: not on the dashboard, and not in the public search.' : ''))) return;
    cur.busy = true; paint(); say('Saving'); var me = cur, x;
    var ask = cur.mail && !off() ? window.AskSender.read(cur.el, cur.ask) : [];
    try { await window.AskSender.save(r, ask); } catch (e) { cur.busy = false; paint(); say(e.message); return; }
    try { x = await FT.call(request(false)); } catch (e) { x = { status: 'error', reason: e.message + ' Refresh the list to see whether it was saved before trying again.' }; }
    if (cur !== me) return; cur.busy = false;
    if (!x.saved) { if (x.errors) cur.last = x; paint(); say(x.reason || 'Not saved. Please look at the checks.'); return; }
    var t = '<p><strong>' + esc(name) + ' is in the Fiji database as ' + esc(x.id) + '.</strong> The submission is marked Added.' + (x.hidden ? ' This scholar is hidden from the dashboard and the public search.' : '') + '</p>', more = '';
    try { var c = await window.adminWriteback.pasifika({ action: 'decide', id: r.id, to: 'Added', note: r.review_note || '' }); if (c.status !== 'ok') more = c.reason || 'The CV could not be deleted.'; } catch (_) { more = 'The CV could not be deleted. Use the Delete button.'; }
    t += '<p>' + (x.thanks === 'queued' ? 'The thank-you email will go out by itself once the scholar card can be found on the form. This can take a few hours.' : 'No thank-you email will be sent.') + (x.thanks === 'queued' && ask.length ? ' It asks for: ' + esc(window.AskSender.said(ask)) + '.' : '') + '</p>' + (r.files && r.files.indexOf('cv') >= 0 && more ? '<p>' + esc(more) + '</p>' : '');
    shut(); try { await window.VaveLabAdminReload(); } catch (_) { t += '<p>Refresh the Admin to see the new record in the list.</p>'; }
    await reload(); done(t, x.id);
  }
  async function save() {
    say('Saving the draft'); var me = cur, d; window.AskSender.read(cur.el, cur.ask); d = Object.assign({}, cur.d, { mail: cur.mail, ask: cur.ask });
    try { var x = await FT.call({ action: 'saveProfileDraft', submissionId: cur.r.id, draft: d }); if (x.status !== 'ok') throw new Error(x.reason || x.status); if (cur !== me) return; shut(); await reload(); done('<p><strong>The draft is saved.</strong> The submission is marked Checking. Click Continue draft to carry on.</p>'); }
    catch (e) { if (cur === me) say('Not saved. ' + e.message); }
  }
  // Asks for the reason, which is saved with the submission and, if ticked, sent to the person who submitted it.
  function askDecline(r, note) {
    return new Promise(function (done) {
      var d = document.createElement('dialog'), res = null, to = r.contributor_email, again = r.status === 'Declined'; d.className = 'ft-dialog cp-dec'; d.setAttribute('aria-labelledby', 'cp-dec-h');
      d.innerHTML = '<h3 id="cp-dec-h">' + (again ? 'Email the sender about ' : 'Decline the submission for ') + esc(r.given_names + ' ' + r.surname) + '?</h3>' + (again ? '<p>This submission is already declined.</p>' : '<p>Any CV, photo and draft for it will be deleted.</p>') + '<label for="cp-dec-why">Reason for declining</label><textarea id="cp-dec-why" rows="5" maxlength="2000"></textarea>' +
        (to ? '<label class="cp-tick"><input type="checkbox" checked>Email ' + esc((r.contributor_name ? r.contributor_name + ', ' : '') + to) + '. The email thanks them, says Declined, and gives this reason.</label>' : '<p>No email address was given, so no email can be sent. The reason will be saved.</p>') +
        '<p role="alert" class="cp-dec-no"></p><div class="ft-row"><button type="button" class="btn-secondary">Cancel</button><button type="button" class="btn-primary"></button></div>';
      var why = d.querySelector('textarea'), tick = d.querySelector('input'), go = d.querySelector('.btn-primary'), no = d.querySelector('[role=alert]');
      function name() { go.textContent = tick && tick.checked ? (again ? 'Send email' : 'Decline and send email') : again ? 'Save reason only' : 'Decline without email'; no.textContent = ''; }
      why.value = note || ''; name(); if (tick) tick.onchange = name; why.oninput = function () { no.textContent = ''; };
      d.querySelector('.btn-secondary').onclick = function () { d.close(); };
      go.onclick = function () { var v = why.value.trim(); if (tick && tick.checked && !v) { no.textContent = 'Please type the reason, because it goes in the email.'; why.focus(); return; } res = { note: v, email: !!tick && tick.checked }; d.close(); };
      d.addEventListener('close', function () { d.remove(); done(res); });
      document.body.appendChild(d); d.showModal(); why.focus();
    });
  }
  async function decline(r) {
    var box = Array.prototype.find.call(root.querySelectorAll('.ppq'), function (a) { return a.dataset.id === r.id; }), typed = box && box.querySelector('[data-note]');
    var a = await askDecline(r, typed ? typed.value.trim() : r.review_note); if (!a) return;
    try {
      var x = await window.adminWriteback.pasifika({ action: 'decide', id: r.id, to: 'Declined', note: a.note, declineEmail: a.email }); if (x.status !== 'ok') throw new Error(x.reason || x.status);
      if (cur && cur.r.id === r.id) shut(); await reload();
      done('<p><strong>The submission for ' + esc(r.given_names + ' ' + r.surname) + ' is declined.</strong>' + (a.note ? ' Your reason is saved with it.' : '') + '</p><p>' + (x.thanks === 'queued' ? 'The email to ' + esc(r.contributor_email) + ' will go out by itself in about 10 minutes.' : a.email ? 'No email will be sent, because ' + (x.thanks === 'no_email' ? 'the email address is not complete.' : 'one was already sent for this submission.') : 'No email will be sent.') + '</p>');
    } catch (e) { FT.alert('Not saved: ' + e.message); }
  }

  root.addEventListener('input', function (e) {
    if (!cur || !cur.el.contains(e.target)) return; var t = e.target; cur.touched = true;
    if (t.dataset.k) { put(t.dataset.k, t.value.trim()); cur.d.tags[t.dataset.k] = 'mine';
      if (cur.last && cur.last.errors) delete cur.last.errors[t.dataset.k.indexOf('s:') ? t.dataset.k : t.dataset.k.slice(2)];
      if (/:Field \/ Discipline$/.test(t.dataset.k) && cur.d.tags['s:Primary Discipline / Field'] !== 'mine') { put('s:Primary Discipline / Field', t.value.trim()); cur.d.tags['s:Primary Discipline / Field'] = 'calc'; var m = cur.el.querySelector('[data-k="s:Primary Discipline / Field"]'); m.value = t.value.trim(); }
      check(); }
    if (t.name === 'cp-display') { cur.d.display = t.value; if (cur.last && cur.last.errors) delete cur.last.errors.Display; check(); }
    if (t.matches('[data-mail]')) { cur.mail = t.checked; window.AskSender.on(cur.el, cur.mail); }
    if (t.dataset.diff) { cur.d.different = cur.d.different.filter(function (i) { return i !== t.dataset.diff; }); if (t.checked) cur.d.different.push(t.dataset.diff); check(); }
  });
  root.addEventListener('click', async function (e) {
    var b = e.target.closest('[data-cp]'); if (!b) return; var art = b.closest('.ppq'), r = art && art.cpRow, a = b.dataset.cp;
    if (a === 'open') return open(r, art);
    if (a === 'full') { var on = art.classList.toggle('cp-full'); art.querySelectorAll('[data-cp-more]').forEach(function (n) { n.classList.toggle('cp-hide', !on); }); b.textContent = on ? 'Hide full submission' : 'Show full submission'; b.setAttribute('aria-expanded', on); return; }
    if (a === 'decline') return decline(r);
    if (!cur || cur.busy) return;
    if (a === 'approve') return approve();
    if (a === 'save') return save();
    if (a === 'see') return window.VaveLabAdminOpen(b.dataset.id);
    if (a === 'close') { if (!cur.touched || await FT.confirm('Close this draft without saving your changes?')) shut(); return; }
    if (a === 'add') { cur.d.degrees.push({ 'Degree Stage': b.dataset.stage, Verification: 'Not yet verified' }); cur.d.tags[cur.d.degrees.length - 1 + ':Verification'] = 'calc'; cur.touched = true; cur.last = null; return draw(); }
    if (a === 'cut') { var i = +b.dataset.i, tags = {}; cur.d.degrees.splice(i, 1); Object.keys(cur.d.tags).forEach(function (k) { var p = k.split(':')[0], n = p === 's' ? p : +p > i ? p - 1 : p; if (p === 's' || +p !== i) tags[n + k.slice(p.length)] = cur.d.tags[k]; }); cur.d.tags = tags; cur.touched = true; cur.last = null; draw(); }
  });

  // ---- what each submission in the list gets ----
  root.addEventListener('change', function (e) { if (e.target.matches('[data-thanks]')) window.AskSender.on(e.target.closest('.ppq').querySelector('[data-plain-ask]') || e.target.closest('.ppq'), e.target.checked); });
  window.CreateProfile = {
    // false keeps an open draft from being wiped by a redraw of the list
    before: async function () { if (cur && cur.touched && !await FT.confirm('A draft is open and has changes you have not saved. Refresh and lose those changes?')) return false; if (window.UpdateProfile && !await window.UpdateProfile.before()) return false; shut(); return true; },
    done: done,
    decline: decline,
    dress: function (art, r, again) {
      reload = again; art.cpRow = r; var waiting = r.status === 'New' || r.status === 'Checking', f = r.fields, first = art.querySelector('dl'), decide = art.querySelector('[data-decide]');
      if (r.status === 'Added' && r.thanks) { var t = r.thanks, p = document.createElement('p'); p.className = 'cp-mail'; p.textContent = 'Thank-you email: ' + (t.sent ? 'sent ' + AdminTime.format(t.sent) : t.claimed && Date.now() - new Date(t.claimed) > 9e5 ? 'not confirmed as sent. Please check your Sent folder.' : 'waiting for the scholar card to reach the form'); decide.before(p); }
      if (r.status === 'Added' && r.thanks && r.ask && r.ask.length) { var w0 = document.createElement('p'); w0.className = 'cp-mail'; w0.textContent = 'Asked the sender for: ' + window.AskSender.said(r.ask); decide.before(w0); }
      if (r.status === 'Declined' && r.contributor_email && !(r.thanks && r.thanks.declined)) { var se = document.createElement('p'); se.innerHTML = '<button type="button" class="cp-quiet" data-cp="decline">Email the sender that this was declined</button>'; decide.before(se); }
      if (r.status === 'Declined' && r.thanks && r.thanks.declined) { var u = r.thanks, q = document.createElement('p'); q.className = 'cp-mail'; q.textContent = 'Email to the sender: ' + (u.sent ? 'sent ' + AdminTime.format(u.sent) : u.claimed && Date.now() - new Date(u.claimed) > 9e5 ? 'not confirmed as sent. Please check your Sent folder.' : 'waiting to go out, in about 10 minutes'); decide.before(q); }
      if (!waiting) return;
      if (r.contributor_email) { var l = document.createElement('label'); l.className = 'cp-tick'; l.style.margin = '0 0 10px'; l.innerHTML = '<input type="checkbox" data-thanks checked>Send a thank-you email when I save this as Added'; decide.before(l); l.dataset.cpMail = '1';
        var w = document.createElement('div'); w.setAttribute('data-plain-ask', ''); art.cpAsk = window.AskSender.lines(r); w.innerHTML = window.AskSender.html(r, art.cpAsk); decide.before(w); }
      if (r.scholar_id) { if (window.UpdateProfile) window.UpdateProfile.dress(art, r, again); return; } // already in the database: update-profile.js
      if (!/^(new|possible)$/.test(r.kind)) return;
      var bar = document.createElement('div'), ok = ['iTaukei', 'Yes', 'Part iTaukei', 'Rotuman', 'Part Rotuman'].indexOf(f.indigenous) >= 0; bar.className = 'cp-bar';
      if ((f.pacific && !/^Fiji \(/.test(f.pacific)) || f.indigenous === 'Not iTaukei') return; // the note above the details says where this one goes
      if (!ok) { bar.innerHTML = '<span><strong>Create profile is not available:</strong> this person is marked “' + esc(f.indigenous || 'not answered') + '”. Only iTaukei, part iTaukei and Rotuman scholars are added to the Fiji database.</span>'; first.before(bar); return; }
      var deg = [['m'], ['m2'], ['m3'], ['m4'], ['d'], ['d2'], ['d3'], ['d4'], ['ip']].map(function (x) { var n = f[x[0] + '_degree']; return [fold(n) === fold(r.given_names + ' ' + r.surname) ? '' : n, f[x[0] + '_uni'], f[x[0] + '_year']].filter(Boolean).join(', '); }).filter(Boolean).join(' · ');
      var sum = document.createElement('p'); sum.className = 'meta'; sum.textContent = [f.indigenous === 'Yes' ? 'iTaukei' : f.indigenous, deg].filter(Boolean).join(' · ') + (r.draft_at ? ' · Draft saved ' + AdminTime.format(r.draft_at) : '');
      bar.innerHTML = '<button type="button" data-cp="open">' + (r.draft_at ? 'Continue draft' : 'Create profile') + '</button><button type="button" class="cp-quiet" data-cp="full" aria-expanded="false">Show full submission</button><button type="button" class="cp-no" data-cp="decline">Decline</button>';
      for (var n = first; n; n = n.nextElementSibling) { n.setAttribute('data-cp-more', ''); n.classList.add('cp-hide'); }
      first.before(sum, bar);
    }
  };
})();
