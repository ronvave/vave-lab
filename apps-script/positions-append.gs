// ---------------------------------------------------------------------------
// Shared Admin "Add a new role" support (Fiji, Tonga, Samoa, Hawaii, Solomon).
//
// handleWrite_ routes changes with op === 'appendRow' here instead of
// applyOneChange_. Existing per-cell edits are untouched.
//
// Change shape (from js/admin-add-position.js):
//   { worksheet:'Positions', scholarId:'ITK-S0247', op:'appendRow',
//     field:'New position', oldValue:'', newValue:'<summary>',
//     fields:{ '<allowlisted Positions field>': value, ... } }
//
// Safety rules:
//   * Only fields in MAPPING.worksheets.Positions.fields are accepted, and
//     every value goes through validateValue_ (same rules as cell edits).
//   * The scholar must exist in the Scholars sheet.
//   * A row with the same Scholar ID + title + institution (+ start year when
//     given) is treated as already_satisfied, so retries never duplicate.
//   * The new row goes directly below the last Positions record; formula
//     cells in that row are never overwritten.
//   * A Position ID is generated in the sheet's existing style, the row is
//     marked Public Display Approved = TRUE, and the Change Log records it.
// ---------------------------------------------------------------------------

var VL_POSITIONS_APPEND_VERSION = 'positions-append-2026-11-30';

function vlPosCanon_(sheetName, arr) {
  if (typeof samoaCanonHeaders_ === 'function') return samoaCanonHeaders_(sheetName, arr);
  if (typeof hawaiiCanonHeaders_ === 'function') return hawaiiCanonHeaders_(sheetName, arr);
  return (arr || []).map(function (h) { return String(h == null ? '' : h).trim(); });
}

function vlPosWriteValue_(field, v) {
  if (typeof samoaWriteValue_ === 'function') return samoaWriteValue_('Positions', field, v);
  return v;
}

function vlPosLiteral_(v) {
  return (typeof v === 'string' && /^[=+@'-]/.test(v)) ? "'" + v : v;
}

function vlPosNorm_(v) {
  return String(v == null ? '' : v).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
}

function vlPosTitleField_(fieldsCfg) {
  var names = ['Academic / Professional Title (verbatim)', 'Title', 'Title / Role'];
  for (var i = 0; i < names.length; i++) if (fieldsCfg[names[i]]) return names[i];
  return '';
}

// Generate the next Position ID following the sheet's existing convention.
//   Fiji style  : POS-S0247-05  (per scholar, numeric part of the Scholar ID)
//   Other sheets: TNG-POS0237, WSM-POS0239, HAW-POS0504, SOL-POS0103 ...
function vlPosNextId_(ids, sid) {
  var perScholar = 0, prefixed = {};
  ids.forEach(function (id) {
    if (/^POS-S\d+-\d+$/i.test(id)) perScholar++;
    var m = id.match(/^([A-Z]+-POS-?)(\d+)$/i);
    if (m) {
      var p = m[1].toUpperCase();
      if (!prefixed[p]) prefixed[p] = { n: 0, max: 0, widths: {} };
      prefixed[p].n++;
      prefixed[p].max = Math.max(prefixed[p].max, parseInt(m[2], 10));
      prefixed[p].widths[m[2].length] = (prefixed[p].widths[m[2].length] || 0) + 1;
    }
  });
  var best = '', bestN = 0;
  Object.keys(prefixed).forEach(function (p) { if (prefixed[p].n > bestN) { best = p; bestN = prefixed[p].n; } });
  if (perScholar >= bestN && perScholar > 0) {
    var digits = String(sid).replace(/^.*?S?(\d+)$/i, '$1');
    if (!/^\d+$/.test(digits)) digits = String(sid).replace(/[^0-9]/g, '') || '0';
    var stem = 'POS-S' + digits + '-', max = 0;
    ids.forEach(function (id) {
      if (id.toUpperCase().indexOf(stem) === 0) {
        var n = parseInt(id.slice(stem.length), 10);
        if (!isNaN(n)) max = Math.max(max, n);
      }
    });
    var nn = String(max + 1); while (nn.length < 2) nn = '0' + nn;
    return stem + nn;
  }
  if (!best) best = 'POS';
  var info = prefixed[best] || { max: 0, widths: { 4: 1 } };
  var width = 4, wc = 0;
  Object.keys(info.widths).forEach(function (w) { if (info.widths[w] > wc) { wc = info.widths[w]; width = parseInt(w, 10); } });
  var next = String((info.max || 0) + 1); while (next.length < width) next = '0' + next;
  return best + next;
}

function vlPosScholarName_(ss, sid) {
  try {
    var cfg = MAPPING.worksheets.Scholars || {};
    var sh = ss.getSheetByName('Scholars'); if (!sh) return { found: false, name: '' };
    var hr = cfg.headerRow || 1, lc = sh.getLastColumn(), lr = sh.getLastRow();
    if (lr <= hr) return { found: false, name: '' };
    var h = vlPosCanon_('Scholars', sh.getRange(hr, 1, 1, lc).getDisplayValues()[0]);
    var k = h.indexOf(cfg.keyColumn || 'Scholar ID'); if (k < 0) return { found: true, name: '' };
    var n = h.indexOf('Scholar Name');
    var vals = sh.getRange(hr + 1, 1, lr - hr, lc).getDisplayValues();
    for (var i = 0; i < vals.length; i++) {
      if (String(vals[i][k]).trim() === String(sid).trim()) return { found: true, name: n >= 0 ? String(vals[i][n] || '') : '' };
    }
    return { found: false, name: '' };
  } catch (e) { return { found: true, name: '' }; }
}

function vlAppendPositionRow_(ss, c, dryRun) {
  var wsCfg = MAPPING.worksheets && MAPPING.worksheets.Positions;
  if (!wsCfg || c.worksheet !== 'Positions') return { status: 'rejected', reason: 'worksheet-not-allowed' };
  var sid = String(c.scholarId || '').trim();
  if (!sid) return { status: 'rejected', reason: 'missing-scholarId' };
  var input = c.fields || {};
  var fieldsCfg = wsCfg.fields || {};
  var clean = {}, keys = Object.keys(input);
  for (var i = 0; i < keys.length; i++) {
    var f = keys[i];
    if (!fieldsCfg[f]) return { status: 'rejected', reason: 'field-not-allowed: ' + f };
    var raw = input[f];
    if (raw == null || String(raw).trim() === '') continue;
    if (/^\s*=/.test(String(raw))) return { status: 'rejected', reason: 'formula-text-not-allowed' };
    var v = validateValue_(String(raw).trim(), fieldsCfg[f]);
    if (!v.ok) return { status: 'rejected', reason: 'invalid-value ' + f + ': ' + v.reason };
    clean[f] = v.coerced;
  }
  var titleField = vlPosTitleField_(fieldsCfg);
  if (!titleField || !clean[titleField]) return { status: 'rejected', reason: 'title-required' };
  var summary = String(c.newValue || clean[titleField]);

  var sheet = ss.getSheetByName('Positions');
  if (!sheet) return { status: 'rejected', reason: 'worksheet-not-found' };
  var scholar = vlPosScholarName_(ss, sid);
  if (!scholar.found) return { status: 'rejected', reason: 'scholarId-not-found' };

  var hr = wsCfg.headerRow || 1, lastCol = sheet.getLastColumn();
  var headers = vlPosCanon_('Positions', sheet.getRange(hr, 1, 1, lastCol).getDisplayValues()[0]);
  var col = function (name) { var j = headers.indexOf(name); return j >= 0 ? j + 1 : 0; };
  var sidCol = col(wsCfg.keyColumn || 'Scholar ID'), idCol = col('Position ID');
  if (!sidCol) return { status: 'rejected', reason: 'key-column-missing' };
  var missing = Object.keys(clean).filter(function (f) { return !col(f); });
  if (missing.length) return { status: 'rejected', reason: 'field-header-not-found: ' + missing.join(', ') };

  var lastRow = sheet.getLastRow();
  var data = lastRow > hr ? sheet.getRange(hr + 1, 1, lastRow - hr, lastCol).getDisplayValues() : [];
  var instField = fieldsCfg['Institution'] ? 'Institution' : '';
  var wantTitle = vlPosNorm_(clean[titleField]), wantInst = instField ? vlPosNorm_(clean[instField]) : '';
  var wantStart = clean['Start Year'] != null ? String(clean['Start Year']) : '';
  var ids = [], lastRecord = hr;
  for (var r = 0; r < data.length; r++) {
    var rowSid = String(data[r][sidCol - 1] || '').trim();
    var rowId = idCol ? String(data[r][idCol - 1] || '').trim() : '';
    if (rowId) ids.push(rowId);
    if (rowSid || rowId) lastRecord = hr + 1 + r;
    if (rowSid !== sid) continue;
    var sameTitle = vlPosNorm_(data[r][col(titleField) - 1]) === wantTitle;
    var sameInst = !instField || vlPosNorm_(data[r][col(instField) - 1]) === wantInst;
    var startCol = col('Start Year');
    var sameStart = !wantStart || !startCol || !String(data[r][startCol - 1] || '').trim() ||
                    String(data[r][startCol - 1]).trim() === wantStart;
    if (sameTitle && sameInst && sameStart) {
      return { status: 'already_satisfied', currentValue: summary + ' (row ' + (hr + 1 + r) + ')',
               loadedValue: '', intendedValue: summary, rowNumber: hr + 1 + r };
    }
  }
  var newId = idCol ? vlPosNextId_(ids, sid) : '';
  var target = lastRecord + 1;
  if (dryRun) {
    return { status: 'ok', willWrite: true, currentValue: '', loadedValue: '',
             intendedValue: (newId ? newId + ': ' : '') + summary, rowNumber: target };
  }

  if (target > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), target - sheet.getMaxRows());
  var today = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  var now = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  var values = {};
  Object.keys(clean).forEach(function (f) { values[f] = clean[f]; });
  values[wsCfg.keyColumn || 'Scholar ID'] = sid;
  if (newId) values['Position ID'] = newId;
  if (scholar.name && col('Scholar Name')) values['Scholar Name'] = scholar.name;
  if (col('Public Display Approved') && values['Public Display Approved'] == null) values['Public Display Approved'] = true;
  if (col('Last Verified') && values['Last Verified'] == null) values['Last Verified'] = today;
  if (col('Created At')) values['Created At'] = now;
  if (col('Created By')) values['Created By'] = ACTOR_LABEL;
  if (col('Updated At')) values['Updated At'] = now;
  if (col('Updated By')) values['Updated By'] = ACTOR_LABEL;

  var rowRange = sheet.getRange(target, 1, 1, lastCol);
  var formulas = rowRange.getFormulas()[0];
  Object.keys(values).forEach(function (f) {
    var cc = col(f); if (!cc) return;
    if (formulas[cc - 1]) return; // never overwrite a prefilled formula
    var v = values[f];
    if (f === 'Public Display Approved') v = (v === true || String(v).toUpperCase() === 'TRUE');
    else v = vlPosLiteral_(vlPosWriteValue_(f, v));
    sheet.getRange(target, cc).setValue(v);
  });
  appendChangeLog_(ss, 'Positions', sid, 'New position ' + (newId || ('row ' + target)), '', summary);
  return { status: 'ok', willWrite: true, writtenAt: new Date().toISOString(), currentValue: '',
           intendedValue: (newId ? newId + ': ' : '') + summary, rowNumber: target, positionId: newId };
}
