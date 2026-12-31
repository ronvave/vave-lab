/* Admin "Add a new role" + "This role has ended" controls (2026-11-30).
 *
 * Shared by the six country Admin pages. Each page's Admin script calls
 *   AdminAddPosition.attach(sid, positionRows, positionsContainer)
 * after it renders the Positions rows, and appends
 *   AdminAddPosition.collect(sid)
 * to its Master change batch. Nothing here writes on its own: every change
 * goes through the page's existing dry-run preview and Confirm step.
 *
 *   - New roles become one change {op:'appendRow', worksheet:'Positions', ...}
 *     that the country backend turns into a new Positions row.
 *   - "Still holds this role" / "This role has ended" edits the existing
 *     row's status and End Year inputs, so the normal per-cell write-back
 *     path saves them.
 *   - "Edit" on a role card changes the same row inputs, so Save works as usual.
 *   - "Delete" is the one thing done straight away (country-positions service). A full
 *     copy is kept, so Undo or "Deleted positions" brings it back.
 *   - "Make this the headline current role" fills the Current title / role
 *     summary fields; the earlier headline role is kept as a Positions row.
 */
(function (w, d) {
  'use strict';

  var BASE = {
    title: 'Academic / Professional Title (verbatim)', inst: 'Institution', dept: 'Department / Unit',
    country: 'Country', status: 'Role Status', start: 'Start Year', end: 'End Year',
    lead: 'Leadership Title (verbatim)', source: 'Source URL', notes: 'Evidence / Notes', cur: 'Current', ended: 'Past'
  };
  function ext(o) { var r = {}; Object.keys(BASE).forEach(function (k) { r[k] = BASE[k]; }); Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
  var CONFIGS = {
    fiji: ext({}),
    tonga: ext({}),
    samoa: ext({}),
    hawaii: ext({ ended: 'Former' }),
    solomon: ext({ title: 'Title', dept: 'Department', status: 'Current Flag', source: 'Profile URL', notes: 'Notes',
                   cur: 'TRUE', ended: 'FALSE', instId: 'Institution ID' }),
    vanuatu: ext({ title: 'Title / Role', country: 'Institution Country', status: 'Current?', notes: 'Evidence', ended: 'Former' })
  };
  function pageCountry() {
    var p = String((w.location && w.location.pathname) || '').toLowerCase();
    if (p.indexOf('tongan') >= 0 || p.indexOf('tonga') >= 0) return 'tonga';
    if (p.indexOf('samoa') >= 0) return 'samoa';
    if (p.indexOf('hawaii') >= 0) return 'hawaii';
    if (p.indexOf('solomon') >= 0) return 'solomon';
    if (p.indexOf('vanuatu') >= 0) return 'vanuatu';
    return 'fiji';
  }
  var COUNTRY = (d.documentElement && d.documentElement.getAttribute('data-admin-country')) || pageCountry();
  var C = CONFIGS[COUNTRY] || CONFIGS.fiji;

  var state = { sid: null, rows: [], cards: [], summary: null, panel: null, container: null, seq: 0, open: {}, ask: '', gone: [], bin: null, msg: '', busy: false };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(v) { return String(v == null ? '' : v).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function trim(v) { return String(v == null ? '' : v).trim(); }
  function isCurrent(v) { v = trim(v); return v === C.cur || /^(current|true|yes|y|ongoing|present)$/i.test(v); }
  function isEnded(v) { v = trim(v); return v === C.ended || /^(past|former|historical|ended|false|no|n)$/i.test(v); }
  function yearOk(v) { return /^\d{4}$/.test(trim(v)) && +v >= 1900 && +v <= 2100; }
  function $(sel, root) { return (root || d).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || d).querySelectorAll(sel)); }

  function injectStyle() {
    if (d.getElementById('vl-roles-style')) return;
    var s = d.createElement('style'); s.id = 'vl-roles-style';
    s.textContent = [
      '.vl-roles{margin-top:16px;border:2px solid var(--ocean,#1f5f8b);border-radius:10px;background:var(--surface,#fff);}',
      '.vl-roles>h4{margin:0;padding:10px 14px;font-size:0.95rem;background:var(--ocean,#1f5f8b);color:#fff;border-radius:7px 7px 0 0;}',
      '.vl-roles .vl-body{padding:12px 14px;}',
      '.vl-roles .vl-sub{font-weight:600;font-size:0.85rem;margin:4px 0 8px;}',
      '.vl-roles .vl-help{font-size:0.78rem;color:var(--muted,#666);margin:0 0 10px;}',
      '.vl-existing{border:1px solid var(--border,#d6d0c4);border-left:4px solid var(--ok,#158a3a);border-radius:8px;padding:10px 12px;margin-bottom:8px;}',
      '.vl-existing.is-ended{border-left-color:var(--muted,#888);background:rgba(0,0,0,0.025);}',
      '.vl-existing .vl-role-name{font-weight:600;}',
      '.vl-existing .vl-role-meta{font-size:0.78rem;color:var(--muted,#666);margin-top:2px;}',
      '.vl-choice{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;margin-top:8px;font-size:0.85rem;}',
      '.vl-choice label{display:inline-flex;gap:6px;align-items:center;cursor:pointer;font-weight:400;margin:0;}',
      '.vl-choice input[type=number]{width:6.5em;padding:3px 6px;}',
      '.vl-card{border:2px dashed var(--ocean,#1f5f8b);border-radius:8px;padding:12px;margin:10px 0;background:rgba(31,95,139,0.04);}',
      '.vl-card-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-weight:600;}',
      '.vl-card .vl-req{color:var(--danger,#b02020);}',
      '.vl-card .vl-warn{font-size:0.78rem;color:var(--danger,#b02020);margin-top:6px;}',
      '.vl-card .vl-headline{display:flex;gap:8px;align-items:flex-start;margin-top:10px;font-size:0.85rem;}',
      '.vl-card .vl-headline input{margin-top:3px;}',
      '.vl-add-btn{margin-top:4px;font-weight:600;color:var(--ocean,#1f5f8b);border-color:var(--ocean,#1f5f8b);}',
      '.vl-remove-btn{padding:3px 10px;font-size:0.78rem;}',
      '.vl-row-ended{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin:0 0 10px;padding:8px 10px;border-radius:6px;background:rgba(0,0,0,0.035);font-size:0.85rem;}',
      '.vl-row-ended label{display:inline-flex;gap:6px;align-items:center;margin:0;font-weight:600;cursor:pointer;}',
      '.vl-row-ended input[type=number]{width:6.5em;padding:3px 6px;}',
      '.vl-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;}.vl-acts{display:flex;gap:8px;flex:none;}',
      '.vl-act{font:inherit;font-size:0.85rem;font-weight:700;padding:5px 14px;border-radius:6px;border:1.5px solid #1f5f8b;background:#fff;color:#1f5f8b;cursor:pointer;}.vl-act:hover{background:#1f5f8b;color:#fff;}',
      '.vl-act.is-del{border-color:#b02020;color:#b02020;}.vl-act.is-del:hover,.vl-act.is-yes{background:#b02020;color:#fff;border-color:#b02020;}.vl-act[disabled]{opacity:0.55;cursor:default;}',
      '.vl-act:focus-visible{outline:3px solid #ffb400;outline-offset:2px;}',
      '.vl-ask{margin-top:10px;padding:10px 12px;border-radius:8px;background:#fdecec;border:1px solid #b02020;font-size:0.88rem;color:#000;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;}.vl-ask span{flex:1 1 260px;}',
      '.vl-gone{border:1px solid #b9b9b9;border-left:4px solid #777;border-radius:8px;padding:10px 12px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:12px;background:#f3f3f3;color:#000;font-size:0.88rem;}',
      '.vl-edit{margin-top:12px;padding-top:12px;border-top:1px dashed #1f5f8b;}.vl-edit .vl-note{font-size:0.82rem;color:#000;margin:8px 0 0;}',
      '.vl-roles details{margin:12px 0;}.vl-roles summary{cursor:pointer;font-weight:600;font-size:0.85rem;padding:4px 0;}.vl-roles details[open]>summary{margin-bottom:8px;}',
      '.vl-msg{font-size:0.88rem;font-weight:600;color:#b02020;margin:0 0 8px;}',
      '.vl-row-ended .vl-act{margin-left:auto;}',
      '.vl-badge{display:inline-block;font-size:0.72rem;padding:1px 7px;border-radius:10px;margin-left:6px;vertical-align:middle;}',
      '.vl-badge.cur{background:#e3f4e8;color:#14632e;}.vl-badge.end{background:#ececec;color:#555;}'
    ].join('\n');
    d.head.appendChild(s);
  }

  // ---- Existing Positions row inputs (the single source of truth) --------
  function rowInput(row, field) {
    return $('#edit-modal .me-row-input[data-ws="Positions"][data-field="' + field.replace(/"/g, '\\"') + '"][data-row="' + row + '"]');
  }
  function rowVal(r, field) { var el = rowInput(r.rowNumber, field); return el ? el.value : trim(r.fields[field]); }
  function setInput(el, v) { if (!el) return; el.value = v; try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} }
  function setRowEnded(r, ended, year) {
    var st = rowInput(r.rowNumber, C.status), en = rowInput(r.rowNumber, C.end);
    if (ended) {
      if (st) {
        if (st.tagName === 'SELECT' && !$$('option', st).some(function (o) { return o.value === C.ended; })) {
          var o = d.createElement('option'); o.value = C.ended; o.textContent = C.ended; st.appendChild(o);
        }
        setInput(st, C.ended);
      }
      if (en && year != null) setInput(en, trim(year));
    } else {
      var loadedStatus = st ? (st.getAttribute('data-loaded') || '') : '';
      if (st) setInput(st, isEnded(loadedStatus) ? C.cur : loadedStatus);
      if (en) setInput(en, isEnded(loadedStatus) ? '' : (en.getAttribute('data-loaded') || ''));
    }
    sync();
  }
  function roleLabel(title, inst) { return [trim(title), trim(inst)].filter(Boolean).join(' — ') || '(untitled role)'; }
  function titleOf(r) { return trim(rowVal(r, C.title)) || trim(rowVal(r, C.lead)); }
  function nameOf(r) { return roleLabel(titleOf(r), trim(rowVal(r, C.inst)) || instText(r)); }
  function instText(r) { return trim(r.fields[C.inst]) || (C.instId ? trim(r.fields[C.instId]) : ''); }

  // ---- Scholars-tab headline fields --------------------------------------
  var SUMMARY_IDS = { title: 'me-title', inst: 'me-institution', dept: 'me-department', country: 'me-inst-country' };
  function summaryEl(k) { return d.getElementById(SUMMARY_IDS[k]); }
  function summaryLoaded(k) { var el = summaryEl(k); return el ? trim(el.getAttribute('data-loaded') || '') : ''; }
  function summaryInstText(useLoaded) {
    var el = summaryEl('inst'); if (!el) return '';
    var v = useLoaded ? (el.getAttribute('data-loaded') || '') : el.value;
    if (el.tagName === 'SELECT') {
      var opt = $$('option', el).filter(function (o) { return o.value === v; })[0];
      return opt ? trim(opt.textContent) : trim(v);
    }
    return trim(v);
  }
  function setSummary(k, v) {
    var el = summaryEl(k); if (!el) return true;
    if (el.tagName === 'SELECT') {
      var want = norm(v), match = $$('option', el).filter(function (o) { return norm(o.textContent) === want || norm(o.value) === want; })[0];
      if (!match) return false;
      el.value = match.value;
    } else el.value = v;
    try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    return true;
  }
  function restoreSummary() {
    Object.keys(SUMMARY_IDS).forEach(function (k) { var el = summaryEl(k); if (el) { el.value = el.getAttribute('data-loaded') || ''; } });
  }
  function clearSummary() { Object.keys(SUMMARY_IDS).forEach(function (k) { var el = summaryEl(k); if (el) { el.value = ''; try { el.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {} } }); }
  function headlineCard() { return state.cards.filter(function (c) { return c.headline && trim(c.title); })[0] || null; }
  function applyHeadline() {
    var c = headlineCard();
    restoreSummary();
    if (!c) { if (state.summary && state.summary.cleared) clearSummary(); return; }
    setSummary('title', c.title);
    c.instMatched = setSummary('inst', c.inst);
    setSummary('dept', c.dept);
    if (trim(c.country)) setSummary('country', c.country);
  }

  // ---- Rendering --------------------------------------------------------
  function currentRows() { return state.rows.filter(function (r) { return isCurrent(trim(r.fields[C.status])); }); }

  function render() {
    var p = state.panel; if (!p) return;
    var html = '<h4>Roles — add, edit, delete, or mark a role as ended</h4><div class="vl-body">';
    var cur = currentRows();
    html += '<div class="vl-sub">Roles currently held</div>';
    html += '<p class="vl-help">For each role, choose whether the scholar still holds it (for example, several positions at the same time) or whether it has ended. Add the end year if you know it. Use Edit to change a role and Delete to remove one entered by mistake.</p>';
    if (!cur.length && !state.summary) html += '<p class="vl-help">No current roles are recorded yet.</p>';
    if (state.msg) html += '<p class="vl-msg" role="alert">' + esc(state.msg) + '</p>';
    cur.forEach(function (r) { html += roleHtml(r, true); });
    if (state.summary) {
      var s = state.summary;
      if (s.cleared) html += '<div class="vl-gone"><span><b>' + esc(roleLabel(s.title, s.inst)) + '</b> will be removed as the current position when you press Save.</span><button type="button" class="vl-act" data-vl-do="keepsummary">Undo</button></div>';
      else html += '<div class="vl-existing' + (s.ended ? ' is-ended' : '') + '" data-vl-summary="1">' +
        '<div class="vl-top"><div><div class="vl-role-name">' + esc(roleLabel(s.title, s.inst)) + '</div>' +
        '<div class="vl-role-meta">Headline role on the Scholars tab (no Positions row yet). It is saved as a Positions row when you add a new headline role or mark it as ended.</div>' + '</div>' +
        '<div class="vl-acts"><button type="button" class="vl-act" data-vl-do="editsummary">Edit</button><button type="button" class="vl-act is-del" data-vl-do="clearsummary">Delete</button></div></div>' +
        choiceHtml('summary', s.ended, s.endYear) + '</div>';
    }
    state.gone.forEach(function (g) {
      html += '<div class="vl-gone"><span><b>' + esc(g.label) + '</b> is deleted.</span><button type="button" class="vl-act" data-vl-do="undo" data-vl-key2="' + esc(g.key) + '"' + (state.busy ? ' disabled' : '') + '>Undo</button></div>';
    });
    var past = state.rows.filter(function (r) { return cur.indexOf(r) < 0; });
    if (past.length) {
      html += '<details data-vl-past="1"' + (state.pastOpen ? ' open' : '') + '><summary>Past roles (' + past.length + ')</summary>';
      past.forEach(function (r) { html += roleHtml(r, false); });
      html += '</details>';
    }
    html += binHtml();
    html += '<div class="vl-sub" style="margin-top:14px;">New roles</div>';
    state.cards.forEach(function (c) { html += cardHtml(c); });
    html += '<button type="button" class="btn vl-add-btn" data-vl-add="1">+ Add a new role</button>';
    html += '</div>';
    p.innerHTML = html;
    bindPanel();
  }

  function roleHtml(r, held) {
    var n = r.rowNumber, ended = held ? isEnded(rowVal(r, C.status)) : true, start = trim(rowVal(r, C.start)), end = trim(rowVal(r, C.end));
    var open = !!state.open[n], years = held ? (start ? 'since ' + start : '') : [start || (end ? '?' : ''), end].filter(Boolean).join(' to ');
    return '<div class="vl-existing' + (ended ? ' is-ended' : '') + '" data-vl-row="' + esc(n) + '">' +
      '<div class="vl-top"><div><div class="vl-role-name">' + esc(nameOf(r)) + '</div>' +
      '<div class="vl-role-meta">' + esc(years || 'Years not recorded') + '</div></div>' +
      '<div class="vl-acts"><button type="button" class="vl-act" data-vl-do="edit" data-vl-n="' + esc(n) + '" aria-expanded="' + open + '">' + (open ? 'Close' : 'Edit') + '</button>' +
      '<button type="button" class="vl-act is-del" data-vl-do="ask" data-vl-n="' + esc(n) + '">Delete</button></div></div>' +
      (state.ask === String(n) ? askHtml(r) : '') + (held ? choiceHtml('row' + n, ended, rowVal(r, C.end)) : '') +
      (open ? '<div class="vl-edit" data-vl-edit="' + esc(n) + '"></div>' : '') + '</div>';
  }
  function askHtml(r) {
    return '<div class="vl-ask" role="alert"><span>Delete <b>' + esc(nameOf(r)) + '</b> from the database? It is deleted straight away. You can bring it back.</span>' +
      '<button type="button" class="vl-act is-yes" data-vl-do="yes" data-vl-n="' + esc(r.rowNumber) + '"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? 'Deleting' : 'Yes, delete it') + '</button>' +
      '<button type="button" class="vl-act" data-vl-do="no"' + (state.busy ? ' disabled' : '') + '>Keep it</button></div>';
  }
  function binHtml() {
    if (!state.bin) return '<p style="margin:10px 0;"><button type="button" class="vl-act" data-vl-do="bin"' + (state.busy ? ' disabled' : '') + '>Deleted positions</button></p>';
    var shown = state.bin.filter(function (b) { return !state.gone.some(function (g) { return g.key === b.key; }); });
    return '<div class="vl-sub" style="margin-top:12px;">Deleted positions</div>' + (shown.length ? '' : '<p class="vl-help">No other deleted positions for this scholar.</p>') +
      shown.map(function (b) { return '<div class="vl-gone"><span><b>' + esc(roleLabel(b.title, b.inst)) + '</b> ' + esc([b.start, b.end].filter(Boolean).join(' to ')) + (b.back ? ' Brought back. Close this scholar and open it again to see it.' : '') + '</span>' +
        (b.back ? '' : '<button type="button" class="vl-act" data-vl-do="back" data-vl-key2="' + esc(b.key) + '"' + (state.busy ? ' disabled' : '') + '>Bring back</button>') + '</div>'; }).join('');
  }

  // ---- Edit inside the card: copies of the row's own boxes, which stay the ones that are saved ----
  var EDIT = ['title', 'lead', 'inst', 'instId', 'dept', 'country', 'start', 'end', 'source', 'notes'];
  var EDIT_LABEL = { title: 'Title / role', lead: 'Leadership title', inst: 'Institution', instId: 'Institution ID', dept: 'Department / unit', country: 'Country', start: 'Start year', end: 'End year', source: 'Source link', notes: 'Evidence / notes' };
  function fillEdits() {
    $$('[data-vl-edit]', state.panel).forEach(function (box) {
      var n = box.getAttribute('data-vl-edit'), grid = d.createElement('div'); grid.className = 'form-grid'; box.appendChild(grid);
      EDIT.forEach(function (k) {
        var real = C[k] && rowInput(n, C[k]); if (!real) return;
        var g = d.createElement('div'), lab = d.createElement('label'), c = real.cloneNode(true); g.className = 'form-group';
        c.removeAttribute('class'); ['data-ws', 'data-field', 'data-row', 'data-loaded', 'data-shown', 'id', 'name'].forEach(function (a) { c.removeAttribute(a); });
        c.id = 'vl-e-' + state.seq + '-' + String(n).replace(/\W/g, '-') + '-' + k; c.value = real.value; lab.htmlFor = c.id; lab.textContent = EDIT_LABEL[k];
        c.setAttribute('data-vl-ek', k); g.append(lab, c); grid.appendChild(g);
        c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input', function () {
          setInput(real, c.value); if (real.tagName === 'SELECT') { try { real.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
          var r = rowByNumber(n), card = box.closest('.vl-existing'); if (r && card) $('.vl-role-name', card).textContent = nameOf(r);
          var y = k === 'end' && card && $('[data-vl-endyear]', card); if (y) y.value = c.value;
        });
      });
      var p = d.createElement('p'); p.className = 'vl-note'; p.textContent = 'Press Save at the bottom of this form to keep your changes.'; box.appendChild(p);
    });
  }

  // ---- Delete and bring back --------------------------------------------
  var API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/country-positions', refreshTimer = 0;
  function word() { var q = d.getElementById('news-queue'); return (q && q.getAttribute('data-news-code')) || ''; }
  async function call(request) {
    var wb = w.adminWriteback, j;
    if (wb && wb.positions) j = await wb.positions(request); // Fiji
    else {
      var res = await fetch(API, { method: 'POST', cache: 'no-store', credentials: 'omit', body: JSON.stringify(Object.assign({ country: word(), request: request }, wb && wb.credentials ? wb.credentials() : { secret: (wb && wb.getSecret && wb.getSecret()) || '', clientTs: Date.now() })) });
      j = await res.json().catch(function () { return {}; });
    }
    if (j.status !== 'ok') throw new Error(j.reason || 'The service did not answer. Nothing was changed.');
    return j;
  }
  // The dashboard is asked to refresh once, shortly after the last delete or undo.
  function refreshSoon() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(function () {
      Object.keys(w).forEach(function (k) { if (/^(?!VaveLab)\w+SubmissionAdmin$/.test(k) && w[k] && typeof w[k].refresh === 'function') { try { Promise.resolve(w[k].refresh({ silent: true })).catch(function () {}); } catch (e) {} } });
    }, 20000);
  }
  async function work(fn) {
    if (state.busy) return; var sid = state.sid, seq = state.seq; state.busy = true; state.msg = ''; render();
    function here() { return state.sid === sid && state.panel && d.body.contains(state.panel) && state.seq - seq < 100; }
    try { await fn(sid, here); } catch (e) { if (here()) state.msg = e.message === 'Failed to fetch' ? 'Could not reach the service. Check your internet and try again.' : e.message; }
    if (here()) { state.busy = false; render(); }
  }
  function remove(n) {
    var r = rowByNumber(n); if (!r) return;
    work(async function (sid, here) {
      var id = trim(r.fields['Position ID']), q = { action: 'delete', scholarId: sid, row: String(r.rowNumber) };
      if (id) q.positionId = id; else if (word() !== 'fiji') q.title = trim(r.fields[C.title]);
      var j = await call(q); refreshSoon(); if (!here()) return;
      var st = rowInput(n, C.status) || rowInput(n, C.title), block = st && st.closest('.row-block'), mark = d.createComment('deleted');
      if (block) { block.parentNode.insertBefore(mark, block); block.remove(); }
      state.gone.push({ key: j.key, label: nameFields(r), row: r, block: block, mark: mark, at: state.rows.indexOf(r) });
      state.rows.splice(state.rows.indexOf(r), 1); state.ask = ''; delete state.open[n]; keepSummary();
    });
  }
  function nameFields(r) { return roleLabel(trim(r.fields[C.title]) || r.fields[C.lead], instText(r)); }
  // A deleted or restored row can change whether the headline role has a record of its own.
  function keepSummary() { var s = state.summary; if (s && s.cleared) return; findSummary(); if (s && state.summary) { state.summary.ended = s.ended; state.summary.endYear = s.endYear; } }
  function undo(key) {
    var g = state.gone.filter(function (x) { return x.key === key; })[0]; if (!g) return;
    work(async function (sid, here) {
      var j = await call({ action: 'restore', scholarId: sid, key: key }); refreshSoon(); if (!here()) return;
      if (g.block && String(j.row) !== String(g.row.rowNumber)) { $$('[data-row]', g.block).concat($$('[data-vl-rowbar]', g.block)).forEach(function (el) { el.setAttribute(el.hasAttribute('data-row') ? 'data-row' : 'data-vl-rowbar', j.row); }); g.row.rowNumber = j.row; }
      if (g.row.fields['Position ID']) g.row.fields['Position ID'] = j.positionId;
      if (g.block && g.mark.parentNode) { g.mark.parentNode.insertBefore(g.block, g.mark); g.mark.remove(); }
      state.rows.splice(Math.min(g.at, state.rows.length), 0, g.row); state.gone.splice(state.gone.indexOf(g), 1); keepSummary();
    });
  }
  function act(b) {
    var what = b.getAttribute('data-vl-do'), n = b.getAttribute('data-vl-n'), key = b.getAttribute('data-vl-key2');
    if (what === 'edit') { if (state.open[n]) delete state.open[n]; else state.open[n] = true; state.ask = ''; render(); var f = state.open[n] && $('[data-vl-edit="' + n + '"] input', state.panel); if (f) f.focus(); }
    else if (what === 'ask') { state.ask = n; state.msg = ''; render(); var y = $('.vl-ask .vl-act:last-child', state.panel); if (y) y.focus(); }
    else if (what === 'no') { state.ask = ''; render(); }
    else if (what === 'yes') remove(n);
    else if (what === 'undo') undo(key);
    else if (what === 'bin') work(async function (sid, here) { var j = await call({ action: 'removed', scholarId: sid }); if (here()) state.bin = j.list; });
    else if (what === 'back') work(async function (sid, here) { await call({ action: 'restore', scholarId: sid, key: key }); refreshSoon(); if (here()) state.bin.forEach(function (x) { if (x.key === key) x.back = true; }); });
    else if (what === 'editsummary') { var t = summaryEl('title'); if (t) { t.scrollIntoView({ block: 'center' }); t.focus(); } }
    else if (what === 'clearsummary') { state.summary.cleared = true; state.summary.ended = false; applyHeadline(); render(); }
    else if (what === 'keepsummary') { state.summary.cleared = false; applyHeadline(); render(); }
  }

  function choiceHtml(key, ended, year) {
    var name = 'vl-choice-' + state.seq + '-' + key;
    return '<div class="vl-choice" data-vl-choice="' + esc(key) + '">' +
      '<label><input type="radio" name="' + name + '" value="continue"' + (ended ? '' : ' checked') + ' /> Still holds this role (concurrent)</label>' +
      '<label><input type="radio" name="' + name + '" value="ended"' + (ended ? ' checked' : '') + ' /> This role has ended</label>' +
      '<label' + (ended ? '' : ' style="opacity:0.45;"') + '>End year <input type="number" min="1900" max="2100" step="1" placeholder="e.g. 2025" data-vl-endyear="' + esc(key) + '" value="' + esc(year || '') + '"' + (ended ? '' : ' disabled') + ' /></label>' +
      '</div>';
  }

  function cardHtml(c) {
    var f = function (k, label, type, req, ph, wide) {
      return '<div class="form-group"' + (wide ? ' style="grid-column:1 / -1;"' : '') + '><label>' + esc(label) + (req ? ' <span class="vl-req">*</span>' : '') + '</label>' +
        '<input type="' + (type || 'text') + '" data-vl-card="' + c.id + '" data-vl-key="' + k + '" value="' + esc(c[k] || '') + '"' +
        (type === 'number' ? ' min="1900" max="2100" step="1"' : '') + (ph ? ' placeholder="' + esc(ph) + '"' : '') + ' /></div>';
    };
    var warn = cardWarn(c);
    return '<div class="vl-card" data-vl-cardbox="' + c.id + '">' +
      '<div class="vl-card-head"><span>New role</span><button type="button" class="btn vl-remove-btn" data-vl-remove="' + c.id + '">Remove</button></div>' +
      '<div class="form-grid">' +
        f('title', 'Title / role', 'text', true, 'e.g. Director, Development, Grants & Strategic Partnerships', true) +
        f('inst', 'Institution', 'text', true, 'e.g. The University of the South Pacific') +
        f('dept', 'Department / unit', 'text') +
        f('country', 'Country', 'text', false, summaryLoaded('country') || '') +
        f('start', 'Start year', 'number', false, String(new Date().getFullYear())) +
        f('source', 'Source URL (e.g. LinkedIn post)', 'url', false, 'https://…') +
        f('notes', 'Evidence / notes', 'text') +
      '</div>' +
      '<div class="vl-choice" style="margin-top:8px;">' +
        '<label><input type="radio" name="vl-card-status-' + c.id + '" data-vl-card="' + c.id + '" data-vl-key="status" value="current"' + (c.ended ? '' : ' checked') + ' /> Current role</label>' +
        '<label><input type="radio" name="vl-card-status-' + c.id + '" data-vl-card="' + c.id + '" data-vl-key="status" value="ended"' + (c.ended ? ' checked' : '') + ' /> Past role (already ended)</label>' +
        '<label' + (c.ended ? '' : ' style="opacity:0.45;"') + '>End year <input type="number" min="1900" max="2100" step="1" data-vl-card="' + c.id + '" data-vl-key="end" value="' + esc(c.end || '') + '"' + (c.ended ? '' : ' disabled') + ' /></label>' +
      '</div>' +
      '<label class="vl-headline"><input type="checkbox" data-vl-card="' + c.id + '" data-vl-key="headline"' + (c.headline && !c.ended ? ' checked' : '') + (c.ended ? ' disabled' : '') + ' />' +
        '<span>Make this the headline current role (fills Current title / role, institution and department above). Other current roles stay in the Positions history.</span></label>' +
      '<div class="vl-warn"' + (warn ? '' : ' hidden') + '>' + esc(warn) + '</div>' +
      '</div>';
  }

  function cardWarn(c) {
    if (!trim(c.title) && (trim(c.inst) || trim(c.start) || trim(c.dept))) return 'Add a title / role \u2014 roles without a title are not saved.';
    if (trim(c.start) && !yearOk(c.start)) return 'Start year should be four digits, e.g. 2026.';
    if (c.ended && trim(c.end) && !yearOk(c.end)) return 'End year should be four digits, e.g. 2025.';
    if (c.headline && trim(c.inst) && c.instMatched === false) return 'This institution is not in the Current institution list, so the headline institution was left unchanged. The new Positions row still records it.';
    return '';
  }
  function updateWarn(c) {
    var box = state.panel && $('[data-vl-cardbox="' + c.id + '"] .vl-warn', state.panel); if (!box) return;
    var t = cardWarn(c); box.textContent = t; box.hidden = !t;
  }
  function findCard(id) { return state.cards.filter(function (c) { return String(c.id) === String(id); })[0]; }

  function bindPanel() {
    var p = state.panel;
    fillEdits();
    $$('[data-vl-do]', p).forEach(function (b) { b.addEventListener('click', function () { act(b); }); });
    var past = $('[data-vl-past]', p); if (past) past.addEventListener('toggle', function () { state.pastOpen = past.open; });
    $$('[data-vl-add]', p).forEach(function (b) {
      b.addEventListener('click', function () {
        var first = !state.cards.length;
        state.cards.push({ id: ++state.seq, title: '', inst: '', dept: '', country: '', start: '', end: '', source: '', notes: '', ended: false, headline: first });
        render();
        var inp = $('[data-vl-card="' + state.seq + '"][data-vl-key="title"]', p); if (inp) inp.focus();
      });
    });
    $$('[data-vl-remove]', p).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-vl-remove');
        state.cards = state.cards.filter(function (c) { return String(c.id) !== String(id); });
        applyHeadline(); render();
      });
    });
    $$('[data-vl-card]', p).forEach(function (el) {
      var ev = (el.type === 'radio' || el.type === 'checkbox') ? 'change' : 'input';
      el.addEventListener(ev, function () {
        var c = findCard(el.getAttribute('data-vl-card')); if (!c) return;
        var k = el.getAttribute('data-vl-key');
        if (k === 'status') { c.ended = el.value === 'ended'; if (c.ended) c.headline = false; applyHeadline(); render(); return; }
        if (k === 'headline') {
          state.cards.forEach(function (o) { o.headline = false; });
          c.headline = el.checked; applyHeadline(); render(); return;
        }
        c[k] = el.value;
        if (c.headline && ['title', 'inst', 'dept', 'country'].indexOf(k) >= 0) applyHeadline();
        updateWarn(c); // typing never re-renders, so the caret and focus stay put
      });
    });
    $$('[data-vl-choice]', p).forEach(function (box) {
      var key = box.getAttribute('data-vl-choice');
      $$('input[type=radio]', box).forEach(function (rad) {
        rad.addEventListener('change', function () {
          var ended = rad.value === 'ended' && rad.checked;
          var yr = $('[data-vl-endyear="' + key + '"]', p);
          if (key === 'summary') { state.summary.ended = ended; render(); return; }
          var r = rowByNumber(key.slice(3)); if (r) setRowEnded(r, ended, ended ? (yr ? yr.value : '') : null);
          render();
        });
      });
      var y = $('[data-vl-endyear="' + key + '"]', box);
      if (y) y.addEventListener('input', function () {
        if (key === 'summary') { state.summary.endYear = y.value; return; }
        var r = rowByNumber(key.slice(3)); if (r) setInput(rowInput(r.rowNumber, C.end), y.value);
        syncRowControls();
      });
    });
  }
  function rowByNumber(n) { return state.rows.filter(function (r) { return String(r.rowNumber) === String(n); })[0]; }

  // Per-row "This role has ended" bar inside each Positions row block.
  function decorateRows() {
    state.rows.forEach(function (r) {
      var st = rowInput(r.rowNumber, C.status); if (!st) return;
      var block = st.closest('.row-block'); if (!block || $('.vl-row-ended', block)) return;
      var bar = d.createElement('div'); bar.className = 'vl-row-ended'; bar.setAttribute('data-vl-rowbar', r.rowNumber);
      bar.innerHTML = '<label><input type="checkbox" data-vl-rowcheck="1" /> This role has ended</label>' +
        '<span>End year <input type="number" min="1900" max="2100" step="1" placeholder="if known" data-vl-rowyear="1" /></span>' +
        '<span class="vl-row-state" style="color:var(--muted,#666);font-size:0.78rem;"></span><button type="button" class="vl-act is-del">Delete this position</button>';
      var head = block.firstElementChild;
      if (head && head.nextSibling) block.insertBefore(bar, head.nextSibling); else block.appendChild(bar);
      var chk = $('[data-vl-rowcheck]', bar), yr = $('[data-vl-rowyear]', bar);
      $('.vl-act', bar).addEventListener('click', function () {
        state.ask = String(r.rowNumber); state.msg = ''; if (!isCurrent(trim(r.fields[C.status]))) state.pastOpen = true; render();
        var box = $('.vl-ask', state.panel); if (box) { box.scrollIntoView({ block: 'center' }); $('.vl-act:last-child', box).focus(); }
      });
      chk.addEventListener('change', function () { setRowEnded(r, chk.checked, chk.checked ? yr.value : null); render(); });
      yr.addEventListener('input', function () {
        var en = rowInput(r.rowNumber, C.end);
        if (!chk.checked && trim(yr.value)) { setRowEnded(r, true, yr.value); render(); return; }
        setInput(en, yr.value); render();
      });
      [st, rowInput(r.rowNumber, C.end)].forEach(function (el) {
        if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () { syncRowControls(); });
      });
    });
    syncRowControls();
  }
  function syncRowControls() {
    $$('[data-vl-rowbar]').forEach(function (bar) {
      var r = rowByNumber(bar.getAttribute('data-vl-rowbar')); if (!r) return;
      var ended = isEnded(rowVal(r, C.status)), end = rowVal(r, C.end);
      var chk = $('[data-vl-rowcheck]', bar), yr = $('[data-vl-rowyear]', bar), lab = $('.vl-row-state', bar);
      chk.checked = ended;
      if (d.activeElement !== yr) yr.value = end;
      lab.innerHTML = ended ? '<span class="vl-badge end">Ended' + (trim(end) ? ' ' + esc(end) : '') + '</span>'
        : (isCurrent(rowVal(r, C.status)) ? '<span class="vl-badge cur">Current</span>' : '');
    });
  }
  function sync() { syncRowControls(); }

  function findSummary() {
    // Scholars-tab headline role with no matching Positions row.
    var sTitle = summaryLoaded('title'), sInst = summaryInstText(true);
    state.summary = null;
    if (sTitle) {
      var matched = state.rows.some(function (r) {
        var want = norm(sTitle);
        return [r.fields[C.title], r.fields[C.lead]].some(function (v) { var t = norm(v); return t && (t === want || t.indexOf(want) >= 0 || want.indexOf(t) >= 0); });
      });
      if (!matched) state.summary = { title: sTitle, inst: sInst, dept: summaryLoaded('dept'), country: summaryLoaded('country'), ended: false, endYear: '' };
    }
  }

  // ---- Public API -------------------------------------------------------
  function attach(sid, rows, container) {
    injectStyle();
    state.sid = sid; state.rows = rows || []; state.cards = []; state.seq += 100;
    state.open = {}; state.ask = ''; state.gone = []; state.bin = null; state.msg = ''; state.busy = false;
    state.container = container || null;
    var old = d.getElementById('vl-roles-panel'); if (old) old.remove();
    var anchor = d.getElementById('me-title');
    var fieldset = anchor && anchor.closest('fieldset');
    if (!fieldset) return;
    findSummary();
    var panel = d.createElement('div'); panel.id = 'vl-roles-panel'; panel.className = 'vl-roles';
    fieldset.appendChild(panel); state.panel = panel;
    if (container && !state.rows.length) {
      container.innerHTML = '<div class="meta" style="color:var(--muted);">No Positions rows on the Master sheet for this scholar yet. Use \u201C+ Add a new role\u201D in the Current position section to add one.</div>';
    }
    decorateRows();
    render();
  }

  function fieldsFor(o) {
    var f = {};
    function put(name, v) { if (name && trim(v)) f[name] = trim(v); }
    put(C.title, o.title); put(C.inst, o.inst); put(C.dept, o.dept); put(C.country, o.country);
    put(C.start, o.start); put(C.source, o.source); put(C.notes, o.notes);
    f[C.status] = o.ended ? C.ended : C.cur;
    if (o.ended) put(C.end, o.end);
    if (C.instId && o.instId) f[C.instId] = o.instId;
    return f;
  }
  function summaryText(o) {
    var span = o.ended ? (trim(o.start) ? trim(o.start) : '?') + '\u2013' + (trim(o.end) || 'ended') : (trim(o.start) ? trim(o.start) + '\u2013present' : 'current');
    return roleLabel(o.title, o.inst) + ' (' + span + ')';
  }
  function change(sid, o) {
    return { worksheet: 'Positions', scholarId: sid, op: 'appendRow', field: o.ended ? 'New position (ended)' : 'New position',
             oldValue: '', newValue: summaryText(o), fields: fieldsFor(o) };
  }
  function solomonInstId(text) {
    var el = summaryEl('inst'); if (!C.instId || !el || el.tagName !== 'SELECT') return '';
    var want = norm(text), m = $$('option', el).filter(function (o) { return o.value && norm(o.textContent) === want; })[0];
    return m ? m.value : '';
  }

  function collect(sid) {
    if (!state.panel || state.sid !== sid || !d.body.contains(state.panel)) return [];
    var out = [];
    var hc = headlineCard();
    if (state.summary && !state.summary.cleared && (state.summary.ended || hc)) {
      var s = state.summary;
      out.push(change(sid, { title: s.title, inst: s.inst, dept: s.dept, country: s.country, start: '', ended: !!s.ended,
                             end: yearOk(s.endYear) ? s.endYear : '', source: '', notes: 'Earlier headline role (Scholars tab), recorded by Admin',
                             instId: solomonInstId(s.inst) }));
    }
    state.cards.forEach(function (c) {
      if (!trim(c.title)) return;
      out.push(change(sid, { title: c.title, inst: c.inst, dept: c.dept, country: c.country, start: yearOk(c.start) ? c.start : trim(c.start),
                             ended: !!c.ended, end: c.ended && trim(c.end) ? c.end : '', source: c.source, notes: c.notes,
                             instId: solomonInstId(c.inst) }));
    });
    return out;
  }

  w.AdminAddPosition = { attach: attach, collect: collect, config: C, country: COUNTRY, _state: state };
})(window, document);
