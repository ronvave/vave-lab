/* Add records tab: add a scholar, degree or publication to the main records. Nothing is saved until it has been checked. */
(function () {
  'use strict';
  var YES = [['TRUE', 'Yes'], ['FALSE', 'No']], opts = null, authors = [], degreeId = '', person = null, busy = false;
  var state = { scholar: { v: 0 }, degree: { v: 0 }, publication: { v: 0 } }, now = 'scholar';
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(text, fn, main) { var b = el('button', main ? 'pf2-main' : '', text); b.type = 'button'; b.onclick = fn; return b; }
  function $(id) { return document.getElementById(id); }
  // [label in the Master, label shown, type, choices or list, hint, wide, required]
  var vanua = function (side) { return [['Province ' + side, 'Province', 'province'], ['District ' + side, 'District (tikina)', 'text'], ['Island ' + side, 'Island', 'text'], ['Village ' + side, 'Village', 'text']]; };
  var FORMS = {
    scholar: { noun: 'scholar', different: 'This is a different person', sections: [
      ['Name', '', [['Family Name', 'Family name', 'text', 0, '', 0, 1], ['Given Names', 'Given names', 'text', 0, 'First and middle names', 0, 1], ['Title / Salutation', 'Title', 'select', ['Dr', 'Prof', 'Rev', 'Rev Dr', 'Mr', 'Mrs', 'Ms', 'Adi', 'Cpl', 'Lt Col', 'Lt Col Dr']], ['Gender', 'Gender', 'select', ['Female', 'Male', 'Unknown / verify']], ['Name Variants / Aliases', 'Other names used', 'text', 0, 'Separate each name with a semicolon', 1]]],
      ['iTaukei identity', 'Needed before anyone is added.', [['Identity Verification Status', 'How do you know this person is iTaukei?', 'select', [['Owner-confirmed', 'I confirm it myself'], ['Stated by the scholar', 'The scholar told us'], ['Stated by someone who knows them', 'Someone who knows them told us'], ['Stated in a source', 'A source says so']], '', 0, 1], ['Source Basis', 'Where did this record come from?', 'text', 0, 'For example, a graduation list or a colleague', 0, 1], ['Identity Evidence', 'Evidence', 'area', 0, 'Needed if a source says so: name the source and give its link. If someone told us, say who and when.', 1]]],
      ['Current work', '', [['Current Title / Role', 'Title or role', 'text'], ['Primary Discipline / Field', 'Main field', 'list', 'fields'], ['Current Institution', 'Institution', 'text'], ['Current Department / Unit', 'Department or unit', 'text'], ['Institution Country', 'Country of institution', 'list', 'countries', 'Choose from the list'], ['Medical Doctor', 'Medical doctor?', 'select', YES], ['Retired', 'Retired?', 'select', YES]]],
      ['Father’s vanua', 'Blank answers are saved as Unclassified.', vanua('Paternal')],
      ['Mother’s vanua', 'Blank answers are saved as Unclassified.', vanua('Maternal').concat([['Vanua / Provenance Notes', 'Notes about vanua', 'area', 0, '', 1]])],
      ['Links, dates and notes', 'Do not enter emails or phone numbers.', [['Current Profile URL', 'Profile page', 'url'], ['Google Scholar URL', 'Google Scholar page', 'url'], ['ORCID / Researcher ID', 'ORCID', 'text'], ['Alive / Deceased', 'Alive or deceased', 'select', ['Alive', 'Deceased', 'Unknown']], ['Year of Birth', 'Year of birth', 'year'], ['Year of Death', 'Year of death', 'year'], ['Record Notes', 'Record notes', 'area', 0, 'Put bachelor’s and medical degrees here', 1]]]
    ] },
    degree: { noun: 'degree', different: 'This is a different degree', sections: [
      ['Scholar', 'Not in the list? Add the scholar first.', 'person'],
      ['Degree', 'Master’s and PhD degrees only.', [['Degree Stage', 'Level', 'select', [["Master's", 'Master’s'], ['PhD/Doctorate', 'PhD or other doctorate']], '', 0, 1], ['Degree / Qualification', 'Degree name', 'text', 0, 'For example, Master of Science', 0, 1], ['Field / Discipline', 'Field', 'list', 'fields', '', 0, 1], ['Study Mode', 'How was it studied?', 'select', ['Coursework', 'By thesis']]]],
      ['University', '', [['O_Uni name', 'University', 'list', 'universities', 'Type it as the source does. The usual name is worked out for you.', 1], ['Country', 'Country', 'list', 'countries', 'Choose from the list. Filled in for known universities'], ['City', 'City', 'text']]],
      ['Dates', '', [['Completion Status', 'Finished?', 'select', [['Completed', 'Completed'], ['In progress', 'In progress'], ['Completed / year unresolved', 'Completed, year not known']], '', 0, 1], ['Year / Status', 'Year completed', 'year'], ['Start Year', 'Start year', 'year'], ['Study Date Evidence / Notes', 'Notes about dates', 'text', 0, '', 1]]],
      ['Thesis', 'Leave blank for coursework degrees.', [['Thesis / Research Title', 'Thesis title', 'area', 0, '', 1], ['Thesis / Repository URL', 'Link to the thesis', 'url', 0, '', 1]]],
      ['Evidence', '', [['Verification', 'How sure is this?', 'select', ['Verified', 'High', 'Moderate', 'Not yet verified'], '', 0, 1], ['Evidence URL 1', 'Evidence link', 'url'], ['Evidence URL 2', 'Second evidence link', 'url'], ['Notes', 'Notes', 'area', 0, '', 1]]]
    ] },
    publication: { noun: 'publication', different: 'This is a different publication', sections: [
      ['Publication', '', [['Publication Type', 'Type', 'select', ['Journal Article', 'Book Chapter', 'Book', 'Report', 'PhD Thesis', "Master's Thesis", 'Other Thesis', 'Conference Paper', 'Working Paper', 'Book Review', 'Preprint', 'Unpublished', 'Other'], '', 0, 1], ['Year', 'Year', 'year', 0, '', 0, 1], ['Title', 'Title', 'area', 0, '', 1, 1]]],
      ['Authors, in printed order', 'Add every author. Scholars you choose by name get this publication on their card.', 'authors'],
      ['Where it was published', '', [['Journal / Book Title', 'Journal or book title', 'list', 'journals', '', 1], ['Publisher / Institution / School', 'Publisher', 'list', 'universities', '', 1], ['Volume', 'Volume', 'text'], ['Issue', 'Issue', 'text'], ['Pages', 'Pages', 'text'], ['Handle / ISBN', 'Handle or ISBN', 'text'], ['DOI', 'DOI', 'text', 0, 'For example, 10.1234/abcd'], ['URL', 'Link', 'url', 0, 'Made from the DOI if left blank']]],
      ['Where the study was done', 'Provinces named in the title are added for you.', 'provinces'],
      ['Record', '', [['Record Source', 'Where did this record come from?', 'text', 0, 'For example, the journal page or a CV', 0, 1], ['About Country', 'Is it about Fiji?', 'select', YES, 'Worked out from provinces if left blank'], ['Record Notes', 'Notes', 'area', 0, '', 1]]]
    ] }
  };
  var SHOWN = { 'O_Uni name': 'University as typed', 'C_Uni name': 'University (usual name)', 'Year / Status': 'Year', 'Authors (Full Ordered List)': 'Authors' };

  // ---- name search ----
  function picker(id, label, onPick) {
    var box = el('div', 'pf2-find'), l = el('label', '', label), q = el('input'), hits = el('div', 'ar-hits'), found = [];
    q.id = id; q.type = 'search'; q.autocomplete = 'off'; q.placeholder = 'e.g. Veitayaki'; l.htmlFor = id; hits.hidden = true; box.append(l, q, hits);
    function choose(s) { q.value = ''; hits.hidden = true; onPick(s); }
    q.addEventListener('input', function (e) {
      e.stopPropagation(); found = FijiForms.find(q.value); hits.textContent = ''; hits.hidden = !q.value.trim();
      if (!found.length) hits.appendChild(el('p', '', 'No scholar matches that name.'));
      found.forEach(function (s) { var b = btn('', function () { choose(s); }); b.append(el('strong', '', s.name), ' ' + s.id + (s.inst ? ' · ' + s.inst : '')); hits.appendChild(b); });
    });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); if (found.length && !hits.hidden) choose(found[0]); } if (e.key === 'Escape') hits.hidden = true; });
    box.addEventListener('focusout', function (e) { if (!box.contains(e.relatedTarget)) hits.hidden = true; });
    return box;
  }

  // ---- building the forms ----
  function field(kind, f, i) {
    var w = el('div', 'ar-f' + (f[5] ? ' is-wide' : '')), id = 'ar-' + kind + '-' + i, l = el('label', '', f[1]), n, t = f[2];
    l.htmlFor = id; w.dataset.field = f[0];
    if (f[6]) l.appendChild(el('span', 'ar-need', ' (needed)'));
    if (t === 'select' || t === 'province') {
      n = el('select'); n.add(new Option('Choose', ''));
      (t === 'province' ? [] : f[3]).forEach(function (o) { n.add(Array.isArray(o) ? new Option(o[1], o[0]) : new Option(o, o)); });
      if (t === 'province') n.dataset.provinces = '1';
    } else if (t === 'area') { n = el('textarea'); n.rows = 2; }
    else { n = el('input'); n.type = t === 'url' ? 'url' : 'text'; n.autocomplete = 'off'; if (t === 'url') n.placeholder = 'https://'; if (t === 'year') { n.inputMode = 'numeric'; n.maxLength = 4; n.placeholder = 'YYYY'; } if (t === 'list') n.setAttribute('list', 'ar-dl-' + f[3]); }
    n.id = id; n.dataset.f = f[0]; n.setAttribute('aria-describedby', id + '-e'); if (f[6]) n.setAttribute('aria-required', 'true');
    w.append(l, n); if (f[4]) w.appendChild(el('small', '', f[4]));
    var e = el('p', 'ar-err'); e.id = id + '-e'; e.dataset.err = f[0]; w.appendChild(e); return w;
  }
  function errLine(key) { var e = el('p', 'ar-err'); e.dataset.err = key; return e; }
  function build(kind) {
    var form = el('div', 'ar-form'), n = 0; form.id = 'ar-' + kind; form.hidden = kind !== now;
    var inputs = el('div'); inputs.id = 'ar-in-' + kind; form.appendChild(inputs);
    if (kind === 'publication' && window.DoiFill) inputs.appendChild(DoiFill.section({ fields: { type: 'Publication Type', title: 'Title', year: 'Year', journal: 'Journal / Book Title', publisher: 'Publisher / Institution / School', volume: 'Volume', issue: 'Issue', pages: 'Pages', isbn: 'Handle / ISBN', doi: 'DOI', url: 'URL', source: 'Record Source' }, get: function (f) { return get(kind, f); }, roster: function () { return VaveLabAdminRoster().map(function (s) { return { id: s.id, name: s.name, full: s.full, alt: s.alt }; }); }, authors: function () { return authors; }, setAuthors: function (a) { authors = a; drawAuthors(); }, lock: lock, after: function () { layout(kind); touched(kind); errors(kind, {}); } }));
    FORMS[kind].sections.forEach(function (s, si) {
      var sec = el('section', 'pf2-sec'); sec.appendChild(el('h3', '', (si + 1) + '. ' + s[0])); if (s[1]) sec.appendChild(el('p', 'ar-note', s[1]));
      if (s[2] === 'person') { sec.classList.add('is-who'); sec.appendChild(picker('ar-person-q', 'Type a first, middle or last name', function (p) { setPerson(p); touched('degree'); })); var w = el('p', 'ar-chosen', 'No scholar chosen yet.'); w.id = 'ar-person'; w.setAttribute('role', 'status'); sec.append(w, errLine('Scholar')); }
      else if (s[2] === 'authors') authorBox(sec);
      else if (s[2] === 'provinces') { var g = el('div', 'ar-provs'); g.id = 'ar-provs'; sec.append(g, errLine('Provinces')); }
      else { var grid = el('div', 'ar-grid'); s[2].forEach(function (f) { grid.appendChild(field(kind, f, n++)); }); sec.appendChild(grid); }
      inputs.appendChild(sec);
    });
    var last = el('section', 'pf2-sec is-who ar-check'); last.appendChild(el('h3', '', (FORMS[kind].sections.length + 1) + '. Check, then save'));
    last.appendChild(el('p', 'ar-note', 'Checking saves nothing. Save opens after a clean check. If you change anything, check again.'));
    var out = el('div', 'ar-out'), row = el('div', 'pf2-row'), c = btn('Check before saving', function () { send(kind, true); }, true), s2 = btn('Save this ' + FORMS[kind].noun, function () { send(kind, false); }, true), x = btn('Clear form', async function () { if (!dirty(kind) || await FT.confirm('Clear everything typed in this form?')) { reset(kind); clearDone(); } });
    out.id = 'ar-out-' + kind; out.setAttribute('role', 'status'); out.tabIndex = -1; c.id = 'ar-check-' + kind; s2.id = 'ar-save-' + kind; s2.disabled = true; row.append(c, s2, x); last.append(row, out); form.appendChild(last);
    inputs.addEventListener('input', function () { touched(kind); }); inputs.addEventListener('change', function (e) { changed(kind, e.target); touched(kind); });
    return form;
  }
  function get(kind, f) { return document.querySelector('#ar-in-' + kind + ' [data-f="' + f + '"]'); }
  function val(kind, f) { return get(kind, f).value.trim(); }
  function show(kind, f, on) { var n = get(kind, f); n.closest('.ar-f').hidden = !on && !n.value.trim(); }
  function relabel(f, text) { get('publication', f).closest('.ar-f').querySelector('label').textContent = text; }
  function changed(kind, t) {
    if (kind === 'degree' && t && t.dataset.f === 'O_Uni name' && opts) { var k = t.value.trim().toLowerCase(), u = opts.universities.find(function (x) { return x.n.toLowerCase() === k; }); if (u) { if (!val(kind, 'Country')) get(kind, 'Country').value = u.c || ''; if (!val(kind, 'City') && val(kind, 'Country') === (u.c || '')) get(kind, 'City').value = u.t || ''; } }
    layout(kind);
  }
  function layout(kind) {
    if (kind === 'degree') show(kind, 'Year / Status', !/progress|unresolved/.test(val(kind, 'Completion Status')));
    if (kind !== 'publication') return;
    var ty = val(kind, 'Publication Type'), thesis = /Thesis$/.test(ty), book = ty === 'Book Chapter';
    ['Volume', 'Issue'].forEach(function (f) { show(kind, f, !thesis && ty !== 'Book'); }); show(kind, 'Journal / Book Title', !thesis && ty !== 'Book');
    relabel('Journal / Book Title', book ? 'Book title (needed)' : ty === 'Journal Article' ? 'Journal (needed)' : 'Journal or book title'); relabel('Publisher / Institution / School', thesis ? 'University (needed)' : 'Publisher');
    var j = get(kind, 'Journal / Book Title'), p = get(kind, 'Publisher / Institution / School');
    if (book) j.removeAttribute('list'); else j.setAttribute('list', 'ar-dl-journals'); if (thesis) p.setAttribute('list', 'ar-dl-universities'); else p.removeAttribute('list');
  }
  function setPerson(p) { person = p; var w = $('ar-person'); w.textContent = p ? '' : 'No scholar chosen yet.'; if (p) w.append('Chosen: ', el('strong', '', p.name), ' (' + p.id + ')' + (p.inst ? ' · ' + p.inst : '')); }

  // ---- authors ----
  function authorBox(sec) {
    var list = el('ol', 'ar-authors'), two = el('div', 'ar-two'), other = el('div', 'pf2-find'), l = el('label', '', 'Or type an author who is not a scholar here'), row = el('div', 'pf2-row'), q = el('input');
    list.id = 'ar-authors'; q.id = 'ar-other'; q.placeholder = 'Smith, John'; q.autocomplete = 'off'; l.htmlFor = q.id;
    function add() { var v = q.value.trim(); if (!v) return; pushNames(v); q.value = ''; q.focus(); }
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } }); q.addEventListener('input', function (e) { e.stopPropagation(); });
    row.append(q, btn('Add author', add)); other.append(l, row, el('small', '', 'To add several at once, separate them with semicolons.'));
    two.append(picker('ar-author-q', 'Add a scholar by name', function (s) { if (authors.some(function (a) { return a.scholarId === s.id; })) return FT.alert(s.name + ' is already in the author list.'); authors.push({ name: s.full || s.name, scholarId: s.id, who: s.name }); drawAuthors(); touched('publication'); }), other);
    sec.append(two, list, errLine('Authors'));
  }
  function pushNames(v) { v.split(/[;\n]/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (x) { authors.push({ name: x, scholarId: '' }); }); drawAuthors(); touched('publication'); }
  function drawAuthors() {
    var list = $('ar-authors'); list.textContent = '';
    if (!authors.length) { list.appendChild(el('li', 'is-empty', 'No authors yet.')); return; }
    authors.forEach(function (a, i) {
      var li = el('li'), n = el('input'), acts = el('div', 'ar-acts');
      n.value = a.name; n.setAttribute('aria-label', 'Author ' + (i + 1) + ' name as printed'); n.addEventListener('input', function () { a.name = n.value; });
      function move(d) { return function () { var j = i + d; authors.splice(j, 0, authors.splice(i, 1)[0]); drawAuthors(); touched('publication'); }; }
      var up = btn('Up', move(-1)), dn = btn('Down', move(1)); up.disabled = !i; dn.disabled = i === authors.length - 1; up.setAttribute('aria-label', 'Move author ' + (i + 1) + ' up'); dn.setAttribute('aria-label', 'Move author ' + (i + 1) + ' down');
      var rm = btn('Remove', function () { authors.splice(i, 1); drawAuthors(); touched('publication'); }); rm.setAttribute('aria-label', 'Remove author ' + (i + 1));
      acts.append(up, dn, rm); li.append(el('span', 'ar-num', String(i + 1)), n, el('span', a.scholarId ? 'ar-tag is-on' : 'ar-tag', a.scholarId ? 'Linked to ' + a.who + ' (' + a.scholarId + ')' : 'Not linked to a scholar'), acts); list.appendChild(li);
    });
  }

  // ---- check and save ----
  function collect(kind) {
    var f = {}; document.querySelectorAll('#ar-in-' + kind + ' [data-f]').forEach(function (n) { if (n.value.trim()) f[n.dataset.f] = n.value.trim(); });
    var r = { action: 'addRecord', kind: kind, fields: f };
    if (kind === 'degree') r.scholarId = person ? person.id : '';
    if (kind === 'publication') { r.authors = authors.map(function (a) { return { name: a.name, scholarId: a.scholarId }; }); r.provinces = [].map.call(document.querySelectorAll('#ar-provs input[data-p]:checked'), function (x) { return x.value; }); r.national = !!($('ar-national') || {}).checked; if (degreeId) r.degreeId = degreeId; }
    return r;
  }
  function dirty(kind) { var r = collect(kind); return !!(Object.keys(r.fields).length || r.scholarId || (r.authors || []).length || (r.provinces || []).length || r.national); }
  function touched(kind) { var s = state[kind]; s.v++; if (s.result) { s.result = null; $('ar-out-' + kind).textContent = 'You changed something. Check again before saving.'; } $('ar-save-' + kind).disabled = true; }
  function errors(kind, map) {
    var root = $('ar-' + kind), first = null;
    root.querySelectorAll('[data-err]').forEach(function (e) { var m = map[e.dataset.err] || '', w = e.closest('.ar-f'); e.textContent = m; if (w) { w.classList.toggle('is-bad', !!m); if (m) w.hidden = false; w.querySelector('[data-f]').setAttribute('aria-invalid', m ? 'true' : 'false'); } if (m && !first) first = w ? w.querySelector('[data-f]') : e; });
    return first;
  }
  function reset(kind) {
    document.querySelectorAll('#ar-in-' + kind + ' [data-f]').forEach(function (n) { n.value = ''; });
    document.querySelectorAll('#ar-in-' + kind + ' input[type=search], #ar-in-' + kind + ' #ar-other').forEach(function (n) { n.value = ''; });
    document.querySelectorAll('#ar-in-' + kind + ' .ar-hits').forEach(function (n) { n.hidden = true; });
    if (kind === 'degree') setPerson(null);
    if (kind === 'publication') { authors = []; degreeId = ''; drawAuthors(); if ($('ar-doi')) $('ar-doi').clear(); document.querySelectorAll('#ar-provs input').forEach(function (x) { x.checked = false; x.disabled = false; }); }
    state[kind].result = null; state[kind].v++; $('ar-out-' + kind).textContent = ''; $('ar-save-' + kind).disabled = true; errors(kind, {}); layout(kind);
  }
  function lock(on) { busy = on; document.querySelectorAll('#ar-root .ar-form, #ar-pick').forEach(function (n) { n.inert = on; }); }
  function pending(kind) { var s = state[kind]; return s.result ? (s.result.confirm || []).filter(function (id) { return !s.ack.has(id); }) : ['x']; }
  async function send(kind, dry) {
    if (busy) return; var s = state[kind], out = $('ar-out-' + kind), req = collect(kind);
    if (kind === 'publication' && $('ar-other').value.trim()) { out.textContent = 'An author is typed but not added yet. Press Add author, or clear that box.'; $('ar-other').focus(); return; }
    if (!dry && (!s.result || pending(kind).length)) return;
    req.dryRun = dry; req.different = dry ? [] : Array.from(s.ack); clearDone(); lock(true); out.textContent = dry ? 'Checking…' : 'Saving…';
    try {
      var r = await FT.call(req);
      if (r.saved) return await done(kind, r, req);
      if (!r.errors) throw new Error(r.status === 'unauthorized' ? 'Your login has ended. Copy what you typed, then log in again.' : r.reason || r.status);
      s.result = r; s.ack = new Set(); draw(kind, r, !dry);
    } catch (e) {
      s.result = null; $('ar-save-' + kind).disabled = true;
      out.textContent = (dry ? 'The check did not finish: ' : 'The save was not confirmed: ') + (/fetch|network/i.test(e.message) ? 'no connection.' : e.message) + (dry ? '' : ' Press Check before saving. If it did save, it will be listed as already recorded.');
    } finally { lock(false); }
    if (s.result) { var bad = errors(kind, s.result.errors); if (bad) { if (bad.focus && bad.matches('input,select,textarea')) bad.focus(); else bad.scrollIntoView({ block: 'center' }); } }
  }
  function draw(kind, r, late) {
    var out = $('ar-out-' + kind), s = state[kind], save = $('ar-save-' + kind), n = Object.keys(r.errors).length; out.textContent = '';
    var head = el('p', 'ar-verdict'); out.appendChild(head);
    function sync() {
      var left = pending(kind).length, ok = !n && r.status !== 'duplicate' && !left; save.disabled = !ok;
      head.className = 'ar-verdict ' + (ok ? 'is-ok' : 'is-stop');
      head.textContent = (late ? 'Not saved. Something changed since your check. ' : '') + (n ? n + (n === 1 ? ' answer needs' : ' answers need') + ' fixing. Look for the red notes above.' : r.status === 'duplicate' ? 'Already recorded, so this cannot be saved again.' : left ? 'Look at the possible matches below. Tick each one that is different.' : 'Ready to save as ' + r.id + '.');
    }
    if (n && r.duplicates.length) out.appendChild(el('p', 'ar-note', 'Possible matches are listed below too.'));
    r.duplicates.forEach(function (d, i) {
      var c = el('div', 'ar-dup' + (d.block ? ' is-block' : '')); c.append(el('div', 'ar-why', d.why), el('strong', '', d.title), el('p', '', [d.id, d.detail].filter(Boolean).join(' · ')));
      if (d.linked && d.linked.length) c.appendChild(el('p', '', 'Linked scholars: ' + d.linked.join('; ')));
      var acts = el('div', 'pf2-row');
      if (d.scholarId) acts.appendChild(btn('Open existing profile', function () { VaveLabAdminOpen(d.scholarId); }));
      if (d.canLink && d.canLink.length) acts.appendChild(btn('Add ' + d.canLink.map(function (a) { return a.name; }).join('; ') + ' to this existing record', function () { link(d); }));
      if (acts.children.length) c.appendChild(acts);
      if ((r.confirm || []).indexOf(d.id) >= 0) { var l = el('label', 'ar-tick'), t = el('input'); t.type = 'checkbox'; t.addEventListener('change', function () { if (t.checked) s.ack.add(d.id); else s.ack.delete(d.id); sync(); }); l.append(t, ' ' + FORMS[kind].different); c.appendChild(l); }
      out.appendChild(c);
    });
    r.suggest.forEach(function (g) {
      var c = el('div', 'ar-hint'); c.appendChild(el('p', '', 'Author ' + (g.index + 1) + ', ' + g.author + ', may be ' + g.name + ' (' + g.scholarId + ').'));
      c.appendChild(btn('Yes, link this scholar', function () { var a = authors[g.index]; a.scholarId = g.scholarId; a.who = g.name; drawAuthors(); touched(kind); send(kind, true); })); out.appendChild(c);
    });
    if (r.notes.length) { var ul = el('ul', 'ar-notes'); r.notes.forEach(function (x) { ul.appendChild(el('li', '', x)); }); out.appendChild(ul); }
    if (!n) { var de = el('details'), tb = el('table', 'ar-table'); de.open = r.status !== 'duplicate'; de.appendChild(el('summary', '', 'What will be saved')); r.values.forEach(function (v) { var tr = tb.insertRow(); tr.appendChild(el('th', '', SHOWN[v[0]] || v[0])); tr.insertCell().textContent = v[1]; }); de.appendChild(tb); out.appendChild(de); }
    sync();
  }
  function clearDone() { $('ar-done').textContent = ''; $('ar-done').hidden = true; }
  async function refresh() { try { await VaveLabAdminReload(); return ''; } catch (e) { return ' The list on the Scholar profiles tab could not refresh. Reload the page to see it.'; } }
  function say(text, buttons) { var b = $('ar-done'), row = el('div', 'pf2-row'); b.textContent = ''; b.hidden = false; b.appendChild(el('p', '', text)); buttons.forEach(function (x) { if (x) row.appendChild(x); }); if (row.children.length) b.appendChild(row); b.scrollIntoView({ block: 'center' }); b.focus(); }
  async function fresh(kind) { if (dirty(kind) && !await FT.confirm('The ' + FORMS[kind].noun + ' form already has something typed in it. Clear it and start again?')) return false; reset(kind); choose(kind); return true; }
  function byId(id) { return VaveLabAdminRoster().find(function (s) { return s.id === id; }); }
  function degreeFor(id) { return btn('Add a degree', async function () { if (await fresh('degree')) { setPerson(byId(id)); clearDone(); } }); }
  function pubFor(id) { return btn('Add a publication', async function () { if (await fresh('publication')) { var s = byId(id); authors = [{ name: s.full || s.name, scholarId: id, who: s.name }]; drawAuthors(); clearDone(); } }); }
  function openBtn(id) { return btn('Open full profile', function () { VaveLabAdminOpen(id); }); }
  async function done(kind, r, req) {
    var get = function (k) { var v = r.values.find(function (x) { return x[0] === k; }); return v ? v[1] : ''; }, f = req.fields, uni = get('C_Uni name'), extra;
    reset(kind); extra = await refresh();
    if (kind === 'scholar') return say('Saved in the main records: ' + f['Given Names'] + ' ' + f['Family Name'] + ' (' + r.id + ').' + extra, extra ? [] : [degreeFor(r.id), pubFor(r.id), openBtn(r.id)]);
    if (kind === 'publication') return say('Saved in the main records: ' + f.Title + ' (' + r.id + ').' + extra, r.scholarId && !extra ? [openBtn(r.scholarId)] : []);
    var thesis = f['Thesis / Research Title'] && f['Completion Status'] === 'Completed' && !extra && btn('Add the thesis as a publication', async function () {
      if (!await fresh('publication')) return; var s = byId(r.scholarId), set = function (k, v) { document.querySelector('#ar-in-publication [data-f="' + k + '"]').value = v || ''; };
      authors = [{ name: s.full || s.name, scholarId: s.id, who: s.name }]; degreeId = r.id; drawAuthors();
      set('Publication Type', f['Degree Stage'] === "Master's" ? "Master's Thesis" : 'PhD Thesis'); set('Title', f['Thesis / Research Title']); set('Year', f['Year / Status']); set('Publisher / Institution / School', uni); set('URL', f['Thesis / Repository URL']); layout('publication'); clearDone();
    }, true);
    say('Saved in the main records: ' + f['Degree / Qualification'] + ' for ' + get('Scholar') + ' (' + r.id + ').' + extra, extra ? [] : [thesis, degreeFor(r.scholarId), openBtn(r.scholarId)]);
  }
  async function link(d) {
    if (busy || !await FT.confirm('Add ' + d.canLink.map(function (a) { return a.name; }).join('; ') + ' to the existing record “' + d.title + '”? The form will then be cleared.')) return;
    lock(true); var out = $('ar-out-publication');
    try { var r = await FT.call({ action: 'linkAuthors', publicationId: d.id, authors: d.canLink }); if (r.status !== 'ok') throw new Error(r.reason || r.status); reset('publication'); var x = await refresh(); say((r.added.length ? 'Added to the existing publication: ' + r.added.map(function (a) { return a.name + (a.position ? ' (author ' + a.position + ')' : ' (author position not found)'); }).join('; ') + '.' : 'Those scholars were already linked.') + x, r.added[0] && !x ? [openBtn(r.added[0].scholarId)] : []); }
    catch (e) { state.publication.result = null; $('ar-save-publication').disabled = true; out.textContent = 'The scholars were not added: ' + e.message + '. Check again.'; }
    finally { lock(false); }
  }
  function choose(kind) { now = kind; Object.keys(FORMS).forEach(function (k) { $('ar-' + k).hidden = k !== kind; }); document.querySelectorAll('#ar-pick button').forEach(function (b) { var on = b.dataset.kind === kind; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); }); }
  async function load() {
    if (opts) return; var m = $('ar-msg'); m.textContent = 'Loading the lists…';
    try {
      var r = await FT.call({ action: 'addOptions' }); if (r.status !== 'ok') throw new Error(r.reason || r.status); if (opts) return; opts = r;
      ['universities', 'countries', 'fields', 'journals'].forEach(function (k) { var d = el('datalist'); d.id = 'ar-dl-' + k; (r[k] || []).forEach(function (x) { d.appendChild(new Option('', typeof x === 'string' ? x : x.n)); }); $('ar-root').appendChild(d); });
      document.querySelectorAll('[data-provinces]').forEach(function (s) { (r.vanua || r.provinces).forEach(function (p) { s.add(new Option(p, p)); }); });
      var g = $('ar-provs'); function tick(t, p) { var l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = t; if (p) c.dataset.p = '1'; else c.id = 'ar-national'; l.append(c, ' ' + t); g.appendChild(l); return c; }
      r.provinces.forEach(function (p) { tick(p, true); }); var nat = tick('Fiji — general/national study');
      nat.addEventListener('change', function () { g.querySelectorAll('[data-p]').forEach(function (c) { c.disabled = nat.checked; if (nat.checked) c.checked = false; }); });
      m.textContent = '';
    } catch (e) { m.textContent = 'The lists could not be loaded: ' + e.message + ' Open this tab again to retry.'; }
  }
  document.addEventListener('DOMContentLoaded', function () {
    var root = $('ar-root'); Object.keys(FORMS).forEach(function (k) { root.appendChild(build(k)); }); drawAuthors(); layout('publication');
    document.querySelectorAll('#ar-pick button').forEach(function (b) { b.onclick = function () { choose(b.dataset.kind); }; }); choose('scholar');
    document.querySelector('.tabs [data-tab="add-records"]').addEventListener('click', load);
    window.addEventListener('beforeunload', function (e) { if (Object.keys(FORMS).some(dirty)) e.preventDefault(); });
  });
})();
