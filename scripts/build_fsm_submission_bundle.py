"""Build the complete FSM Apps Script source (one paste-over file).

Same composition as scripts/build_samoa_submission_bundle.py (verifier +
backend + shared event intake + attachment parser/analysis + review v5), plus
a FSM Master adapter:

* FSM column headers (Paternal Island Group, Paternal Island,
  Community Affiliation State / Island / Municipality / Village, Living Status,
  Completion Year, ...) are translated to the names the Tonga-derived code
  uses when a header row is read, so every write lands in the right column.
  The map is generated from scripts/country_kit/governance_dump.py.
* Change Log rows use the FSM 12-column layout (FSM-CHG-######):
  Change ID | Changed At (UTC) | Changed By | Entity Type | Entity ID |
  Field / Action | Old Value | New Value | Source / Reason |
  Approval / Notes | Deployment Version | Sheet
* New Graduate Degree rows use FSM-D####, new Positions rows FSM-POS-#####,
  matching the existing ids.
* The Admin "Masters by course work" tick box (Graduate Degrees 'Study Mode')
  is allowed. If the Master has no such column the save is rejected safely.
* Empty queue tabs get the current queue headers on first use. Tabs that
  hold data are never rewritten.
* Publication location approvals stay off until Research Geography has data.

No private configuration is included. Usage:
    python3 scripts/build_fsm_submission_bundle.py OUT.gs
"""
from pathlib import Path
import argparse
import json
import sys

p = argparse.ArgumentParser()
p.add_argument('output')
p.add_argument('--headers', default=str(Path(__file__).resolve().parent / 'country_kit' / 'fsm_master_headers.json'))
args = p.parse_args()
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'scripts' / 'country_kit'))
from governance_dump import ALIASES  # noqa: E402
from generate_country import rename  # noqa: E402
from kitlib import load_country  # noqa: E402

cfg = load_country('fsm')
tonga_headers = json.loads((root / 'scripts/country_kit/tonga_headers.json').read_text())
fsm_headers = json.loads(Path(args.headers).read_text())

SHEETS = ['Scholars', 'Positions', 'Graduate Degrees', 'Research Geography', 'Publications', 'Authorship']
# Two FSM columns must not map to the same code name.
DROP = {'Publications': ['Verified Indigenous Scholar Linked?']}
hmap = {}
for sheet in SHEETS:
    S = [h for h in fsm_headers[sheet][3] if h]
    m = {}
    for t in tonga_headers[sheet][3]:
        if not t:
            continue
        tn = rename(t, cfg, 'js')
        if tn in S or t in S:
            continue
        a = next((x for x in ALIASES.get(t, []) if x in S and x not in m), None)
        if a:
            m[a] = tn
    for k in DROP.get(sheet, []):
        m.pop(k, None)
    vals = list(m.values())
    assert len(vals) == len(set(vals)), (sheet, 'duplicate targets', vals)
    taken = set(vals)
    assert not any(h in taken and h not in m for h in S), (sheet, [h for h in S if h in taken and h not in m])
    hmap[sheet] = m

# Island / Atoll columns have no Tonga counterpart; map them to the code's island fields.
for side, n in (('Paternal', '1'), ('Maternal', '2')):
    hmap['Scholars'].setdefault('Community Affiliation %s — Island / Atoll' % n, 'Specific Island %s' % side)

adapter = '''
// ===================== COOK ISLANDS MASTER ADAPTER =====================
// The FSM Master uses its own column names. Header rows are
// translated to the names this code uses (FSM header -> name in code) so
// every read and write lands in the right FSM column. Generated from
// the same mapping the dashboard refresh uses (scripts/country_kit/governance_dump.py).
var FSM_HEADER_MAP_ = ''' + json.dumps(hmap, ensure_ascii=False, indent=1) + ''';
function fsmCanonHeaders_(sheetName, arr) {
  var m = FSM_HEADER_MAP_[sheetName] || {};
  return (arr || []).map(function (h) { var s = String(h == null ? '' : h).trim(); return Object.prototype.hasOwnProperty.call(m, s) ? m[s] : s; });
}
function fsmMasterHeader_(sheetName, field) {
  var m = FSM_HEADER_MAP_[sheetName] || {};
  for (var k in m) if (m[k] === field) return k;
  return field;
}
// Empty queue tabs from the FSM workbook template carry older headers.
// Only when the tab has no data rows below row 4, replace its header row.
function fsmResetEmptyQueueHeaders_(sh, headers) {
  if (!sh || sh.getLastRow() > 4) return;
  var n = Math.max(sh.getLastColumn(), headers.length);
  var cur = sh.getRange(4, 1, 1, n).getDisplayValues()[0];
  if (cur.slice(0, headers.length).join('|') === headers.join('|') && !cur.slice(headers.length).some(String)) return;
  sh.getRange(4, 1, 1, n).clearContent();
  sh.getRange(4, 1, 1, headers.length).setValues([headers]);
}
// The FSM Master restricts some columns to its own wording (data
// validation). Values are shown to the code in its usual wording and written
// back in the Master's wording.
var FSM_VALUE_MAP_ = {
  'Scholars': {
    'Alive / Deceased': {'Alive': 'Living'},
    'Gender': {'Unknown': 'Unknown / verify'}
  },
  'Graduate Degrees': {
    'Degree Stage': {'PhD/Doctorate': 'PhD / Doctorate'},
    'Completion Status': {'In Progress': 'In progress', 'Withdrawn': 'Withdrawn / Not completed', 'Incomplete': 'Withdrawn / Not completed'}
  },
  'Non-Completed Degrees': {
    'Degree Stage': {'PhD/Doctorate': 'PhD / Doctorate'}
  },
  'Positions': {
    'Role Status': {'Past': 'Former'}
  }
};
function fsmWriteValue_(sheetName, field, v) {
  var m = (FSM_VALUE_MAP_[sheetName] || {})[field];
  if (!m || v == null) return v;
  var s = String(v).trim();
  for (var k in m) if (k.toLowerCase() === s.toLowerCase()) return m[k];
  return v;
}
function fsmReadValue_(sheetName, field, v) {
  var m = (FSM_VALUE_MAP_[sheetName] || {})[field];
  if (!m || v == null) return v;
  var s = String(v).trim(), first = null;
  for (var k in m) if (m[k] === s && first === null) first = k;
  return first === null ? v : first;
}
function samoaWriteValue_(sheetName, field, v) { return fsmWriteValue_(sheetName, field, v); } // used by the shared Positions append
var FSM_ENTITY_TYPES_ = {'Scholars':'Scholar','Graduate Degrees':'Graduate Degree','Positions':'Position','Publications':'Publication',
  'Authorship':'Authorship','Research Geography':'Research Geography','Awards & Honours':'Award','Scholarships & Funding':'Funding'};
'''

change_log = r'''
function handleReadChangeLog_(params) {
  // FSM Change Log: Change ID | Changed At (UTC) | Changed By | Entity Type | Entity ID |
  // Field / Action | Old Value | New Value | Source / Reason | Approval / Notes | Deployment Version | Sheet
  var limit = Math.min(parseInt(params.limit, 10) || 50, 500);
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID_HINT);
  var sheet = ss.getSheetByName('Change Log');
  if (!sheet) return jsonOut_({ status: 'ok', rows: [] });
  var lastRow = sheet.getLastRow(), headerRow = 4;
  if (lastRow <= headerRow) return jsonOut_({ status: 'ok', rows: [] });
  var take = Math.min(limit, lastRow - headerRow), startRow = lastRow - take + 1;
  var vals = sheet.getRange(startRow, 1, take, 12).getDisplayValues(), rows = [];
  for (var i = vals.length - 1; i >= 0; i--) {
    var v = vals[i];
    if (!String(v[0] || '').trim()) continue;
    var ws = v[11] || v[3], field = v[5], key = v[4];
    rows.push({
      rowNumber: startRow + i, version: v[10] || v[0], date: v[1],
      change: 'edit: ' + ws + '.' + field,
      scope: v[2] + ' · ' + key + ' · ' + ws + '.' + field + ': ' + truncate_(v[6], 120) + ' → ' + truncate_(v[7], 120),
      source: v[8], actor: v[2], worksheet: ws, field: field, oldValue: v[6], newValue: v[7], changeId: v[0], rowKey: key
    });
  }
  var st = fsmTable_(ss, 'Scholars'), si = st.headers.indexOf('Scholar ID'), ni = st.headers.indexOf('Scholar Name');
  rows.forEach(function (r) { var m = String(r.rowKey || '').match(/^(FSM-S\d+)$/); if (!m) return; r.scholarId = m[1]; var s = st.rows.find(function (x) { return x[si] === r.scholarId; }); if (s) r.scholarName = String(s[ni] || ''); });
  return jsonOut_({ status: 'ok', rows: rows, serverTs: Date.now() });
}
'''

append_log = r'''function appendChangeLog_(ss, worksheet, sid, field, oldValue, newValue) {
  // FSM layout, written cell by cell to the next empty row (blank cells are left untouched).
  var sheet = ss.getSheetByName('Change Log');
  if (!sheet) return; // If someone removed the tab, silently skip logging (do not fail the write).
  var last = sheet.getLastRow(), ids = last >= 5 ? sheet.getRange(5, 1, last - 4, 1).getDisplayValues() : [];
  var max = 0, used = 4;
  ids.forEach(function (r, i) { var s = String(r[0] || '').trim(); if (!s) return; used = 5 + i; var m = /^FSM-CHG-(\d+)$/.exec(s); if (m) max = Math.max(max, Number(m[1])); });
  var n = String(max + 1); while (n.length < 6) n = '0' + n;
  var row = used + 1;
  if (row > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  var stamp = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd HH:mm') + ' UTC';
  var cells = ['FSM-CHG-' + n, stamp, ACTOR_LABEL, FSM_ENTITY_TYPES_[worksheet] || worksheet, sid, fsmMasterHeader_(worksheet, field),
               truncate_(oldValue, 500), truncate_(newValue, 500), 'Admin edit', '', SOURCE_TAG, worksheet];
  cells.forEach(function (v, i) { if (v !== '' && v != null) sheet.getRange(row, i + 1).setValue(fsmLiteral_(String(v))); });
}
'''


def sub_once(text, old, new, count=1, label=''):
    n = text.count(old)
    assert n == count, f'{label or old[:60]!r}: expected {count}, found {n}'
    return text.replace(old, new)


backend = (root / 'apps-script/deployed/fsm-submissions-v1.gs').read_text()
backend = sub_once(backend,
    "var headerVals = sheet.getRange(wsCfg.headerRow || 4, 1, 1, lastCol).getValues()[0] || [];",
    "var headerVals = fsmCanonHeaders_('Scholars', sheet.getRange(wsCfg.headerRow || 4, 1, 1, lastCol).getValues()[0] || []);")
backend = sub_once(backend,
    "var headerVals = sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0] || [];",
    "var headerVals = fsmCanonHeaders_(sheet.getName(), sheet.getRange(headerRow, 1, 1, lastCol).getValues()[0] || []);", 2)
backend = sub_once(backend,
    "var headers = sh ? sh.getRange(4, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(function (h) { return String(h || '').trim(); }) : [];",
    "var headers = sh ? fsmCanonHeaders_('Positions', sh.getRange(4, 1, 1, sh.getLastColumn()).getDisplayValues()[0]) : [];")
backend = sub_once(backend,
    "var h=sh.getRange(4,1,1,n).getDisplayValues()[0];\n  var rows=sh.getLastRow()>4?",
    "var h=fsmCanonHeaders_(name,sh.getRange(4,1,1,n).getDisplayValues()[0]);\n  var rows=sh.getLastRow()>4?")
# Lineage / clan names are free text in the FSM Master (no fixed list)
for side in ('Paternal', 'Maternal'):
    backend = sub_once(backend,
        "        'Clan %s': { type: 'enum', enum: (typeof FSM_CLANS_ !== 'undefined' ? FSM_CLANS_ : []).concat(['']) },\n" % side,
        "        'Clan %s': { type: 'string', maxLen: 200 }, // Lineage / clan\n" % side)
# Master wording for restricted columns (read in code wording, write in Master wording)
backend = sub_once(backend,
    "        if (h) obj[h] = normalizeForRead_(all[r][k]);",
    "        if (h) obj[h] = normalizeForRead_(fsmReadValue_(ws, h, all[r][k]));")
backend = sub_once(backend,
    "var currentRaw    = col ? sheet.getRange(rowInfo.row, col).getValue() : '';",
    "var currentRaw    = col ? fsmReadValue_(ws, field, sheet.getRange(rowInfo.row, col).getValue()) : '';")
backend = sub_once(backend,
    "sheet.getRange(rowInfo.row, col).setValue(fsmLiteral_(newValue));",
    "sheet.getRange(rowInfo.row, col).setValue(fsmLiteral_(fsmWriteValue_(ws, field, newValue)));")
backend = sub_once(backend,
    "var h=fsmCanonHeaders_(name,sh.getRange(4,1,1,n).getDisplayValues()[0]);\n  var rows=sh.getLastRow()>4?sh.getRange(5,1,sh.getLastRow()-4,n).getDisplayValues():[];",
    "var h=fsmCanonHeaders_(name,sh.getRange(4,1,1,n).getDisplayValues()[0]);\n  var rows=sh.getLastRow()>4?sh.getRange(5,1,sh.getLastRow()-4,n).getDisplayValues():[];\n"
    "  var vm=FSM_VALUE_MAP_[name];if(vm)h.forEach(function(f,i){if(vm[f])rows.forEach(function(r){r[i]=fsmReadValue_(name,f,r[i]);});});")
# Masters by course work tick box
backend = sub_once(backend,
    "        'Degree Stage':                { type: 'string', maxLen: 60 },\n",
    "        // Admin \"Masters by course work\" tick box (js/admin-coursework.js).\n"
    "        'Study Mode':                  { type: 'string', maxLen: 80 },\n"
    "        'Degree Stage':                { type: 'string', maxLen: 60 },\n")
# Completion years live in FSM 'Completion Year'
backend = sub_once(backend, "field:'Year / Status',stage:'master'}", "field:'Finish / Completion Year',stage:'master'}")
backend = sub_once(backend, "field:'Year / Status',stage:'phd'}", "field:'Finish / Completion Year',stage:'phd'}")
# Change Log (FSM layout)
start = backend.index('function handleReadChangeLog_(params) {')
end = backend.index('// Best-effort parser for the folded Scope/Impact column')
backend = backend[:start] + change_log.strip() + '\n\n' + backend[end:]
start = backend.index('function appendChangeLog_(ss, worksheet, sid, field, oldValue, newValue) {')
end = backend.index('function truncate_(s, n) {')
backend = backend[:start] + append_log + '\n' + backend[end:]
# Empty template queue tabs: refresh header rows before the strict checks
backend = sub_once(backend,
    "  var current=sh.getRange(4,1,1,SCHOLAR_BLOCKLIST_HEADERS.length).getDisplayValues()[0];",
    "  fsmResetEmptyQueueHeaders_(sh,SCHOLAR_BLOCKLIST_HEADERS);\n  var current=sh.getRange(4,1,1,SCHOLAR_BLOCKLIST_HEADERS.length).getDisplayValues()[0];")
backend = sub_once(backend,
    "  var current = sh.getRange(4, 1, 1, SCHOLAR_SUBMISSION_HEADERS.length).getDisplayValues()[0];",
    "  fsmResetEmptyQueueHeaders_(sh, SCHOLAR_SUBMISSION_HEADERS);\n  var current = sh.getRange(4, 1, 1, SCHOLAR_SUBMISSION_HEADERS.length).getDisplayValues()[0];")
backend = sub_once(backend,
    "  var h=sh.getRange(4,1,1,GEO_SUBMISSION_HEADERS.length).getDisplayValues()[0];",
    "  fsmResetEmptyQueueHeaders_(sh,GEO_SUBMISSION_HEADERS);\n  var h=sh.getRange(4,1,1,GEO_SUBMISSION_HEADERS.length).getDisplayValues()[0];")
# Location approvals stay off until Research Geography has data
backend = sub_once(backend,
    "function fsmAddGeo_(ss,o,selectedKeys){\n",
    "function fsmAddGeo_(ss,o,selectedKeys){\n"
    "  throw new Error('Publication location suggestions cannot be approved yet. The FSM Research Geography tab has no rows yet. You can reject the suggestion or leave it in the queue.');\n")

review = (root / 'apps-script/fsm-review-v5.gs').read_text()
review = sub_once(review, "kind==='degree'?'FSM-D':'FSM-POS'", "kind==='degree'?'FSM-D':'FSM-POS-'")
review = sub_once(review, "cell.setValue(fsmLiteral_(values[h]));", "cell.setValue(fsmLiteral_(fsmWriteValue_(sheetName,h,values[h])));")

verifier = (root / 'apps-script/vendor/tonga-jwt.gs').read_text().replace('TongaJWT', 'FsmJWT')
events = (root / 'apps-script/news-events.gs').read_text() + '\n' + (root / 'apps-script/positions-append.gs').read_text()
analysis = ((root / 'js/fsm-attachment-parser.js').read_text() + '\n'
            + (root / 'apps-script/fsm-attachment-analysis.gs').read_text() + '\n' + review)

out = ('// Complete FSM review backend v5 (one file). Paste over the whole Code.gs.\n'
       '// Private settings live in Project Settings > Script Properties, never in this file.\n'
       + verifier + '\n' + adapter + '\n' + backend + '\n' + events + '\n' + analysis)
assert 'TongaJWT' not in out
Path(args.output).write_text(out)
print(args.output, len(out))
