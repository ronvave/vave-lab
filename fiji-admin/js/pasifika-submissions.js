/* Find postgraduate tab in each country's Admin (data-country on #pp-queue): submissions from that
   country's public Find postgraduate page.
   Shows and tracks them (New, Checking, Added, Declined). It never writes to a Master. */
(function () {
  'use strict';
  var root = document.getElementById('pp-queue'), rows = null, COUNTRY = root.dataset.country || 'FJI';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KIND = { 'new': 'New scholar', missing: 'Missing information', correction: 'Addition or correction', possible: 'Possible match' };
  var L = {
    FJI: ['province', 'district', 'village', 'island'], TON: ['island division', 'district', 'village'],
    SLB: ['province', 'specific island', 'village or community'],
    WSM: ['island', 'traditional district (itūmālō)', 'village'],
    VUT: ['province', 'island', 'village or community'],
    COK: ['island', 'village or tapere'],
    FSM: ['state', 'island or island group', 'village', 'ethnicity'],
    ASM: ['district', 'county', 'village'],
    PNG: ['province', 'district', 'village'],
    NZL: ['iwi', 'rohe', 'marae'],
    HAW: ['island', 'moku', 'ahupuaʻa'],
    TUV: ['island', 'village or community'],
    KIR: ['island', 'village or community'],
    PLW: ['state', 'hamlet', 'village or community'],
    MHL: ['atoll or island', 'village or community'],
    NRO: ['district', 'village']
  }[COUNTRY];
  var F = { alt_names: 'Other names', indigenous: { FJI: 'Indigeneity', TON: 'Indigenous Tongan?', SLB: 'Indigenous Solomon Islander?', WSM: 'Indigenous Samoan?', VUT: 'ni-Vanuatu?', COK: 'Indigenous Cook Islander?', FSM: 'Indigenous to FSM?', ASM: 'Indigenous American Samoan?', PNG: 'Indigenous Papua New Guinean?', NZL: 'Māori?', HAW: 'Native Hawaiian?', TUV: 'Indigenous Tuvaluan?', KIR: 'I-Kiribati?', PLW: 'Indigenous Palauan?', MHL: 'Indigenous Marshallese?', NRO: 'dei-Naoero?' }[COUNTRY], salutation: 'Title/Salutation', gender: 'Gender', father: 'iTaukei or Rotuman father', father_pacific: 'Father Indigenous to another Pacific Island country', mother: 'iTaukei or Rotuman mother', pacific: 'Indigenous to (1st)', pacific_more: 'Other Pacific Island links (2nd, 3rd)', ethnicity: 'Ethnicity', ethnicity_other: 'Other ethnicity', citizen: 'Citizen of Fiji', resident: 'Citizen or permanent resident here', origin_note: 'Places in the home country', moved: 'Moved here', work_place: 'Institution or employer', work_role: 'Position', profile: 'Profile link at current institution', orcid: 'ORCID', scholar: 'Google Scholar', correction: 'Details', evidence: 'Notes/Comments/Feedback', file_cv: 'CV sent', file_photo: 'Photo sent', retired: 'Retired', retired_year: 'Year retired', deceased: 'Deceased', deceased_year: 'Year of death' };
  var P = { status: 'status', degree: 'degree', field: 'major or field of study', proof: 'link to evidence', uni: 'university', country: 'country of study', month: 'month', year: 'year', mode: 'pathway', title: 'thesis title', link: 'thesis link', note: 'notes/comments', a1: 'evidence 1', a2: 'evidence 2', a3: 'evidence 3', a4: 'evidence 4', a5: 'evidence 5' };
  var POS = { rank: 'academic rank', lead: 'leadership position', title: 'exact title', uni: 'university', unit: 'school or department', country: 'country', now: 'past or present', from: 'start year', to: 'end year' };
  var EV = /^file_(?:m[2-4]?|d[2-4]?|ip)_a[1-5]$/; // evidence sent with a degree
  function label(k) {
    if (F[k]) return F[k];
    if (EV.test(k)) { var ev = label(k.slice(5)); return ev + ' sent'; }
    var m = k.match(/^([pm])(\d)$/);
    if (m) return (COUNTRY === 'FSM' ? (m[1] === 'p' ? 'Community affiliation 1: ' : 'Community affiliation 2: ') : m[1] === 'p' ? 'Paternal ' : 'Maternal ') + (L[m[2]] || 'origin');
    m = k.match(/^([md])([2-4]?)_(.+)$/);
    if (m) return (m[1] === 'm' ? 'Master’s ' : 'PhD ') + (m[2] && m[2] + ' ') + (P[m[3]] || m[3]);
    m = k.match(/^pos(\d)_(.+)$/);
    if (m) return 'Position ' + m[1] + ': ' + (POS[m[2]] || m[2]);
    m = k.match(/^ip_(.+)$/);
    return m ? 'In progress: ' + ({ level: 'Master’s or PhD', year: 'expected year', title: 'thesis title or topic' }[m[1]] || P[m[1]] || m[1]) : k;
  }
  var ORDER = ['moved', 'indigenous', 'pacific', 'pacific_more', 'origin_note', 'ethnicity', 'ethnicity_other', 'citizen', 'resident', 'salutation', 'alt_names', 'gender', 'father', 'father_pacific', 'p0', 'p1', 'p2', 'p3', 'mother', 'm0', 'm1', 'm2', 'm3', 'retired', 'retired_year', 'deceased', 'deceased_year'].concat(['m', 'm2', 'm3', 'm4', 'd', 'd2', 'd3', 'd4'].reduce(function (a, t) { return a.concat(Object.keys(P).map(function (k) { return (/^a\d$/.test(k) ? 'file_' : '') + t + '_' + k; })); }, []), ['ip_level', 'ip_degree', 'ip_field', 'ip_uni', 'ip_country', 'ip_year', 'ip_title', 'file_ip_a1', 'file_ip_a2', 'file_ip_a3', 'file_ip_a4', 'file_ip_a5'], [1, 2, 3, 4, 5, 6, 7, 8].reduce(function (a, n) { return a.concat(Object.keys(POS).map(function (k) { return 'pos' + n + '_' + k; })); }, []), Object.keys(F).slice(1));
  var link = function (v) { return esc(v).replace(/https?:\/\/[^\s<]+/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'; }); };
  var css = document.createElement('style');
  css.textContent = '#pp-badge{display:inline-block;background:#b23a48;color:#fff;border-radius:999px;padding:1px 7px;margin-left:5px;font-size:.7rem;font-weight:700}#pp-badge[hidden]{display:none}#pp-queue .ppq-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 12px}#pp-queue select,#pp-queue input,#pp-queue button{font:inherit;padding:8px 12px;border:1px solid #9bb;border-radius:8px;background:#fff;color:#111}#pp-queue button{background:#005f6b;color:#fff;border-color:#005f6b;font-weight:600;cursor:pointer}#pp-queue button:disabled{opacity:.6}.ppq{border:1px solid #cdd;border-left:5px solid #c9552a;border-radius:10px;padding:14px 16px;margin:0 0 12px;background:#fff;color:#111}.ppq[data-s=Added]{border-left-color:#1d6b3a}.ppq[data-s=Declined]{border-left-color:#777}.ppq[data-s=Checking]{border-left-color:#c8a84b}.ppq h3{margin:0 0 4px;font-size:1.1rem}.ppq .meta{margin:0 0 8px}.ppq dl{display:grid;grid-template-columns:minmax(140px,210px) 1fr;gap:4px 14px;margin:0 0 12px}.ppq dt{font-weight:600}.ppq dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.ppq .ppq-del{background:#fff!important;color:#8c1d18!important;border-color:#8c1d18!important}.ppq .ppq-note{flex:1 1 240px}.ppq-route{border:2px solid #0b4f8a;border-left-width:8px;border-radius:8px;background:#eef5fc;color:#0b3f6e;padding:10px 14px;margin:0 0 12px}.ppq-route p{margin:0}.ppq-route p+button{margin-top:8px}';
  document.head.appendChild(css);

  /* Number on the tab: submissions still waiting (New or Checking). Counted after login, when the
     page is looked at again and every two minutes, so a new one shows without opening the tab. */
  var badge = document.getElementById('pp-badge'), fresh = false, counted = 0;
  // Every form: a scholar Indigenous to another Pacific Island country is moved to that country's Admin. One whose country has no
  // database yet, someone of another ethnicity, and a scholar with only a Rotuman mother (Ron decides) are held: kept here, outside the waiting number and the database.
  var HOME = { 'American Samoa': 'ASM', 'Cook Islands': 'COK', 'Federated States of Micronesia': 'FSM', 'Fiji (iTaukei)': 'FJI', 'Fiji (Rotuman)': 'FJI', 'Hawaiʻi': 'HAW', 'Kiribati': 'KIR', 'Marshall Islands': 'MHL', 'Naoero (Nauru)': 'NRO', 'New Zealand (Māori)': 'NZL', 'Palau': 'PLW', 'Papua New Guinea': 'PNG', 'Samoa': 'WSM', 'Solomon Islands': 'SLB', 'Tonga': 'TON', 'Tuvalu': 'TUV', 'Vanuatu': 'VUT' };
  var HERE = COUNTRY === 'FJI' ? 'Fiji' : Object.keys(HOME).find(function (n) { return HOME[n] === COUNTRY; });
  // The home country when it is not this one. A submission already moved here keeps its 1st country, which is then this one.
  var away = function (r) { var p = r.fields.pacific; return p && HOME[p] !== COUNTRY ? p : ''; };
  var undecided = function (r) { return r.status === 'New' || r.status === 'Checking'; };
  var held = function (r) { return undecided(r) && !r.scholar_id && (away(r) ? !HOME[away(r)] : /^(Not iTaukei|Part Rotuman|Neither of (the )?above)$/.test(r.fields.indigenous)); };
  var open = function (r) { return undecided(r) && !held(r); };
  function route(r) {
    if (!undecided(r) || r.scholar_id) return '';
    var p = away(r), dad = r.fields.father_pacific === 'Yes' ? ' The father is Indigenous to ' + esc(p) + ' and the mother is ' + esc(r.fields.mother) + '.' : '', say = p ? (HOME[p] ? '<strong>For ' + esc(p) + ', not ' + esc(HERE) + '.</strong>' + dad + ' Move it when you are ready. It then shows in the ' + esc(p.replace(/^Fiji .*/, 'Fiji')) + ' Admin, under Find postgraduate, and leaves this list.' : '<strong>For ' + esc(p) + ', not ' + esc(HERE) + '.</strong>' + dad + ' Held here until ' + esc(p) + ' has a database.') :
      held(r) && r.fields.indigenous === 'Part Rotuman' ? '<strong>Held for your decision: Part Rotuman.</strong> The mother is Rotuman and the father is not confirmed as iTaukei or Rotuman. Not in the Fiji database or its totals. If you decide to add this scholar, choose Create profile.' :
      held(r) ? '<strong>Held: ' + (COUNTRY === 'FJI' ? 'neither parent is iTaukei or Rotuman' : 'neither parent is Indigenous here') + '.</strong> Not in the ' + esc(HERE) + ' database or its totals.' : '';
    if (p && r.fields.pacific_more) say += ' <strong>Also linked to:</strong> ' + r.fields.pacific_more.split('; ').map(function (c, i) { return esc(c) + ' (' + (i + 2) + (['nd', 'rd'][i] || 'th') + ')'; }).join(', ') + '.';
    return say && '<div class="ppq-route"><p>' + say + '</p>' + (p && HOME[p] ? '<button type="button" data-move="' + HOME[p] + '">Move to ' + esc(p) + '</button> <span role="status"></span>' : '') + '</div>';
  }
  var ours = function (r) { return r.rows.filter(function (x) { return x.country === COUNTRY; }); };
  function mark(list) { var n = list.filter(open).length; badge.textContent = n; badge.hidden = !n; badge.title = n + (n === 1 ? ' submission' : ' submissions') + ' waiting'; }
  async function count() {
    if (!window.adminWriteback.isConfigured() || document.hidden) return;
    counted = Date.now();
    try {
      var r = await window.adminWriteback.pasifika({ action: 'list' }); if (r.status !== 'ok') return;
      var now = ours(r); mark(now);
      if (rows && now.some(function (x) { return !rows.some(function (y) { return y.id === x.id; }); })) fresh = true;
    } catch (_) { /* the next count tries again */ }
  }
  if (window.FT) window.FT.postgrads = count;
  setInterval(count, 120000);
  document.addEventListener('visibilitychange', function () { if (Date.now() - counted > 20000) count(); });

  async function load() {
    if (window.CreateProfile && !await window.CreateProfile.before()) return;
    root.innerHTML = '<p>Loading submissions.</p>';
    try {
      var r = await window.adminWriteback.pasifika({ action: 'list' });
      if (r.status !== 'ok') throw new Error(r.reason || (r.status === 'unauthorized' ? 'Please log in again.' : 'The submissions could not be opened.'));
      rows = ours(r); fresh = false; draw();
    } catch (e) { root.innerHTML = '<p role="alert">' + esc(e.message) + '</p><button type="button" data-reload>Try again</button>'; }
  }
  var show = 'open';
  function draw() {
    mark(rows);
    var list = rows.filter(function (r) { return show === 'all' || (show === 'open' ? open(r) : show === 'held' ? held(r) : !undecided(r)); });
    root.innerHTML = '<div class="ppq-bar"><label>Show <select data-show><option value="open">Waiting (' + rows.filter(open).length + ')</option>' + '<option value="held">Held (' + rows.filter(held).length + ')</option>' + '<option value="done">Decided</option><option value="all">All</option></select></label><button type="button" data-reload>Refresh</button></div>' +
      (list.length ? list.map(function (r) {
        var ks = Object.keys(r.fields).sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); });
        var kinds = ['cv', 'photo'].filter(function (k) { return r.fields['file_' + k]; }).concat(ks.filter(function (k) { return EV.test(k); }).map(function (k) { return k.slice(5); }));
        var say = function (k) { return k === 'cv' ? 'CV' : k === 'photo' ? 'photo' : label(k); }, proofs = r.files && r.files.some(function (k) { return EV.test('file_' + k); });
        var files = kinds.map(function (k) { return '<div class="ppq-bar">' + (r.files && r.files.indexOf(k) >= 0 ? '<button type="button" data-get="' + k + '">Download ' + say(k) + '</button><button type="button" class="ppq-del" data-drop="' + k + '">Delete ' + say(k) + '</button><span role="status"></span>' : '<span>' + (k === 'photo' ? 'Photo' : say(k)) + ': no file stored (deleted, or the upload did not finish)</span>') + '</div>'; }).join('') + (r.files && r.files.indexOf('cv') >= 0 ? '<p class="meta">The CV is deleted automatically when you save this submission as Added or Declined. Download it first if you still need it.</p>' : '') + (proofs ? '<p class="meta">Evidence is private. It is kept here when you save as Added, and deleted when you save as Declined. You can also delete it yourself.</p>' : '');
        return '<article class="ppq" data-id="' + r.id + '" data-s="' + r.status + '"><h3>' + esc(r.given_names + ' ' + r.surname) + '</h3><p class="meta">' + [KIND[r.kind], r.scholar_id && 'Record ' + r.scholar_id, AdminTime.format(r.created_at)].filter(Boolean).map(esc).join(' · ') + '</p>' + route(r) + '<dl>' +
          ks.map(function (k) { return '<dt>' + esc(label(k)) + '</dt><dd>' + link(r.fields[k]) + '</dd>'; }).join('') +
          '<dt>Sent by</dt><dd>' + esc([r.contributor_name || 'Name not given', r.relationship, r.contributor_email].filter(Boolean).join(' · ')) + '</dd></dl>' + files + '<div class="ppq-bar" style="margin:0" data-decide><label>Status <select data-to>' + ['New', 'Checking', 'Added', 'Declined'].map(function (s) { return '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label><input class="ppq-note" data-note maxlength="2000" aria-label="Review note" placeholder="Review note (optional)" value="' + esc(r.review_note) + '"><button type="button" data-save>Save</button><span role="status"></span></div></article>';
      }).join('') : '<p>No submissions here.</p>');
    root.querySelector('[data-show]').value = show;
    // Fiji: create a profile from a submission (create-profile.js).
    if (window.CreateProfile) root.querySelectorAll('.ppq').forEach(function (a) { window.CreateProfile.dress(a, rows.find(function (x) { return x.id === a.dataset.id; }), load); });
  }
  root.addEventListener('change', async function (e) {
    if (e.target.matches('[data-show]')) { if (window.CreateProfile && !await window.CreateProfile.before()) { e.target.value = show; return; } show = e.target.value; draw(); }
  });
  /* Private files: short-lived links from the review service. A large file is stored in parts and joined here. */
  async function file(b) {
    var a = b.closest('.ppq'), row = rows.find(function (x) { return x.id === a.dataset.id; }), k = b.dataset.get || b.dataset.drop, say = b.parentNode.querySelector('[role=status]');
    if (b.dataset.drop && !window.confirm('Delete this file permanently?')) return;
    if (b.dataset.drop && window.CreateProfile && !await window.CreateProfile.before()) return;
    b.disabled = true; say.textContent = b.dataset.get ? 'Downloading' : 'Deleting';
    try {
      var r = await window.adminWriteback.pasifika({ action: b.dataset.get ? 'file' : 'drop', id: row.id, file: k });
      if (r.status !== 'ok') throw new Error(r.reason || 'The file could not be opened.');
      if (b.dataset.drop) { row.files = row.files.filter(function (x) { return x !== k; }); return draw(); }
      var bits = [];
      for (var u of r.urls) { var got = await fetch(u); if (!got.ok) throw new Error('The download did not finish. Please try again.'); bits.push(await got.blob()); }
      var l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(bits, { type: bits[0].type }));
      l.download = EV.test('file_' + k) ? row.fields['file_' + k].replace(/ \([^()]*\)$/, '') : (row.given_names + ' ' + row.surname + ' ' + (k === 'cv' ? 'CV' : 'photo')).replace(/[\\/:*?"<>|]/g, '') + r.ext; l.click();
      setTimeout(function () { URL.revokeObjectURL(l.href); }, 60000); say.textContent = 'Downloaded';
    } catch (x) { say.textContent = x.message; }
    b.disabled = false;
  }
  async function move(b) {
    var a = b.closest('.ppq'), row = rows.find(function (x) { return x.id === a.dataset.id; }), to = row.fields.pacific, say = b.parentNode.querySelector('[role=status]');
    if (window.CreateProfile && !await window.CreateProfile.before()) return;
    if (!await (window.FT && window.FT.confirm || window.confirm).call(window, 'Move ' + row.given_names + ' ' + row.surname + ' to the ' + to.replace(/^Fiji .*/, 'Fiji') + ' Admin? This submission then leaves the ' + HERE + ' list. Nothing is added to any database until it is approved there.')) return;
    b.disabled = true; say.textContent = 'Moving';
    try {
      var r = await window.adminWriteback.pasifika({ action: 'move', id: row.id, to: b.dataset.move });
      if (r.status !== 'ok') throw new Error(r.reason || 'Not moved.');
      rows = rows.filter(function (x) { return x !== row; }); draw();
    } catch (x) { say.textContent = x.message; b.disabled = false; }
  }
  root.addEventListener('click', async function (e) {
    if (e.target.matches('[data-reload]')) return load();
    if (e.target.matches('[data-move]')) return move(e.target);
    if (e.target.matches('[data-get], [data-drop]')) return file(e.target);
    if (!e.target.matches('[data-save]')) return;
    var a = e.target.closest('.ppq'), say = a.querySelector('[data-decide] [role=status]'), to = a.querySelector('[data-to]').value, note = a.querySelector('[data-note]').value.trim(), mail = a.querySelector('[data-thanks]');
    if (window.CreateProfile && !await window.CreateProfile.before()) return;
    // Fiji: the Decline window asks for the reason and whether to email it.
    if (to === 'Declined' && window.CreateProfile && a.dataset.s !== 'Declined') return window.CreateProfile.decline(rows.find(function (x) { return x.id === a.dataset.id; }));
    e.target.disabled = true; say.textContent = 'Saving';
    try {
      if (to === 'Added' && a.dataset.s !== 'Added' && window.AskSender && a.cpAsk) await window.AskSender.save(rows.find(function (x) { return x.id === a.dataset.id; }), mail && mail.checked ? window.AskSender.read(a.querySelector('[data-plain-ask]'), a.cpAsk) : []);
      var r = await window.adminWriteback.pasifika({ action: 'decide', id: a.dataset.id, to: to, note: note, email: to === 'Added' && !!mail && mail.checked });
      if (r.status !== 'ok') throw new Error(r.reason || 'Not saved.');
      var row = rows.find(function (x) { return x.id === a.dataset.id; }); row.status = to; row.review_note = note; mark(rows); a.dataset.s = to; if (r.files) row.files = r.files; say.textContent = 'Saved' + (r.thanks === 'queued' ? '. The thank-you email will be sent once the scholar card is up to date on the form.' : '') + (/^saved:/.test(r.links) ? '. All the countries are now under Pacific connections on record ' + r.links.slice(6) + '.' : r.links === 'no_match' ? '. No single scholar record has exactly this name yet, so the other Pacific countries are not on a record. They fill in by themselves when you open a record with this name. Otherwise add them under Pacific connections.' : r.links === 'failed' ? '. The other Pacific countries were not copied yet. Open the scholar’s record to try again.' : '');
      if (mail && mail.checked && to === 'Added' && r.thanks === 'no_scholar') window.FT.alert('Saved as Added. No thank-you email will be sent, because no single scholar in the Fiji database has exactly this name. Add the scholar first, then set the status to New, save, and set it to Added again.');
      if (r.files && a.querySelector('[data-get="cv"]') && r.files.indexOf('cv') < 0) { draw(); }
    } catch (x) { say.textContent = x.message; }
    e.target.disabled = false;
  });
  var tab = document.querySelector('[data-tab="pasifika"]');
  tab.addEventListener('click', function () { if (!rows || fresh) load(); });
  // Tonga Admin: count once the records are open. Email alerts link straight to this tab.
  var state = COUNTRY !== 'FJI' && document.getElementById('db-status');
  if (state) {
    var watch = new MutationObserver(function () {
      if (state.textContent.trim() !== 'ready') return;
      watch.disconnect(); count();
      if (location.hash === '#pasifika') { tab.click(); tab.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    });
    watch.observe(state, { childList: true, characterData: true, subtree: true });
  }
})();
