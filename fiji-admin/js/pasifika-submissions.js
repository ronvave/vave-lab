/* Pasifika postgraduates tab: submissions from pasifika-postgraduates.html, for all countries.
   Shows and tracks them (New, Checking, Added, Declined). It never writes to a Master. */
(function () {
  'use strict';
  var root = document.getElementById('pp-queue'), rows = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var C = { FJI: 'Fiji', TON: 'Tonga', SLB: 'Solomon Islands', WSM: 'Samoa', VUT: 'Vanuatu', TUV: 'Tuvalu', KIR: 'Kiribati', PLW: 'Palau', COK: 'Cook Islands', MHL: 'Marshall Islands', FSM: 'Federated States of Micronesia', ASM: 'American Samoa', PNG: 'Papua New Guinea', NRO: 'Naoero', NZL: 'New Zealand', HAW: 'Hawaiʻi' };
  var KIND = { 'new': 'New scholar', missing: 'Missing information', correction: 'Addition or correction', possible: 'Possible match' };
  // Level names in the order the public page shows them for each country.
  var L = { FJI: 'province|district|village', TON: 'island division|district|village or town', SLB: 'province|island|village', WSM: 'island|traditional district|village', VUT: 'province|island|village', TUV: 'island|village', KIR: 'island|village', PLW: 'state|hamlet|village', COK: 'island|village or tapere', MHL: 'atoll or island|village', FSM: 'state|island or atoll|village', ASM: 'district|county|village', PNG: 'province|district|village', NRO: 'district|village', NZL: 'iwi|rohe|marae', HAW: 'island|moku|ahupuaʻa' };
  var F = { alt_names: 'Other names', work_place: 'Institution or employer', work_role: 'Position', profile: 'Profile link', orcid: 'ORCID', scholar: 'Google Scholar', correction: 'Details', evidence: 'Evidence' };
  var P = { status: 'status', degree: 'degree', uni: 'university', country: 'country of study', year: 'year', mode: 'pathway', title: 'thesis title', link: 'thesis link' };
  function label(c, k) {
    if (F[k]) return F[k];
    var m = k.match(/^([pm])(\d)$/);
    if (m) return (c === 'FSM' ? (m[1] === 'p' ? 'Affiliation 1 ' : 'Affiliation 2 ') : m[1] === 'p' ? 'Paternal ' : 'Maternal ') + ((L[c] || '').split('|')[m[2]] || 'origin');
    m = k.match(/^([md])_(.+)$/);
    return m ? (m[1] === 'm' ? 'Master’s ' : 'PhD ') + (P[m[2]] || m[2]) : k;
  }
  var ORDER = ['alt_names', 'p0', 'p1', 'p2', 'm0', 'm1', 'm2'].concat(['m', 'd'].reduce(function (a, t) { return a.concat(Object.keys(P).map(function (k) { return t + '_' + k; })); }, []), Object.keys(F).slice(1));
  var link = function (v) { return esc(v).replace(/https?:\/\/[^\s<]+/g, function (u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>'; }); };
  var css = document.createElement('style');
  css.textContent = '#pp-queue .ppq-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:0 0 12px}#pp-queue select,#pp-queue input,#pp-queue button{font:inherit;padding:8px 12px;border:1px solid #9bb;border-radius:8px;background:#fff;color:#111}#pp-queue button{background:#005f6b;color:#fff;border-color:#005f6b;font-weight:600;cursor:pointer}#pp-queue button:disabled{opacity:.6}.ppq{border:1px solid #cdd;border-left:5px solid #c9552a;border-radius:10px;padding:14px 16px;margin:0 0 12px;background:#fff;color:#111}.ppq[data-s=Added]{border-left-color:#1d6b3a}.ppq[data-s=Declined]{border-left-color:#777}.ppq[data-s=Checking]{border-left-color:#c8a84b}.ppq h3{margin:0 0 4px;font-size:1.1rem}.ppq .meta{margin:0 0 8px}.ppq dl{display:grid;grid-template-columns:minmax(140px,210px) 1fr;gap:4px 14px;margin:0 0 12px}.ppq dt{font-weight:600}.ppq dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}.ppq .ppq-note{flex:1 1 240px}';
  document.head.appendChild(css);

  async function load() {
    root.innerHTML = '<p>Loading submissions.</p>';
    try {
      var r = await window.adminWriteback.pasifika({ action: 'list' });
      if (r.status !== 'ok') throw new Error(r.reason || (r.status === 'unauthorized' ? 'Please log in again.' : 'The submissions could not be opened.'));
      rows = r.rows; draw();
    } catch (e) { root.innerHTML = '<p role="alert">' + esc(e.message) + '</p><button type="button" data-reload>Try again</button>'; }
  }
  var show = 'open', country = '';
  function draw() {
    var open = function (r) { return r.status === 'New' || r.status === 'Checking'; };
    var list = rows.filter(function (r) { return (show === 'all' || (show === 'open') === open(r)) && (!country || r.country === country); });
    root.innerHTML = '<div class="ppq-bar"><label>Show <select data-show><option value="open">Waiting (' + rows.filter(open).length + ')</option><option value="done">Decided</option><option value="all">All</option></select></label><label>Country <select data-country><option value="">All countries</option>' + Object.keys(C).map(function (k) { return '<option value="' + k + '">' + C[k] + '</option>'; }).join('') + '</select></label><button type="button" data-reload>Refresh</button></div>' +
      (list.length ? list.map(function (r) {
        var ks = Object.keys(r.fields).sort(function (a, b) { return ORDER.indexOf(a) - ORDER.indexOf(b); });
        return '<article class="ppq" data-id="' + r.id + '" data-s="' + r.status + '"><h3>' + esc(r.given_names + ' ' + r.surname) + '</h3><p class="meta">' + [C[r.country], KIND[r.kind], r.scholar_id && 'Record ' + r.scholar_id, new Date(r.created_at).toLocaleString()].filter(Boolean).map(esc).join(' · ') + '</p><dl>' +
          ks.map(function (k) { return '<dt>' + esc(label(r.country, k)) + '</dt><dd>' + link(r.fields[k]) + '</dd>'; }).join('') +
          '<dt>Sent by</dt><dd>' + esc([r.contributor_name || 'Name not given', r.relationship, r.contributor_email].filter(Boolean).join(' · ')) + '</dd></dl><div class="ppq-bar" style="margin:0"><label>Status <select data-to>' + ['New', 'Checking', 'Added', 'Declined'].map(function (s) { return '<option' + (s === r.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label><input class="ppq-note" data-note maxlength="2000" aria-label="Review note" placeholder="Review note (optional)" value="' + esc(r.review_note) + '"><button type="button" data-save>Save</button><span role="status"></span></div></article>';
      }).join('') : '<p>No submissions here.</p>');
    root.querySelector('[data-show]').value = show; root.querySelector('[data-country]').value = country;
  }
  root.addEventListener('change', function (e) {
    if (e.target.matches('[data-show]')) { show = e.target.value; draw(); }
    if (e.target.matches('[data-country]')) { country = e.target.value; draw(); }
  });
  root.addEventListener('click', async function (e) {
    if (e.target.matches('[data-reload]')) return load();
    if (!e.target.matches('[data-save]')) return;
    var a = e.target.closest('.ppq'), say = a.querySelector('[role=status]'), to = a.querySelector('[data-to]').value, note = a.querySelector('[data-note]').value.trim();
    e.target.disabled = true; say.textContent = 'Saving';
    try {
      var r = await window.adminWriteback.pasifika({ action: 'decide', id: a.dataset.id, to: to, note: note });
      if (r.status !== 'ok') throw new Error(r.reason || 'Not saved.');
      var row = rows.find(function (x) { return x.id === a.dataset.id; }); row.status = to; row.review_note = note; a.dataset.s = to; say.textContent = 'Saved';
    } catch (x) { say.textContent = x.message; }
    e.target.disabled = false;
  });
  document.querySelector('[data-tab="pasifika"]').addEventListener('click', function () { if (!rows) load(); });
})();
