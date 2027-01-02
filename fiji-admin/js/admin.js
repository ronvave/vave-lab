/* Fiji Admin. Built from js/admin-master.js; saves only to the main records. */
(function () {
  'use strict';
  var PROVINCE_TO_CONFED = {};
  var _provinceDropdownsFilled = false;
  var state = { scholars: [], scholarById: {}, counts: {}, filterQuery: '', filterConfederacy: '', filterChips: {}, sortKey: 'total', sortDir: 'desc', editingSid: null };

  function $ (sel, root) { return (root || document).querySelector(sel); }

  function $$ (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc (s) {
    if (s === null || s === undefined) return '';
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }

  function toast (msg, kind, ms) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast is-visible' + (kind ? ' ' + kind : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.className = 'toast'; }, ms || 3500);
    log(msg, kind);
  }

  function log (msg, kind) {
    var box = $('#action-log');
    if (!box) return;
    var t = AdminTime.format(new Date());
    var cls = kind === 'error' ? 'log-error' : (kind === 'ok' ? 'log-ok' : '');
    var line = document.createElement('div');
    line.className = 'log-line';
    line.innerHTML = '<span class="log-time">' + esc(t) + '</span> ' +
                     (cls ? '<span class="' + cls + '">' + esc(msg) + '</span>' : esc(msg));
    box.insertBefore(line, box.firstChild);
    while (box.children.length > 200) box.removeChild(box.lastChild);
  }

  function classifyLinkage (sid) {
    if (!sid) return 'no-scholar-id';
    var c = state.counts[sid];
    if (!c) return 'no-authorship-rows';
    if (c.total === 0) return 'no-authorship-rows';
    if (c.total === 1) return 'sparse-authorship';
    return 'ok';
  }

  function renderScholars () {
    var rows = state.scholars.slice();

    // filter
    var q = state.filterQuery.trim().toLowerCase();
    if (q) {
      rows = rows.filter(function (s) {
        return [s['Scholar ID'], s['Scholar Name'], s['Family Name'], s['Given Names'],
                s['Current Institution'], s['Current Department / Unit'], s['Current Department']]
          .some(function (v) { return v && String(v).toLowerCase().indexOf(q) !== -1; });
      });
    }
    if (state.filterConfederacy) {
      rows = rows.filter(function (s) {
        return confedLabel(s) === state.filterConfederacy;
      });
    }
    var chips = state.filterChips;
    if (chips['has-photo'])        rows = rows.filter(function (s) { return !!(state.enrichmentDoc.scholars[s['Scholar ID']] || {}).photo; });
    if (chips['missing-photo'])    rows = rows.filter(function (s) { return !(state.enrichmentDoc.scholars[s['Scholar ID']] || {}).photo; });
    if (chips['has-insights'])     rows = rows.filter(function (s) { var i = state.insightsDoc.scholars[s['Scholar ID']] || {}; return !!(i.summaryHtml || (i.keywords && i.keywords.length)); });
    if (chips['missing-insights']) rows = rows.filter(function (s) { var i = state.insightsDoc.scholars[s['Scholar ID']] || {}; return !(i.summaryHtml || (i.keywords && i.keywords.length)); });
    if (chips['linkage-gap'])      rows = rows.filter(function (s) { var st = classifyLinkage(s['Scholar ID']); return st === 'no-authorship-rows' || st === 'sparse-authorship'; });

    // sort
    var key = state.sortKey, dir = state.sortDir;
    rows.sort(function (a, b) {
      var va = sortValue(a, key), vb = sortValue(b, key);
      if (va < vb) return dir === 'asc' ? -1 :  1;
      if (va > vb) return dir === 'asc' ?  1 : -1;
      return 0;
    });

    // update chip counts (over full unfiltered scholars, so counts don't disappear as you filter)
    updateChipCounts();

    // render body
    var tbody = $('#scholars-tbody');
    tbody.innerHTML = rows.map(scholarRowHtml).join('');
    $('#row-count').textContent = rows.length + ' of ' + state.scholars.length;

    // click handler
    $$('#scholars-tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () { openEditModal(tr.getAttribute('data-sid')); });
    });

    // sort-arrow indicators
    $$('table.scholars thead th.sortable').forEach(function (th) {
      th.classList.remove('sort-asc', 'sort-desc');
      if (th.getAttribute('data-sort') === state.sortKey) {
        th.classList.add(state.sortDir === 'asc' ? 'sort-asc' : 'sort-desc');
      }
    });
  }

  function sortValue (s, key) {
    var sid = s['Scholar ID'];
    var c = state.counts[sid] || { total: 0, firstAuthored: 0 };
    switch (key) {
      case 'scholarId':    return sid || '';
      case 'name':         return (s['Scholar Name'] || (s['Family Name'] + ', ' + s['Given Names']) || '').toLowerCase();
      case 'confederacy':  return confedLabel(s);
      case 'discipline':   return String(s['Discipline'] || s['Primary Discipline / Field'] || '');
      case 'total':        return c.total;
      case 'firstAuthored':return c.firstAuthored;
      default:             return '';
    }
  }

  // Rotuma is not a confederacy, but its scholars get their own label in this column.
  function confedLabel (s) {
    return s['Indigeneity'] === 'Part Rotuman' || String(s['Province Paternal'] || s['Paternal Province'] || '').trim() === 'Rotuma' ? 'Rotuma' : String(s['Confederacy'] || '').trim();
  }

  function scholarRowHtml (s) {
    var sid = s['Scholar ID'] || '';
    var enr = state.enrichmentDoc.scholars[sid] || {};
    var ins = state.insightsDoc.scholars[sid] || {};
    var c = state.counts[sid] || { total: 0, firstAuthored: 0 };
    var link = classifyLinkage(sid);
    var conf = confedLabel(s);
    var confSlug = ['Burebasaga', 'Kubuna', 'Tovata', 'Rotuma'].indexOf(conf) !== -1 ? conf : 'none';
    var confLabel = confSlug === 'none' ? '—' : conf;
    var name = s['Scholar Name'] || ((s['Family Name'] || '') + ', ' + (s['Given Names'] || ''));
    var discipline = s['Discipline'] || s['Primary Discipline / Field'] || '—';
    var totalClass = link === 'no-authorship-rows' ? 'pub-count gap' :
                     link === 'sparse-authorship'  ? 'pub-count sparse' : 'pub-count';

    var flagBadges = [];
    if (link === 'no-authorship-rows')  flagBadges.push('<span class="badge badge-gap" title="No authorship rows for this scholar">0 rows</span>');
    if (link === 'sparse-authorship')   flagBadges.push('<span class="badge badge-incomplete" title="Only 1 authorship row — likely incomplete">1 row</span>');
    if (String(s['Alive / Deceased'] || s['Alive/Deceased'] || '').toLowerCase().indexOf('deceased') !== -1) flagBadges.push('<span class="badge" style="background:#eee;color:var(--muted)">deceased</span>');

    var linkBits = [];
    if (s['ORCID / Researcher ID']) linkBits.push('<span class="check" title="ORCID / Researcher ID present">O</span>');
    if (s['Google Scholar URL']) linkBits.push('<span class="check" title="Google Scholar URL present">G</span>');
    if (s['Current Profile URL'] || enr.profileUrl) linkBits.push('<span class="check" title="Profile URL present">P</span>');

    return '<tr data-sid="' + esc(sid) + '">' +
      '<td class="sid">' + esc(sid) + '</td>' +
      '<td>' + esc(name) + '</td>' +
      '<td><span class="conf-chip conf-' + confSlug + '">' + esc(confLabel) + '</span></td>' +
      '<td>' + esc(discipline) + '</td>' +
      '<td class="' + totalClass + '">' + esc(c.total) + '</td>' +
      '<td class="' + totalClass + '">' + esc(c.firstAuthored) + '</td>' +
      '<td>' + (enr.photo ? '<span class="check" title="Photo saved">✓</span>' : '<span class="cross">—</span>') + '</td>' +
      '<td>' + ((ins.summaryHtml || (ins.keywords && ins.keywords.length)) ? '<span class="check">✓</span>' : '<span class="cross">—</span>') + '</td>' +
      '<td>' + (linkBits.length ? linkBits.join(' ') : '<span class="cross">—</span>') + '</td>' +
      '<td>' + flagBadges.join(' ') + '</td>' +
      '</tr>';
  }

  function updateChipCounts () {
    var counts = {
      'has-photo': 0, 'missing-photo': 0,
      'has-insights': 0, 'missing-insights': 0,
      'linkage-gap': 0
    };
    state.scholars.forEach(function (s) {
      var sid = s['Scholar ID']; if (!sid) return;
      var enr = state.enrichmentDoc.scholars[sid] || {};
      var ins = state.insightsDoc.scholars[sid] || {};
      if (enr.photo) counts['has-photo']++; else counts['missing-photo']++;
      if (ins.summaryHtml || (ins.keywords && ins.keywords.length)) counts['has-insights']++; else counts['missing-insights']++;
      var st = classifyLinkage(sid);
      if (st === 'no-authorship-rows' || st === 'sparse-authorship') counts['linkage-gap']++;
    });
    Object.keys(counts).forEach(function (chip) {
      var el = document.querySelector('[data-chip-count="' + chip + '"]');
      if (el) el.textContent = counts[chip];
    });
  }

  function openEditModal (sid) {
    var s = state.scholarById[sid];
    if (!s) { toast('Scholar not found: ' + sid, 'error'); return; }
    state.editingSid = sid;
    // Header
    $('#modal-name').textContent = s['Scholar Name'] || ((s['Family Name'] || '') + ', ' + (s['Given Names'] || ''));
    $('#modal-sid').textContent = sid;

    // Count summary
    var c = state.counts[sid] || { total: 0, firstAuthored: 0 };
    var linkage = classifyLinkage(sid);
    var summaryClass = 'count-summary';
    var flagLine = '';
    if (linkage === 'no-authorship-rows') {
      summaryClass += ' gap';
      flagLine = '<span class="flag-note"><strong>Authorship linkage incomplete.</strong> No authorship rows are linked to this scholar yet.</span>';
    } else if (linkage === 'sparse-authorship') {
      summaryClass += ' sparse';
      flagLine = '<span class="flag-note"><strong>Authorship linkage sparse.</strong> Only 1 authorship row is linked; likely incomplete.</span>';
    }
    $('#modal-count-summary').className = summaryClass;
    $('#modal-count-summary').innerHTML =
      '<div class="headline">' + esc(c.total) + ' publications · ' + esc(c.firstAuthored) + ' first-authored</div>' +
      flagLine;

    // Master editable (Phase 3). Each me-* input's data-loaded attribute
    // stores the exact value the modal was opened with; on save we compare
    // against that snapshot to build a changes[] batch, and the server does
    // an optimistic-lock check against the live cell.
    // Populate province dropdowns from PROVINCE_TO_CONFED (canonical list).
    populateProvinceDropdowns();
    var provPat = s['Province Paternal'] || s['Paternal Province'] || '';
    var provMat = s['Province Maternal'] || s['Maternal Province'] || '';
    setMe('me-title-salutation', s['Title / Salutation'] || '');
    setMe('me-family',         s['Family Name'] || '');
    setMe('me-given',          s['Given Names'] || '');
    setMe('me-gender',         s['Gender'] || '');
    setMe('me-year-of-birth',  s['Year of Birth'] || '');
    setMe('me-alive',          s['Alive / Deceased'] || '');
    // Retired checkbox (Master "Retired" column, TRUE/FALSE). The hidden
    // #me-retired input carries the value; the visible box mirrors it.
    // The Master cell is a tick box, which the write-back server reads as
    // "true"/"false"; load it in that form so an untouched box is no change.
    setMe('me-retired', /^(true|yes|y|1|x|retired)$/i.test(String(s['Retired'] == null ? '' : s['Retired']).trim()) ? 'true' : 'false');
    (function () {
      var hid = document.getElementById('me-retired'), box = document.getElementById('me-retired-box');
      if (!hid || !box) return;
      box.checked = hid.value === 'true';
      if (!box._wired) {
        box._wired = true;
        box.addEventListener('change', function () {
          var loaded = hid.getAttribute('data-loaded') || '';
          var wasOn = loaded === 'true';
          hid.value = box.checked === wasOn ? loaded : (box.checked ? 'TRUE' : 'FALSE');
        });
      }
    })();
    // Medical Doctor checkbox (Master "Medical Doctor" column, TRUE/FALSE),
    // wired the same way as Retired: an untouched box is no change.
    setMe('me-md', /^(true|yes|y|1|x)$/i.test(String(s['Medical Doctor'] == null ? '' : s['Medical Doctor']).trim()) ? 'true' : 'false');
    (function () {
      var hid = document.getElementById('me-md'), box = document.getElementById('me-md-box');
      if (!hid || !box) return;
      box.checked = hid.value === 'true';
      if (!box._wired) {
        box._wired = true;
        box.addEventListener('change', function () {
          var loaded = hid.getAttribute('data-loaded') || '';
          var wasOn = loaded === 'true';
          hid.value = box.checked === wasOn ? loaded : (box.checked ? 'TRUE' : 'FALSE');
        });
      }
    })();
    setMe('me-indigeneity', s['Indigeneity'] || '');
    setMe('me-year-of-death',  s['Year of Death'] || '');
    setMe('me-discipline',     s['Primary Discipline / Field'] || s['Discipline'] || s['Primary Discipline/Field'] || '');
    setMe('me-prov-paternal',  provPat);
    setMe('me-dist-paternal',  s['District Paternal'] || '');
    setMe('me-vil-paternal',   s['Village Paternal'] || s['Paternal Village'] || '');
    setMe('me-isl-paternal',   s['Island Paternal'] || '');
    setMe('me-prov-maternal',  provMat);
    wireIndigeneity();
    setMe('me-dist-maternal',  s['District Maternal'] || '');
    setMe('me-vil-maternal',   s['Village Maternal'] || s['Maternal Village'] || '');
    setMe('me-isl-maternal',   s['Island Maternal'] || '');
    setMe('me-title',          s['Current Title / Role'] || s['Current Title'] || '');
    setMe('me-institution',    s['Current Institution'] || '');
    setMe('me-inst-country',   s['Institution Country'] || s['Current Country'] || '');
    setMe('me-department',     s['Current Department / Unit'] || s['Current Department'] || '');
    setMe('me-pg-status',      s['Current PG Status'] || '');
    setMe('me-orcid',          s['ORCID / Researcher ID'] || s['ORCID'] || '');
    setMe('me-gs-url',         s['Google Scholar URL'] || '');
    setMe('me-profile-url',    s['Current Profile URL'] || '');
    setMe('me-name-variants',  s['Name Variants / Aliases'] || '');
    setMe('me-vanua-notes',    s['Vanua / Provenance Notes'] || '');
    setMe('me-record-notes',   s['Record Notes'] || '');
    // Derived confederacies (read-only, driven by province dropdowns).
    $('#me-confed-paternal-derived').value = PROVINCE_TO_CONFED[provPat.trim()] || (s['Paternal Confederacy'] || s['Confederacy'] || '');
    $('#me-confed-maternal-derived').value = PROVINCE_TO_CONFED[provMat.trim()] || '';

    // Load Positions and Graduate Degrees rows asynchronously from the endpoint.
    // We do not block the modal; each fieldset shows "Loading…" until fetched.
    state.positionRows = null;
    state.gradDegreeRows = null;
    // never show the previous scholar's rows while the new ones load
    var oldPanel = document.getElementById('vl-roles-panel'); if (oldPanel) oldPanel.remove();
    $('#positions-container').innerHTML = '<div class="meta" id="positions-status" style="color:var(--muted);">Loading positions…</div>';
    $('#graddegrees-container').innerHTML = '<div class="meta" id="graddegrees-status" style="color:var(--muted);">Loading graduate degrees…</div>';
    loadPositionsForModal(sid);
    loadGradDegreesForModal(sid);

    loadWebProfile(sid);

    $('#edit-modal').classList.add('is-visible');
  }

  function closeEditModal () {
    $('#edit-modal').classList.remove('is-visible');
    state.editingSid = null;
    state.photoDataUrl = null; state.photoDirty = false; state.web = null;
    state.positionRows = null;
    state.gradDegreeRows = null;
    state.pendingChanges = null;
  }

  // Indigeneity: the hidden #me-indigeneity carries the value and the three choices mirror it.
  function wireIndigeneity () {
    var hid = $('#me-indigeneity'), prov = $('#me-prov-paternal');
    $$('[name="me-indig"]').forEach(function (r) {
      r.checked = r.value === hid.value;
      if (!r._wired) { r._wired = true; r.addEventListener('change', function () { hid.value = r.value; warnIndigeneity(); }); }
    });
    if (!prov._indig) { prov._indig = true; prov.addEventListener('change', warnIndigeneity); }
    warnIndigeneity();
  }
  // The father's line decides it, so the choice and the father's province must agree. Only checked when one of them was edited.
  function indigeneityProblem () {
    var hid = $('#me-indigeneity'), prov = $('#me-prov-paternal'), v = hid.value, p = prov.value;
    if (!v || (v === hid.getAttribute('data-shown') && p === prov.getAttribute('data-shown'))) return '';
    if (p === 'Unclassified') p = '';
    if (/^Part /.test(v) && p) return 'A ' + v.replace('Part', 'part') + ' scholar has no father’s province. Set Paternal Province to (unset), or choose another answer.';
    if (v === 'Rotuman' && p !== 'Rotuma') return 'For a Rotuman scholar, choose Rotuma as the Paternal Province.';
    if (v !== 'Rotuman' && p === 'Rotuma') return 'The Paternal Province is Rotuma, so choose Rotuman, or change the province.';
    return '';
  }
  function warnIndigeneity () { var w = $('#me-indig-warn'), t = indigeneityProblem(); w.textContent = t; w.hidden = !t; }

  function setMe (id, val) {
    var el = document.getElementById(id);
    if (!el) return;
    var s = val == null ? '' : String(val);
    // a saved value missing from the list is shown, not silently blanked
    if (el.tagName === 'SELECT' && s && !$$('option', el).some(function (o) { return o.value === s; })) {
      var o = document.createElement('option'); o.value = s; o.textContent = s; el.appendChild(o);
    }
    el.value = s;
    el.setAttribute('data-shown', el.value);
    el.setAttribute('data-loaded', s);
  }

  function setPhotoPreview (src) {
    var box = $('#pf-photo-preview');
    if (!src) { box.innerHTML = ''; return; }
    box.innerHTML = '<img src="' + esc(src) + '" onerror="this.onerror=null;this.remove();" />';
  }

  function normalizeInsightsPayload_ (raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('Insights JSON must be an object, e.g. { "keywords": [...], "summary": "..." }');
    }
    // Outer-name-wrapper unwrap: Claude and some V1-shaped pastes wrap the
    // record in `{ "Last, First": { keywords, summary, sources, ... } }`.
    // If the payload has exactly one top-level key and that key does NOT
    // look like a canonical insights field, and its value is an object that
    // does contain at least one insights field, unwrap once. When the outer
    // key looks like a person name (contains a comma or a space), preserve
    // it as canonicalName so the sidecar keeps the exact string the user
    // pasted.
    var CANONICAL_FIELDS = ['keywords', 'research_keywords', 'researchKeywords',
                            'summary', 'summaryHtml',
                            'plainEnglishSummary', 'plain_english_summary',
                            'summaryFormat', 'summary_format', 'summary-format',
                            'sources'];
    var topKeys = Object.keys(raw);
    if (topKeys.length === 1) {
      var outerKey = topKeys[0];
      var isFieldName = CANONICAL_FIELDS.indexOf(outerKey) >= 0;
      var inner = raw[outerKey];
      var innerIsInsights = inner && typeof inner === 'object' && !Array.isArray(inner) &&
        CANONICAL_FIELDS.some(function (f) { return Object.prototype.hasOwnProperty.call(inner, f); });
      if (!isFieldName && innerIsInsights) {
        log('Insights paste: unwrapped outer key ' + JSON.stringify(outerKey) + ' (name-wrapper shape from Claude / V1)', 'info');
        // Preserve the wrapper string as canonicalName when the inner
        // record didn't already declare one AND the wrapper actually
        // looks like a name (comma or space — filters out junk keys).
        if (!inner.canonicalName && /[,\s]/.test(outerKey)) {
          inner = Object.assign({ canonicalName: outerKey }, inner);
        }
        raw = inner;
      }
    }
    var out = {};
    // keywords: accept `keywords`, `research_keywords` (snake_case), or
    // `researchKeywords` (camelCase). Only arrays of non-empty strings are
    // kept. First non-empty array wins so ambiguous pastes stay predictable.
    var kwSource = Array.isArray(raw.keywords)          ? raw.keywords
                 : Array.isArray(raw.research_keywords) ? raw.research_keywords
                 : Array.isArray(raw.researchKeywords)  ? raw.researchKeywords
                 : null;
    if (kwSource) {
      var kw = kwSource
        .map(function (k) { return (typeof k === 'string' ? k.trim() : ''); })
        .filter(function (k) { return !!k; });
      if (kw.length) out.keywords = kw;
    }
    // summaryHtml: canonical name wins if present, else fall back through the
    // common aliases users / ChatGPT actually emit. Empty strings ignored.
    var summary = raw.summaryHtml || raw.summary || raw.plainEnglishSummary || raw.plain_english_summary || '';
    if (typeof summary === 'string' && summary.trim()) {
      out.summaryHtml = summary.trim();
    }
    // summaryFormat: default to 'html' when summaryHtml has any '<' tag,
    // else 'plain'. Explicit `summaryFormat` / `summary_format` wins.
    var explicitFmt = raw.summaryFormat || raw.summary_format || raw['summary-format'];
    if (explicitFmt && /^(html|plain|markdown|md)$/i.test(explicitFmt)) {
      out.summaryFormat = String(explicitFmt).toLowerCase().replace(/^md$/, 'markdown');
    } else if (out.summaryHtml) {
      out.summaryFormat = /<[a-z][\s\S]*>/i.test(out.summaryHtml) ? 'html' : 'plain';
    }
    // sources: array of {title, url, publicationId?}. Bare URL strings are
    // also accepted and lifted into {title:url, url:url} records.
    if (Array.isArray(raw.sources)) {
      var src = raw.sources.map(function (s) {
        if (typeof s === 'string') return { title: s, url: s };
        if (!s || typeof s !== 'object') return null;
        return {
          title: (s.title || s.name || s.label || s.url || '').toString().trim(),
          url: (s.url || s.href || '').toString().trim(),
          publicationId: s.publicationId || undefined
        };
      }).filter(function (s) { return s && (s.url || s.title); });
      if (src.length) out.sources = src;
    }
    // Anything else (e.g. `scholar`, `publicationCount`, `signature`,
    // `regeneratedAt`, `generatedBy`, `generatedAt`) is passed through only
    // if it's on the known-metadata allow-list; everything else is dropped
    // with a log line so users can see the field wasn't persisted.
    var META_ALLOWED = ['canonicalName', 'generatedBy', 'generatedAt', 'regeneratedAt',
                        'publicationCount', 'signature'];
    var dropped = [];
    Object.keys(raw).forEach(function (k) {
      if (META_ALLOWED.indexOf(k) >= 0) { out[k] = raw[k]; return; }
      var KNOWN = { keywords:1, research_keywords:1, researchKeywords:1,
                    summaryHtml:1, summary:1,
                    plainEnglishSummary:1, plain_english_summary:1,
                    summaryFormat:1, summary_format:1, 'summary-format':1,
                    sources:1,
                    // Common paste envelope fields — silently accepted so users
                    // don’t see spurious “dropped” warnings when they paste the
                    // full AI-generation record. They aren’t persisted (not on
                    // META_ALLOWED) but they don’t trigger the warning either.
                    scholar_id:1, scholarId:1, name:1 };
      if (!KNOWN[k]) dropped.push(k);
    });
    if (dropped.length) log('Insights paste: dropped unknown field(s) ' + dropped.join(', '), 'warn');
    return out;
  }

  function updateInsightsPreview () {
    var raw = $('#pf-insights-json').value.trim();
    var box = $('#pf-insights-preview');
    if (!raw) { box.innerHTML = '<em style="color: var(--muted);">Empty. This scholar has no research insights.</em>'; return; }
    var parsed;
    try { parsed = JSON.parse(raw); }
    catch (e) {
      box.innerHTML = '<span style="color: var(--danger);">Invalid JSON: ' + esc(e.message) + '</span>';
      return;
    }
    // Preview uses the same normaliser as save, so what Ron sees is
    // exactly what will be persisted — including automatic acceptance of
    // ChatGPT's default `summary` field.
    var normalised;
    try { normalised = normalizeInsightsPayload_(parsed); }
    catch (e) {
      box.innerHTML = '<span style="color: var(--danger);">' + esc(e.message) + '</span>';
      return;
    }
    var html = '';
    if (Array.isArray(normalised.keywords) && normalised.keywords.length) {
      html += '<div>' + normalised.keywords.map(function (k) { return '<span class="kw">' + esc(k) + '</span>'; }).join('') + '</div>';
    }
    if (normalised.summaryHtml) {
      // Preview only — inserted as innerHTML because the field is meant to
      // hold sanitised markup Ron writes. Same trust model as the old
      // admin's insights preview. For plain-text summaries the raw string
      // is safe because our normaliser has already trimmed it.
      var safeSummary = normalised.summaryFormat === 'plain'
        ? esc(normalised.summaryHtml).replace(/\n/g, '<br>')
        : safeHtml(normalised.summaryHtml);
      html += '<div class="summary">' + safeSummary + '</div>';
    }
    // Rebind so the sources block below reads from the normalised copy.
    parsed = normalised;
    if (Array.isArray(parsed.sources) && parsed.sources.length) {
      html += '<ul class="sources">' + parsed.sources.map(function (src) {
        return '<li><a href="' + esc(/^https?:/i.test(src.url) ? src.url : '#') + '" target="_blank" rel="noopener">' + esc(src.title || src.url || '(untitled)') + '</a></li>';
      }).join('') + '</ul>';
    }
    box.innerHTML = html || '<em style="color: var(--muted);">Parsed, but no keywords / summaryHtml / sources fields.</em>';
  }

  function handlePhotoFile (file) {
    if (!file || !file.type.match(/^image\//)) { toast('Not an image file.', 'error'); return; }
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        // center-crop square, resize to 400×400, encode JPEG 0.9
        var size = 400;
        var sw = img.naturalWidth, sh = img.naturalHeight;
        var side = Math.min(sw, sh);
        var sx = (sw - side) / 2, sy = (sh - side) / 2;
        var canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        var ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        var dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        state.photoDataUrl = dataUrl;
        state.photoDirty = true;
        setPhotoPreview(dataUrl);
        // Auto-fill path
        var sid = state.editingSid || '';
        if (sid) {
          $('#pf-photo').value = 'img/scholars/' + sid + '.jpg';
        }
        var kb = Math.round((dataUrl.length * 0.75) / 1024);
        $('#pf-photo-hint').textContent = 'Resized to 400×400 JPEG (~' + kb + ' KB). Saved when you click Save.';
      };
      img.onerror = function () { toast('Could not decode that image.', 'error'); };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function renderKpi () {
    var scholars = state.scholars;
    var total = scholars.length;
    var withPhotos = 0, withInsights = 0, deceased = 0, gaps = 0, incomplete = 0;
    scholars.forEach(function (s) {
      var sid = s['Scholar ID'];
      var enr = state.enrichmentDoc.scholars[sid] || {};
      var ins = state.insightsDoc.scholars[sid] || {};
      if (enr.photo) withPhotos++;
      if (ins.summaryHtml || (ins.keywords && ins.keywords.length)) withInsights++;
      var alive = String(s['Alive / Deceased'] || s['Alive/Deceased'] || '').toLowerCase();
      if (alive.indexOf('deceased') !== -1) deceased++;
      var linkageStatus = classifyLinkage(sid);
      if (linkageStatus === 'no-authorship-rows') gaps++;
      else if (linkageStatus === 'sparse-authorship') incomplete++;
    });
    var kpis = [
      { label: 'Scholars', value: total },
      { label: 'With photo',   value: withPhotos },
      { label: 'With research insights', value: withInsights },
      { label: 'No authorship rows',   value: gaps },
      { label: 'Only 1 authorship row',    value: incomplete },
    ];
    $('#kpi-row').innerHTML = kpis.map(function (k) {
      return '<div class="kpi"><div class="value">' + esc(k.value) +
             '</div><div class="label">' + esc(k.label) + '</div></div>';
    }).join('');
  }

  function populateProvinceDropdowns () {
    if (_provinceDropdownsFilled) return;
    var provinces = Object.keys(PROVINCE_TO_CONFED).sort();
    ['me-prov-paternal', 'me-prov-maternal'].forEach(function (id) {
      var sel = document.getElementById(id);
      if (!sel) return;
      provinces.forEach(function (p) {
        var opt = document.createElement('option');
        opt.value = p; opt.textContent = p;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', function () {
        var conf = PROVINCE_TO_CONFED[sel.value] || '';
        var derived = id === 'me-prov-paternal' ? 'me-confed-paternal-derived' : 'me-confed-maternal-derived';
        var el = document.getElementById(derived);
        if (el) el.value = conf;
      });
    });
    _provinceDropdownsFilled = true;
  }

  async function loadPositionsForModal (sid) {
    var container = $('#positions-container');
    var status = $('#positions-status');
    if (!window.adminWriteback || !adminWriteback.isConfigured()) {
      status.textContent = 'Please log in again.';
      return;
    }
    try {
      var res = await adminWriteback.readRows('Positions', sid);
      if (state.editingSid !== sid) return; // another scholar was opened meanwhile
      if (res.status !== 'ok') { status.textContent = 'Failed to load Positions: ' + esc(res.status + ': ' + (res.reason || res.error || '')); return; }
      state.positionRows = res.rows || [];
      renderPositionsRows(sid, state.positionRows, container);
      if (window.AdminAddPosition) window.AdminAddPosition.attach(sid, state.positionRows, container);
    } catch (e) {
      status.textContent = 'Failed to load Positions: ' + esc(e.message || e);
    }
  }

  function renderPositionsRows (sid, rows, container) {
    if (!rows.length) {
      container.innerHTML = '<div class="meta" style="color:var(--muted);">No Positions rows for this scholar. Use \u201C+ Add a new role\u201D in the Current position section to add one.</div>';
      return;
    }
    var fields = [
      { name: 'Role Status',                                  label: 'Role status' },
      { name: 'Academic / Professional Title (verbatim)',     label: 'Academic / professional title (verbatim)' },
      { name: 'Standardized Academic Rank',                   label: 'Standardized academic rank' },
      { name: 'Institution',                                  label: 'Institution' },
      { name: 'Department / Unit',                            label: 'Department / unit' },
      { name: 'Country',                                      label: 'Country' },
      { name: 'Leadership Title (verbatim)',                  label: 'Leadership title (verbatim)' },
      { name: 'Standardized Leadership Category',             label: 'Standardized leadership category' },
      { name: 'Leadership Level',                             label: 'Leadership level' },
      { name: 'Start Year',                                   label: 'Start year',        type: 'number' },
      { name: 'End Year',                                     label: 'End year',          type: 'number' },
      { name: 'Source URL',                                   label: 'Source URL',        type: 'url' },
      { name: 'Evidence / Notes',                             label: 'Evidence / notes' },
      { name: 'Last Verified',                                label: 'Last verified' }
    ];
    var html = '';
    rows.forEach(function (r, idx) {
      html += '<div class="row-block" style="border:1px solid var(--cream); border-radius:8px; padding:12px; margin-bottom:12px;">';
      html += '<div class="mono" style="color:var(--muted); font-size:0.8rem; margin-bottom:8px;">' + esc(r.rowNumber) + ' · ' + esc(r.fields['Role Status'] || 'no status') + '</div>';
      html += '<div class="form-grid">';
      fields.forEach(function (f) {
        var val = r.fields[f.name] == null ? '' : String(r.fields[f.name]);
        var type = f.type === 'number' && (val === '' || /^\d+$/.test(val)) ? 'number' : 'text';
        var attrs = 'class="me-row-input" data-ws="Positions" data-field="' + esc(f.name) + '" data-row="' + esc(r.rowNumber) + '" data-loaded="' + esc(val) + '"';
        html += '<div class="form-group"><label>' + esc(f.label) + '</label><input type="' + type + '" ' + attrs + ' value="' + esc(val) + '" /></div>';
      });
      html += '</div></div>';
    });
    container.innerHTML = html;
    $$('.me-row-input', container).forEach(function (el) { el.setAttribute('data-shown', el.value); });
  }

  async function loadGradDegreesForModal (sid) {
    var container = $('#graddegrees-container');
    var status = $('#graddegrees-status');
    if (!window.adminWriteback || !adminWriteback.isConfigured()) {
      status.textContent = 'Please log in again.';
      return;
    }
    try {
      var res = await adminWriteback.readRows('Graduate Degrees', sid);
      if (state.editingSid !== sid) return; // another scholar was opened meanwhile
      if (res.status !== 'ok') { status.textContent = 'Failed to load Graduate Degrees: ' + esc(res.status + ': ' + (res.reason || res.error || '')); return; }
      state.gradDegreeRows = res.rows || [];
      renderGradDegreesRows(sid, state.gradDegreeRows, container);
    } catch (e) {
      status.textContent = 'Failed to load Graduate Degrees: ' + esc(e.message || e);
    }
  }

  function renderGradDegreesRows (sid, rows, container) {
    if (!rows.length) {
      container.innerHTML = '<div class="meta" style="color:var(--muted);">No Graduate Degrees rows for this scholar.</div>';
      return;
    }
    var fields = [
      { name: 'Degree Stage',                label: 'Degree stage' },
      { name: 'Degree / Qualification',      label: 'Degree / qualification' },
      { name: 'Field / Discipline',          label: 'Field / discipline' },
      { name: 'C_Uni name',                  label: 'University (current name)' },
      { name: 'O_Uni name',                  label: 'University (original name)' },
      { name: 'Country',                     label: 'Country' },
      { name: 'International from Fiji?',    label: 'International from Fiji?' },
      { name: 'City',                        label: 'City' },
      { name: 'Region',                      label: 'Region' },
      { name: 'Year / Status',               label: 'Year / status' },
      { name: 'Completion Status',           label: 'Completion status' },
      { name: 'Thesis / Research Title',     label: 'Thesis / research title' },
      { name: 'Thesis / Repository URL',     label: 'Thesis / repository URL', type: 'url' },
      { name: 'Evidence URL 1',              label: 'Evidence URL 1',  type: 'url' },
      { name: 'Evidence URL 2',              label: 'Evidence URL 2',  type: 'url' },
      { name: 'Verification',                label: 'Verification' },
      { name: 'Notes',                       label: 'Notes' },
      { name: 'Start Year',                  label: 'Start year',      type: 'number' },
      { name: 'Finish / Completion Year',    label: 'Finish / completion year', type: 'number' },
      { name: 'Duration (years)',            label: 'Duration (years)' },
      { name: 'Study Date Evidence / Notes', label: 'Study date evidence / notes' }
    ];
    var html = '';
    rows.forEach(function (r) {
      var stage = r.fields['Degree Stage'] || '';
      html += '<div class="row-block" style="border:1px solid var(--cream); border-radius:8px; padding:12px; margin-bottom:12px;">';
      html += '<div class="mono" style="color:var(--muted); font-size:0.8rem; margin-bottom:8px;">' + esc(r.rowNumber) + ' · ' + esc(stage) + '</div>';
      html += '<div class="form-grid">';
      fields.forEach(function (f) {
        var val = r.fields[f.name] == null ? '' : String(r.fields[f.name]);
        var type = f.type === 'number' && (val === '' || /^\d+$/.test(val)) ? 'number' : 'text';
        if (f.name === 'International from Fiji?' || f.name === 'Duration (years)') {
          html += '<div class="form-group"><label>' + esc(f.label) + ' <span class="hint">(calculated)</span></label><input type="text" disabled value="' + esc(val) + '" /></div>';
          return;
        }
        var attrs = 'class="me-row-input" data-ws="Graduate Degrees" data-field="' + esc(f.name) + '" data-row="' + esc(r.rowNumber) + '" data-loaded="' + esc(val) + '"';
        html += '<div class="form-group"><label>' + esc(f.label) + '</label><input type="' + type + '" ' + attrs + ' value="' + esc(val) + '" /></div>';
      });
      if (window.AdminCoursework) html += window.AdminCoursework.html(r, stage);
      html += '</div></div>';
    });
    container.innerHTML = html;
    $$('.me-row-input', container).forEach(function (el) { el.setAttribute('data-shown', el.value); });
    if (window.AdminCoursework) window.AdminCoursework.wire(container);
  }

  function collectMasterChanges (sid) {
    var out = [];
    // Scholars-tab me-* inputs.
    $$('#edit-modal [id^="me-"][data-ws][data-field]').forEach(function (el) {
      if (el.value === el.getAttribute('data-shown')) return; // not edited
      var loaded = el.getAttribute('data-loaded') || '';
      var current = (el.value == null ? '' : String(el.value));
      // Trim edges for comparison to match server's normalizeForCompare_.
      var loadedT = loaded.replace(/^\s+|\s+$/g, '');
      var currentT = current.replace(/^\s+|\s+$/g, '');
      if (loadedT === currentT) return;
      out.push({
        worksheet: el.getAttribute('data-ws'),
        scholarId: sid,
        field:     el.getAttribute('data-field'),
        oldValue:  loaded,
        newValue:  current
      });
    });
    // Positions / Graduate Degrees row-inputs.
    $$('#edit-modal .me-row-input[data-ws][data-field][data-row]').forEach(function (el) {
      if (el.value === el.getAttribute('data-shown')) return; // not edited
      var loaded = el.getAttribute('data-loaded') || '';
      var current = (el.value == null ? '' : String(el.value));
      var loadedT = loaded.replace(/^\s+|\s+$/g, '');
      var currentT = current.replace(/^\s+|\s+$/g, '');
      if (loadedT === currentT) return;
      out.push({
        worksheet: el.getAttribute('data-ws'),
        scholarId: sid,
        rowNumber: el.getAttribute('data-row'),
        field:     el.getAttribute('data-field'),
        oldValue:  loaded,
        newValue:  current
      });
    });
    // New roles from the shared "Add a new role" panel (js/admin-add-position.js).
    if (window.AdminAddPosition) out = out.concat(window.AdminAddPosition.collect(sid));
    return out.concat(collectWeb(sid));
  }

  function closePreviewModal () {
    $('#preview-modal').classList.remove('is-visible');
    state.previewClassification = null;
    state.pendingChanges = null;
  }

  function changeAt_ (idx) {
    return (state.pendingChanges && state.pendingChanges[idx]) || {};
  }

  function renderPreviewClassification (sid, res) {
    var results = (res && res.results) || [];
    state.previewClassification = res;
    var will = [], already = [], needs = [], rejected = [];
    results.forEach(function (r, i) {
      var c = changeAt_(i);
      var row = {
        idx: i, change: c, result: r,
        loaded:   (r.loadedValue   != null ? r.loadedValue   : c.oldValue || ''),
        current:  (r.currentValue  != null ? r.currentValue  : '—'),
        intended: (r.intendedValue != null ? r.intendedValue : c.newValue || '')
      };
      if      (r.status === 'ok')                will.push(row);
      else if (r.status === 'already_satisfied') already.push(row);
      else if (r.status === 'needs_confirmation')needs.push(row);
      else                                       rejected.push(row);
    });
    // Reset per-preview decisions.
    state.overrideDecisions = {}; // key: idx → 'keep' | 'change'

    var html = '';
    html += renderPreviewSection_('Will save',
      'Actual changes that will be saved to the main records when you click Confirm and save.',
      will, 'ok');
    html += renderPreviewSection_('Already saved — will be skipped',
      'The saved value already matches. Nothing to save and no change log line.',
      already, 'skip');
    html += renderPreviewSection_('Needs confirmation',
      'Either the saved value changed since you opened this scholar, or the field is a status field that always requires explicit confirmation. Pick Keep or Change for each row.',
      needs, 'confirm');
    if (rejected.length) {
      html += renderPreviewSection_('Cannot be saved',
        'Go back and fix or undo these first. Nothing is saved until every field passes.',
        rejected, 'reject');
    }
    if (!will.length && !already.length && !needs.length && !rejected.length) {
      html = '<p class="meta">No changes detected. Cancel to keep editing.</p>';
    }

    $('#preview-sid').textContent = sid + ' · ' +
      will.length + ' will save, ' +
      already.length + ' already saved, ' +
      needs.length + ' need confirmation' +
      (rejected.length ? (', ' + rejected.length + ' cannot be saved') : '');
    $('#preview-body').innerHTML = html;
    // Wire per-row keep/change buttons.
    $$('#preview-body [data-override-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = parseInt(btn.getAttribute('data-override-idx'), 10);
        var decision = btn.getAttribute('data-override-decision');
        state.overrideDecisions[idx] = decision;
        // Repaint just this row's buttons to reflect the choice.
        $$('#preview-body [data-override-idx="' + idx + '"]').forEach(function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-override-decision') === decision);
        });
        refreshConfirmButtonState_();
      });
    });
    refreshConfirmButtonState_();
    $('#preview-modal').classList.add('is-visible');
  }

  function renderPreviewSection_ (title, help, rows, kind) {
    if (!rows.length) return '';
    var barColor = ({
      ok:      'var(--ok, #158a3a)',
      skip:    'var(--muted, #666)',
      confirm: 'var(--warn, #b06a00)',
      reject:  'var(--danger, #b02020)'
    })[kind] || 'var(--muted)';
    var html = '<section class="preview-section" style="border-left:3px solid ' + barColor + ';padding-left:0.75rem;margin:1rem 0;">';
    html += '<h3 style="margin:0 0 0.25rem 0;font-size:0.95rem;">' + esc(title) + ' <span class="mono" style="color:var(--muted);font-weight:400;">(' + rows.length + ')</span></h3>';
    html += '<p class="meta" style="margin:0 0 0.4rem 0;color:var(--muted);">' + esc(help) + '</p>';
    html += '<div class="table-wrap"><table class="table"><thead><tr><th>Section</th><th>Record</th><th>Field</th><th>When opened</th><th>Saved now</th><th>Your edit</th>';
    if (kind === 'confirm') html += '<th>Decision</th>';
    if (kind === 'reject')  html += '<th>Reason</th>';
    html += '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var c = r.change;
      html += '<tr>' +
        '<td>' + esc(c.worksheet || '') + '</td>' +
        '<td>' + esc(c.rowNumber || c.scholarId || '—') + '</td>' +
        '<td>' + esc(c.field || '') + '</td>' +
        '<td class="mono" style="color:var(--muted);">' + esc(showVal(c.field, r.loaded) || '(blank)') + '</td>' +
        '<td class="mono">'                              + esc(showVal(c.field, r.current) || '(blank)') + '</td>' +
        '<td class="mono">'                              + esc(showVal(c.field, r.intended) || '(blank)') + '</td>';
      if (kind === 'confirm') {
        html += '<td>' + renderConfirmButtons_(r) + '</td>';
      }
      if (kind === 'reject') {
        html += '<td class="mono" style="color:var(--danger);">' + esc(r.result.reason || 'rejected') + '</td>';
      }
      html += '</tr>';
    });
    html += '</tbody></table></div></section>';
    return html;
  }

  function renderConfirmButtons_ (r) {
    // Field-specific labels for Alive / Deceased per Ron's plain-language spec.
    var isAlive = (r.change.worksheet === 'Scholars' && r.change.field === 'Alive / Deceased');
    var keepLabel   = isAlive ? ('Keep \u201C' + (r.current || 'blank') + '\u201D')   : 'Keep saved value';
    var changeLabel = isAlive ? ('Change to \u201C' + (r.intended || 'blank') + '\u201D') : 'Use my edit';
    return '<div class="preview-decision" style="display:flex;gap:0.4rem;">' +
      '<button type="button" class="btn-secondary btn-small" data-override-idx="' + r.idx + '" data-override-decision="keep">' + esc(keepLabel) + '</button>' +
      '<button type="button" class="btn-secondary btn-small" data-override-idx="' + r.idx + '" data-override-decision="change">' + esc(changeLabel) + '</button>' +
      '</div>';
  }

  function refreshConfirmButtonState_ () {
    var btn = $('#preview-confirm');
    if (!btn) return;
    var res = state.previewClassification;
    if (!res) { btn.disabled = true; return; }
    var results = res.results || [];
    var bad = results.filter(function (r) { return ['ok', 'already_satisfied', 'needs_confirmation'].indexOf(r.status) === -1; }).length;
    if (bad || !results.length) { btn.disabled = true; btn.textContent = bad ? 'Go back and fix ' + bad + ' field' + (bad === 1 ? '' : 's') : 'Nothing to save'; return; }
    var pendingConfirm = 0;
    var willWriteCount = 0;
    var changedCount = 0;
    results.forEach(function (r, i) {
      if (r.status === 'ok') willWriteCount++;
      else if (r.status === 'needs_confirmation') {
        var d = state.overrideDecisions && state.overrideDecisions[i];
        if (!d) pendingConfirm++;
        else if (d === 'change') changedCount++;
      }
    });
    // Nothing to write and nothing to skip → no reason to "confirm".
    // Keep the button enabled so "Confirm" is still meaningful even when
    // everything is already_satisfied (user gets a clean acknowledgement).
    btn.disabled = (pendingConfirm > 0);
    if (pendingConfirm > 0) {
      btn.textContent = 'Pick Keep or Change for ' + pendingConfirm + ' field' + (pendingConfirm === 1 ? '' : 's');
    } else if (willWriteCount + changedCount === 0) {
      btn.textContent = 'Acknowledge and close';
    } else {
      btn.textContent = 'Confirm and save (' + (willWriteCount + changedCount) + ')';
    }
  }

  async function executeMasterWriteback (changes, opts) {
    if (!window.adminWriteback || !adminWriteback.isConfigured()) {
      throw new Error('Please log in again.');
    }
    return adminWriteback.write(changes, opts || {});
  }

  async function refreshMasterForScholar (sid) {
    try {
      var res = await adminWriteback.readScholar(sid);
      if (res.status !== 'ok') return;
      var live = res.fields || {};
      var s = state.scholarById[sid];
      if (s) {
        Object.keys(live).forEach(function (k) { s[k] = live[k]; });
      }
    } catch (e) {
      log('Refresh failed for ' + sid + ': ' + (e.message || e), 'error');
    }
  }

  async function loadChangeLogTab () {
    var wrap = $('#changelog-table-wrap');
    var status = $('#changelog-status');
    if (!window.adminWriteback || !adminWriteback.isConfigured()) {
      wrap.innerHTML = '<div class="meta" style="color:var(--muted);">Please log in again.</div>';
      status.textContent = 'endpoint not configured';
      return;
    }
    status.textContent = 'loading…';
    try {
      var res = await adminWriteback.readChangeLog(100);
      if (res.status !== 'ok') {
        wrap.innerHTML = '<div class="meta" style="color:var(--danger);">Change Log load failed: ' + esc(res.status + ' · ' + (res.error || res.reason || '')) + '</div>';
        status.textContent = 'failed';
        return;
      }
      var rows = res.rows || [];
      if (!rows.length) {
        wrap.innerHTML = '<div class="meta" style="color:var(--muted);">No changes saved here yet.</div>';
        status.textContent = '0 entries';
        return;
      }
      // Same table as the Cook Islands Admin (js/cook-change-log.js), with the full old and new values.
      var ACTION = { INSERT: 'Added', UPDATE: 'Edited', DELETE: 'Removed' };
      var QUEUES = ['Scholar update submissions', 'Location submissions', 'News submissions', 'Edit access requests', 'Blocked senders'];
      await window.CookChangeLog.show({ wrap: wrap, status: status, scholars: state.scholarById, client: {},
        beforeLabel: 'Old value', afterLabel: 'New value', wideValues: true,
        help: 'Old value and New value show each change in full.',
        rows: rows.map(function (r) {
          var action = ACTION[r.version] || r.version;
          return { date: r.date, actor: r.actor, worksheet: r.worksheet, field: r.field, scholarId: r.scholarId,
            scholarName: String(r.scholarName || '').replace(/^([^,]+), ([^,]+)$/, '$2 $1') || (r.scholarId ? '' : r.source), publicationTitle: r.publicationTitle, full: true, blank: 'Blank',
            category: QUEUES.indexOf(r.worksheet) >= 0 ? 'Review decision' : action,
            oldValue: showVal(r.field, r.oldValue), newValue: showVal(r.field, r.newValue),
            details: [['Log number', r.rowNumber], ['Action', action], ['Section', r.worksheet], ['Record ID', r.source], ['Scholar ID', r.scholarId]] };
        }) });
    } catch (e) {
      wrap.innerHTML = '<div class="meta" style="color:var(--danger);">Change Log load failed: ' + esc(e.message || e) + '</div>';
      status.textContent = 'error';
    }
  }

  function normalizeAdminOrcidInput (raw) {
    if (raw == null) return { ok: true, value: '' };
    var s = String(raw).trim();
    if (!s) return { ok: true, value: '' };
    // Match a full URL; else treat the whole input as an identifier.
    var m = s.match(/orcid\.org\/([0-9Xx-]{19})$/i);
    var id = (m ? m[1] : s).toUpperCase();
    if (!/^[0-9]{4}-[0-9]{4}-[0-9]{4}-[0-9]{3}[0-9X]$/.test(id)) {
      return {
        ok: false, value: raw,
        error: 'ORCID must be 16 digits in the form 0000-0000-0000-0000 (last character may be X), '
             + 'or the full URL https://orcid.org/<ID>.'
      };
    }
    return { ok: true, value: 'https://orcid.org/' + id };
  }

  async function saveEditModal () {
    if (!state.editingSid) return;
    var sid = state.editingSid;
    // ORCID: validate + rewrite the input to canonical URL BEFORE we snapshot
    // changes. This way the user sees the normalized value, the diff engine
    // only fires when the ORCID actually changed (URL-form vs URL-form or
    // bare-vs-URL both collapse to the same canonical string), and the value
    // sent to the Master is always the canonical URL.
    var orcidInput = document.getElementById('me-orcid');
    if (orcidInput && orcidInput.value !== orcidInput.getAttribute('data-shown')) { // only check it when edited
      var norm = normalizeAdminOrcidInput(orcidInput.value);
      if (!norm.ok) {
        toast(norm.error, 'error', 9000);
        log('ORCID validation failed for ' + sid + ': ' + norm.error, 'error');
        try { orcidInput.focus(); } catch (e) {}
        return;
      }
      // Only rewrite when the display value differs — avoids spurious
      // input events / dirty-state churn when the field is already canonical.
      if (orcidInput.value !== norm.value) orcidInput.value = norm.value;
    }
    var indig = indigeneityProblem();
    if (indig) { warnIndigeneity(); toast(indig, 'error', 9000); $('.me-indig').scrollIntoView({ block: 'center' }); return; }
    var masterChanges;
    try { masterChanges = collectMasterChanges(sid); }
    catch (e) { toast(e.message, 'error', 9000); return; }
    if (masterChanges.length === 0) {
      toast('Nothing to save: no fields were changed.');
      return;
    }
    if (!window.adminWriteback || !adminWriteback.isConfigured()) {
      toast('Please log in again.', 'error', 8000);
      return;
    }
    // Step 1: dry-run classify. Server compares loaded / currentMaster /
    // intended for every field and returns per-field status so we can render
    // a proper 4-section preview.
    var saveBtn = $('#modal-save');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Checking…';
    try {
      state.pendingChanges = masterChanges;
      var res = await executeMasterWriteback(masterChanges, { dryRun: true });
      if (res.status === 'unauthorized' || res.status === 'disabled') {
        toast('Saving is not available: ' + res.status + '.', 'error', 8000);
        log('Dry-run classify failed: ' + res.status, 'error');
        return;
      }
      if (!Array.isArray(res.results)) throw new Error(res.reason || res.error || res.status);
      renderPreviewClassification(sid, res);
    } catch (e) {
      console.error(e);
      toast('Check failed: ' + (e.message || e), 'error', 9000);
      log('Check failed: ' + (e.message || e), 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save';
    }
  }

  async function executeSaveAfterPreview () {
    var sid = state.editingSid;
    if (!sid) { closePreviewModal(); return; }
    var classification = state.previewClassification;
    if (!classification) { closePreviewModal(); return; }

    // Build the final change list: OK rows verbatim, plus confirmed
    // overrides with the authorization envelope. Already-satisfied and
    // Keep decisions are dropped so we do not write them.
    var toSubmit = [];
    var submittedIndex = []; // parallel array of original idxs, for re-mapping
    (classification.results || []).forEach(function (r, i) {
      var c = state.pendingChanges[i];
      if (!c) return;
      if (r.status === 'ok') {
        toSubmit.push(c);
        submittedIndex.push(i);
      } else if (r.status === 'needs_confirmation') {
        var decision = state.overrideDecisions && state.overrideDecisions[i];
        if (decision !== 'change') return; // Keep or undecided → drop
        toSubmit.push(Object.assign({}, c, {
          overrideAuthorized: true,
          expectedCurrent:    (r.currentValue != null ? r.currentValue : '')
        }));
        submittedIndex.push(i);
      }
      // already_satisfied and rejected: skip.
    });

    var confirmBtn = $('#preview-confirm');
    var previewCancelBtn = $('#preview-cancel');
    confirmBtn.disabled = true;
    var wasLabel = confirmBtn.textContent;

    // If there is nothing to commit (everything was already_satisfied or all
    // Keep) just refresh baselines from the dry-run and close.
    if (!toSubmit.length) {
      // Adopt currentMaster into data-loaded for every stale-load field so
      // future edits start from an accurate baseline (Test E behavior).
      adoptCurrentMasterBaselines_(classification);
      log('Preview closed with no writes: ' + ((classification.results || []).filter(function (r) { return r.status === 'already_satisfied'; }).length) + ' already-satisfied, ' +
          ((classification.results || []).filter(function (r) { return r.status === 'needs_confirmation'; }).length) + ' kept.', 'ok');
      await refreshMasterForScholar(sid);
      closePreviewModal();
      toast('Nothing was saved.');
      return;
    }

    confirmBtn.textContent = 'Saving…';
    if (previewCancelBtn) previewCancelBtn.disabled = true;
    try {
      var res = await executeMasterWriteback(toSubmit, { dryRun: false });
      if (!Array.isArray(res.results)) throw new Error(res.reason || res.error || res.status);
      var results = res.results;
      var okCount = 0, confirmCount = 0, satisfiedCount = 0, rejectCount = 0;
      var messages = [];
      results.forEach(function (r, j) {
        var origIdx = submittedIndex[j];
        var c = state.pendingChanges[origIdx] || r.change || {};
        if (r.status === 'ok') {
          okCount++;
          messages.push('SAVED ' + (c.worksheet || '?') + '.' + (c.field || '?') +
                        ' (' + (c.rowNumber || '—') + '): "' +
                        showVal(c.field, r.currentValue || '') + '" → "' + showVal(c.field, r.intendedValue || '') + '"');
        } else if (r.status === 'already_satisfied') {
          satisfiedCount++;
          messages.push('ALREADY_SATISFIED ' + (c.worksheet || '?') + '.' + (c.field || '?') + ' — no write.');
        } else if (r.status === 'needs_confirmation') {
          confirmCount++;
          messages.push('SECOND_RACE ' + (c.worksheet || '?') + '.' + (c.field || '?') +
                        ': The saved value changed again to "' + (r.currentValue || '') + '" — refusing to overwrite; requires fresh confirmation.');
        } else {
          rejectCount++;
          messages.push('REJECT ' + (c.worksheet || '?') + '.' + (c.field || '?') + ': ' + (r.reason || r.status));
        }
      });
      log('Save — ' + res.status + ': ' +
          okCount + ' saved, ' + satisfiedCount + ' already satisfied, ' +
          confirmCount + ' changed meanwhile, ' + rejectCount + ' rejected.',
          res.status === 'ok' ? 'ok' :
          (res.status === 'partial' ? 'warn' :
           (confirmCount > 0 ? 'warn' : 'error')));
      messages.forEach(function (m) { log(m, m.indexOf('SAVED ') === 0 ? 'ok' : 'warn'); });

      // Second-race: some override we tried was invalidated by a fresh
      // Master change. Keep the modal open, re-classify from the new
      // Master state, and re-render the preview so the user can decide
      // again.
      if (confirmCount > 0) {
        toast('The saved value changed again for ' + confirmCount + ' field' + (confirmCount === 1 ? '' : 's') + '. Nothing was saved; please decide again with the current values.', 'warn', 9000);
        // Update our pendingChanges baseline for the changed meanwhile fields:
        // for each of them, the loaded value is now the freshly-returned
        // currentValue (so a follow-up preview compares against reality).
        results.forEach(function (r, j) {
          if (r.status !== 'needs_confirmation') return;
          var origIdx = submittedIndex[j];
          var c = state.pendingChanges[origIdx];
          if (c) c.oldValue = r.currentValue || '';
        });
        // Re-run the full dry-run on the ORIGINAL pending set so already-
        // satisfied and previously-ok fields also refresh.
        var reRes = await executeMasterWriteback(state.pendingChanges, { dryRun: true });
        renderPreviewClassification(sid, reRes);
        return;
      }

      if (!res.saved) {
        toast('Nothing was saved. Fix the fields marked in the preview.', 'error', 9000);
        renderPreviewClassification(sid, await executeMasterWriteback(state.pendingChanges, { dryRun: true }));
        return;
      }

      // Success (all ok / already_satisfied / at most some validation
      // rejects). Update data-loaded baselines and continue.
      results.forEach(function (r, j) {
        var origIdx = submittedIndex[j];
        var c = state.pendingChanges[origIdx] || {};
        var final = null;
        if (r.status === 'ok') {
          final = (r.intendedValue != null ? r.intendedValue : c.newValue);
          // Overlay newly-written Master value into the in-memory scholar
          // row so the admin's own next reload doesn't need to wait for the
          // 2-hour cron. The `refresh-master-file.yml` dispatch below
          // regenerates the on-disk encrypted snapshot for the public
          // dashboard.
          if (c.worksheet === 'Scholars' && sid && state.scholarById[sid]) {
            state.scholarById[sid][c.field] = final;
          }
        } else if (r.status === 'already_satisfied') {
          final = (r.currentValue != null ? r.currentValue : c.newValue);
        }
        if (final == null) return;
        var selector;
        if (c.rowNumber) selector = '#edit-modal .me-row-input[data-ws="' + c.worksheet + '"][data-field="' + c.field + '"][data-row="' + c.rowNumber + '"]';
        else             selector = '#edit-modal [id^="me-"][data-ws="' + c.worksheet + '"][data-field="' + c.field + '"]';
        var el = document.querySelector(selector);
        if (el) {
          el.setAttribute('data-loaded', String(final));
          el.value = String(final);
          el.setAttribute('data-shown', el.value);
        }
      });
      // Also adopt currentMaster baselines for the already_satisfied /
      // Keep rows we dropped, so a re-open shows fresh values.
      adoptCurrentMasterBaselines_(classification);

      await refreshMasterForScholar(sid);
      noteWebSaved(results.map(function (r, j) { return r.status === 'ok' ? state.pendingChanges[submittedIndex[j]] : null; }));
      closePreviewModal();
      closeEditModal();
      renderKpi(); renderScholars();
      state.logStale = true;
      toast('Saved ' + okCount + ' change' + (okCount === 1 ? '' : 's') + ' to the main records.', 'ok', window.FijiPublish && FijiPublish.on() ? 12000 : 6000);
      if (window.FijiPublish) FijiPublish.saved();
    } catch (e) {
      console.error(e);
      toast('Save failed: ' + (e.message || e), 'error', 9000);
      log('Save failed: ' + (e.message || e), 'error');
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = wasLabel || 'Confirm and save';
      if (previewCancelBtn) previewCancelBtn.disabled = false;
    }
  }

  function adoptCurrentMasterBaselines_ (classification) {
    if (!classification || !classification.results) return;
    classification.results.forEach(function (r, i) {
      if (r.status !== 'already_satisfied' && r.status !== 'needs_confirmation') return;
      var c = state.pendingChanges && state.pendingChanges[i];
      if (!c) return;
      var selector;
      if (c.rowNumber) selector = '#edit-modal .me-row-input[data-ws="' + c.worksheet + '"][data-field="' + c.field + '"][data-row="' + c.rowNumber + '"]';
      else             selector = '#edit-modal [id^="me-"][data-ws="' + c.worksheet + '"][data-field="' + c.field + '"]';
      var el = document.querySelector(selector);
      if (el && r.currentValue != null) {
        el.setAttribute('data-loaded', String(r.currentValue));
      }
    });
  }

  async function login () {
    var btn = $('#login-go'), err = $('#login-error'), pw = $('#pw').value;
    if (!pw || btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Opening…'; err.classList.remove('is-visible');
    adminWriteback.setPassword(pw);
    try {
      var res = await adminWriteback.loadAll();
      if (res.status !== 'ok') throw new Error(res.status === 'unauthorized' ? 'Wrong password. Try again.' : 'Could not open the records: ' + (res.reason || res.status) + '.');
      $('#pw').value = '';
      state.scholars = res.scholars; state.counts = res.counts || {};
      state.scholars.forEach(function (s) { state.scholarById[s['Scholar ID']] = s; });
      PROVINCE_TO_CONFED = res.provinces;
      state.webReady = res.webReady; state.enrichmentDoc = { scholars: {} }; state.insightsDoc = { scholars: {} };
      Object.keys(res.web).forEach(function (k) { setWebFlags(k, res.web[k].photo, res.web[k].insights); });
      renderKpi(); $('#import-card').hidden = res.webReady;
      $('#login').style.display = 'none'; $('#dashboard').classList.add('is-visible');
      $('#db-status').textContent = 'main records open';
      wireControls(); renderScholars(); FT.badges(); FT.postgrads();
      // Email alerts link to a queue, for example fiji-admin/#pasifika.
      var ask = location.hash.slice(1), open = $$('.tab-btn').find(function (b) { return b.getAttribute('data-tab') === ask; });
      if (open) { open.click(); open.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    } catch (e) {
      adminWriteback.clear();
      err.textContent = /fetch/i.test(e.message) ? 'Could not reach the database. Check your connection and try again.' : e.message;
      err.classList.add('is-visible');
    } finally { btn.disabled = false; btn.textContent = 'Open Fiji Admin'; }
  }

  // ---- photo, sector, web links and research insights ----
  var SITE = 'https://ronvave.github.io/vave-lab/';
  var WEB = [['Sector', '#pf-sector'], ['Institution URL', '#pf-institution-url'], ['Department URL', '#pf-department-url'], ['Photo', '#pf-photo']];
  function setWebFlags (sid, photo, insights) {
    state.enrichmentDoc.scholars[sid] = { photo: photo };
    state.insightsDoc.scholars[sid] = insights ? { summaryHtml: 'saved' } : {};
  }
  // Only links, emphasis and bold are shown, as on the scholar card; everything else becomes plain text.
  function safeHtml (html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    return (function walk (n) {
      return Array.prototype.map.call(n.childNodes, function (c) {
        if (c.nodeType === 3) return esc(c.nodeValue);
        if (c.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(c.tagName)) return '';
        var t = c.tagName.toLowerCase(), inner = walk(c);
        if (t === 'a' && /^https?:/i.test(c.getAttribute('href') || '')) return '<a href="' + esc(c.getAttribute('href')) + '" target="_blank" rel="noopener">' + inner + '</a>';
        if (t === 'em' || t === 'strong') return '<' + t + '>' + inner + '</' + t + '>';
        return t === 'p' || t === 'br' || t === 'div' ? inner + '<br>' : inner;
      }).join('');
    })(doc.body);
  }
  function showVal (field, v) {
    v = v == null ? '' : String(v);
    if (field === 'Photo file' && v.indexOf('data:') === 0) return 'photo, ' + Math.round(v.length * 0.75 / 1024) + ' KB';
    if (field === 'Research insights' && v.charAt(0) === '{') {
      try {
        var o = JSON.parse(v), k = (o.keywords || []).length, s = (o.sources || []).length, w = String(o.summaryHtml || '').replace(/<[^>]*>/g, ' ').trim();
        return k + ' keyword' + (k === 1 ? '' : 's') + ', ' + s + ' source' + (s === 1 ? '' : 's') + (w ? ', summary: ' + (w.length > 160 ? w.slice(0, 160) + '…' : w) : '');
      } catch (_) { return v.slice(0, 200); }
    }
    return v;
  }
  function webEnabled (on) {
    $$('#pf-photo, #pf-photo-file, #pf-photo-clear, #pf-sector, #pf-institution-url, #pf-department-url, #pf-insights-json').forEach(function (el) { el.disabled = !on; });
    $('#pf-photo-drop').style.opacity = on ? '' : '.5';
  }
  function showPhoto () {
    var data = state.photoDirty ? state.photoDataUrl : (state.web && state.web.fields['Photo file']), path = $('#pf-photo').value.trim();
    setPhotoPreview(data || (path ? (/^https?:/i.test(path) ? path : SITE + path) : null));
  }
  async function loadWebProfile (sid) {
    state.photoDataUrl = null; state.photoDirty = false; state.web = null;
    var note = $('#web-note'); note.hidden = true;
    WEB.forEach(function (w) { $(w[1]).value = ''; });
    $('#pf-insights-json').value = ''; $('#pf-insights-preview').innerHTML = '<em>Loading…</em>'; $('#pf-photo-hint').textContent = ''; $('#pf-photo-file').value = ''; setPhotoPreview(null); webEnabled(false);
    var res;
    try { res = await adminWriteback.readWebProfile(sid); } catch (e) { res = { status: e.message }; }
    if (state.editingSid !== sid) return;
    if (res.status !== 'ok') { note.textContent = 'The photo, web links and insights could not be loaded, so they are locked. Close this window and open the scholar again.'; note.hidden = false; $('#pf-insights-preview').innerHTML = ''; return; }
    var f = res.fields, ins = f['Research insights'];
    setMe('pf-sector', f['Sector']);
    ['Institution URL', 'Department URL', 'Photo'].forEach(function (k) { $(WEB.filter(function (w) { return w[0] === k; })[0][1]).value = f[k]; });
    if (ins) { try { $('#pf-insights-json').value = JSON.stringify(JSON.parse(ins), null, 2); } catch (_) { $('#pf-insights-json').value = ins; } }
    state.web = { sid: sid, fields: f, insShown: $('#pf-insights-json').value };
    showPhoto();
    if (state.webReady) { updateInsightsPreview(); webEnabled(true); return; }
    $('#pf-insights-preview').innerHTML = '<em>Not brought in yet.</em>';
    note.textContent = 'Photo, sector, web links and research insights unlock after the one-time step in the yellow box on the main page.'; note.hidden = false;
  }
  function collectWeb (sid) {
    var w = state.web, out = [];
    if (!w || w.sid !== sid || !state.webReady) return out;
    function add (field, now) { now = now.trim(); if (now !== w.fields[field].trim()) out.push({ worksheet: 'Web profile', scholarId: sid, field: field, oldValue: w.fields[field], newValue: now }); }
    WEB.forEach(function (p) { add(p[0], $(p[1]).value); });
    var pathChanged = $('#pf-photo').value.trim() !== w.fields['Photo'].trim();
    if (state.photoDirty) add('Photo file', state.photoDataUrl || ''); else if (pathChanged) add('Photo file', '');
    var raw = $('#pf-insights-json').value;
    if (raw !== w.insShown) {
      if (!raw.trim()) add('Research insights', '');
      else {
        var parsed;
        try { parsed = JSON.parse(raw); } catch (e) { throw new Error('Insights JSON is not valid: ' + e.message); }
        var n = normalizeInsightsPayload_(parsed);
        if (!n.keywords && !n.summaryHtml && !(n.sources && n.sources.length)) throw new Error('Insights JSON has no keywords, summary or sources.');
        add('Research insights', JSON.stringify(n));
      }
    }
    return out;
  }
  function noteWebSaved (changes) {
    changes.forEach(function (c) {
      if (!c || c.worksheet !== 'Web profile') return;
      if (c.field === 'Photo') state.enrichmentDoc.scholars[c.scholarId] = { photo: c.newValue };
      if (c.field === 'Research insights') state.insightsDoc.scholars[c.scholarId] = c.newValue ? { summaryHtml: 'saved' } : {};
    });
  }
  async function openLocked (file, pass) {
    var r = await fetch(SITE + 'data/' + file + '?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('Could not download ' + file + ' (' + r.status + '). Try again.');
    var b = new Uint8Array(await r.arrayBuffer());
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b.slice(4, 20), iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    var plain;
    try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(20, 32) }, key, b.slice(32)); }
    catch (_) { throw new Error('That passcode did not open the files. Use the passcode for the Fiji dashboard, not the Fiji Admin password.'); }
    return JSON.parse(new TextDecoder().decode(plain)).scholars || {};
  }
  async function importWeb () {
    var btn = $('#import-go'), msg = $('#import-msg'), pass = $('#import-pass').value.trim();
    if (!pass || btn.disabled) return;
    btn.disabled = true; msg.textContent = 'Opening the files…';
    try {
      var enr = await openLocked('scholar-enrichment.json.enc', pass), ins = await openLocked('scholar-insights-master.json.enc', pass);
      $('#import-pass').value = '';
      var ids = Object.keys(Object.assign({}, enr, ins)).sort(), unknown = [], res;
      var rows = ids.map(function (id) {
        var e = Object.assign({}, enr[id]), n = Object.assign({}, ins[id]), keep = {};
        ['keywords', 'summaryHtml', 'summaryFormat', 'sources'].forEach(function (k) { if (n[k]) keep[k] = n[k]; delete n[k]; });
        var row = { id: id, photo: e.photo, sector: e.sector, institutionUrl: e.institutionUrl, departmentUrl: e.departmentUrl, insights: keep.keywords || keep.summaryHtml || keep.sources ? JSON.stringify(keep) : '' };
        ['photo', 'sector', 'institutionUrl', 'departmentUrl'].forEach(function (k) { delete e[k]; });
        row.other = { enrichment: e, insights: n };
        return row;
      });
      for (var i = 0; i < rows.length || i === 0; i += 50) {
        msg.textContent = 'Saving ' + Math.min(i + 50, rows.length) + ' of ' + rows.length + '…';
        res = await adminWriteback.importWebProfile(rows.slice(i, i + 50), i + 50 >= rows.length);
        if (res.status !== 'ok') throw new Error('The import stopped (' + (res.reason || res.status) + '). Click the button to continue; nothing is duplicated.');
        unknown = unknown.concat(res.unknown);
      }
      var all = await adminWriteback.loadAll();
      if (all.status !== 'ok') throw new Error('Everything was brought in. Reload this page to see it.');
      Object.keys(all.web).forEach(function (k) { setWebFlags(k, all.web[k].photo, all.web[k].insights); });
      state.webReady = all.webReady; $('#import-card').hidden = all.webReady;
      renderKpi(); renderScholars();
      toast('Brought in ' + res.photos + ' photos and ' + res.insights + ' research insights.' + (unknown.length ? ' Not matched to a scholar: ' + unknown.join(', ') + '.' : ''), 'ok', 12000);
    } catch (e) { msg.textContent = /fetch/i.test(e.message) ? 'Could not download the files. Check your connection and try again.' : e.message; }
    finally { btn.disabled = false; }
  }

  function wireControls () {
    $$('.tab-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.tab-btn').forEach(function (x) { x.classList.toggle('active', x === b); });
        $$('.tab-panel').forEach(function (x) { x.classList.toggle('active', x.id === 'tab-' + b.getAttribute('data-tab')); });
      });
    });
    $('#search-scholars').addEventListener('input', function (e) {
      state.filterQuery = e.target.value; renderScholars();
    });
    $('#filter-confederacy').addEventListener('change', function (e) {
      state.filterConfederacy = e.target.value; renderScholars();
    });
    $$('[data-chip]').forEach(function (ch) {
      ch.addEventListener('click', function () {
        var name = ch.getAttribute('data-chip');
        state.filterChips[name] = !state.filterChips[name];
        ch.classList.toggle('active', !!state.filterChips[name]);
        renderScholars();
      });
    });

    // scholar sort
    $$('table.scholars thead th.sortable').forEach(function (th) {
      if (th.hasAttribute('data-gap-sort')) return; // gap table handled below
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-sort');
        if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else { state.sortKey = key; state.sortDir = (key === 'total' || key === 'firstAuthored') ? 'desc' : 'asc'; }
        renderScholars();
      });
    });

    // modal
    $('#modal-close').addEventListener('click', closeEditModal);
    $('#modal-cancel').addEventListener('click', closeEditModal);
    $('#modal-save').addEventListener('click', saveEditModal);

    // Backdrop-click-to-close, but only when the interaction BOTH started AND
    // ended on the backdrop. Ron reported that selecting text or drag-releasing
    // outside a field closes the editor and wipes typed input; that happens
    // because a text drag inside a <input> fires `click` on the backdrop when
    // the mouse lifts outside the modal panel. Guarding on the mousedown origin
    // makes accidental drags safe while a genuine backdrop click still closes.
    // See Ron's report 2026-08-23.
    var editDownOnBackdrop = false;
    $('#edit-modal').addEventListener('mousedown', function (e) {
      editDownOnBackdrop = !!(e.target && e.target.id === 'edit-modal');
    });
    $('#edit-modal').addEventListener('click', function (e) {
      if (editDownOnBackdrop && e.target && e.target.id === 'edit-modal') closeEditModal();
      editDownOnBackdrop = false;
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('#preview-modal').classList.contains('is-visible')) closePreviewModal();
      else if ($('#edit-modal').classList.contains('is-visible')) closeEditModal();
    });

    // Preview modal (Phase 4).
    $('#preview-close').addEventListener('click', closePreviewModal);
    $('#preview-cancel').addEventListener('click', closePreviewModal);
    $('#preview-confirm').addEventListener('click', executeSaveAfterPreview);
    var previewDownOnBackdrop = false;
    $('#preview-modal').addEventListener('mousedown', function (e) {
      previewDownOnBackdrop = !!(e.target && e.target.id === 'preview-modal');
    });
    $('#preview-modal').addEventListener('click', function (e) {
      if (previewDownOnBackdrop && e.target && e.target.id === 'preview-modal') closePreviewModal();
      previewDownOnBackdrop = false;
    });

    // Master change log tab.
    var changelogRefresh = $('#changelog-refresh');
    if (changelogRefresh) {
      changelogRefresh.addEventListener('click', loadChangeLogTab);
      // Auto-load when tab activates.
      var changelogBtn = document.querySelector('.tab-btn[data-tab="changelog"]');
      if (changelogBtn) changelogBtn.addEventListener('click', function () {
        if ($('#changelog-table-wrap').innerHTML === '' || state.logStale) { state.logStale = false; loadChangeLogTab(); }
      });
    }

    // photo widget
    var drop = $('#pf-photo-drop');
    var fileInput = $('#pf-photo-file');
    drop.addEventListener('click', function () { fileInput.click(); });
    drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('dragover'); });
    drop.addEventListener('dragleave', function () { drop.classList.remove('dragover'); });
    drop.addEventListener('drop', function (e) {
      e.preventDefault(); drop.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handlePhotoFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) handlePhotoFile(e.target.files[0]);
    });
    $('#pf-photo-clear').addEventListener('click', function () {
      $('#pf-photo').value = '';
      state.photoDataUrl = null; state.photoDirty = true;
      setPhotoPreview(null);
      $('#pf-photo-hint').textContent = 'The photo is removed when you click Save.';
    });

    $('#import-go').addEventListener('click', importWeb);
    $('#import-pass').addEventListener('keydown', function (e) { if (e.key === 'Enter') importWeb(); });
    // insights preview
    $('#pf-photo').addEventListener('change', showPhoto);
    $('#pf-insights-json').addEventListener('input', updateInsightsPreview);
  }

  window.VaveLabAdminRoster = function () {
    return (state.scholars || []).filter(function (s) { return s['Scholar ID']; }).map(function (s) {
      var given = String(s['Given Names'] || '').trim(), family = String(s['Family Name'] || '').trim();
      var name = given && family ? given + ' ' + family : String(s['Scholar Name'] || '').split(',').reverse().join(' ').replace(/\s+/g, ' ').trim();
      return { id: String(s['Scholar ID']).toUpperCase(), name: name,
        full: String(s['Scholar Name'] || '').trim(), aliases: [s['Scholar Name'], s['Preferred Family Name'], s['Name Variants / Aliases']].filter(Boolean).join(' '),
        inst: String(s['Current Institution'] || '').trim() };
    });
  };
  // After something is added: reload the list. Used by the Add records tab.
  function takeAll (res) {
    state.scholars = res.scholars; state.counts = res.counts || {}; state.scholarById = {};
    state.scholars.forEach(function (s) { state.scholarById[s['Scholar ID']] = s; });
    Object.keys(res.web).forEach(function (k) { setWebFlags(k, res.web[k].photo, res.web[k].insights); });
  }
  // Takes deleted or moved scholars off this page at once (js/admin-scholar-links.js).
  window.VaveLabAdminDrop = function (ids) {
    if (!state.scholars.some(function (s) { return ids.indexOf(s['Scholar ID']) >= 0; })) return;
    state.scholars = state.scholars.filter(function (s) { return ids.indexOf(s['Scholar ID']) < 0; });
    ids.forEach(function (id) { delete state.scholarById[id]; });
    if (ids.indexOf(state.editingSid) >= 0) closeEditModal();
    renderKpi(); renderScholars();
  };
  window.VaveLabAdminOpen = function (sid) { openEditModal(sid); };
  window.VaveLabAdminReload = async function () {
    var res = await adminWriteback.loadAll(); if (res.status !== 'ok') throw new Error(res.reason || res.status);
    takeAll(res); state.logStale = true; renderKpi(); renderScholars();
  };
  // After a review decision or form: reload the scholar it touched and the change log.
  FT.changed = function (req) {
    state.logStale = true;
    if (req.action !== 'approveScholarProfileSubmission') return;
    if (req.photo) state.enrichmentDoc.scholars[req.scholarId] = { photo: 'saved' };
    refreshMasterForScholar(req.scholarId).then(function () { renderKpi(); renderScholars(); });
  };
  document.addEventListener('DOMContentLoaded', function () {
    $('#login-go').addEventListener('click', login);
    $('#pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); login(); } });
    $('#logout').addEventListener('click', function () { adminWriteback.clear(); location.reload(); });
  });
})();
