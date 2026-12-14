/**
 * master-writeback.gs — Bound Apps Script for the iTaukei scholar Master file.
 *
 * Deployed as a Web App (Execute as: Ron Vave — Owner; Access: Anyone with link)
 * and called only by admin-master.html. Every write is authenticated with a
 * shared secret held in ScriptProperties, enforced field-by-field against an
 * allowlist, wrapped in LockService, and appended to the Change Log.
 *
 * ── Setup (one-time; see docs/APPS-SCRIPT-DEPLOY.md for a step-by-step) ──
 *   1. In the Master spreadsheet: Extensions → Apps Script.
 *   2. Paste this file into the project as `master-writeback.gs`.
 *   3. In Project Settings → Script Properties, add:
 *        SHARED_SECRET      = <64-char hex string, from step 4>
 *        WRITE_ENABLED      = true
 *        ADMIN_ORIGIN       = https://ronvave.github.io
 *   4. In this editor's console, run `generateSecret()` once to get a fresh
 *      32-byte hex secret; copy it into SHARED_SECRET and paste the same
 *      value into the admin Data-source tab.
 *   5. Deploy → New deployment → type = Web App:
 *        Description   = "Master write-back v1"
 *        Execute as    = Me (Ron Vave)
 *        Who has access = Anyone with the link
 *      Copy the /exec URL and paste it into the admin Data-source tab.
 *   6. Test with the admin's "Test connection" button.
 *
 * ── Emergency read-only switch ──
 *   Setting Script Property `WRITE_ENABLED = false` (or removing the property)
 *   causes every POST write to be rejected with `{status:'disabled'}`. `describe`
 *   and `ping` still succeed so the admin can display an explicit banner. Do
 *   NOT rely solely on disabling the Save button client-side; this server-side
 *   flag is authoritative.
 *
 * ── Auth model ──
 *   • Shared secret is in ScriptProperties (never in code, never on GitHub).
 *   • Requests carry `secret` + `clientTs` (unix ms) as JSON body or query.
 *   • Server rejects if `Math.abs(now - clientTs) > 5min` (replay guard).
 *   • Server rejects if the caller's secret doesn't match (constant-time compare).
 *   • Actor label is fixed to "Ron Vave (admin)" (approval-doc #4).
 *
 * ── Allowlist ──
 *   The mapping table below is the ONLY source of truth for what fields the
 *   webapp can write. Fields not listed are hard-rejected. Field types
 *   ('string' | 'enum' | 'int' | 'float' | 'date' | 'url') are validated per
 *   write. Enum values are checked against the `enum` array.
 *
 * ── Concurrency + conflict handling (Phase 3.4, revised) ──
 *   Every write takes a script-scoped LockService lock (30s timeout). Inside
 *   the lock, the server compares three values per field:
 *     loaded value   — what Admin V2 had when the modal opened (`oldValue`)
 *     current value  — a fresh read of the Master cell right before write
 *     intended value — what the user submitted (`newValue`)
 *   Classification (per field, independently):
 *     already_satisfied  — currentMaster == intended: silent skip, no write,
 *                           no Change Log row. Fixes the stale-loaded but
 *                           already-current case (e.g. Joeli's
 *                           "Alive / current record" → "Alive").
 *     needs_confirmation — user is changing a field to a value that
 *                           contradicts the current Master value. Server
 *                           refuses to write unless the client re-submits
 *                           the change with `overrideAuthorized: true` and
 *                           `expectedCurrent` equal to the currently
 *                           returned Master value.
 *                           Also fires for the ALWAYS_CONFIRM list
 *                           (Alive / Deceased) whenever the user changes
 *                           the value.
 *     ok                 — clean write: currentMaster == loaded, currentMaster
 *                           != intended, and either not in ALWAYS_CONFIRM or
 *                           override authorized. Writes the cell and logs.
 *     rejected           — validation failure or invalid target.
 *   `dryRun: true` runs classification only — nothing is written and no
 *   Change Log rows are appended, so the client can render a full preview
 *   before user confirmation.
 *   Batch-level `status` mirrors the field mix:
 *     ok                 — every field was ok or already_satisfied
 *     needs_confirmation — at least one needs_confirmation, no fatal reject
 *     partial            — mix of ok and rejected
 *     rejected           — every field rejected
 *
 * ── Change Log ──
 *   Every successful write appends ONE row using the real five-column schema
 *   (Ron's directive 2026-08-23):
 *     A Version       — "admin-YYYYMMDD-HHMMSS"   (per-write timestamp version)
 *     B Date          — ISO date                  (Pacific/Honolulu)
 *     C Change        — short label               (e.g. "edit: Scholars.Given Names")
 *     D Scope/Impact  — one-line summary          (actor · SID · worksheet.field: old → new)
 *     E Source        — "admin-master-webapp v1"
 *   Do not write into columns F onward. Actor / worksheet / field / verbatim
 *   old / verbatim new all live inside column D so the sheet's actual header
 *   row (Version | Date | Change | Scope/Impact | Source) stays consistent.
 */

// ------------------------- CONFIG -----------------------------------------
var SPREADSHEET_ID_HINT = '1nJvMWLS8jnCOKtRoqdDpEW3s3j9TSAclXBO1txVFxdg';
var ACTOR_LABEL         = 'Ron Vave (admin)';
var SOURCE_TAG          = 'admin-master-webapp v1';
var REPLAY_WINDOW_MS    = 5 * 60 * 1000;
var LOCK_WAIT_MS        = 30 * 1000;
var TIMEZONE            = 'Pacific/Honolulu';

// Fields that ALWAYS require the user to explicitly confirm any change,
// even when the loaded and current Master values match. These are
// high-consequence status fields (drive memorial band, dashboard flags,
// etc.) so any change gets a plain-language warning per Ron 2026-08-23.
// Keyed by `<worksheet>.<field>`.
var ALWAYS_CONFIRM = {
  'Scholars.Alive / Deceased': true
};

// Full editable-field allowlist. Every writable field must appear here.
// Sheets not listed are read-only. Fields on listed sheets not listed are
// read-only. Enum values are validated against the `enum` array.
// MAPPING reflects the ACTUAL Master Google Sheet headers (verified
// 2026-08-22 against the live sheet). Field keys are the literal header
// strings including spacing and slashes. Column names come from row 4 of
// each sheet.
var MAPPING = {
  version: '1.4',
  worksheets: {
    'Scholars': {
      keyColumn: 'Scholar ID',
      headerRow: 4,
      fields: {
        // Title / Salutation is an authoritative scholar-level attribute
        // (Aug 22 approval). Blank means no title.
        'Title / Salutation':      { type: 'enum',   enum: ['Dr','Prof','Rev','Rev Dr','Mr','Mrs','Ms',''] },
        'Family Name':             { type: 'string', maxLen: 120 },
        'Given Names':             { type: 'string', maxLen: 120 },
        'Gender':                  { type: 'enum',   enum: ['Male','Female','Unknown',''] },
        // Year of Birth: four-digit year, blank when unknown. Do not infer.
        // Sheet stores as text; server accepts 4-digit strings.
        'Year of Birth':           { type: 'string', maxLen: 4, pattern: '^(\\d{4})?$' },
        // Alive / Deceased is a controlled three-value vocabulary in the sheet
        // (normalized 2026-08-22): Alive, Deceased, Unknown. A sheet-level data
        // validation enforces the same enum.
        'Alive / Deceased':        { type: 'enum',   enum: ['Alive','Deceased','Unknown',''] },
        'Retired':                 { type: 'enum',   enum: ['TRUE','FALSE',''] },
        'Medical Doctor':          { type: 'enum',   enum: ['TRUE','FALSE',''] },
        // Year of Death: four-digit year, blank for Alive or Unknown.
        // Sheet stores as text; server accepts 4-digit strings.
        'Year of Death':           { type: 'string', maxLen: 4, pattern: '^(\\d{4})?$' },
        'Paternal Confederacy':    { type: 'string', maxLen: 60 },
        'Province Paternal':       { type: 'string', maxLen: 60 },
        'District Paternal':       { type: 'string', maxLen: 80 },
        'Island Paternal':         { type: 'string', maxLen: 80 },
        'Village Paternal':        { type: 'string', maxLen: 120 },
        'Province Maternal':       { type: 'string', maxLen: 60 },
        'District Maternal':       { type: 'string', maxLen: 80 },
        'Island Maternal':         { type: 'string', maxLen: 80 },
        'Village Maternal':        { type: 'string', maxLen: 120 },
        'Vanua / Provenance Notes':{ type: 'string', maxLen: 2000 },
        'Primary Discipline / Field': { type: 'string', maxLen: 120 },
        'Current Title / Role':    { type: 'string', maxLen: 240 },
        'Current Institution':     { type: 'string', maxLen: 200 },
        'Institution Country':     { type: 'string', maxLen: 80 },
        'Current Department / Unit':{ type: 'string', maxLen: 200 },
        'Current PG Status':       { type: 'string', maxLen: 120 },
        'Current Profile URL':     { type: 'url',    maxLen: 500 },
        'ORCID / Researcher ID':   { type: 'string', maxLen: 200 },
        'Google Scholar URL':      { type: 'url',    maxLen: 500 },
        'Name Variants / Aliases': { type: 'string', maxLen: 500 },
        'Record Notes':            { type: 'string', maxLen: 4000 }
        // Non-editable Master computed columns intentionally OMITTED:
        //   Scholar Name, Paternal Confederacy is derived by Lookups so read-only in UI,
        //   Highest Completed Degree, Degree Episodes, International Degree Episodes,
        //   Fiji Degree Episodes, Funding Episodes, Awards Count, Gold Medals / Prizes Count,
        //   Linked Publication Count, First-Author Publication Count,
        //   Current Leadership Category, Current Leadership Level,
        //   Review Status, Roster Tier, Source Basis, BibTeX Author Match (roster),
        //   BibTeX Author Occurrences (roster).
        // These are computed/audit fields \u2014 do not expose as editable.
      }
    },
    'Positions': {
      // Positions is edited per-row; row is identified by an explicit
      // rowNumber field carried by the client (1-based sheet row).
      keyColumn: 'Scholar ID',
      headerRow: 4,
      allowMultiRow: true,
      fields: {
        'Institution':                                  { type: 'string', maxLen: 200 },
        'Country':                                      { type: 'string', maxLen: 80 },
        'Department / Unit':                            { type: 'string', maxLen: 200 },
        'Academic / Professional Title (verbatim)':     { type: 'string', maxLen: 240 },
        'Standardized Academic Rank':                   { type: 'string', maxLen: 120 },
        'Leadership Title (verbatim)':                  { type: 'string', maxLen: 240 },
        'Standardized Leadership Category':             { type: 'string', maxLen: 120 },
        'Leadership Level':                             { type: 'string', maxLen: 60 },
        'Role Status':                                  { type: 'string', maxLen: 60 },
        'Start Year':                                   { type: 'int',    min: 1900, max: 2100, nullable: true },
        'End Year':                                     { type: 'int',    min: 1900, max: 2100, nullable: true },
        'Source URL':                                   { type: 'url',    maxLen: 500 },
        'Evidence / Notes':                             { type: 'string', maxLen: 2000 },
        'Last Verified':                                { type: 'string', maxLen: 60 },
        'Public Display Approved':                      { type: 'enum',   enum: ['TRUE','FALSE',''] }
      }
    },
    'Graduate Degrees': {
      keyColumn: 'Scholar ID',
      headerRow: 4,
      allowMultiRow: true,
      fields: {
        // Admin "Masters by course work" tick box (js/admin-coursework.js).
        'Study Mode':                  { type: 'string', maxLen: 80 },
        // Sheet-observed values: 'Master\u0027s' and 'PhD/Doctorate'. Keep
        // string to avoid rejecting existing rows.
        'Degree Stage':                { type: 'string', maxLen: 60 },
        'Degree / Qualification':      { type: 'string', maxLen: 200 },
        'Field / Discipline':          { type: 'string', maxLen: 200 },
        'C_Uni name':                  { type: 'string', maxLen: 200 },
        'O_Uni name':                  { type: 'string', maxLen: 200 },
        'Country':                     { type: 'string', maxLen: 80 },
        'International from Fiji?':    { type: 'enum',   enum: ['Yes','No','Unknown',''] },
        'City':                        { type: 'string', maxLen: 120 },
        'Region':                      { type: 'string', maxLen: 120 },
        'Year / Status':               { type: 'string', maxLen: 60 },
        'Completion Status':           { type: 'string', maxLen: 120 },
        'Thesis / Research Title':     { type: 'string', maxLen: 500 },
        'Thesis / Repository URL':     { type: 'url',    maxLen: 500 },
        'Evidence URL 1':              { type: 'url',    maxLen: 500 },
        'Evidence URL 2':              { type: 'url',    maxLen: 500 },
        'Verification':                { type: 'string', maxLen: 2000 },
        'Notes':                       { type: 'string', maxLen: 2000 },
        'Start Year':                  { type: 'int',    min: 1900, max: 2100, nullable: true },
        'Finish / Completion Year':    { type: 'int',    min: 1900, max: 2100, nullable: true },
        'Duration (years)':            { type: 'string', maxLen: 40 },
        'Study Date Evidence / Notes': { type: 'string', maxLen: 2000 }
      }
    }
  }
};

// ------------------------- ENTRY POINTS -----------------------------------

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = params.action || 'ping';
    if (!checkAuth_(params)) return jsonOut_({ status: 'unauthorized' }, 401);
    if (action === 'describe') {
      return jsonOut_({ status: 'ok', mapping: MAPPING, writeEnabled: writeEnabled_(), actor: ACTOR_LABEL });
    }
    if (action === 'ping') {
      return jsonOut_({ status: 'ok', pong: true, writeEnabled: writeEnabled_(), actor: ACTOR_LABEL, tz: TIMEZONE, spreadsheetId: SPREADSHEET_ID_HINT, news: FIJI_NEWS_VERSION, events: typeof VL_EVENT_VERSION !== 'undefined' ? VL_EVENT_VERSION : '' });
    }
    if (action === 'readScholar') {
      return handleReadScholar_(params);
    }
    if (action === 'readRows') {
      return handleReadRows_(params);
    }
    if (action === 'readChangeLog') {
      return handleReadChangeLog_(params);
    }
    if (action === 'readPublicationGeographySubmissions') {
      return handleReadPublicationGeographySubmissions_(params);
    }
    if (action === 'readScholarProfileSubmissions') {
      return handleReadScholarProfileSubmissions_(params);
    }
    if (action === 'readScholarSubmissionAttachment') {
      return handleReadScholarSubmissionAttachment_(params);
    }
    if (action === 'readEditAccessRequests') return handleReadEditAccessRequests_(params);
    if (action === 'readNewsSubmissions') return fijiNewsRead_(params);
    if (action === 'previewNewsLink') return fijiNewsPreview_(params);
    return jsonOut_({ status: 'bad_request', reason: 'unknown-action' }, 400);
  } catch (err) {
    return jsonOut_({ status: 'error', error: String(err && err.message || err) }, 500);
  }
}

// ------------------------- READ HANDLERS ----------------------------------

function handleReadScholar_(params) {
  var sid = String(params.scholarId || '').trim();
  if (!sid) return jsonOut_({ status: 'bad_request', reason: 'missing-scholarId' }, 400);
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID_HINT);
  var wsCfg = MAPPING.worksheets['Scholars'];
  var sheet = ss.getSheetByName('Scholars');
  if (!sheet) return jsonOut_({ status: 'error', error: 'Scholars sheet not found' }, 500);
  var info = locateRow_(sheet, wsCfg, { scholarId: sid });
  if (!info.ok) return jsonOut_({ status: 'not_found', reason: info.reason });
  var lastCol = sheet.getLastColumn();
  var rowValues = sheet.getRange(info.row, 1, 1, lastCol).getValues()[0] || [];
  var headerVals = sheet.getRange(wsCfg.headerRow || 4, 1, 1, lastCol).getValues()[0] || [];
  var row = {};
  for (var i = 0; i < headerVals.length; i++) {
    var h = String(headerVals[i] || '').trim();
    if (h) row[h] = normalizeForRead_(rowValues[i]);
  }
  return jsonOut_({ status: 'ok', worksheet: 'Scholars', scholarId: sid, rowNumber: info.row, fields: row, serverTs: Date.now() });
}

function handleReadRows_(params) {
  var ws = String(params.worksheet || '').trim();
  var sid = String(params.scholarId || '').trim();
  if (!ws || !MAPPING.worksheets[ws]) return jsonOut_({ status: 'bad_request', reason: 'worksheet-not-allowed' }, 400);
  if (!sid) return jsonOut_({ status: 'bad_request', reason: 'missing-scholarId' }, 400);
  var wsCfg = MAPPING.worksheets[ws];
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID_HINT);
  var sheet = ss.getSheetByName(ws);
  if (!sheet) return jsonOut_({ status: 'error', error: ws + ' sheet not found' }, 500);
  var headerRow = wsCfg.headerRow || 1;
  var lastCol = sheet.getLastColumn();
  var lastRow = sheet.getLastRow();
  var headerVals = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0] || [];
  var keyIdx = -1;
  for (var j = 0; j < headerVals.length; j++) {
    if (String(headerVals[j] || '').trim() === wsCfg.keyColumn) { keyIdx = j; break; }
  }
  if (keyIdx < 0) return jsonOut_({ status: 'error', error: 'key-column-missing' }, 500);
  var rows = [];
  if (lastRow > headerRow) {
    var all = sheet.getRange(headerRow + 1, 1, lastRow - headerRow, lastCol).getValues();
    for (var r = 0; r < all.length; r++) {
      if (String(all[r][keyIdx] || '').trim() !== sid) continue;
      var obj = {};
      for (var k = 0; k < headerVals.length; k++) {
        var h = String(headerVals[k] || '').trim();
        if (h) obj[h] = normalizeForRead_(all[r][k]);
      }
      rows.push({ rowNumber: headerRow + 1 + r, fields: obj });
    }
  }
  return jsonOut_({ status: 'ok', worksheet: ws, scholarId: sid, rows: rows, serverTs: Date.now() });
}

function handleReadChangeLog_(params) {
  var limit = Math.min(parseInt(params.limit, 10) || 50, 500);
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID_HINT);
  var sheet = ss.getSheetByName('Change Log');
  if (!sheet) return jsonOut_({ status: 'ok', rows: [] });
  var lastRow = sheet.getLastRow();
  var headerRow = 4;
  if (lastRow <= headerRow) return jsonOut_({ status: 'ok', rows: [] });
  var take = Math.min(limit, lastRow - headerRow);
  var startRow = lastRow - take + 1;
  // Read A–J so legacy rows with polluted F–J are still surfaced verbatim.
  // New rows written by the strict 5-column writer only fill A–E, and F–J
  // will be blank; we then parse actor / worksheet / field / old → new from
  // the folded Scope/Impact string.
  var vals = sheet.getRange(startRow, 1, take, 10).getValues();
  var rows = [];
  for (var i = vals.length - 1; i >= 0; i--) {
    var v = vals[i];
    var scope = normalizeForRead_(v[3]);
    // Prefer legacy per-column fields when present (pre-2026-08-23 rows);
    // fall back to parsing the folded Scope/Impact for new rows.
    var legacyActor = normalizeForRead_(v[5]);
    var parsed = parseFoldedScope_(scope);
    rows.push({
      rowNumber: startRow + i,
      version:  normalizeForRead_(v[0]),
      date:     normalizeForRead_(v[1]),
      change:   normalizeForRead_(v[2]),
      scope:    scope,
      source:   normalizeForRead_(v[4]),
      actor:    legacyActor || parsed.actor || '',
      worksheet: normalizeForRead_(v[6]) || parsed.worksheet || '',
      field:    normalizeForRead_(v[7]) || parsed.field || '',
      oldValue: normalizeForRead_(v[8]) || parsed.oldValue || '',
      newValue: normalizeForRead_(v[9]) || parsed.newValue || ''
    });
  }
  return jsonOut_({ status: 'ok', rows: rows, serverTs: Date.now() });
}

// Best-effort parser for the folded Scope/Impact column written by the new
// strict five-column Change Log writer. Format is:
//   "<actor> · <SID> · <worksheet>.<field>: <old> → <new>"
// If the scope doesn't match this pattern (e.g. structural rows like
// "Structural insert of Year of Birth") returns empty strings so the reader
// can still render the row without pretending to know internal fields.
function parseFoldedScope_(scope) {
  var out = { actor: '', worksheet: '', field: '', oldValue: '', newValue: '' };
  if (!scope) return out;
  var s = String(scope);
  // Split on the arrow first — anything after is newValue.
  var arrowIdx = s.indexOf(' → ');
  if (arrowIdx < 0) return out;
  var newValue = s.substring(arrowIdx + 3);
  var before = s.substring(0, arrowIdx);
  // Then split by "· " from the left three times: actor · sid · wsfield: old
  var parts = before.split(' · ');
  if (parts.length < 3) return out;
  var actor = parts[0];
  var wsFieldOld = parts.slice(2).join(' · '); // rejoin in case field contained ·
  var colonIdx = wsFieldOld.indexOf(': ');
  if (colonIdx < 0) return out;
  var wsField = wsFieldOld.substring(0, colonIdx);
  var oldValue = wsFieldOld.substring(colonIdx + 2);
  var dotIdx = wsField.indexOf('.');
  var worksheet = dotIdx < 0 ? wsField : wsField.substring(0, dotIdx);
  var field     = dotIdx < 0 ? ''       : wsField.substring(dotIdx + 1);
  out.actor     = actor;
  out.worksheet = worksheet;
  out.field     = field;
  out.oldValue  = oldValue;
  out.newValue  = newValue;
  return out;
}

function normalizeForRead_(v) {
  if (v == null) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TIMEZONE, 'yyyy-MM-dd');
  return v;
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (parseErr) {
    return jsonOut_({ status: 'bad_request', reason: 'invalid-json' }, 400);
  }
  try {
    var action = body.action || 'write';
    // Public scholar geography submission is authenticated by the scholar's opaque 40-hex share token, not the Admin shared secret.
    if (action === 'submitPublicationGeography') return handlePublicPublicationGeographySubmission_(body);
    if (action === 'submitScholarProfileUpdate') return handlePublicScholarProfileSubmission_(body);
    // Edit access (edit-access.gs): request a private link, or open the verified form.
    if (action === 'submitEditAccessRequest') return handleSubmitEditAccessRequest_(body);
    if (action === 'readVerifiedProfile') return handleReadVerifiedProfile_(body);
    // Public Panel A3 "Share a story" link: no secret; honeypot, timing and daily limits apply.
    if (action === 'submitNewsStory') return fijiNewsSubmit_(body);
    if (!checkAuth_(body)) return jsonOut_({ status: 'unauthorized' }, 401);
    if (!writeEnabled_()) return jsonOut_({ status: 'disabled', reason: 'WRITE_ENABLED=false' }, 423);
    if (action === 'write') return handleWrite_(body);
    if (action === 'resolvePublicationGeographySubmission') return handleResolvePublicationGeographySubmission_(body);
    if (action === 'resolveScholarProfileSubmission') return handleResolveScholarProfileSubmission_(body);
    if (action === 'resolveNewsSubmission') return fijiNewsResolve_(body);
    if (action === 'banScholarSubmitter') return handleBanScholarSubmitter_(body);
    if (action === 'resolveEditAccessRequest') return handleResolveEditAccessRequest_(body);
    if (action === 'createOwnerEditLink') return handleCreateOwnerEditLink_(body);
    if (action === 'ping')  return jsonOut_({ status: 'ok', pong: true, writeEnabled: true });
    return jsonOut_({ status: 'bad_request', reason: 'unknown-action' }, 400);
  } catch (err) {
    return jsonOut_({ status: 'error', error: String(err && err.message || err) }, 500);
  }
}

// ------------------------- WRITE HANDLER ----------------------------------

/**
 * Body shape:
 *   {
 *     secret:  "…64 hex chars…",
 *     clientTs: 1724369100000,
 *     dryRun:  true | false,          // default false; true = classify only
 *     changes: [
 *       { worksheet: "Scholars", scholarId: "ITK-S0315", field: "Given Names",
 *         oldValue: "Joeli", newValue: "Joeli ",
 *         overrideAuthorized: false,  // optional; user confirmed override
 *         expectedCurrent: "Alive"    // required with overrideAuthorized
 *       },
 *       { worksheet: "Positions", scholarId: "ITK-S0195", rowNumber: 27,
 *         field: "Standardized Academic Rank", oldValue: "Prof", newValue: "Professor" }
 *     ]
 *   }
 *
 * Response shape:
 *   {
 *     status: "ok" | "partial" | "needs_confirmation" | "rejected",
 *     dryRun: true | false,
 *     results: [
 *       { index: 0, status: "ok",                 change: {...}, writtenAt: "..." },
 *       { index: 1, status: "already_satisfied",  change: {...}, currentValue: "..." },
 *       { index: 2, status: "needs_confirmation", change: {...}, currentValue: "...",
 *                   loadedValue: "...", intendedValue: "...", reason: "override-required" },
 *       { index: 3, status: "rejected",           change: {...}, reason: "..." }
 *     ],
 *     writeEnabled: true,
 *     serverTs: 1724369101234
 *   }
 */
function handleWrite_(body) {
  var changes = Array.isArray(body.changes) ? body.changes : [];
  if (!changes.length) return jsonOut_({ status: 'bad_request', reason: 'no-changes' }, 400);
  var dryRun = body.dryRun === true;

  var ss = SpreadsheetApp.openById(SPREADSHEET_ID_HINT);
  var lock = LockService.getScriptLock();
  var haveLock = lock.tryLock(LOCK_WAIT_MS);
  if (!haveLock) return jsonOut_({ status: 'busy', reason: 'lock-timeout' }, 503);

  var results = [];
  var counts = { ok: 0, already_satisfied: 0, needs_confirmation: 0, rejected: 0 };
  try {
    for (var i = 0; i < changes.length; i++) {
      var c = changes[i] || {};
      var r = (c && c.op === 'appendRow') ? vlAppendPositionRow_(ss, c, dryRun) : applyOneChange_(ss, c, dryRun);
      r.index = i;
      r.change = c;
      results.push(r);
      if (counts[r.status] != null) counts[r.status]++;
    }
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }

  var overall;
  if (counts.rejected === results.length)               overall = 'rejected';
  else if (counts.needs_confirmation > 0)               overall = 'needs_confirmation';
  else if (counts.rejected > 0 && counts.ok > 0)        overall = 'partial';
  else if (counts.rejected > 0)                         overall = 'rejected';
  else                                                  overall = 'ok';
  return jsonOut_({
    status: overall,
    dryRun: dryRun,
    results: results,
    counts: counts,
    writeEnabled: true,
    serverTs: Date.now()
  });
}

/**
 * Classify + (if not dry-run) apply one field change.
 *
 * Decision table (three-way comparison per field, per approval doc 2026-08-23):
 *
 *   currentMaster == intended                       → already_satisfied (skip; no log)
 *   Scholars.Alive / Deceased AND intended != currentMaster:
 *       overrideAuthorized && expectedCurrent==currentMaster → ok (write)
 *       otherwise                                   → needs_confirmation
 *   currentMaster == loaded AND intended != currentMaster   → ok (write)
 *   currentMaster != loaded AND intended != currentMaster (stale-load contradiction):
 *       overrideAuthorized && expectedCurrent==currentMaster → ok (write)
 *       otherwise                                   → needs_confirmation
 *
 * The old blanket `conflict` status is retired: every case that used to be
 * `conflict` is now either `already_satisfied` (silent skip) or
 * `needs_confirmation` (client must re-submit with overrideAuthorized).
 */
function applyOneChange_(ss, c, dryRun) {
  var ws = c.worksheet, sid = c.scholarId, field = c.field;
  if (!ws || !MAPPING.worksheets[ws])   return { status: 'rejected', reason: 'worksheet-not-allowed' };
  var wsCfg = MAPPING.worksheets[ws];
  if (!field || !wsCfg.fields[field])   return { status: 'rejected', reason: 'field-not-allowed' };
  if (!sid)                             return { status: 'rejected', reason: 'missing-scholarId' };

  var fieldCfg = wsCfg.fields[field];
  var validation = validateValue_(c.newValue, fieldCfg);
  if (!validation.ok) return { status: 'rejected', reason: 'invalid-value: ' + validation.reason };
  var newValue = validation.coerced;

  var sheet = ss.getSheetByName(ws);
  if (!sheet) return { status: 'rejected', reason: 'worksheet-not-found' };

  var rowInfo = locateRow_(sheet, wsCfg, c);
  if (!rowInfo.ok) return { status: 'rejected', reason: rowInfo.reason };
  var col = rowInfo.headers[field];
  if (!col) return { status: 'rejected', reason: 'field-header-not-found' };

  var currentRaw    = sheet.getRange(rowInfo.row, col).getValue();
  var currentStr    = normalizeForCompare_(currentRaw);
  var loadedStr     = normalizeForCompare_(c.oldValue);
  var intendedStr   = normalizeForCompare_(newValue);

  var alwaysKey     = ws + '.' + field;
  var alwaysConfirm = ALWAYS_CONFIRM[alwaysKey] === true;

  // 1. Already satisfied — currentMaster == intended.
  // This is the fix for Joeli's regression: loaded="Alive / current record",
  // currentMaster="Alive", intended="Alive" → silent skip.
  if (currentStr === intendedStr) {
    return {
      status: 'already_satisfied',
      currentValue: currentStr,
      loadedValue:  loadedStr,
      intendedValue: intendedStr
    };
  }

  // 2. Genuine contradiction with current Master OR any change to an
  //    ALWAYS_CONFIRM field → needs_confirmation unless the client has
  //    explicitly authorized the override.
  var authorized = c.overrideAuthorized === true &&
                   normalizeForCompare_(c.expectedCurrent) === currentStr;
  var mustConfirm = alwaysConfirm || (currentStr !== loadedStr);
  if (mustConfirm && !authorized) {
    return {
      status: 'needs_confirmation',
      reason: alwaysConfirm ? 'always-confirm-field' : 'master-changed',
      currentValue: currentStr,
      loadedValue:  loadedStr,
      intendedValue: intendedStr
    };
  }

  // Dry-run: classify only, don't write.
  if (dryRun) {
    return {
      status: 'ok',
      willWrite: true,
      currentValue: currentStr,
      loadedValue:  loadedStr,
      intendedValue: intendedStr
    };
  }

  // 3. Clean write. Value written is the validated coerced form; Change Log
  //    records the true current old value (which may differ from what the
  //    client had loaded, e.g. after a confirmed override).
  sheet.getRange(rowInfo.row, col).setValue(newValue);
  appendChangeLog_(ss, ws, sid, field, currentStr, newValue);
  return {
    status: 'ok',
    willWrite: true,
    writtenAt: new Date().toISOString(),
    currentValue: currentStr,
    intendedValue: intendedStr
  };
}

// ------------------------- HELPERS ----------------------------------------

function locateRow_(sheet, wsCfg, c) {
  var headerRow = wsCfg.headerRow || 1;
  var lastCol = sheet.getLastColumn();
  var headerVals = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0] || [];
  var headers = Object.create(null);
  for (var j = 0; j < headerVals.length; j++) {
    var h = String(headerVals[j] || '').trim();
    if (h) headers[h] = j + 1;
  }
  var keyCol = headers[wsCfg.keyColumn];
  if (!keyCol) return { ok: false, reason: 'key-column-missing' };

  // Multi-row worksheets require an explicit rowNumber (1-based over the whole
  // sheet, i.e. what the user sees in Google Sheets). This is authoritative.
  if (wsCfg.allowMultiRow) {
    var rn = parseInt(c.rowNumber, 10);
    if (!rn || rn <= headerRow) return { ok: false, reason: 'missing-or-bad-rowNumber' };
    // Confirm the row's Scholar ID matches c.scholarId (defence in depth).
    var rowSid = String(sheet.getRange(rn, keyCol).getValue() || '').trim();
    if (rowSid !== String(c.scholarId).trim()) return { ok: false, reason: 'scholarId-does-not-match-rowNumber' };
    return { ok: true, row: rn, headers: headers };
  }

  // Single-row worksheets (Scholars): scan column for the SID.
  var lastRow = sheet.getLastRow();
  if (lastRow <= headerRow) return { ok: false, reason: 'no-data-rows' };
  var values = sheet.getRange(headerRow + 1, keyCol, lastRow - headerRow, 1).getValues();
  for (var r = 0; r < values.length; r++) {
    if (String(values[r][0] || '').trim() === String(c.scholarId).trim()) {
      return { ok: true, row: headerRow + 1 + r, headers: headers };
    }
  }
  return { ok: false, reason: 'scholarId-not-found' };
}

function validateValue_(value, cfg) {
  if (value == null) {
    if (cfg.nullable === false) return { ok: false, reason: 'null-not-allowed' };
    return { ok: true, coerced: '' };
  }
  var s = String(value);
  if (cfg.maxLen != null && s.length > cfg.maxLen) return { ok: false, reason: 'too-long' };
  if (cfg.pattern != null && s !== '' && !(new RegExp(cfg.pattern)).test(s)) return { ok: false, reason: 'pattern-mismatch' };
  if (cfg.type === 'string') return { ok: true, coerced: s };
  if (cfg.type === 'enum')   return (cfg.enum || []).indexOf(s) >= 0 ? { ok: true, coerced: s } : { ok: false, reason: 'not-in-enum' };
  if (cfg.type === 'int') {
    if (s === '') return cfg.nullable === false ? { ok: false, reason: 'blank-not-allowed' } : { ok: true, coerced: '' };
    var n = parseInt(s, 10);
    if (isNaN(n)) return { ok: false, reason: 'not-integer' };
    if (cfg.min != null && n < cfg.min) return { ok: false, reason: 'below-min' };
    if (cfg.max != null && n > cfg.max) return { ok: false, reason: 'above-max' };
    return { ok: true, coerced: n };
  }
  if (cfg.type === 'float') {
    if (s === '') return { ok: true, coerced: '' };
    var f = parseFloat(s);
    if (isNaN(f)) return { ok: false, reason: 'not-number' };
    return { ok: true, coerced: f };
  }
  if (cfg.type === 'url') {
    if (s === '') return { ok: true, coerced: '' };
    if (!/^https?:\/\//i.test(s)) return { ok: false, reason: 'url-must-start-with-http' };
    return { ok: true, coerced: s };
  }
  if (cfg.type === 'date') {
    if (s === '') return { ok: true, coerced: '' };
    var d = new Date(s);
    if (isNaN(d.getTime())) return { ok: false, reason: 'not-date' };
    return { ok: true, coerced: d };
  }
  return { ok: false, reason: 'unknown-type' };
}

function normalizeForCompare_(v) {
  if (v == null) return '';
  if (v instanceof Date) return Utilities.formatDate(v, TIMEZONE, 'yyyy-MM-dd');
  var s = String(v);
  return s.replace(/\s+$/, '').replace(/^\s+/, '');
}

function appendChangeLog_(ss, worksheet, sid, field, oldValue, newValue) {
  var sheet = ss.getSheetByName('Change Log');
  if (!sheet) return; // If someone removed the tab, silently skip logging (do not fail the write).
  var today = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  var version = 'admin-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd-HHmmss');
  var change  = 'edit: ' + worksheet + '.' + field;
  // Scope/Impact folds actor, scholar id, worksheet, field, and the exact
  // old → new values into one string. Old/new are truncated to keep the
  // cell readable; the raw values are visible in the diff preview at
  // write-time and can be reconstructed from Master history if needed.
  var scope = ACTOR_LABEL + ' · ' + sid + ' · ' + worksheet + '.' + field +
              ': ' + truncate_(oldValue, 120) + ' → ' + truncate_(newValue, 120);
  // Strict five-column write. Do not write into columns F onward.
  sheet.appendRow([version, today, change, scope, SOURCE_TAG]);
}

function truncate_(s, n) {
  s = String(s == null ? '' : s);
  if (s.length <= n) return s;
  return s.slice(0, n - 1) + '…';
}

// ------------------------- AUTH -------------------------------------------

function checkAuth_(payload) {
  var props = PropertiesService.getScriptProperties();
  var expected = props.getProperty('SHARED_SECRET') || '';
  if (!expected) return false;
  var received = String((payload && payload.secret) || '');
  if (received.length !== expected.length) return false;
  var eq = 0;
  for (var i = 0; i < expected.length; i++) eq |= (expected.charCodeAt(i) ^ received.charCodeAt(i));
  if (eq !== 0) return false;
  var clientTs = parseInt((payload && payload.clientTs), 10);
  if (!clientTs) return false;
  if (Math.abs(Date.now() - clientTs) > REPLAY_WINDOW_MS) return false;
  return true;
}

function writeEnabled_() {
  var v = PropertiesService.getScriptProperties().getProperty('WRITE_ENABLED');
  return String(v || '').toLowerCase() === 'true';
}

// ------------------------- OUTPUT -----------------------------------------

function jsonOut_(obj, code) {
  // Apps Script's HtmlOutput doesn't allow custom status codes for web apps,
  // but ContentService still returns 200. Include a `status` field so the
  // caller can inspect the semantic result.
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// ------------------------- ADMIN CONSOLE HELPERS --------------------------

/** Run once from the Apps Script editor to generate a fresh 32-byte secret. */
function generateSecret() {
  var bytes = Utilities.getUuid() + Utilities.getUuid();
  bytes = bytes.replace(/-/g, '');
  Logger.log('SHARED_SECRET = ' + bytes);
  return bytes;
}

/** Read-only diagnostic. Safe to run from the editor. */
function inspectConfig() {
  var props = PropertiesService.getScriptProperties();
  Logger.log('WRITE_ENABLED = ' + props.getProperty('WRITE_ENABLED'));
  Logger.log('SHARED_SECRET present = ' + (!!props.getProperty('SHARED_SECRET')));
  Logger.log('ADMIN_ORIGIN = ' + props.getProperty('ADMIN_ORIGIN'));
  Logger.log('Timezone = ' + TIMEZONE);
}


// ---------------- PUBLICATION GEOGRAPHY REVIEW QUEUE ----------------
var SCHOLAR_SUBMISSION_SHEET = 'Scholar Profile Submissions';
var SCHOLAR_SUBMISSION_HEADERS = ['Submission ID','Submitted At','Status','Scholar ID','Scholar Name','Submitter Name','Submitter Email','Relationship','Profile URL','Submitted Fields JSON','Structured Submission JSON','Attachments JSON','Review Notes','Reviewed By','Reviewed At','Resolution'];
var SCHOLAR_BLOCKLIST_SHEET = 'Scholar Submission Blocklist';
var SCHOLAR_BLOCKLIST_HEADERS = ['Email','Submitter Name','Banned At','Banned By','Source Submission ID','Reason','Status'];

function normalizedSubmitterEmail_(email) { return String(email || '').trim().toLowerCase(); }

function ensureScholarBlocklistSheet_(ss) {
  var sh=ss.getSheetByName(SCHOLAR_BLOCKLIST_SHEET);if(!sh)sh=ss.insertSheet(SCHOLAR_BLOCKLIST_SHEET);
  if(sh.getMaxRows()<5)sh.insertRowsAfter(sh.getMaxRows(),5-sh.getMaxRows());
  if(sh.getMaxColumns()<SCHOLAR_BLOCKLIST_HEADERS.length)sh.insertColumnsAfter(sh.getMaxColumns(),SCHOLAR_BLOCKLIST_HEADERS.length-sh.getMaxColumns());
  var current=sh.getRange(4,1,1,SCHOLAR_BLOCKLIST_HEADERS.length).getDisplayValues()[0];
  if(current.join('|')!==SCHOLAR_BLOCKLIST_HEADERS.join('|')){sh.getRange(4,1,1,SCHOLAR_BLOCKLIST_HEADERS.length).setValues([SCHOLAR_BLOCKLIST_HEADERS]);sh.setFrozenRows(4);}
  return sh;
}

function isScholarSubmitterBlocked_(ss,email){
  var target=normalizedSubmitterEmail_(email),sh=ensureScholarBlocklistSheet_(ss),last=sh.getLastRow();if(!target||last<5)return false;
  var vals=sh.getRange(5,1,last-4,7).getDisplayValues();for(var i=0;i<vals.length;i++){if(normalizedSubmitterEmail_(vals[i][0])===target&&String(vals[i][6]||'Active')!=='Lifted')return true;}return false;
}

function ensureScholarSubmissionSheet_(ss) {
  var sh = ss.getSheetByName(SCHOLAR_SUBMISSION_SHEET);
  if (!sh) sh = ss.insertSheet(SCHOLAR_SUBMISSION_SHEET);
  if (sh.getMaxRows() < 5) sh.insertRowsAfter(sh.getMaxRows(), 5 - sh.getMaxRows());
  if (sh.getMaxColumns() < SCHOLAR_SUBMISSION_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), SCHOLAR_SUBMISSION_HEADERS.length - sh.getMaxColumns());
  var current = sh.getRange(4, 1, 1, SCHOLAR_SUBMISSION_HEADERS.length).getDisplayValues()[0];
  if (current.join('|') !== SCHOLAR_SUBMISSION_HEADERS.join('|')) {
    sh.getRange(4, 1, 1, SCHOLAR_SUBMISSION_HEADERS.length).setValues([SCHOLAR_SUBMISSION_HEADERS]);
    sh.setFrozenRows(4);
  }
  return sh;
}

function scholarSubmissionFolder_(ss) {
  var props = PropertiesService.getScriptProperties();
  var saved = props.getProperty('SCHOLAR_SUBMISSION_FOLDER_ID');
  if (saved) { try { return DriveApp.getFolderById(saved); } catch (_) {} }
  var parent;
  try {
    var parents = DriveApp.getFileById(ss.getId()).getParents();
    parent = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  } catch (_) { parent = DriveApp.getRootFolder(); }
  var matches = parent.getFoldersByName('Scholar Profile Submission Uploads');
  var folder = matches.hasNext() ? matches.next() : parent.createFolder('Scholar Profile Submission Uploads');
  props.setProperty('SCHOLAR_SUBMISSION_FOLDER_ID', folder.getId());
  return folder;
}

/**
 * One-time setup for scholar-update attachments.
 * Run this function manually from the Apps Script editor as the owner, then
 * approve the requested Google Drive permission. It creates (or reuses) the
 * private upload folder beside the iTaukei Master File and remembers its ID.
 */
function authorizeScholarSubmissionStorage() {
  var ss = geoSs_();
  var folder = scholarSubmissionFolder_(ss);
  // Opening the folder alone may reuse a previously granted read-only Drive
  // scope. Create one harmless marker file so Google explicitly grants and
  // verifies the write scope that real CV/photo/thesis uploads require.
  var markerName = 'Scholar submission uploads enabled.txt';
  var existing = folder.getFilesByName(markerName);
  if (!existing.hasNext()) {
    folder.createFile(markerName, 'This file confirms that the iTaukei V2 scholar-update web app is authorised to save submitted attachments.');
  }
  Logger.log('Scholar submission upload folder ready with write access: ' + folder.getUrl());
  return folder.getUrl();
}

function safeSubmissionObject_(v, maxChars) {
  var out = v && typeof v === 'object' ? v : {};
  var text = JSON.stringify(out);
  if (text.length > maxChars) throw new Error('submission-data-too-large');
  return text;
}

function saveScholarSubmissionFiles_(ss, sid, submissionId, files) {
  if (!Array.isArray(files)) return [];
  if (files.length > 6) throw new Error('too-many-files');
  // Do not request Drive access for the common text-only submission path.
  // DriveApp requires an additional OAuth scope, and an empty attachment
  // array must not prevent an otherwise valid update reaching Admin V2.
  var actualFiles = files.filter(function(f){ return !!(f && f.data); });
  if (!actualFiles.length) return [];
  var folder = scholarSubmissionFolder_(ss), saved = [], total = 0;
  actualFiles.forEach(function (f) {
    var bytes = Utilities.base64Decode(String(f.data));
    total += bytes.length;
    if (bytes.length > 12 * 1024 * 1024 || total > 30 * 1024 * 1024) throw new Error('attachment-size-limit');
    var original = String(f.name || 'attachment').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 180);
    // The browser already standardises known uploads as
    // ITK-Sxxxx-Scholar Name-Headshot.jpg. Do not add a submission ID or a
    // second Scholar ID in front of that readable filename.
    var name = new RegExp('^'+sid.replace(/[-/\\^$*+?.()|[\]{}]/g,'\\$&')+'-', 'i').test(original) ? original : sid+'-'+original;
    var blob = Utilities.newBlob(bytes, String(f.type || 'application/octet-stream'), name);
    var file = folder.createFile(blob);
    saved.push({ field: String(f.field || 'attachment').slice(0, 80), name: name, url: file.getUrl(), size: bytes.length, type:file.getMimeType(), fileId: file.getId() });
  });
  return saved;
}

function handlePublicScholarProfileSubmission_(body) {
  var ss = geoSs_(), sid = String(body.scholarId || '').toUpperCase(), token = String(body.shareToken || '').trim();
  // Verified submissions (private link or ORCID, edit-access.gs) come from the
  // standalone update page and replace the public share-token check. The
  // private link is used up after the row is saved.
  var verified = !!(body.editToken || body.orcidSession);
  if (verified) { if (!eaVerify_(ss, { scholarId: sid, editToken: body.editToken, orcidSession: body.orcidSession })) return jsonOut_({ status:'unauthorized', reason:'verified-link-not-valid' }, 401); }
  else if (!validScholarShareToken_(ss, sid, token)) return jsonOut_({ status:'unauthorized', reason:'invalid-scholar-share-token' }, 401);
  var name = String(body.submitterName || '').trim(), email = String(body.submitterEmail || '').trim(), rel = String(body.submitterRelationship || '').trim();
  if (!name || !rel || (!verified && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) || (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return jsonOut_({ status:'bad_request', reason:'valid-name-email-and-relationship-required' }, 400);
  if (email && isScholarSubmitterBlocked_(ss,email)) return jsonOut_({status:'forbidden',reason:'submissions-from-this-email-are-blocked'},403);
  var now = new Date(), submissionId = 'SPS-' + Utilities.formatDate(now, TIMEZONE, 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().slice(0,8);
  var fieldsJson, structuredJson;
  try {
    fieldsJson = safeSubmissionObject_(body.fields, 45000);
    structuredJson = safeSubmissionObject_(body.structuredSubmission, 45000);
  } catch (err) { return jsonOut_({ status:'bad_request', reason:String(err.message || err) }, 400); }
  var attachments;
  try { attachments = saveScholarSubmissionFiles_(ss, sid, submissionId, body.files || []); }
  catch (err2) { return jsonOut_({ status:'bad_request', reason:String(err2.message || err2) }, 400); }
  var row = [submissionId, Utilities.formatDate(now,TIMEZONE,'yyyy-MM-dd HH:mm:ss'), 'Pending', sid,
    String(body.scholarName || '').slice(0,240), name.slice(0,160), email.slice(0,240), rel.slice(0,100),
    String(body.profileUrl || '').slice(0,700), fieldsJson, structuredJson, JSON.stringify(attachments), '', '', '', ''];
  var lock = LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS);
  var verifiedLabel = '';
  try {
    if (verified) { verifiedLabel = eaConsumeForSubmission_(ss, body, sid) || ''; if (!verifiedLabel) return jsonOut_({ status:'unauthorized', reason:'verified-link-not-valid' }, 401); row[7] = (rel + ' · ' + verifiedLabel).slice(0,240); }
    var sh = ensureScholarSubmissionSheet_(ss); sh.getRange(sh.getLastRow()+1,1,1,SCHOLAR_SUBMISSION_HEADERS.length).setValues([row]);
  }
  finally { lock.releaseLock(); }
  return jsonOut_({ status:'ok', submissionId:submissionId, queued:1, attachments:attachments.length, verified: verifiedLabel });
}

function handleReadScholarProfileSubmissions_(params) {
  var ss = geoSs_(), sh = ensureScholarSubmissionSheet_(ss), last = sh.getLastRow();
  if (last < 5) return jsonOut_({ status:'ok', rows:[] });
  var vals = sh.getRange(5,1,last-4,SCHOLAR_SUBMISSION_HEADERS.length).getDisplayValues(), want = String(params.status || '').trim(), rows = [];
  vals.forEach(function(r){
    if(!r[0] || (want && r[2] !== want)) return;
    var o={}; SCHOLAR_SUBMISSION_HEADERS.forEach(function(h,i){o[h]=r[i]||'';});
    o.proposedChanges = buildScholarSubmissionChanges_(ss, o);
    rows.push(o);
  });
  rows.reverse(); return jsonOut_({ status:'ok', rows:rows });
}

function findScholarSubmission_(ss,id){
  var sh=ensureScholarSubmissionSheet_(ss),last=sh.getLastRow();if(last<5)return null;
  var vals=sh.getRange(5,1,last-4,SCHOLAR_SUBMISSION_HEADERS.length).getDisplayValues();
  for(var i=0;i<vals.length;i++){if(vals[i][0]===id){var o={_row:i+5,_sheet:sh};SCHOLAR_SUBMISSION_HEADERS.forEach(function(h,j){o[h]=vals[i][j]||'';});return o;}}return null;
}

function handleReadScholarSubmissionAttachment_(params){
  var ss=geoSs_(),sub=findScholarSubmission_(ss,String(params.submissionId||'').trim());if(!sub)return jsonOut_({status:'not_found'},404);
  var fileId=String(params.fileId||'').trim(),files=parseJsonObject_(sub['Attachments JSON']);if(!Array.isArray(files))files=[];
  var allowed=null;for(var i=0;i<files.length;i++){if(String(files[i].fileId||'')===fileId){allowed=files[i];break;}}
  if(!allowed)return jsonOut_({status:'unauthorized',reason:'attachment-not-in-submission'},401);
  var file=DriveApp.getFileById(fileId),blob=file.getBlob();
  return jsonOut_({status:'ok',fileId:fileId,name:file.getName(),type:file.getMimeType(),size:blob.getBytes().length,data:Utilities.base64Encode(blob.getBytes())});
}

function handleBanScholarSubmitter_(body){
  var ss=geoSs_(),id=String(body.submissionId||'').trim(),sub=findScholarSubmission_(ss,id);if(!sub)return jsonOut_({status:'not_found'},404);
  var email=normalizedSubmitterEmail_(sub['Submitter Email']),name=String(sub['Submitter Name']||'').trim(),reason=String(body.reason||'Abusive, fraudulent, or inappropriate submission').slice(0,1000);
  if(!email)return jsonOut_({status:'bad_request',reason:'submission-email-missing'},400);
  var sh=ensureScholarBlocklistSheet_(ss),last=sh.getLastRow(),row=0;if(last>=5){var emails=sh.getRange(5,1,last-4,1).getDisplayValues();for(var i=0;i<emails.length;i++)if(normalizedSubmitterEmail_(emails[i][0])===email){row=i+5;break;}}
  var now=Utilities.formatDate(new Date(),TIMEZONE,'yyyy-MM-dd HH:mm:ss'),values=[email,name,now,String(body.bannedBy||ACTOR_LABEL).slice(0,160),id,reason,'Active'];
  if(row)sh.getRange(row,1,1,values.length).setValues([values]);else sh.getRange(sh.getLastRow()+1,1,1,values.length).setValues([values]);
  if(sub.Status==='Pending')sub._sheet.getRange(sub._row,3).setValue('Rejected');
  sub._sheet.getRange(sub._row,13,1,4).setValues([[reason,String(body.bannedBy||ACTOR_LABEL).slice(0,160),now,'Submitter banned; submission rejected; no unchecked changes applied.']]);
  appendChangeLog_(ss,SCHOLAR_BLOCKLIST_SHEET,sub['Scholar ID'],id,'Allowed','Banned '+email);return jsonOut_({status:'ok',email:email,banned:true});
}

function parseJsonObject_(text) {
  try { var v=JSON.parse(String(text||'')); return v && typeof v==='object' ? v : {}; }
  catch (_) { return {}; }
}

function scholarSubmissionFieldSpecs_() {
  return [
    {key:'salutation',label:'Title / salutation',ws:'Scholars',field:'Title / Salutation',clean:function(v){return String(v||'').replace(/\.$/,'');}},
    {key:'gender',label:'Gender',ws:'Scholars',field:'Gender'},
    {key:'paternal_province',label:'Paternal province',ws:'Scholars',field:'Province Paternal'},
    {key:'paternal_district',label:'Paternal district',ws:'Scholars',field:'District Paternal'},
    {key:'paternal_village',label:'Paternal village',ws:'Scholars',field:'Village Paternal'},
    {key:'paternal_island',label:'Paternal island',ws:'Scholars',field:'Island Paternal'},
    {key:'maternal_province',label:'Maternal province',ws:'Scholars',field:'Province Maternal'},
    {key:'maternal_district',label:'Maternal district',ws:'Scholars',field:'District Maternal'},
    {key:'maternal_village',label:'Maternal village',ws:'Scholars',field:'Village Maternal'},
    {key:'maternal_island',label:'Maternal island',ws:'Scholars',field:'Island Maternal'},
    {key:'title',label:'Professional title',ws:'Scholars',field:'Current Title / Role'},
    {key:'institution',label:'Current institution',ws:'Scholars',field:'Current Institution'},
    {key:'department',label:'Department / unit',ws:'Scholars',field:'Current Department / Unit'},
    {key:'profile_url',label:'Current profile URL',ws:'Scholars',field:'Current Profile URL'},
    {key:'google_scholar_url',label:'Google Scholar URL',ws:'Scholars',field:'Google Scholar URL'},
    {key:'orcid_url',label:'ORCID / Researcher ID',ws:'Scholars',field:'ORCID / Researcher ID'},
    {key:'retired',label:'Retired',ws:'Scholars',field:'Retired',clean:function(v){return /^(yes|on|true|1)$/i.test(String(v||'').trim())?'TRUE':'FALSE';}},
    {key:'masters_university',label:'Master\'s university',ws:'Graduate Degrees',field:'C_Uni name',stage:'master'},
    {key:'masters_country',label:'Master\'s country',ws:'Graduate Degrees',field:'Country',stage:'master'},
    {key:'masters_year',label:'Master\'s completion year',ws:'Graduate Degrees',field:'Finish / Completion Year',stage:'master'},
    {key:'masters_thesis_url',label:'Master\'s thesis / degree URL',ws:'Graduate Degrees',field:'Thesis / Repository URL',stage:'master'},
    {key:'phd_university',label:'PhD university',ws:'Graduate Degrees',field:'C_Uni name',stage:'phd'},
    {key:'phd_country',label:'PhD country',ws:'Graduate Degrees',field:'Country',stage:'phd'},
    {key:'phd_year',label:'PhD completion year',ws:'Graduate Degrees',field:'Finish / Completion Year',stage:'phd'},
    {key:'phd_thesis_url',label:'PhD thesis / degree URL',ws:'Graduate Degrees',field:'Thesis / Repository URL',stage:'phd'}
  ];
}

// Update info form: "Positions shown on your profile" (2026-10-28).
// Each changed tick box arrives as position_show__<Position ID> = Yes (show) or
// No / blank (hide). Proposes Positions!'Public Display Approved' = TRUE / FALSE
// for that row. A blank cell already counts as shown, so ticking a blank row
// proposes nothing.
function positionDisplayChanges_(ss, sid, fields, includeRecorded) {
  var keys = Object.keys(fields || {}).filter(function (k) { return /^position_show__/.test(k); });
  if (!keys.length) return [];
  var sh = ss.getSheetByName('Positions'), out = [];
  var headers = sh ? sh.getRange(4, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h || '').trim(); }) : [];
  var idCol = headers.indexOf('Position ID'), sidCol = headers.indexOf('Scholar ID'), pdaCol = headers.indexOf('Public Display Approved');
  var titleCol = headers.indexOf('Academic / Professional Title (verbatim)'), leadCol = headers.indexOf('Leadership Title (verbatim)'), instCol = headers.indexOf('Institution');
  var last = sh ? sh.getLastRow() : 0, vals = (sh && last >= 5) ? sh.getRange(5, 1, last - 4, headers.length).getDisplayValues() : [];
  keys.forEach(function (key) {
    var pid = key.slice('position_show__'.length).trim(), show = /^(yes|on|true|1|show)$/i.test(String(fields[key] || '').trim());
    var proposed = show ? 'TRUE' : 'FALSE', label = 'Show position on profile: ' + pid, current = '', rowNumber = null, writable = true, reason = '';
    var idx = -1;
    if (!sh || idCol < 0 || sidCol < 0) { writable = false; reason = 'Positions sheet not found'; }
    else if (pdaCol < 0) { writable = false; reason = "Master field 'Public Display Approved' not found"; }
    else {
      for (var i = 0; i < vals.length; i++) { if (String(vals[i][idCol]).trim() === pid) { idx = i; break; } }
      if (idx < 0) { writable = false; reason = 'Position not found in Master'; }
      else if (String(vals[idx][sidCol]).trim() !== sid) { writable = false; reason = 'Position belongs to another scholar'; }
      else {
        var r = vals[idx], t = [r[titleCol] || r[leadCol] || '', r[instCol] || ''].filter(String).join(', ');
        if (t) label = 'Show position on profile: ' + t + ' (' + pid + ')';
        rowNumber = idx + 5; current = String(r[pdaCol] || '').trim().toUpperCase();
        if (sh.getRange(rowNumber, pdaCol + 1).getFormula()) { writable = false; reason = 'Computed field; update its source field in Master'; }
      }
    }
    // Blank and TRUE both mean shown.
    var shownNow = !/^(FALSE|NO|N|0)$/.test(current), alreadyRecorded = shownNow === show;
    if (alreadyRecorded && !includeRecorded) return;
    out.push({ alreadyRecorded: alreadyRecorded, currentDisplayValue: current ? current + (shownNow ? ' (shown)' : ' (hidden)') : 'Blank (shown)',
      key: key, label: label, worksheet: 'Positions', field: 'Public Display Approved', rowNumber: rowNumber,
      currentValue: current, newValue: proposed, writable: writable, reason: reason });
  });
  return out;
}

// Update info form: editable positions (2026-12-14).
//   position_edit__<Position ID>__<title|inst|start|end|cur> = new value
//   position_new__<n>__<title|inst|start|end|cur>            = a new position
// Edits propose single-cell changes on that Positions row; a new position
// proposes one appendRow change (positions-append.gs) for Admin to approve.
var POS_EDIT_FIELDS = { title: 'Academic / Professional Title (verbatim)', inst: 'Institution', start: 'Start Year', end: 'End Year', cur: 'Role Status' };
var POS_EDIT_LABELS = { title: 'Position title', inst: 'Institution', start: 'Start year', end: 'End year', cur: 'Current / past' };
function posCurValue_(v) { return /^(yes|on|true|1)$/i.test(String(v || '').trim()) ? 'Current' : 'Historical'; }
function positionEditChanges_(ss, sid, fields) {
  var keys = Object.keys(fields || {}), edits = {}, adds = {};
  keys.forEach(function (k) {
    var m = k.match(/^position_edit__(.+)__(title|inst|start|end|cur)$/);
    if (m) { (edits[m[1]] = edits[m[1]] || {})[m[2]] = String(fields[k] == null ? '' : fields[k]).trim(); return; }
    m = k.match(/^position_new__(\d+)__(title|inst|start|end|cur)$/);
    if (m) (adds[m[1]] = adds[m[1]] || {})[m[2]] = String(fields[k] == null ? '' : fields[k]).trim();
  });
  if (!Object.keys(edits).length && !Object.keys(adds).length) return [];
  var sh = ss.getSheetByName('Positions'), out = [];
  var headers = sh ? sh.getRange(4, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h || '').trim(); }) : [];
  var idCol = headers.indexOf('Position ID'), sidCol = headers.indexOf('Scholar ID');
  var last = sh ? sh.getLastRow() : 0, vals = (sh && last >= 5) ? sh.getRange(5, 1, last - 4, headers.length).getDisplayValues() : [];
  Object.keys(edits).forEach(function (pid) {
    var idx = -1; for (var i = 0; i < vals.length; i++) if (String(vals[i][idCol]).trim() === pid) { idx = i; break; }
    var bad = idx < 0 ? 'Position not found in Master' : (String(vals[idx][sidCol]).trim() !== sid ? 'Position belongs to another scholar' : '');
    var r = idx >= 0 ? vals[idx] : [], tc = headers.indexOf(POS_EDIT_FIELDS.title), ic = headers.indexOf('Institution');
    var name = [r[tc] || '', r[ic] || ''].filter(String).join(', ') || pid;
    Object.keys(edits[pid]).forEach(function (f) {
      var col = headers.indexOf(POS_EDIT_FIELDS[f]), current = col >= 0 && idx >= 0 ? String(r[col] || '').trim() : '';
      var proposed = edits[pid][f];
      if (f === 'cur') {
        proposed = posCurValue_(proposed);
        if ((proposed === 'Current') === /^current/i.test(current)) return;   // no real change
      } else if (normalizeForCompare_(current) === normalizeForCompare_(proposed)) return;
      if (/^(start|end)$/.test(f) && proposed && !/^\d{4}$/.test(proposed)) { out.push({ key: 'position_edit__' + pid + '__' + f, label: 'Position ' + name + ': ' + POS_EDIT_LABELS[f], worksheet: 'Positions', field: POS_EDIT_FIELDS[f], currentValue: current, newValue: proposed, writable: false, reason: 'Year must be four digits' }); return; }
      var writable = !bad && col >= 0, reason = bad || (col < 0 ? 'Master field not found' : '');
      if (writable && sh.getRange(idx + 5, col + 1).getFormula()) { writable = false; reason = 'Computed field; update its source field in Master'; }
      out.push({ key: 'position_edit__' + pid + '__' + f, label: 'Position ' + name + ' (' + pid + '): ' + POS_EDIT_LABELS[f], worksheet: 'Positions',
        field: POS_EDIT_FIELDS[f], rowNumber: idx >= 0 ? idx + 5 : null, currentValue: current, newValue: proposed, writable: writable, reason: reason });
    });
  });
  Object.keys(adds).sort(function (a, b) { return a - b; }).forEach(function (n) {
    var a = adds[n]; if (!a.title) return;
    var f = { 'Academic / Professional Title (verbatim)': a.title, 'Role Status': posCurValue_(a.cur), 'Public Display Approved': 'TRUE' };
    if (a.inst) f['Institution'] = a.inst;
    var ok = true, reason = '';
    ['start', 'end'].forEach(function (k) { if (a[k]) { if (/^\d{4}$/.test(a[k])) f[POS_EDIT_FIELDS[k]] = a[k]; else { ok = false; reason = 'Year must be four digits'; } } });
    var years = a.start ? (a.start + (a.end ? '\u2013' + a.end : (f['Role Status'] === 'Current' ? '\u2013present' : ''))) : '';
    var summary = [a.title, a.inst, years].filter(String).join(' \u00b7 ');
    out.push({ key: 'position_new__' + n, label: 'Add a new position', worksheet: 'Positions', op: 'appendRow', fields: f,
      currentValue: '(new position)', newValue: summary, writable: ok, reason: reason });
  });
  return out;
}

function buildScholarSubmissionChanges_(ss, submission) {
  var fields=parseJsonObject_(submission['Submitted Fields JSON']), structured=parseJsonObject_(submission['Structured Submission JSON']), changedOnly=structured.changedFieldsOnly===true, sid=String(submission['Scholar ID']||''), out=[];
  var scholarSheet=ss.getSheetByName('Scholars'), scholarCfg=MAPPING.worksheets.Scholars, scholarInfo=locateRow_(scholarSheet,scholarCfg,{scholarId:sid});
  var gradSheet=ss.getSheetByName('Graduate Degrees'), gradRows={};
  if(gradSheet){
    var lastCol=gradSheet.getLastColumn(), headers=gradSheet.getRange(4,1,1,lastCol).getDisplayValues()[0], sidCol=headers.indexOf('Scholar ID')+1, stageCol=headers.indexOf('Degree Stage')+1, last=gradSheet.getLastRow();
    if(sidCol&&stageCol&&last>=5){var vals=gradSheet.getRange(5,1,last-4,lastCol).getDisplayValues();vals.forEach(function(r,i){if(String(r[sidCol-1])!==sid)return;var stage=String(r[stageCol-1]||'').toLowerCase();if(!gradRows.master&&/master/.test(stage))gradRows.master={row:i+5,headers:headers};if(!gradRows.phd&&/(phd|doctor)/.test(stage))gradRows.phd={row:i+5,headers:headers};});}
  }
  scholarSubmissionFieldSpecs_().forEach(function(spec){
    if(!Object.prototype.hasOwnProperty.call(fields,spec.key))return;
    var proposed=spec.clean?spec.clean(fields[spec.key]):String(fields[spec.key]==null?'':fields[spec.key]).trim();
    // Older submissions sent every form control and therefore cannot
    // distinguish an untouched empty control from a deliberate clear. The
    // safe review behaviour is to suppress legacy blank clears.
    if(!changedOnly && proposed==='')return;
    var current='',rowNumber=null,writable=true,reason='';
    if(spec.ws==='Scholars'){
      if(!scholarInfo.ok){writable=false;reason=scholarInfo.reason||'scholar-not-found';}
      else {var col=scholarInfo.headers[spec.field];if(!col){writable=false;reason='Master field not found';}else current=normalizeForRead_(scholarSheet.getRange(scholarInfo.row,col).getValue());if(spec.key==='retired')current=(current===true||/^true$/i.test(String(current)))?'TRUE':'FALSE';}
    } else {
      var degree=gradRows[spec.stage];
      if(!degree){writable=false;reason='No existing '+spec.stage+' degree row in Master';}
      else {var dcol=degree.headers.indexOf(spec.field)+1;if(!dcol){writable=false;reason='Master field not found';}else{rowNumber=degree.row;current=normalizeForRead_(gradSheet.getRange(degree.row,dcol).getValue());}}
    }
    // Public forms display Master sentinel values such as "Unclassified" as
    // an empty control. Treat those as equivalent, particularly for legacy
    // submissions made before the browser began sending changed fields only.
    var currentCompare=/^(unclassified|unknown|n\/a|na|-)$/i.test(String(current||'').trim())?'':current;
    if(normalizeForCompare_(currentCompare)===normalizeForCompare_(proposed))return;
    out.push({key:spec.key,label:spec.label,worksheet:spec.ws,field:spec.field,rowNumber:rowNumber,currentValue:current,newValue:proposed,writable:writable,reason:reason});
  });
  positionDisplayChanges_(ss, sid, fields, false).forEach(function (c) { out.push(c); });
  positionEditChanges_(ss, sid, fields).forEach(function (c) { out.push(c); });
  // These are deliberately retained as visible manual-review changes because
  // they live in the GitHub enrichment sidecar, not in a Master Sheet column.
  // Sidecar URLs cannot be compared with the Master sheet. New submissions
  // contain them only when edited, but legacy submissions contained every
  // prefilled field. Hide them for legacy rows rather than claiming a change.
  if(changedOnly){
    [{key:'institution_url',label:'Institution URL'},{key:'department_url',label:'Department URL'}].forEach(function(spec){
      if(Object.prototype.hasOwnProperty.call(fields,spec.key))out.push({key:spec.key,label:spec.label,currentValue:'Stored outside Master',newValue:String(fields[spec.key]||'').trim(),writable:false,reason:'Sidecar field — apply through the normal scholar editor'});
    });
  }
  return out;
}

function handleResolveScholarProfileSubmission_(body) {
  var id=String(body.submissionId||'').trim(), decision=String(body.decision||'').toLowerCase();
  if(!id || ['reviewed','reject'].indexOf(decision)<0) return jsonOut_({status:'bad_request',reason:'invalid-resolution'},400);
  var ss=geoSs_(), sh=ensureScholarSubmissionSheet_(ss), last=sh.getLastRow(), found=0;
  if(last>=5){var ids=sh.getRange(5,1,last-4,3).getDisplayValues();for(var i=0;i<ids.length;i++){if(ids[i][0]===id){found=i+5;if(ids[i][2]!=='Pending')return jsonOut_({status:'bad_request',reason:'already-resolved'},409);break;}}}
  if(!found)return jsonOut_({status:'not_found'},404);
  var now=Utilities.formatDate(new Date(),TIMEZONE,'yyyy-MM-dd HH:mm:ss'), notes=String(body.reviewNotes||'').slice(0,1500), reviewer=String(body.reviewedBy||ACTOR_LABEL).slice(0,160);
  var status=decision==='reviewed'?'Reviewed':'Rejected', resolution=decision==='reviewed'?'Reviewed in Admin V2; apply verified changes through the scholar editor.':'Rejected; no Master-file changes made.';
  var lock=LockService.getScriptLock();lock.waitLock(LOCK_WAIT_MS);try{sh.getRange(found,3).setValue(status);sh.getRange(found,13,1,4).setValues([[notes,reviewer,now,resolution]]);appendChangeLog_(ss,SCHOLAR_SUBMISSION_SHEET,'',id,'Pending',status);}finally{lock.releaseLock();}
  return jsonOut_({status:'ok',decision:decision});
}

var GEO_SUBMISSION_SHEET = 'Publication Geography Submissions';
var GEO_SUBMISSION_HEADERS = ['Submission ID','Submitted At','Status','Scholar ID','Scholar Name','Submitter Name','Submitter Email','Relationship','Profile URL','Publication Key','Publication Title','Year','Existing Fiji Provinces','Proposed Fiji Provinces','Proposed Pacific Countries','Proposed Other Countries','Review Notes','Reviewed By','Reviewed At','Resolution'];

function geoSs_(){ return SpreadsheetApp.openById(SPREADSHEET_ID_HINT); }
function cleanGeoList_(v){ if (!Array.isArray(v)) return []; var out=[]; v.forEach(function(x){x=String(x||'').trim(); if(x && out.indexOf(x)<0) out.push(x);}); return out.slice(0,50); }
function validScholarShareToken_(ss,sid,token){
  if(!/^ITK-S\d+$/i.test(String(sid||'')) || !/^[a-f0-9]{40}$/i.test(String(token||''))) return false;
  var sh=ss.getSheetByName('Scholars'); if(!sh) return false; var lastCol=sh.getLastColumn(); var headers=sh.getRange(4,1,1,lastCol).getDisplayValues()[0];
  var idCol=headers.indexOf('Scholar ID')+1, tokCol=headers.indexOf('Scholar Share Token')+1; if(!idCol||!tokCol) return false;
  var last=sh.getLastRow(); if(last<5) return false; var ids=sh.getRange(5,idCol,last-4,1).getDisplayValues();
  for(var i=0;i<ids.length;i++){ if(String(ids[i][0]).toUpperCase()===String(sid).toUpperCase()){ return String(sh.getRange(i+5,tokCol).getDisplayValue()).toLowerCase()===String(token).toLowerCase(); }}
  return false;
}
// Resolve a submitted publication key to its Master Publication ID.
// Older scholar profile pages sent the dashboard's internal 8-character key
// (a hash of 'pub:' + Publication ID) instead of the ID itself, and those keys
// were written straight into Research Geography column B, where they matched
// no publication. Accepts the real ID, the internal key, or a unique
// title + year match; returns '' when the publication cannot be identified.
function geoPubHash_(s){var h=5381;s=String(s==null?'':s);for(var i=0;i<s.length;i++){h=((h<<5)+h)+s.charCodeAt(i);h|=0;}var o=Math.abs(h).toString(36).toUpperCase();while(o.length<8)o='0'+o;return o.slice(0,8);}
function makeGeoPubResolver_(ss){
  var sh=ss.getSheetByName('Publications'), ids={}, byHash={}, byTitle={};
  var norm=function(x){return String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();};
  if(sh && sh.getLastRow()>=5){
    var hdr=sh.getRange(4,1,1,sh.getLastColumn()).getDisplayValues()[0].map(function(h){return String(h).trim();});
    var idC=hdr.indexOf('Publication ID / BibTeX Key'), tC=hdr.indexOf('Title'), yC=hdr.indexOf('Year');
    if(idC>=0){ sh.getRange(5,1,sh.getLastRow()-4,hdr.length).getDisplayValues().forEach(function(r){
      var id=String(r[idC]||'').trim(); if(!id) return; ids[id]=true;
      var hk=geoPubHash_('pub:'+id); byHash[hk]=(hk in byHash && byHash[hk]!==id)?'':id;
      if(tC>=0){ var tk=norm(r[tC])+'||'+(yC>=0?String(r[yC]||'').trim():''); byTitle[tk]=(tk in byTitle && byTitle[tk]!==id)?'':id; }
    }); }
  }
  return function(key,title,year){
    key=String(key||'').trim();
    if(key && ids[key]) return key;
    if(/^[0-9A-Z]{8}$/.test(key) && byHash[key]) return byHash[key];
    var tk=norm(title)+'||'+String(year||'').trim();
    return (norm(title) && byTitle[tk]) || '';
  };
}
function handlePublicPublicationGeographySubmission_(body){
  var ss=geoSs_(), sid=String(body.scholarId||'').toUpperCase(), token=String(body.shareToken||'').trim();
  if(!validScholarShareToken_(ss,sid,token)) return jsonOut_({status:'unauthorized',reason:'invalid-scholar-share-token'},401);
  var name=String(body.submitterName||'').trim(), email=String(body.submitterEmail||'').trim(), rel=String(body.submitterRelationship||'').trim();
  if(!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return jsonOut_({status:'bad_request',reason:'valid-name-and-email-required'},400);
  var changes=Array.isArray(body.changes)?body.changes:[]; if(!changes.length || changes.length>100) return jsonOut_({status:'bad_request',reason:'changes-required-or-too-many'},400);
  var sh=ss.getSheetByName(GEO_SUBMISSION_SHEET); if(!sh) return jsonOut_({status:'error',reason:'submission-sheet-missing'},500);
  var now=new Date(), ts=Utilities.formatDate(now,TIMEZONE,'yyyy-MM-dd HH:mm:ss'), scholarName=String(body.scholarName||'').slice(0,240), profileUrl=String(body.profileUrl||'').slice(0,700);
  var resolvePub=makeGeoPubResolver_(ss); var rows=[]; changes.forEach(function(c){ var key=String(c.item_key||'').trim().slice(0,300); if(!key)return; key=resolvePub(key,c.title,c.year)||key; var sub='PGS-'+Utilities.formatDate(now,TIMEZONE,'yyyyMMddHHmmss')+'-'+Utilities.getUuid().slice(0,8); rows.push([sub,ts,'Pending',sid,scholarName,name.slice(0,160),email.slice(0,240),rel.slice(0,100),profileUrl,key,String(c.title||'').slice(0,700),String(c.year||'').slice(0,20),cleanGeoList_(c.existing_provinces).join('; '),cleanGeoList_(c.provinces).join('; '),cleanGeoList_(c.pacific_countries).join('; '),cleanGeoList_(c.other_countries).join('; '),'','','','']); });
  if(!rows.length) return jsonOut_({status:'bad_request',reason:'no-valid-publications'},400);
  var lock=LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS); try{ sh.getRange(sh.getLastRow()+1,1,rows.length,GEO_SUBMISSION_HEADERS.length).setValues(rows); } finally {lock.releaseLock();}
  return jsonOut_({status:'ok',queued:rows.length});
}
function handleReadPublicationGeographySubmissions_(params){
  var ss=geoSs_(), sh=ss.getSheetByName(GEO_SUBMISSION_SHEET); if(!sh) return jsonOut_({status:'ok',rows:[]}); var last=sh.getLastRow(); if(last<5)return jsonOut_({status:'ok',rows:[]});
  var vals=sh.getRange(5,1,last-4,GEO_SUBMISSION_HEADERS.length).getDisplayValues(), want=String(params.status||'').trim(), rows=[];
  vals.forEach(function(r){if(!r[0])return;if(want && r[2]!==want)return;var o={};GEO_SUBMISSION_HEADERS.forEach(function(h,i){o[h]=r[i]||''});rows.push(o)}); rows.reverse(); return jsonOut_({status:'ok',rows:rows});
}
function splitSemi_(s){return String(s||'').split(';').map(function(x){return x.trim()}).filter(function(x,i,a){return x&&a.indexOf(x)===i;});}
function nextGeoId_(sh){var last=sh.getLastRow(),max=0;if(last>=5){sh.getRange(5,1,last-4,1).getDisplayValues().forEach(function(r){var m=String(r[0]||'').match(/^GEO-(\d+)$/);if(m)max=Math.max(max,Number(m[1]));});}return function(){max++;return 'GEO-'+String(max).padStart(4,'0');};}
function addApprovedGeoRows_(ss,rowObj){
  var sh=ss.getSheetByName('Research Geography'); if(!sh) throw new Error('Research Geography sheet missing'); var last=sh.getLastRow(), existing={};
  if(last>=5){sh.getRange(5,2,last-4,5).getDisplayValues().forEach(function(r){existing[[r[0],r[3],r[4]].join('||').toLowerCase()]=true;});}
  var nextId=nextGeoId_(sh), pub=rowObj['Publication Key'], sid=rowObj['Scholar ID'], added=0, today=Utilities.formatDate(new Date(),TIMEZONE,'yyyy-MM-dd');
  function add(country,province,type){var k=[pub,country,province].join('||').toLowerCase();if(existing[k])return;var r=sh.getLastRow()+1;sh.getRange(r,1,1,13).setValues([[nextId(),pub,sid,type,country,province,'','','','Scholar/profile geography submission approved in Admin V2.','Submitted via '+rowObj['Profile URL'],'Verified — Admin V2 approved scholar submission',today]]);if(province)sh.getRange(r,9).setFormula('=IF($F'+r+'="","",IFNA(XLOOKUP($F'+r+',Lookups!$I$4:$I$18,Lookups!$J$4:$J$18),"Unclassified"))');existing[k]=true;added++;}
  splitSemi_(rowObj['Proposed Fiji Provinces']).forEach(function(p){if(p==='Fiji — general/national study')add('Fiji','','National / general study');else add('Fiji',p,'Province / study location');});
  splitSemi_(rowObj['Proposed Pacific Countries']).forEach(function(c){add(c,'','Country / study location');}); splitSemi_(rowObj['Proposed Other Countries']).forEach(function(c){add(c,'','Country / study location');}); return added;
}
function handleResolvePublicationGeographySubmission_(body){
  var id=String(body.submissionId||'').trim(), decision=String(body.decision||'').toLowerCase(); if(!id || ['approve','reject'].indexOf(decision)<0)return jsonOut_({status:'bad_request',reason:'invalid-resolution'},400);
  var ss=geoSs_(),sh=ss.getSheetByName(GEO_SUBMISSION_SHEET),last=sh.getLastRow(),found=0,rowObj=null; if(last<5)return jsonOut_({status:'not_found'},404); var vals=sh.getRange(5,1,last-4,GEO_SUBMISSION_HEADERS.length).getDisplayValues();
  for(var i=0;i<vals.length;i++){if(vals[i][0]===id){found=i+5;rowObj={};GEO_SUBMISSION_HEADERS.forEach(function(h,j){rowObj[h]=vals[i][j]||''});break;}} if(!found)return jsonOut_({status:'not_found'},404); if(rowObj.Status!=='Pending')return jsonOut_({status:'bad_request',reason:'already-resolved'},409);
  if(decision==='approve'){var submittedKey=rowObj['Publication Key'];var pid=makeGeoPubResolver_(ss)(submittedKey,rowObj['Publication Title'],rowObj.Year);if(!pid)return jsonOut_({status:'bad_request',reason:'This publication was not found in the Master Publications sheet (key '+submittedKey+'). Check the publication, then approve again.'},409);if(pid!==submittedKey){sh.getRange(found,10).setValue(pid);rowObj['Publication Key']=pid;}}
  var lock=LockService.getScriptLock();lock.waitLock(LOCK_WAIT_MS);try{var added=decision==='approve'?addApprovedGeoRows_(ss,rowObj):0;var now=Utilities.formatDate(new Date(),TIMEZONE,'yyyy-MM-dd HH:mm:ss'),notes=String(body.reviewNotes||'').slice(0,1500),reviewer=String(body.reviewedBy||ACTOR_LABEL).slice(0,160);sh.getRange(found,3).setValue(decision==='approve'?'Approved':'Rejected');sh.getRange(found,17,1,4).setValues([[notes,reviewer,now,decision==='approve'?('Approved; '+added+' new Research Geography row(s) added. Existing geography preserved.'):'Rejected; no Research Geography changes made.']]);appendChangeLog_(ss,'Publication Geography Submissions',rowObj['Scholar ID'],id,'Pending',decision==='approve'?'Approved':'Rejected');return jsonOut_({status:'ok',decision:decision,added:added});}finally{lock.releaseLock();}
}

// ========================= PANEL A3 NEWS (Fiji) ===========================
// Public "Share a story" links (submitNewsStory, no secret, honeypot and daily
// limits) queue in the "News Submissions" tab. Admin V2 reads them
// (readNewsSubmissions, previewNewsLink) and approves or rejects
// (resolveNewsSubmission, shared secret + WRITE_ENABLED). Approving appends
// one row to the Master "News" tab with Show on Dashboard = Yes.
var FIJI_NEWS_VERSION = 'fiji-news-1.1';
function fijiNewsLiteral_(v){return typeof v==='string' && /^[=+@'-]/.test(v) ? "'"+v : v;}
var NEWS_SHEET = 'News';
var NEWS_QUEUE_SHEET = 'News Submissions';
var NEWS_QUEUE_HEADERS = ['Submission ID','Submitted At','Status','Article URL','Announcement Type','Scholar(s) Named','Submitter Name','Submitter Email','Submitter Note','Reviewed By','Reviewed At','Decision Notes','News ID',
  'Event Details','Flyer File ID','QR Image File ID']; // event columns (see news-events.gs)
var NEWS_TYPES = ['News','Defense','Thesis','Publication','Event'];
// Webinars are listed under Events. New theses and publications may be about
// Fiji by an author outside the database (Scholar ID blank, name given).
var NEWS_OPEN_TYPES = ['Thesis','Publication'];
var NEWS_TIMED_TYPES = ['Defense','Event'];
function fijiNewsType_(v) { var t = String(v || 'News'); if (t === 'Webinar') t = 'Event'; return NEWS_TYPES.indexOf(t) >= 0 ? t : 'News'; }
// 'News' = general news with no more specific category (listed last on purpose).
var NEWS_CATEGORIES = ['Award','Appointment','Graduation','Milestone','Publication','Research','News'];
var NEWS_EMAIL_DAILY_LIMIT = 5;
var NEWS_GLOBAL_DAILY_LIMIT = 40;

function fijiNewsQueue_(ss) {
  var sh = ss.getSheetByName(NEWS_QUEUE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(NEWS_QUEUE_SHEET);
    sh.getRange(1,1).setValue('News story links sent from Panel A3 "Share a story" on the Fiji dashboard. Review in Admin (News Story Submissions). Approved links are added to the News tab.');
  }
  if (sh.getMaxColumns() < NEWS_QUEUE_HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), NEWS_QUEUE_HEADERS.length - sh.getMaxColumns());
  var cur = sh.getRange(4,1,1,NEWS_QUEUE_HEADERS.length).getDisplayValues()[0];
  if (!vlEvHeadersOk_(cur, NEWS_QUEUE_HEADERS)) throw new Error('News Submissions headers differ');
  if (cur.join('|') !== NEWS_QUEUE_HEADERS.join('|')) { sh.getRange(4,1,1,NEWS_QUEUE_HEADERS.length).setValues([NEWS_QUEUE_HEADERS]); sh.setFrozenRows(4); }
  return sh;
}
function fijiNewsUrl_(v) {
  var s = fijiNewsClean_(String(v || '').trim());
  if (s.length > 700 || !/^https?:\/\/[^\s\/$.?#][^\s]*$/i.test(s)) return '';
  return s;
}
/* Drop tracking codes (fbclid, utm_*, gclid ...) that social apps add to links. */
function fijiNewsClean_(u) {
  var m = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(u); if (!m || !m[2]) return u;
  var keep = m[2].slice(1).split('&').filter(function(kv){
    var k = kv.split('=')[0].toLowerCase();
    return kv && !/^(fbclid|gclid|dclid|msclkid|igshid|mc_cid|mc_eid|yclid|_ga|mibextid|utm_[a-z_]+)$/.test(k);
  });
  return m[1] + (keep.length ? '?' + keep.join('&') : '') + (m[3] || '');
}
/* Publication date (YYYY-MM-DD) from a news page. Tries, in order: meta tags
 * and JSON-LD; <time datetime>; a visible "Published 16 March 2026" line;
 * the page's own publishedAt record (matched by its slug); a /2026/03/16/ path. */
function fijiNewsDate_(html, url) {
  var MON = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
  function iso(t) { var m = /(\d{4})-(\d{2})-(\d{2})/.exec(t || ''); return m ? m[0] : ''; }
  function out(y, mo, d) { return (mo && d >= 1 && d <= 31) ? y + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2) : ''; }
  function words(t) {
    var m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/.exec(t);
    if (m) return out(m[3], MON[m[2].slice(0,3).toLowerCase()], +m[1]);
    m = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/.exec(t);
    return m ? out(m[3], MON[m[1].slice(0,3).toLowerCase()], +m[2]) : '';
  }
  var v = iso(fijiNewsMeta_(html, ['article:published_time','datePublished','date','pubdate','publish-date','dc.date','parsely-pub-date']));
  if (v) return v;
  v = iso((/datePublished[\\"]*\s*:\s*[\\"]*([0-9T:.\-]+)/.exec(html) || [])[1]); if (v) return v;
  v = iso((/<time[^>]+datetime=["']([^"']+)["']/i.exec(html) || [])[1]); if (v) return v;
  var plain = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  var pm = /\b(?:Published|Posted)\b[:\s]*(?:on\s+)?(.{0,40})/i.exec(plain);
  if (pm) { v = words(pm[1]); if (v) return v; }
  var slug = (String(url).replace(/[?#].*$/, '').replace(/\/+$/, '').split('/').pop() || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (slug) {
    var sm = new RegExp('publishedAt[\\\\"]*:[\\\\"]*([0-9T:.\\-]+Z?)[\\\\"]*,[\\\\"]*slug[\\\\"]*:[\\\\"]*' + slug).exec(html);
    if (sm) { v = iso(sm[1]); if (v) return v; }
  }
  var um = /\/(20\d{2})\/(\d{2})\/(\d{2})\//.exec(url);
  return um ? um[1] + '-' + um[2] + '-' + um[3] : '';
}
function fijiNewsKey_(u) { return String(u||'').trim().toLowerCase().replace(/^https?:\/\/(www\.)?/,'').replace(/[#?].*$/,'').replace(/\/+$/,''); }
function fijiNewsKnownUrls_(ss) {
  var keys = {};
  [[NEWS_SHEET,'Article URL'],[NEWS_QUEUE_SHEET,'Article URL']].forEach(function(p){
    var sh = ss.getSheetByName(p[0]); if (!sh || sh.getLastRow() < 5) return;
    var h = sh.getRange(4,1,1,sh.getLastColumn()).getDisplayValues()[0], c = h.indexOf(p[1]); if (c < 0) return;
    var st = h.indexOf('Status');
    sh.getRange(5,1,sh.getLastRow()-4,sh.getLastColumn()).getDisplayValues().forEach(function(r){
      if (r[c] && !(st >= 0 && r[st] === 'Rejected')) keys[fijiNewsKey_(r[c])] = true;
    });
  });
  return keys;
}
function fijiNewsSubmit_(body) {
  // Bots fill the hidden "website" field or post instantly; accept silently, store nothing.
  if (String(body.website || '').trim() || Number(body.elapsedMs || 0) < 3000) return jsonOut_({status:'ok', queued:1});
  var url = fijiNewsUrl_(body.articleUrl);
  var type = fijiNewsType_(body.type);
  var name = String(body.submitterName || '').trim(), email = normalizedSubmitterEmail_(body.submitterEmail);
  // Events: the details come in body.event and a web link is optional.
  var evr = type === 'Event' && body.event ? vlEvClean_(body.event) : null;
  if (evr && evr.err) return jsonOut_({status:'bad_request', reason:evr.err}, 400);
  if (!url && (String(body.articleUrl || '').trim() || !evr)) return jsonOut_({status:'bad_request', reason:'A full web link starting with https:// is required.'}, 400);
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return jsonOut_({status:'bad_request', reason:'Your name and a valid email are required.'}, 400);
  var ss = geoSs_();
  if (isScholarSubmitterBlocked_(ss, email)) return jsonOut_({status:'forbidden', reason:'Submissions from this email are blocked.'}, 403);
  var cache = CacheService.getScriptCache(), day = Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd');
  var ek = 'fnews-e-' + day + '-' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email)).slice(0,22), gk = 'fnews-g-' + day;
  var en = Number(cache.get(ek) || 0), gn = Number(cache.get(gk) || 0);
  if (en >= NEWS_EMAIL_DAILY_LIMIT || gn >= NEWS_GLOBAL_DAILY_LIMIT) return jsonOut_({status:'rate_limited', reason:'Thank you. We have received many links today; please try again tomorrow.'}, 429);
  var now = new Date(), id = 'NWS-' + Utilities.formatDate(now, TIMEZONE, 'yyyyMMddHHmmss') + '-' + Utilities.getUuid().slice(0,6);
  if (url && fijiNewsKnownUrls_(ss)[fijiNewsKey_(url)]) return jsonOut_({status:'ok', queued:0, duplicate:true});
  var files = evr ? vlEvSaveFiles_(ss, 'Fiji', id, body) : {flyerId:'', qrId:''};
  if (files.err) return jsonOut_({status:'bad_request', reason:files.err}, 400);
  var lock = LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS);
  try {
    var sh = fijiNewsQueue_(ss);
    var row = [id, Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd HH:mm:ss'), 'Pending', url, type,
      String(body.scholars || '').trim().slice(0,300), name.slice(0,160), email.slice(0,240), String(body.note || '').trim().slice(0,800),
      '', '', '', '', evr ? JSON.stringify(evr.ev) : '', files.flyerId, files.qrId];
    sh.getRange(Math.max(sh.getLastRow(),4)+1, 1, 1, row.length).setValues([row.map(fijiNewsLiteral_)]);
    cache.put(ek, String(en+1), 21600); cache.put(gk, String(gn+1), 21600);
    return jsonOut_({status:'ok', queued:1, submissionId:id});
  } finally { lock.releaseLock(); }
}
function fijiNewsRows_(ss) {
  var sh = fijiNewsQueue_(ss), last = sh.getLastRow();
  if (last < 5) return [];
  return sh.getRange(5,1,last-4,NEWS_QUEUE_HEADERS.length).getDisplayValues().map(function(r,i){
    var o = {_row:i+5}; NEWS_QUEUE_HEADERS.forEach(function(h,j){ o[h] = r[j] || ''; }); return o;
  }).filter(function(o){ return !!o['Submission ID']; });
}
function fijiNewsRead_(params) {
  var ss = geoSs_(), want = String(params.status || '').trim();
  var rows = fijiNewsRows_(ss).filter(function(o){ return !want || o.Status === want; });
  rows.forEach(function(o){ delete o._row; vlEvDecorateRow_(o); });
  rows.reverse();
  return jsonOut_({status:'ok', rows:rows, types:NEWS_TYPES, categories:NEWS_CATEGORIES, eventStatuses:VL_EVENT_STATUS});
}
function fijiNewsScholars_(ss) {
  var sh = ss.getSheetByName('Scholars'); if (!sh) throw new Error('Scholars worksheet missing');
  var n = sh.getLastColumn(), h = sh.getRange(4,1,1,n).getDisplayValues()[0];
  var rows = sh.getLastRow() > 4 ? sh.getRange(5,1,sh.getLastRow()-4,n).getDisplayValues() : [];
  var ci = h.indexOf('Scholar ID'), ni = h.indexOf('Scholar Name'), gi = h.indexOf('Given Names'), fi = h.indexOf('Family Name');
  return rows.filter(function(r){ return r[ci]; }).map(function(r){
    var given = gi >= 0 ? String(r[gi]||'').trim() : '', family = fi >= 0 ? String(r[fi]||'').trim() : '';
    var name = given && family ? given + ' ' + family : String(r[ni]||'').split(',').reverse().join(' ').replace(/\s+/g,' ').trim();
    return {id:String(r[ci]).toUpperCase(), name:name};
  });
}
function fijiNewsFold_(s) { return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[‘’ʻʼ']/g,'').toLowerCase(); }
function fijiNewsMeta_(html, keys) {
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i].replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    var m = new RegExp('<meta[^>]+(?:property|name)=["\']' + k + '["\'][^>]*content=["\']([^"\']*)["\']','i').exec(html) ||
            new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']' + k + '["\']','i').exec(html);
    if (m && m[1]) return m[1].replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/\s+/g,' ').trim();
  }
  return '';
}
/* Reviewer helper: read the linked page's title, image, outlet and date and
 * suggest matching scholars. Suggestions only; the reviewer confirms each field. */
function fijiNewsPreview_(params) {
  var url = fijiNewsUrl_(params.url); if (!url) return jsonOut_({status:'bad_request', reason:'invalid-url'}, 400);
  var ss = geoSs_(), out = {status:'ok', url:url, headline:'', image:'', outlet:'', date:'', description:'', candidates:[]};
  var text = String(params.scholars || '');
  try {
    var r = UrlFetchApp.fetch(url, {muteHttpExceptions:true, followRedirects:true, headers:{'User-Agent':'Mozilla/5.0 (compatible; VaveLab news review)'}});
    if (r.getResponseCode() === 200) {
      var html = r.getContentText().slice(0, 600000);
      out.headline = fijiNewsMeta_(html, ['og:title','twitter:title']) || ((/<title[^>]*>([^<]*)<\/title>/i.exec(html)||[])[1]||'').trim();
      out.image = fijiNewsMeta_(html, ['og:image','twitter:image']);
      out.outlet = fijiNewsMeta_(html, ['og:site_name']);
      out.description = fijiNewsMeta_(html, ['og:description','description']).slice(0,400);
      out.date = fijiNewsDate_(html, url);
      text += ' ' + out.headline + ' ' + out.description + ' ' + html.replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<[^>]+>/g,' ').slice(0, 60000);
    } else out.fetchNote = 'The page returned HTTP ' + r.getResponseCode() + '; enter the details by hand.';
  } catch (e) { out.fetchNote = 'The page could not be read; enter the details by hand.'; }
  if (out.image && !/^https?:\/\//i.test(out.image)) { try { out.image = url.replace(/^(https?:\/\/[^\/]+).*$/,'$1') + (out.image.charAt(0)==='/'?'':'/') + out.image; } catch (_) { out.image = ''; } }
  var hay = fijiNewsFold_(text);
  fijiNewsScholars_(ss).forEach(function(s){
    var parts = fijiNewsFold_(s.name).replace(/^(dr|rev|prof|professor|mr|mrs|ms)\.?\s+/,'').split(/\s+/).filter(function(w){ return w.length > 2; });
    if (parts.length < 2) return;
    var family = parts[parts.length-1], given = parts[0];
    if (hay.indexOf(given + ' ' + family) >= 0 || (hay.indexOf(family) >= 0 && hay.indexOf(given) >= 0 && hay.indexOf(family) - hay.indexOf(given) < 60 && hay.indexOf(family) > hay.indexOf(given)))
      out.candidates.push(s);
  });
  out.candidates = out.candidates.slice(0, 8);
  return jsonOut_(out);
}
function fijiNewsNextId_(sh, idCol) {
  var max = 0, last = sh.getLastRow();
  if (last >= 5) sh.getRange(5, idCol+1, last-4, 1).getDisplayValues().forEach(function(r){ var m = /^ITK-NEWS(\d+)$/.exec(r[0]); if (m) max = Math.max(max, +m[1]); });
  return 'ITK-NEWS' + ('000' + (max+1)).slice(-4);
}
function fijiNewsResolve_(body) {
  var id = String(body.submissionId || ''), decision = String(body.decision || '');
  if (['approve','reject'].indexOf(decision) < 0) return jsonOut_({status:'bad_request', reason:'decision must be approve or reject'}, 400);
  var lock = LockService.getScriptLock(); lock.waitLock(LOCK_WAIT_MS);
  try {
        var ss = geoSs_(), qs = fijiNewsQueue_(ss), o = fijiNewsRows_(ss).filter(function(x){ return x['Submission ID'] === id; })[0];
    if (!o) return jsonOut_({status:'bad_request', reason:'Submission not found'}, 404);
    if (o.Status !== 'Pending') return jsonOut_({status:'already_resolved', row:o});
    var note = String(body.reviewNotes || '').slice(0, 1500), when = fijiNewsNow_(), newsId = '';
    if (decision === 'approve') {
      var f = body.story || {};
      var type = fijiNewsType_(f.type), shown = String(f.displayName || '').trim().slice(0,160);
      // One or more Scholar IDs ("ITK-S0224; ITK-S0502"); the first leads the story.
      var sids = String(f.scholarId || '').toUpperCase().split(/[;,\s]+/).filter(function(x, i, a){ return x && a.indexOf(x) === i; });
      var roster = sids.length ? fijiNewsScholars_(ss) : [], picked = sids.map(function(x){ return roster.filter(function(s){ return s.id === x; })[0]; });
      var unknown = sids.filter(function(x, i){ return !picked[i]; });
      if (unknown.length) return jsonOut_({status:'bad_request', reason:'Scholar ID' + (unknown.length > 1 ? 's ' : ' ') + unknown.join(', ') + (unknown.length > 1 ? ' are' : ' is') + ' not in the database.'}, 400);
      var sid = sids.join('; '), names = picked.map(function(s){ return s.name; });
      var scholar = picked.length ? {id:sid, name: names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]} : null;
      if (!scholar && !(NEWS_OPEN_TYPES.indexOf(type) >= 0 && shown)) return jsonOut_({status:'bad_request', reason: NEWS_OPEN_TYPES.indexOf(type) >= 0 ? 'Choose a scholar, or enter the author name(s) for a thesis or publication about Fiji.' : 'Choose a scholar from the database.'}, 400);
      var cat = type === 'News' ? (NEWS_CATEGORIES.indexOf(String(f.category)) >= 0 ? String(f.category) : '') : '';
      var evo = type === 'Event' && o['Event Details'] ? vlEvApprove_(f, o) : null;
      if (evo && evo.err) return jsonOut_({status:'bad_request', reason:evo.err}, 400);
      var evx = evo && evo.ev ? evo.ev : null;
      var head = String(f.headline || (evx ? evx.title : '')).trim().slice(0, 300), date = String(f.date || (evx ? evx.start : '')).trim();
      var rawUrl = String(f.articleUrl || o['Article URL'] || '').trim();
      var url = fijiNewsUrl_(rawUrl), img = String(f.imageUrl || '').trim() ? fijiNewsUrl_(f.imageUrl) : '';
      if (!head) return jsonOut_({status:'bad_request', reason:'Headline is required.'}, 400);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return jsonOut_({status:'bad_request', reason:'Date must be YYYY-MM-DD.'}, 400);
      if (!url && (rawUrl || !evx)) return jsonOut_({status:'bad_request', reason:'Article link is not a valid web address.'}, 400);
      if (type === 'News' && !cat) return jsonOut_({status:'bad_request', reason:'Choose a category for a news story.'}, 400);
      if (String(f.imageUrl || '').trim() && !img) return jsonOut_({status:'bad_request', reason:'Image link is not a valid web address.'}, 400);
      var ns = ss.getSheetByName(NEWS_SHEET); if (!ns) return jsonOut_({status:'error', error:'News worksheet missing'}, 500);
      var h = ns.getRange(4,1,1,ns.getLastColumn()).getDisplayValues()[0];
      if (h.indexOf('News ID') < 0 || h.indexOf('Article URL') < 0) return jsonOut_({status:'error', error:'News headers missing'}, 500);
      if (evx) h = vlEvEnsureNewsCols_(ns, 4);
      newsId = fijiNewsNextId_(ns, h.indexOf('News ID'));
      var who = ACTOR_LABEL.split(' (')[0];
      var vals = {'News ID':newsId,'Scholar ID':sid,'Scholar Display Name':shown || scholar.name,
        'Category':cat,'Headline':head,'Outlet':String(f.outlet || '').trim().slice(0,160),'Publication Date':date,'Article URL':url,
        'Image URL':img,'Image Credit':String(f.imageCredit || '').trim().slice(0,200),'Summary':String(f.summary || '').trim().slice(0,600),
        'Also Covered By':String(f.also || '').trim().slice(0,300),'Show on Dashboard':'Yes','Added By':who,'Added On':when.slice(0,10),
        'Notes':('From ' + id + ', sent by ' + o['Submitter Name'] + (o['Submitter Note'] ? ': ' + o['Submitter Note'] : '') + (note ? ' | Review: ' + note : '')).slice(0,1500),
        'Announcement Type':type,'Event Time':NEWS_TIMED_TYPES.indexOf(type) >= 0 ? String(f.eventTime || '').trim().slice(0,120) : '','Event Location':NEWS_TIMED_TYPES.indexOf(type) >= 0 ? String(f.eventLocation || '').trim().slice(0,200) : ''};
      if (evx) {
        Object.keys(evo.vals).forEach(function(k){ vals[k] = evo.vals[k]; });
        if (!vals['Event Time']) vals['Event Time'] = vlEvWhenText_(evx).slice(0,120);
        if (!vals['Event Location']) vals['Event Location'] = vlEvWhereText_(evx).slice(0,200);
      }
      if (type !== 'News' && h.indexOf('Announcement Type') < 0) return jsonOut_({status:'error', error:'Add the Announcement Type column to the News tab first.'}, 500);
      var row = h.map(function(name){ return Object.prototype.hasOwnProperty.call(vals, name) ? vals[name] : ''; });
      ns.getRange(Math.max(ns.getLastRow(),4)+1, 1, 1, row.length).setValues([row.map(fijiNewsLiteral_)]);
      appendChangeLog_(ss, NEWS_SHEET, sid || '(not in database)', 'News ID', '', newsId + ' · ' + type + ' · ' + head);
    }
    var base = o._row, c = NEWS_QUEUE_HEADERS.indexOf('Status') + 1;
    qs.getRange(base, c).setValue(decision === 'approve' ? 'Approved' : 'Rejected');
    qs.getRange(base, NEWS_QUEUE_HEADERS.indexOf('Reviewed By') + 1, 1, 4).setValues([[ACTOR_LABEL, when, note, newsId]].map(function(r){ return r.map(fijiNewsLiteral_); }));
    o.Status = decision === 'approve' ? 'Approved' : 'Rejected'; o['Reviewed By'] = ACTOR_LABEL; o['Reviewed At'] = when; o['Decision Notes'] = note; o['News ID'] = newsId; delete o._row;
    return jsonOut_({status:'ok', row:o, newsId:newsId});
  } finally { lock.releaseLock(); }
}
function fijiNewsNow_() { return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss'); }
