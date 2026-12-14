/**
 * edit-access.gs — verified access to the Update info form (Fiji pilot).
 *
 * Add this as a second file in the same Apps Script project as
 * master-writeback.gs. It relies on these names from that file:
 *   geoSs_, jsonOut_, checkAuth_, appendChangeLog_, scholarSubmissionFieldSpecs_,
 *   normalizeForRead_, TIMEZONE, LOCK_WAIT_MS, ACTOR_LABEL.
 *
 * What it adds
 *   Public (no Admin secret):
 *     submitEditAccessRequest  family member or scholar asks for a private link
 *     readVerifiedProfile      opens the form with everything on file, but only
 *                              with a valid private link or a matching ORCID
 *   Admin (shared secret):
 *     readEditAccessRequests   the Admin "Edit Access Requests" queue
 *     resolveEditAccessRequest approve (creates link and emails it), decline, cancel link, close
 *     createOwnerEditLink      owner's Update info, and the Share button quick click
 *
 * Privacy rules
 *   - The private link token is shown to Admin once. Only its SHA-256 hash is
 *     stored. Links work for one submission and expire after 7 days.
 *   - The requester's email or mobile number lives only in the queue row and is
 *     blanked when the request is declined, cancelled, used, expired or closed.
 *     It is never written to the Scholars sheet.
 *   - ORCID sign-in is checked on the server against ORCID's own userinfo
 *     service; the browser's word is never trusted. It only works when the
 *     signed-in ORCID iD equals the ORCID on the scholar's Master row.
 */

var EA_SHEET = 'Edit Access Requests';
var EA_HEADERS = ['Request ID','Received At','Status','Scholar ID','Scholar Name','Requester Name','Relationship',
  'Contact (deleted when closed)','What To Update','Helps Confirm','Agreement','Token Hash','Link Expires At',
  'Link Used At','Reviewed By','Reviewed At','Admin Note'];
var EA_COL = {}; EA_HEADERS.forEach(function (h, i) { EA_COL[h] = i + 1; });
var EA_RELATIONSHIPS = ['I am this scholar','Spouse or partner','Son or daughter','Parent','Brother or sister',
  'Grandchild','Other family member','Authorised representative'];
var EA_LINK_DAYS = 7;
var EA_ORCID_SESSION_MIN = 30;
var EA_ID_RE = /^ITK-S\d+$/i;
var EA_DASHBOARD_URL = 'https://ronvave.github.io/vave-lab/fiji-scholar-update.html';
var EA_OWNER_REL = 'Owner (Vave Lab administrator)';
var EA_OWNER_LINK_DAYS = 1;          // owner's own Update info link
// Personal email providers. A request from one of these needs a short
// explanation or proof, because a work or university address is the
// preferred proof that the requester is the scholar.
var EA_FREE_DOMAINS = ['gmail.com','googlemail.com','yahoo.com','yahoo.co.nz','yahoo.com.au','ymail.com','rocketmail.com',
  'hotmail.com','hotmail.co.nz','hotmail.co.uk','outlook.com','live.com','live.com.au','msn.com','icloud.com','me.com','mac.com',
  'aol.com','protonmail.com','proton.me','gmx.com','gmx.net','mail.com','zoho.com','yandex.com','qq.com','163.com','connect.com.fj','xtra.co.nz'];
function eaIsPersonalEmail_(email) {
  var d = String(email || '').toLowerCase().split('@')[1] || '';
  return EA_FREE_DOMAINS.indexOf(d) >= 0;
}

function eaSheet_(ss) {
  var sh = ss.getSheetByName(EA_SHEET);
  if (!sh) sh = ss.insertSheet(EA_SHEET);
  if (sh.getMaxRows() < 5) sh.insertRowsAfter(sh.getMaxRows(), 5 - sh.getMaxRows());
  if (sh.getMaxColumns() < EA_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), EA_HEADERS.length - sh.getMaxColumns());
  var cur = sh.getRange(4, 1, 1, EA_HEADERS.length).getDisplayValues()[0];
  if (cur.join('|') !== EA_HEADERS.join('|')) {
    sh.getRange(1, 1).setValue('Edit Access Requests — private queue. Contact details are deleted when a request is closed.');
    sh.getRange(4, 1, 1, EA_HEADERS.length).setValues([EA_HEADERS]);
    sh.setFrozenRows(4);
  }
  return sh;
}

function eaNow_() { return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss'); }

function eaHash_(token) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token), Utilities.Charset.UTF_8);
  return raw.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function eaNewToken_() {
  // 64 hex characters from two UUIDs plus a time-salted digest.
  return eaHash_(Utilities.getUuid() + Utilities.getUuid() + Date.now() + Math.random());
}

function eaRows_(sh) {
  var last = sh.getLastRow();
  if (last < 5) return [];
  return sh.getRange(5, 1, last - 4, EA_HEADERS.length).getDisplayValues().map(function (r, i) {
    var o = { _row: i + 5 }; EA_HEADERS.forEach(function (h, j) { o[h] = r[j] || ''; }); return o;
  }).filter(function (o) { return o['Request ID']; });
}

function eaSetCells_(sh, row, obj) {
  Object.keys(obj).forEach(function (h) { sh.getRange(row, EA_COL[h]).setValue(obj[h]); });
}

// Lazily expire approved links that have passed their date, and blank contact.
function eaExpireOld_(sh, rows) {
  var now = new Date();
  rows.forEach(function (r) {
    if (r.Status !== 'Approved' || !r['Link Expires At']) return;
    var exp = new Date(String(r['Link Expires At']).replace(' ', 'T'));
    if (!isNaN(exp) && exp < now) {
      eaSetCells_(sh, r._row, { 'Status': 'Expired', 'Token Hash': '', 'Contact (deleted when closed)': '' });
      r.Status = 'Expired'; r['Token Hash'] = ''; r['Contact (deleted when closed)'] = '';
    }
  });
}

function eaScholarRow_(ss, sid) {
  var sh = ss.getSheetByName('Scholars'); if (!sh) return null;
  var lastCol = sh.getLastColumn(), headers = sh.getRange(4, 1, 1, lastCol).getDisplayValues()[0].map(function (h) { return String(h || '').trim(); });
  var idCol = headers.indexOf('Scholar ID'); if (idCol < 0) return null;
  var last = sh.getLastRow(); if (last < 5) return null;
  var ids = sh.getRange(5, idCol + 1, last - 4, 1).getDisplayValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).toUpperCase() === String(sid).toUpperCase()) {
      return { sheet: sh, row: i + 5, headers: headers, values: sh.getRange(i + 5, 1, 1, lastCol).getValues()[0] };
    }
  }
  return null;
}

function eaScholarName_(info) {
  var h = info.headers, v = info.values;
  var fam = h.indexOf('Family Name') >= 0 ? String(v[h.indexOf('Family Name')] || '').trim() : '';
  var giv = h.indexOf('Given Names') >= 0 ? String(v[h.indexOf('Given Names')] || '').trim() : '';
  return fam && giv ? fam + ', ' + giv : (fam || giv);
}

// Everything on file that the Update info form can edit, keyed by form field name.
function eaPrefill_(ss, sid) {
  var out = {}, info = eaScholarRow_(ss, sid); if (!info) return null;
  var grad = ss.getSheetByName('Graduate Degrees'), gradRows = {};
  if (grad && grad.getLastRow() >= 5) {
    var gh = grad.getRange(4, 1, 1, grad.getLastColumn()).getDisplayValues()[0];
    var sidC = gh.indexOf('Scholar ID'), stC = gh.indexOf('Degree Stage');
    if (sidC >= 0 && stC >= 0) {
      grad.getRange(5, 1, grad.getLastRow() - 4, gh.length).getValues().forEach(function (r) {
        if (String(r[sidC]).toUpperCase() !== String(sid).toUpperCase()) return;
        var st = String(r[stC] || '').toLowerCase();
        if (!gradRows.master && /master/.test(st)) gradRows.master = r;
        if (!gradRows.phd && /(phd|doctor)/.test(st)) gradRows.phd = r;
      });
      gradRows._h = gh;
    }
  }
  scholarSubmissionFieldSpecs_().forEach(function (spec) {
    var v = '';
    if (spec.ws === 'Scholars') {
      var c = info.headers.indexOf(spec.field); if (c >= 0) v = normalizeForRead_(info.values[c]);
    } else if (gradRows[spec.stage]) {
      var dc = gradRows._h.indexOf(spec.field); if (dc >= 0) v = normalizeForRead_(gradRows[spec.stage][dc]);
    }
    v = String(v == null ? '' : v).trim();
    if (/^(unclassified|unknown|n\/a|na|-)$/i.test(v)) v = '';
    if (spec.key === 'salutation' && /^(Dr|Prof)$/i.test(v)) v = v + '.';
    if (spec.key === 'retired') v = /^(true|yes)$/i.test(v) ? 'Yes' : '';
    out[spec.key] = v;
  });
  // Same extras as the dashboard form: study mode and thesis titles.
  if (gradRows._h) {
    var tC = gradRows._h.indexOf('Thesis / Research Title'), mC = gradRows._h.indexOf('Study Mode');
    out.masters_thesis_title = gradRows.master && tC >= 0 ? String(gradRows.master[tC] || '').trim() : '';
    out.phd_thesis_title = gradRows.phd && tC >= 0 ? String(gradRows.phd[tC] || '').trim() : '';
    out.masters_study_mode_raw = gradRows.master && mC >= 0 ? String(gradRows.master[mC] || '').trim() : '';
  }
  return { scholarName: eaScholarName_(info), fields: out, orcid: eaOrcidOf_(info), positions: eaPositions_(ss, sid) };
}

// Every position recorded for the scholar, including hidden ones, in the same
// shape the dashboard's "Positions shown on your profile" list uses.
function eaPositions_(ss, sid) {
  var sh = ss.getSheetByName('Positions'); if (!sh || sh.getLastRow() < 5) return [];
  var h = sh.getRange(4, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (x) { return String(x || '').trim(); });
  var c = function (n) { return h.indexOf(n); };
  var vals = sh.getRange(5, 1, sh.getLastRow() - 4, h.length).getDisplayValues(), out = [];
  vals.forEach(function (r) {
    var g = function (n) { var i = c(n); return i >= 0 ? String(r[i] || '').trim() : ''; };
    if (g('Scholar ID').toUpperCase() !== String(sid).toUpperCase() || !g('Position ID')) return;
    var verb = g('Academic / Professional Title (verbatim)'), std = g('Standardized Academic Rank'), lt = g('Leadership Title (verbatim)');
    var st = g('Role Status').toLowerCase(), pda = g('Public Display Approved').toLowerCase();
    var row = { id: g('Position ID'), title: verb || std, rawTitle: verb, rawStatus: g('Role Status'), lead: lt && verb.toLowerCase().indexOf(lt.toLowerCase()) < 0 ? lt : '',
      inst: g('Institution'), country: g('Country'), dept: g('Department / Unit'), start: g('Start Year'), end: g('End Year'),
      cur: st.indexOf('current') === 0 || ['true', 'yes', 'y'].indexOf(st) >= 0 };
    if (['false', 'no', 'n', '0'].indexOf(pda) >= 0) row.hide = true;
    out.push(row);
  });
  out = out.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
    if (a[0].cur !== b[0].cur) return a[0].cur ? -1 : 1;
    var ya = parseInt(a[0].start, 10) || 0, yb = parseInt(b[0].start, 10) || 0;
    return ya !== yb ? yb - ya : a[1] - b[1];
  }).map(function (x) { return x[0]; });
  return out;
}

function eaOrcidOf_(info) {
  var c = info.headers.indexOf('ORCID / Researcher ID'); if (c < 0) return '';
  var m = String(info.values[c] || '').match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/i);
  return m ? m[0].toUpperCase() : '';
}

// ------------------------- PUBLIC: request a link -------------------------

function handleSubmitEditAccessRequest_(body) {
  if (String(body.website || '').trim()) return jsonOut_({ status: 'ok', requestId: 'EAR-0' }); // honeypot
  var started = parseInt(body.formStartedAt, 10);
  if (started && Date.now() - started < 4000) return jsonOut_({ status: 'bad_request', reason: 'too-fast' }, 400);
  var sid = String(body.scholarId || '').toUpperCase();
  var name = String(body.requesterName || '').trim(), rel = String(body.relationship || '').trim();
  var contact = String(body.contact || '').trim(), what = String(body.whatToUpdate || '').trim();
  if (!EA_ID_RE.test(sid)) return jsonOut_({ status: 'bad_request', reason: 'scholar-id' }, 400);
  if (!name || name.length > 160) return jsonOut_({ status: 'bad_request', reason: 'name-required' }, 400);
  if (!rel) rel = 'I am this scholar';   // public form is for the scholar themself
  if (EA_RELATIONSHIPS.indexOf(rel) < 0) return jsonOut_({ status: 'bad_request', reason: 'relationship' }, 400);
  // Email only (no phone numbers).
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) return jsonOut_({ status: 'bad_request', reason: 'contact' }, 400);
  var personal = eaIsPersonalEmail_(contact), proof = String(body.helpsConfirm || '').trim();
  if (personal && proof.length < 15) return jsonOut_({ status: 'bad_request', reason: 'personal-email-needs-reason' }, 400);
  if (personal) proof = '[Personal email] ' + proof;
  if (!what) return jsonOut_({ status: 'bad_request', reason: 'what-required' }, 400);
  if (body.agreement !== true) return jsonOut_({ status: 'bad_request', reason: 'agreement-required' }, 400);

  var cache = CacheService.getScriptCache(), dayKey = 'ea-day-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd');
  var dayCount = parseInt(cache.get(dayKey) || '0', 10);
  if (dayCount >= 60) return jsonOut_({ status: 'rate_limited', reason: 'daily-limit' }, 429);

  var ss = geoSs_(), info = eaScholarRow_(ss, sid);
  if (!info) return jsonOut_({ status: 'bad_request', reason: 'scholar-not-found' }, 400);
  var lock = LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS);
  try {
    var sh = eaSheet_(ss), rows = eaRows_(sh);
    var waiting = rows.filter(function (r) { return r['Scholar ID'] === sid && r.Status === 'Waiting'; }).length;
    if (waiting >= 3) return jsonOut_({ status: 'rate_limited', reason: 'already-waiting' }, 429);
    var now = new Date(), id = 'EAR-' + Utilities.formatDate(now, TIMEZONE, 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().slice(0, 6);
    var row = [id, eaNow_(), 'Waiting', sid, eaScholarName_(info), name, rel, contact.slice(0, 200),
      what.slice(0, 2000), proof.slice(0, 1000), 'Yes', '', '', '', '', '', ''];
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    cache.put(dayKey, String(dayCount + 1), 21600);
  } finally { lock.releaseLock(); }
  return jsonOut_({ status: 'ok', requestId: id });
}

// ------------------------- PUBLIC: open the verified form -----------------

// Returns {sid, mode, requestRow?} or null. Never consumes the link.
function eaVerify_(ss, body) {
  var sid = String(body.scholarId || '').toUpperCase();
  var token = String(body.editToken || '').trim();
  if (/^[a-f0-9]{64}$/i.test(token)) {
    var sh = eaSheet_(ss), rows = eaRows_(sh); eaExpireOld_(sh, rows);
    var hash = eaHash_(token.toLowerCase());
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r.Status === 'Approved' && r['Token Hash'] === hash && (!sid || r['Scholar ID'] === sid)) {
        return { sid: r['Scholar ID'], mode: 'link', row: r, sheet: sh, expires: r['Link Expires At'],
          requesterName: r['Requester Name'], relationship: r.Relationship };
      }
    }
    return null;
  }
  var session = String(body.orcidSession || '').trim();
  if (/^[a-f0-9]{64}$/i.test(session)) {
    var raw = CacheService.getScriptCache().get('ea-orcid-' + eaHash_(session));
    if (!raw) return null;
    var s = JSON.parse(raw);
    if (sid && s.sid !== sid) return null;
    return { sid: s.sid, mode: 'orcid', orcid: s.orcid, relationship: 'I am this scholar' };
  }
  return null;
}

function handleReadVerifiedProfile_(body) {
  var ss = geoSs_();
  // ORCID: exchange the browser's ORCID access token for a short server session.
  if (body.orcidAccessToken) {
    var sid = String(body.scholarId || '').toUpperCase();
    if (!EA_ID_RE.test(sid)) return jsonOut_({ status: 'bad_request', reason: 'scholar-id' }, 400);
    var res = UrlFetchApp.fetch('https://orcid.org/oauth/userinfo', {
      headers: { Authorization: 'Bearer ' + String(body.orcidAccessToken) }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return jsonOut_({ status: 'unauthorized', reason: 'orcid-sign-in-failed' }, 401);
    var who = JSON.parse(res.getContentText() || '{}'), orcid = String(who.sub || '').toUpperCase();
    var pre = eaPrefill_(ss, sid);
    if (!pre) return jsonOut_({ status: 'bad_request', reason: 'scholar-not-found' }, 400);
    if (!pre.orcid) return jsonOut_({ status: 'unauthorized', reason: 'no-orcid-on-profile' }, 401);
    if (pre.orcid !== orcid) return jsonOut_({ status: 'unauthorized', reason: 'orcid-does-not-match' }, 401);
    var session = eaNewToken_();
    CacheService.getScriptCache().put('ea-orcid-' + eaHash_(session), JSON.stringify({ sid: sid, orcid: orcid }), EA_ORCID_SESSION_MIN * 60);
    return jsonOut_({ status: 'ok', mode: 'orcid', orcid: orcid, orcidSession: session, scholarId: sid,
      scholarName: pre.scholarName, fields: pre.fields, positions: pre.positions, sessionMinutes: EA_ORCID_SESSION_MIN });
  }
  var v = eaVerify_(ss, body);
  if (!v) return jsonOut_({ status: 'unauthorized', reason: 'link-not-valid' }, 401);
  var p = eaPrefill_(ss, v.sid);
  if (!p) return jsonOut_({ status: 'bad_request', reason: 'scholar-not-found' }, 400);
  return jsonOut_({ status: 'ok', mode: v.mode, scholarId: v.sid, scholarName: p.scholarName, fields: p.fields, positions: p.positions,
    expires: v.expires || '', requesterName: v.requesterName || '', relationship: v.relationship || '', orcid: v.orcid || '',
    owner: v.relationship === EA_OWNER_REL });
}

// Called by handlePublicScholarProfileSubmission_ when a verified submission
// arrives. Consumes a private link (one use). Returns a label or null.
function eaConsumeForSubmission_(ss, body, sid) {
  var v = eaVerify_(ss, { scholarId: sid, editToken: body.editToken, orcidSession: body.orcidSession });
  if (!v) return null;
  if (v.mode === 'link') {
    eaSetCells_(v.sheet, v.row._row, { 'Status': 'Used', 'Link Used At': eaNow_(), 'Token Hash': '', 'Contact (deleted when closed)': '' });
    appendChangeLog_(ss, EA_SHEET, sid, v.row['Request ID'], 'Approved', 'Used');
    return 'Verified by private link (' + v.row['Request ID'] + ')';
  }
  return 'Verified by ORCID ' + v.orcid;
}

// ------------------------- ADMIN ------------------------------------------

function handleReadEditAccessRequests_(params) {
  var ss = geoSs_(), sh = eaSheet_(ss), rows = eaRows_(sh); eaExpireOld_(sh, rows);
  var want = String(params.status || '').trim();
  var groups = { Waiting: ['Waiting'], Approved: ['Approved'], Closed: ['Declined', 'Cancelled', 'Used', 'Expired', 'Closed'] };
  rows = rows.filter(function (r) { return r.Relationship !== EA_OWNER_REL; });  // owner's own Update info links stay out of the queue
  var out = rows.filter(function (r) { return !want || (groups[want] || [want]).indexOf(r.Status) >= 0; }).map(function (r) {
    var o = {}; EA_HEADERS.forEach(function (h) { if (h !== 'Token Hash') o[h] = r[h]; });
    var info = eaScholarRow_(ss, r['Scholar ID']);
    if (info) {
      var dc = info.headers.indexOf('Alive / Deceased');
      o.deceased = dc >= 0 && /deceased/i.test(String(info.values[dc] || ''));
      o.hasOrcid = !!eaOrcidOf_(info);
    }
    o.otherRequests = rows.filter(function (x) { return x['Scholar ID'] === r['Scholar ID'] && x['Request ID'] !== r['Request ID']; }).length;
    return o;
  });
  out.reverse();
  var counts = { Waiting: 0, Approved: 0 };
  rows.forEach(function (r) { if (counts.hasOwnProperty(r.Status)) counts[r.Status]++; });
  return jsonOut_({ status: 'ok', rows: out, counts: counts, dashboardUrl: EA_DASHBOARD_URL });
}

function handleResolveEditAccessRequest_(body) {
  var id = String(body.requestId || '').trim(), decision = String(body.decision || '').toLowerCase();
  if (['approve', 'decline', 'cancel', 'close'].indexOf(decision) < 0) return jsonOut_({ status: 'bad_request', reason: 'decision' }, 400);
  var ss = geoSs_(), lock = LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS);
  try {
    var sh = eaSheet_(ss), rows = eaRows_(sh), r = null;
    for (var i = 0; i < rows.length; i++) if (rows[i]['Request ID'] === id) { r = rows[i]; break; }
    if (!r) return jsonOut_({ status: 'not_found' }, 404);
    var note = String(body.note || '').slice(0, 1000), who = String(body.reviewedBy || ACTOR_LABEL).slice(0, 160);
    if (decision === 'approve') {
      if (r.Status !== 'Waiting') return jsonOut_({ status: 'bad_request', reason: 'not-waiting' }, 409);
      var token = eaNewToken_(), exp = new Date(Date.now() + EA_LINK_DAYS * 86400000);
      var expText = Utilities.formatDate(exp, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
      eaSetCells_(sh, r._row, { 'Status': 'Approved', 'Token Hash': eaHash_(token), 'Link Expires At': expText,
        'Reviewed By': who, 'Reviewed At': eaNow_(), 'Admin Note': note });
      appendChangeLog_(ss, EA_SHEET, r['Scholar ID'], id, 'Waiting', 'Approved (link until ' + expText + ')');
      // The token itself is returned once and never stored.
      var link = EA_DASHBOARD_URL + '#edit=' + token, contact = r['Contact (deleted when closed)'], mailed = false, mailError = '';
      if (body.sendEmail !== false && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) {
        try { eaSendLinkEmail_(contact, r['Requester Name'], r['Scholar Name'], link, expText); mailed = true;
          eaSetCells_(sh, r._row, { 'Admin Note': (note ? note + ' ' : '') + '[Link emailed ' + eaNow_() + ']' }); }
        catch (mailErr) { mailError = String(mailErr && mailErr.message || mailErr); }
      }
      return jsonOut_({ status: 'ok', decision: 'approve', link: link, emailed: mailed, emailError: mailError,
        expires: expText, contact: contact, requesterName: r['Requester Name'], scholarName: r['Scholar Name'] });
    }
    var next = { decline: 'Declined', cancel: 'Cancelled', close: 'Closed' }[decision];
    if (decision === 'decline' && r.Status !== 'Waiting') return jsonOut_({ status: 'bad_request', reason: 'not-waiting' }, 409);
    if (decision === 'cancel' && r.Status !== 'Approved') return jsonOut_({ status: 'bad_request', reason: 'not-approved' }, 409);
    eaSetCells_(sh, r._row, { 'Status': next, 'Token Hash': '', 'Contact (deleted when closed)': '',
      'Reviewed By': who, 'Reviewed At': eaNow_(), 'Admin Note': note || r['Admin Note'] });
    appendChangeLog_(ss, EA_SHEET, r['Scholar ID'], id, r.Status, next);
    return jsonOut_({ status: 'ok', decision: decision });
  } finally { lock.releaseLock(); }
}

// ------------------------- EMAIL ------------------------------------------

function eaSendLinkEmail_(to, name, scholarName, link, expText) {
  var first = String(name || '').trim().split(/\s+/)[0] || 'there';
  var exp = String(expText || '').slice(0, 10);
  var body = 'Bula ' + first + ',\n\n' +
    'Your request to update the scholar profile of ' + scholarName + ' on the Fiji Scholar Dashboard has been approved.\n\n' +
    'Open this private link to see and update the full profile:\n' + link + '\n\n' +
    'The link works for one update and expires on ' + exp + '. Please do not forward it. ' +
    'Your changes are reviewed by the Country collaboration team before the profile is updated.\n\n' +
    'Vinaka,\nVave Lab, University of Hawaiʻi at Mānoa';
  MailApp.sendEmail({ to: to, subject: 'Your private link to update your Fiji Scholar Dashboard profile', body: body, name: 'Vave Lab' });
}

// ------------------------- ADMIN: owner links ------------------------------
// The dashboard owner (Admin secret in the browser) can create a private edit
// link without a request:
//   purpose 'owner'  opens the owner's own full Update info form (1 day)
//   purpose 'share'  a quick click on Share; sent by the owner to a scholar
//                    they know (7 days, one use)
function handleCreateOwnerEditLink_(body) {
  var sid = String(body.scholarId || '').toUpperCase(), purpose = String(body.purpose || '') === 'share' ? 'share' : 'owner';
  if (!EA_ID_RE.test(sid)) return jsonOut_({ status: 'bad_request', reason: 'scholar-id' }, 400);
  var ss = geoSs_(), info = eaScholarRow_(ss, sid);
  if (!info) return jsonOut_({ status: 'bad_request', reason: 'scholar-not-found' }, 400);
  var days = purpose === 'share' ? EA_LINK_DAYS : EA_OWNER_LINK_DAYS;
  var lock = LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS);
  try {
    var sh = eaSheet_(ss), token = eaNewToken_(), now = new Date(), exp = new Date(now.getTime() + days * 86400000);
    var expText = Utilities.formatDate(exp, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
    var id = 'EAR-' + Utilities.formatDate(now, TIMEZONE, 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().slice(0, 6);
    var rel = purpose === 'share' ? 'I am this scholar' : EA_OWNER_REL;
    var row = [id, eaNow_(), 'Approved', sid, eaScholarName_(info), purpose === 'share' ? '' : ACTOR_LABEL, rel, '',
      purpose === 'share' ? 'Full edit link copied from the Share button by the owner' : 'Owner opened Update info',
      '', 'Yes', eaHash_(token), expText, '', ACTOR_LABEL, eaNow_(), purpose === 'share' ? 'Share link (sent by owner)' : 'Owner Update info'];
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]);
    if (purpose === 'share') appendChangeLog_(ss, EA_SHEET, sid, id, '', 'Share edit link created (until ' + expText + ')');
  } finally { lock.releaseLock(); }
  return jsonOut_({ status: 'ok', link: EA_DASHBOARD_URL + '#edit=' + token, expires: expText, purpose: purpose });
}
