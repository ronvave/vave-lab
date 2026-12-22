/*
 * Standalone verified Update info page (Fiji pilot).
 *
 * Opened two ways:
 *   1. fiji-scholar-update.html#edit=<64 hex>   private link created in Admin
 *   2. fiji-scholar-update.html?sid=ITK-Sxxxx&orcid=1  ORCID sign-in; ORCID
 *      returns to this page with #access_token=...&state=ITK-Sxxxx
 *
 * Everything on file (including family and home-place details) comes from the
 * Master through the Apps Script, and only after the server has accepted the
 * link or the ORCID match. Nothing private is read from the public dashboard.
 * Only fields the person changes are sent, and they go to the normal Admin
 * review queue. A private link is used up by the first submission.
 */
(function () {
  'use strict';
  var CFG = {
    fiji: {
      idRe: /^ITK-S\d+$/i,
      dashboard: 'itaukei-research-database-master.html',
      dashboardName: 'Fiji Scholar Dashboard',
      endpointFile: 'data/public-submit-endpoint.json',
      provinces: { Ba: 'Kubuna', Lomaiviti: 'Kubuna', Naitasiri: 'Kubuna', Ra: 'Kubuna', Tailevu: 'Kubuna',
        Kadavu: 'Burebasaga', 'Nadroga/Navosa': 'Burebasaga', Namosi: 'Burebasaga', Rewa: 'Burebasaga', Serua: 'Burebasaga',
        Bua: 'Tovata', Cakaudrove: 'Tovata', Lau: 'Tovata', Macuata: 'Tovata' }
    }
  };
  var root = document.getElementById('su-root');
  var cfg = CFG[(root && root.dataset.country) || 'fiji'];
  var auth = {}, baseline = {}, session = null;

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function status(html, kind) { root.innerHTML = '<h1 class="su-title">Update info for this scholar</h1><div class="' + (kind === 'error' ? 'su-err' : 'su-ok') + '">' + html + '</div><p class="su-sub"><a href="' + cfg.dashboard + '">Go to the ' + esc(cfg.dashboardName) + '</a></p>'; }

  var endpointPromise = null;
  function endpointInfo() {
    if (!endpointPromise) endpointPromise = fetch(cfg.endpointFile, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!/^https:\/\/jifqtyorvvoyotqvlphh\.supabase\.co\/functions\/v1\/fiji-forms$/.test(String(j.endpoint || ''))) throw new Error('Submission service is not configured.');
      return j;
    });
    return endpointPromise;
  }
  function post(body) {
    return endpointInfo().then(function (info) {
      return fetch(info.endpoint, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow' });
    }).then(function (r) { return r.json(); });
  }

  var REASONS = {
    'link-not-valid': 'This private link has expired, has already been used, or was cancelled. Please ask for a new one with Request edit access on the scholar\u2019s card.',
    'orcid-does-not-match': 'The ORCID iD you signed in with does not match the ORCID iD on this scholar\u2019s profile. Family members, and scholars whose ORCID is not on the profile, can use Request edit access instead.',
    'no-orcid-on-profile': 'This profile has no ORCID iD on file, so ORCID sign-in cannot be used. Please use Request edit access on the scholar\u2019s card instead.',
    'orcid-sign-in-failed': 'ORCID sign-in did not complete. Please try again.',
    'verified-link-not-valid': 'This link has already been used or has expired, so the update could not be sent. Please request a new link.'
  };

  // ------------------------------------------------------------------ start
  function start() {
    var hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    var qs = new URLSearchParams(location.search);
    // Remove secrets from the address bar and history straight away.
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);

    var edit = String(hash.get('edit') || '').toLowerCase();
    if (/^[a-f0-9]{64}$/.test(edit)) { auth = { editToken: edit }; return open({ action: 'readVerifiedProfile', editToken: edit }); }

    var orcidToken = hash.get('access_token'), state = String(hash.get('state') || '').toUpperCase();
    if (orcidToken && cfg.idRe.test(state)) return open({ action: 'readVerifiedProfile', orcidAccessToken: orcidToken, scholarId: state });
    if (hash.get('error')) return status(REASONS['orcid-sign-in-failed'], 'error');

    var sid = String(qs.get('sid') || '').toUpperCase();
    if (qs.get('orcid') === '1' && cfg.idRe.test(sid)) {
      return endpointInfo().then(function (info) {
        if (!info.orcidClientId) return status('ORCID sign-in is not switched on yet. Please use Request edit access on the scholar\u2019s card.', 'error');
        var redirect = location.origin + location.pathname;
        location.href = 'https://orcid.org/oauth/authorize?' + new URLSearchParams({
          client_id: info.orcidClientId, response_type: 'token', scope: 'openid', redirect_uri: redirect, state: sid }).toString();
      }).catch(function (e) { status(esc(e.message), 'error'); });
    }
    status('This page only opens from a private edit link or ORCID sign-in. To update a profile, open the scholar\u2019s card on the dashboard and choose Update info.', 'error');
  }

  function open(body) {
    post(body).then(function (j) {
      if (!j || j.status !== 'ok') return status(esc(REASONS[j && j.reason] || 'This link could not be checked. Please try again later.'), 'error');
      session = j;
      if (j.mode === 'orcid') {
        auth = { orcidSession: j.orcidSession };
        setTimeout(function () { status('This page closed after ' + (j.sessionMinutes || 30) + ' minutes. Please sign in with ORCID again if you still need to make changes.', 'error'); }, (j.sessionMinutes || 30) * 60000);
      }
      render(j);
    }).catch(function () { status('The update service could not be reached. Please try again in a minute.', 'error'); });
  }

  // ------------------------------------------------------------------ form
  function input(name, value, type, extra) { return '<input type="' + (type || 'text') + '" name="' + name + '" id="su-' + name + '" value="' + esc(value) + '"' + (extra || '') + '>'; }
  function field(label, html, cls, help) { return '<div class="' + (cls || '') + '"><label>' + label + '</label>' + html + (help ? '<small>' + help + '</small>' : '') + '</div>'; }
  function provSelect(name, value) {
    var opts = '<option value="">(select)</option>' + Object.keys(cfg.provinces).map(function (p) { return '<option' + (p === value ? ' selected' : '') + '>' + esc(p) + '</option>'; }).join('');
    if (value && !cfg.provinces[value]) opts += '<option selected>' + esc(value) + '</option>';
    return '<select name="' + name + '" id="su-' + name + '">' + opts + '</select>';
  }
  function geo(which, f) {
    var w = which.toLowerCase(), prov = f[w + '_province'] || '';
    return '<fieldset class="su-' + (w === 'paternal' ? 'pat' : 'mat') + '"><legend>' + which + ' geography' + (w === 'maternal' ? '<span class="su-tag">private, on file</span>' : '') + '</legend><div class="su-g">' +
      field(which + ' Province', provSelect(w + '_province', prov)) +
      field(which + ' Confederacy (derived)', '<input type="text" readonly data-derived="' + w + '" value="' + esc(cfg.provinces[prov] || '') + '">') +
      field(which + ' District', input(w + '_district', f[w + '_district'])) +
      field(which + ' Village', input(w + '_village', f[w + '_village'])) +
      field(which + ' Island', input(w + '_island', f[w + '_island'])) +
      '</div>' + (w === 'maternal' ? '<small>' + (['province', 'district', 'village', 'island'].some(function (k) { return f['maternal_' + k]; }) ? '' : '<b>No maternal details are on file yet.</b> Please add them if you can. ') + 'Private. Used by the Vave Lab only and never shown on the public dashboard.</small>' : '') + '</fieldset>';
  }
  var MODES = ['By thesis (research)', 'By coursework', 'By coursework and research project'];
  function modeOf(raw) {
    raw = String(raw || '').toLowerCase();
    if (!raw) return '';
    if (/coursework/.test(raw) && /research|project/.test(raw)) return MODES[2];
    if (/coursework|course work/.test(raw)) return MODES[1];
    if (/thesis|research/.test(raw)) return MODES[0];
    return '';
  }
  function fileField(label, name, accept, help) { return field(label, '<input type="file" name="' + name + '" accept="' + accept + '">', '', help); }
  // Same layout as the dashboard's Update info form (main.js + country-degrees.js).
  function degree(stage, key, f) {
    var ms = key === 'masters', title = f[key + '_thesis_title'] || '', url = f[key + '_thesis_url'] || '';
    var mode = ms ? modeOf(f.masters_study_mode_raw) : '';
    var hasDegree = f[key + '_university'] || f[key + '_year'];
    var note = '';
    if (hasDegree && !url && (!ms || (mode !== MODES[1] && mode !== MODES[2]))) {
      note = '<div class="su-note su-full">' + (ms
        ? '<b>This Master\u2019s degree has no thesis ' + (title ? 'link' : 'title or link') + ' yet.</b><br>If it was <b>by thesis (research)</b>, please add the thesis ' + (title ? 'link' : 'title and a link to the thesis') + '.<br>If it was <b>by coursework</b>, choose \u201cBy coursework\u201d below and upload a screenshot or PDF of your degree certificate or diploma.'
        : '<b>PhDs are by research, so a thesis is expected.</b> ' + (title ? 'Please add a link to the thesis.' : 'Please add the thesis title and a link to the thesis.')) + '</div>';
    }
    var modeSel = ms ? field('How was this Master\u2019s completed?', '<select name="masters_study_mode" id="su-masters_study_mode"><option value="">Choose one</option>' +
      MODES.map(function (m) { return '<option' + (m === mode ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') + '</select>', 'su-full') : '';
    return '<fieldset><legend>' + stage + '</legend><div class="su-g">' + note + modeSel +
      field(stage + ' \u2014 Thesis title', input(key + '_thesis_title', title, 'text', ' placeholder="Full title of the thesis"'), 'su-full', ms ? 'Needed if the degree was by thesis or included a research project.' : '') +
      field(stage + ' \u2014 University', input(key + '_university', f[key + '_university'])) +
      field(stage + ' \u2014 Country', input(key + '_country', f[key + '_country'])) +
      field(stage + ' \u2014 Year completed', input(key + '_year', f[key + '_year'], 'number', ' min="1900" max="2100" step="1"')) +
      field('Link to ' + stage + ' thesis / degree', input(key + '_thesis_url', url, 'url', ' placeholder="https://\u2026"'), '', 'Provide a direct university/repository link where possible.') +
      fileField('Upload ' + stage + ' thesis PDF', key + '_thesis_pdf', 'application/pdf,.pdf', 'Optional PDF. The uploaded filename will be standardised using the Scholar ID and scholar name.') +
      (ms ? '<div class="su-full">' + fileField('Degree certificate or diploma <span class="su-hint">Required if by coursework</span>', 'masters_degree_certificate', 'image/*,.pdf,application/pdf', 'A screenshot or PDF of the certificate. It is seen only by the Vave Lab review team to confirm the degree, and is never shown on the dashboard.') + '<p class="su-ferr" id="su-cert-err" hidden></p></div>' : '') +
      '</div></fieldset>';
  }
  function yearsOf(r) {
    var s = r.start, e = r.end;
    if (s && e) return s === e ? s : s + '\u2013' + e;
    if (s) return r.cur ? 'since ' + s : 'from ' + s;
    if (e) return 'until ' + e;
    return '';
  }
  function posRow(r, key, isNew) {
    var nm = function (f) { return (isNew ? 'position_new__' : 'position_edit__') + key + '__' + f; };
    var title = isNew ? '' : (r.rawTitle || r.title || '');
    return '<div class="su-pr' + (r.hide ? ' is-off' : '') + (isNew ? ' is-new' : '') + '"' + (isNew ? '' : ' data-pid="' + esc(r.id) + '"') + '>' +
      '<input type="text" name="' + nm('title') + '" value="' + esc(title) + '" placeholder="Position title" aria-label="Position title">' +
      '<input type="text" name="' + nm('inst') + '" value="' + esc(isNew ? '' : r.inst) + '" placeholder="Institution" aria-label="Institution">' +
      '<input type="text" inputmode="numeric" maxlength="4" name="' + nm('start') + '" value="' + esc(isNew ? '' : r.start) + '" placeholder="Year" aria-label="Start year">' +
      '<input type="text" inputmode="numeric" maxlength="4" name="' + nm('end') + '" value="' + esc(isNew ? '' : r.end) + '" placeholder="\u2013" aria-label="End year">' +
      '<span class="su-pc"><input type="checkbox" name="' + nm('cur') + '" value="Yes"' + (!isNew && r.cur ? ' checked' : '') + ' aria-label="Current"></span>' +
      '<span class="su-pc">' + (isNew ? '<button type="button" class="su-prm" data-pos-remove title="Remove this new position" aria-label="Remove">\u00d7</button>'
        : '<input type="checkbox" name="position_show__' + esc(r.id) + '" value="Yes"' + (r.hide ? '' : ' checked') + ' aria-label="Show on profile">') + '</span>' +
      (!isNew && (r.lead || r.dept) ? '<div class="su-pextra">' + esc([r.lead ? 'Leadership: ' + r.lead : '', r.dept].filter(Boolean).join(' \u00b7 ')) + '</div>' : '') +
      '</div>';
  }
  function positionsBlock(rows) {
    rows = rows || [];
    return '<fieldset class="su-pos"><legend>Positions (editable)</legend>' +
      '<p class="su-small" style="margin:0 0 10px">Change any title, institution or year, tick Current, or untick Show to hide a position from the public profile. Hidden positions stay in the Master file. Only changed rows are sent, and they are reviewed before the profile is updated.</p>' +
      (rows.length ? '<div class="su-pos-tools"><button type="button" data-pos-all>Show all</button><button type="button" data-pos-none>Hide all</button></div>' : '') +
      '<div class="su-ptable"><div class="su-ph"><span>Position title</span><span>Institution</span><span>Start</span><span>End</span><span>Current</span><span>Show</span></div>' +
      '<div data-pos-rows>' + rows.map(function (r) { return posRow(r, r.id, false); }).join('') + '</div><div data-pos-new></div></div>' +
      (rows.length ? '' : '<p class="su-small">No positions are recorded yet.</p>') +
      '<button type="button" class="su-addp" data-pos-add>+ Add a position</button>' +
      '<p class="su-small" data-pos-count></p></fieldset>';
  }

  function niceDay(ts) {
    var d = new Date(String(ts || '').replace(' ', 'T'));
    return isNaN(d) ? String(ts || '').slice(0, 10) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function render(j) {
    var f = j.fields || {}, isLink = j.mode === 'link';
    var rel = isLink ? (j.relationship || '') : 'I am this scholar';
    var banner = j.owner
      ? '<b>Owner view.</b> Full profile from the Fiji Master, including private family details and all positions.'
      : isLink
      ? 'Verified by private link. It works for one update and expires ' + esc(niceDay(j.expires)) + '.'
      : 'Verified through ORCID (' + esc(j.orcid) + ', matches this profile). This page closes after ' + (j.sessionMinutes || 30) + ' minutes.';
    var sal = f.salutation || '';
    var salOpts = ['', 'Dr.', 'Prof.', 'Mr.', 'Mrs.', 'Ms.'];
    var genders = ['Male', 'Female', 'Other', 'Prefer not to say'];
    root.innerHTML =
      '<h1 class="su-title">Update info for this scholar<span class="su-pill">' + (j.owner ? 'Owner' : 'Verified') + '</span></h1>' +
      '<p class="su-sub">Updating the profile of <strong>' + esc(j.scholarName) + '</strong>. Everything on file is pre-filled, including private family details. Change only what needs correcting.</p>' +
      '<div class="' + (j.owner ? 'su-owner' : 'su-ok') + '">' + banner + (j.owner ? '' : ' Changes are reviewed by the Country collaboration team before the profile is updated.') + '</div>' +
      '<form id="su-form" novalidate>' +
      '<div class="su-hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>' +
      '<fieldset><legend>Who is submitting this</legend><div class="su-g">' +
        field('Your name <span class="su-req">*</span>', '<input type="text" id="su-yourname" maxlength="120" value="' + esc(isLink ? j.requesterName : '') + '">') +
        field('Your email (optional)', '<input type="email" id="su-email" maxlength="200">', '', 'Only if you would like us to contact you about this update.') +
        field('Relationship to this scholar', '<input type="text" id="su-rel" readonly value="' + esc(rel) + '">', 'su-full') +
      '</div></fieldset>' +
      geo('Paternal', f) + geo('Maternal', f) +
      '<fieldset><legend>Scholar profile</legend><div class="su-g">' +
        field('Salutation', '<select name="salutation" id="su-salutation">' + salOpts.map(function (s) { return '<option value="' + s + '"' + (s === sal ? ' selected' : '') + '>' + (s || '(none)') + '</option>'; }).join('') + (sal && salOpts.indexOf(sal) < 0 ? '<option selected>' + esc(sal) + '</option>' : '') + '</select>') +
        field('Professional title', input('title', f.title)) +
        field('Institution', input('institution', f.institution), 'su-full') +
        '<div class="su-full"><label class="su-check"><input type="checkbox" name="retired" value="Yes"' + (f.retired ? ' checked' : '') + '> Retired</label></div>' +
        field('Institution URL', input('institution_url', '', 'url', ' placeholder="https://\u2026"')) +
        field('Department', input('department', f.department)) +
        field('Department URL', input('department_url', '', 'url', ' placeholder="https://\u2026"')) +
        field('Faculty profile URL', input('profile_url', f.profile_url, 'url')) +
        field('Google Scholar URL', input('google_scholar_url', f.google_scholar_url, 'url')) +
        field('ORCID iD URL', input('orcid_url', f.orcid_url, 'url')) +
        field('High-resolution headshot (JPEG)', '<input type="file" name="photo_file" accept="image/jpeg,.jpg,.jpeg">', '', 'Please upload a clear, high-resolution headshot as a JPEG (.jpg or .jpeg).') +
        field('Gender', '<select name="gender" id="su-gender"><option value="">(select)</option>' + genders.map(function (s) { return '<option' + (s === (f.gender || '') ? ' selected' : '') + '>' + s + '</option>'; }).join('') + (f.gender && genders.indexOf(f.gender) < 0 ? '<option selected>' + esc(f.gender) + '</option>' : '') + '</select>') +
      '</div></fieldset>' +
      positionsBlock(j.positions) +
      degree('Masters', 'masters', f) + degree('PhD', 'phd', f) +
      '<fieldset><legend>Publications to add</legend>' +
        field('BibTeX or EndNote file', '<input type="file" name="publications_file" accept=".bib,.enl,.enw,.ris,.txt,.xml">', '', 'BibTeX (.bib) is preferred; EndNote and RIS files are also fine.') +
        '<div style="margin-top:10px">' + field('Anything else we should know?', '<textarea name="notes" rows="3"></textarea>') + '</div>' +
      '</fieldset>' +
      '<div id="su-msg"></div>' +
      '<div class="su-act"><button type="button" class="su-btn su-ghost" id="su-cancel">' + (isLink ? 'Cancel' : 'Sign out') + '</button><button type="submit" class="su-btn su-primary" id="su-send">Send update for review</button></div>' +
      '</form>';
    var form = document.getElementById('su-form');
    form.querySelectorAll('select[name$="_province"]').forEach(function (sel) {
      sel.addEventListener('change', function () { var w = sel.name.split('_')[0]; form.querySelector('[data-derived="' + w + '"]').value = cfg.provinces[sel.value] || ''; });
    });
    var showBoxes = function () { return Array.prototype.slice.call(form.querySelectorAll('input[name^="position_show__"]')); };
    var recount = function () {
      var boxes = showBoxes();
      boxes.forEach(function (b) { b.closest('.su-pr').classList.toggle('is-off', !b.checked); });
      var added = form.querySelectorAll('.su-pr.is-new').length;
      var c = form.querySelector('[data-pos-count]'); if (c) { var on = boxes.filter(function (b) { return b.checked; }).length; c.textContent = (boxes.length ? on + ' of ' + boxes.length + ' position' + (boxes.length === 1 ? '' : 's') + ' will be shown.' : '') + (added ? ' ' + added + ' new position' + (added === 1 ? '' : 's') + ' to add.' : ''); }
    };
    form.addEventListener('change', function (e) { if (/^position_show__/.test(e.target.name || '')) recount(); });
    var all = form.querySelector('[data-pos-all]'), none = form.querySelector('[data-pos-none]');
    if (all) all.onclick = function () { showBoxes().forEach(function (b) { b.checked = true; }); recount(); };
    if (none) none.onclick = function () { showBoxes().forEach(function (b) { b.checked = false; }); recount(); };
    var newCount = 0, addBtn = form.querySelector('[data-pos-add]');
    if (addBtn) addBtn.onclick = function () {
      newCount++; var holder = form.querySelector('[data-pos-new]'); holder.insertAdjacentHTML('beforeend', posRow({}, String(newCount), true));
      var row = holder.lastElementChild; row.querySelector('[data-pos-remove]').onclick = function () { row.remove(); recount(); };
      row.querySelector('input').focus(); recount();
    };
    recount();
    // Standardise upload filenames: ScholarID-First Last-<label>.<ext>, as on the dashboard.
    var person = String(j.scholarName || '').split(',').map(function (x) { return x.trim(); });
    person = (person.length > 1 ? person[1] + ' ' + person[0] : person[0]).replace(/[\\/:*?"<>|]+/g, '').trim() || 'Scholar';
    [['masters_thesis_pdf', 'Masters'], ['phd_thesis_pdf', 'PhD'], ['photo_file', ''], ['masters_degree_certificate', 'Masters-Certificate']].forEach(function (pair) {
      var inp = form.querySelector('[name="' + pair[0] + '"]'); if (!inp) return;
      inp.addEventListener('change', function () {
        var fl = inp.files && inp.files[0]; if (!fl) return;
        var ext = (fl.name.match(/\.[A-Za-z0-9]+$/) || [''])[0].toLowerCase();
        var nn = j.scholarId + '-' + person + (pair[1] ? '-' + pair[1] : '') + ext;
        try { var dt = new DataTransfer(); dt.items.add(new File([fl], nn, { type: fl.type, lastModified: fl.lastModified })); inp.files = dt.files; } catch (_) { return; }
        var pv = inp.parentElement.querySelector('.su-rename'); if (!pv) { pv = document.createElement('small'); pv.className = 'su-rename'; inp.insertAdjacentElement('afterend', pv); }
        pv.textContent = 'Will upload as: ' + nn;
        if (pair[0] === 'masters_degree_certificate') { var er = document.getElementById('su-cert-err'); if (er) er.hidden = true; }
      });
    });
    baseline = snapshot(form);
    document.getElementById('su-cancel').onclick = function () { auth = {}; status('No changes were sent. ' + (isLink ? 'Your private link still works until it expires.' : 'You are signed out.')); };
    form.addEventListener('submit', function (ev) { ev.preventDefault(); send(form, j); });
  }

  function snapshot(form) {
    var o = {};
    form.querySelectorAll('[name]').forEach(function (el) {
      if (el.type === 'file' || el.name === 'website') return;
      o[el.name] = el.type === 'checkbox' ? (el.checked ? 'Yes' : '') : String(el.value || '').trim();
    });
    return o;
  }

  function fileToPayload(input) {
    var file = input.files && input.files[0];
    if (!file) return Promise.resolve(null);
    if (file.size > 12 * 1024 * 1024) return Promise.reject(new Error(file.name + ' is larger than the 12 MB upload limit.'));
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve({ field: input.name, name: file.name, type: file.type || 'application/octet-stream', size: file.size, data: String(r.result || '').replace(/^data:[^,]*,/, '') }); };
      r.onerror = function () { reject(new Error('Could not read ' + file.name)); };
      r.readAsDataURL(file);
    });
  }

  function msg(kind, text) { document.getElementById('su-msg').innerHTML = '<div class="' + (kind === 'error' ? 'su-err' : 'su-ok') + '">' + esc(text) + '</div>'; }

  function send(form, j) {
    var name = document.getElementById('su-yourname').value.trim();
    var email = document.getElementById('su-email').value.trim();
    if (!name) return msg('error', 'Please add your name before sending.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('error', 'That email address does not look right.');
    // Coursework needs a certificate, as on the dashboard form.
    var modeEl = form.querySelector('[name="masters_study_mode"]'), cert = form.querySelector('[name="masters_degree_certificate"]');
    if (modeEl && cert && /^By coursework/.test(modeEl.value) && modeEl.value !== baseline.masters_study_mode && !(cert.files && cert.files.length)) {
      var ce = document.getElementById('su-cert-err');
      ce.textContent = 'Please attach a screenshot or PDF of your degree certificate or diploma, or change how the degree was completed.'; ce.hidden = false;
      cert.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    // Copy new degree details into the notes, the same way the dashboard does.
    var lines = [], notesEl = form.querySelector('[name="notes"]');
    if (modeEl && modeEl.value && modeEl.value !== baseline.masters_study_mode) lines.push('Masters study mode: ' + modeEl.value);
    [['masters', 'Masters'], ['phd', 'PhD']].forEach(function (p) { var t = form.querySelector('[name="' + p[0] + '_thesis_title"]'); if (t && t.value.trim() && t.value.trim() !== baseline[p[0] + '_thesis_title']) lines.push(p[1] + ' thesis title: ' + t.value.trim()); });
    if (cert && cert.files && cert.files.length) lines.push('Masters degree certificate attached');
    if (notesEl) { var nv = String(notesEl.value || '').replace(/\n*\[Degree details\][\s\S]*$/, ''); notesEl.value = lines.length ? (nv ? nv + '\n\n' : '') + '[Degree details] ' + lines.join('. ') + '.' : nv; }
    var badYear = Array.prototype.slice.call(form.querySelectorAll('input[name$="__start"],input[name$="__end"]')).filter(function (el) { return el.value.trim() && !/^\d{4}$/.test(el.value.trim()); })[0];
    if (badYear) { badYear.focus(); return msg('error', 'Please use a four-digit year for position start and end years, for example 2019.'); }
    var noTitle = Array.prototype.slice.call(form.querySelectorAll('.su-pr.is-new')).filter(function (r) { var t = r.querySelector('input[name$="__title"]'); return !t.value.trim() && Array.prototype.slice.call(r.querySelectorAll('input[type=text]')).some(function (i) { return i.value.trim(); }); })[0];
    if (noTitle) { noTitle.querySelector('input').focus(); return msg('error', 'Please add a title for each new position, or remove it.'); }
    var now = snapshot(form), changed = {};
    Object.keys(now).forEach(function (k) {
      if (/^position_new__/.test(k)) { var m = k.match(/^position_new__(\d+)__/); if (m && now['position_new__' + m[1] + '__title']) changed[k] = now[k]; return; }
      if (now[k] !== baseline[k]) changed[k] = now[k];
    });
    var fileInputs = Array.prototype.slice.call(form.querySelectorAll('input[type=file]'));
    var hasFiles = fileInputs.some(function (i) { return i.files && i.files.length; });
    if (!Object.keys(changed).length && !hasFiles) return msg('error', 'Nothing has been changed yet.');
    var btn = document.getElementById('su-send'); btn.disabled = true; btn.textContent = 'Sending\u2026';
    var g = function (k) { return now[k] || ''; };
    var structured = {
      changedFieldsOnly: true, verified: j.mode, scholar_name: j.scholarName, scholar_slug: j.scholarId,
      submitter: { name: name, email: email, relationship: document.getElementById('su-rel').value },
      profile: { salutation: g('salutation'), gender: g('gender'), paternalProvince: g('paternal_province'), paternalDistrict: g('paternal_district'),
        village: g('paternal_village'), paternalIsland: g('paternal_island'), maternalProvince: g('maternal_province'), maternalDistrict: g('maternal_district'),
        maternalVillage: g('maternal_village'), maternalIsland: g('maternal_island'), title: g('title'), institution: g('institution'), department: g('department'),
        institutionUrl: g('institution_url'), departmentUrl: g('department_url'), profileUrl: g('profile_url'), googleScholarUrl: g('google_scholar_url'), orcidUrl: g('orcid_url'), retired: g('retired') === 'Yes' },
      masters: { university: g('masters_university'), country: g('masters_country'), year: g('masters_year'), thesisUrl: g('masters_thesis_url'), thesisTitle: g('masters_thesis_title'), studyMode: g('masters_study_mode') },
      phd: { university: g('phd_university'), country: g('phd_country'), year: g('phd_year'), thesisUrl: g('phd_thesis_url'), thesisTitle: g('phd_thesis_title') },
      notes: g('notes'), submittedAt: new Date().toISOString()
    };
    Promise.all(fileInputs.map(fileToPayload)).then(function (files) {
      return post(Object.assign({
        action: 'submitScholarProfileUpdate', scholarId: j.scholarId, scholarName: j.scholarName,
        profileUrl: location.origin + location.pathname.replace(/[^/]*$/, '') + cfg.dashboard,
        submitterName: name, submitterEmail: email, submitterRelationship: document.getElementById('su-rel').value,
        fields: changed, structuredSubmission: structured, files: files.filter(Boolean)
      }, auth));
    }).then(function (r) {
      if (!r || r.status !== 'ok') throw new Error(REASONS[r && r.reason] || (r && (r.reason || r.error)) || 'The update could not be sent.');
      auth = {};
      status('Thank you. Your update for <strong>' + esc(j.scholarName) + '</strong> is in the Vave Lab review queue. The public profile changes after review.' +
        (j.mode === 'link' ? ' This private link has now been used and will not open again.' : ''));
    }).catch(function (e) {
      btn.disabled = false; btn.textContent = 'Send update for review';
      msg('error', e.message || 'The update could not be sent. Please try again.');
    });
  }

  start();
})();
