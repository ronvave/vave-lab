// Admin "Add a new role": backend append for Fiji / Samoa / Solomon / Vanuatu.
// Run: node tests/positions-append.test.cjs
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const crypto = require('node:crypto'), path = require('node:path'), cp = require('node:child_process'), os = require('node:os');
const root = path.resolve(__dirname, '..');

function mockSheet(name, grid) {
  const formulas = {};
  const sh = {
    grid, formulas, maxRows: Math.max(grid.length + 5, 10),
    getName: () => name,
    getLastRow: () => { for (let r = grid.length; r >= 1; r--) if ((grid[r - 1] || []).some(v => v !== '' && v != null)) return r; return 0; },
    getLastColumn: () => Math.max(...grid.map(r => r.length)),
    getMaxRows: () => sh.maxRows,
    insertRowsAfter: (_, n) => { sh.maxRows += n; },
    appendRow: row => { grid.push(row.slice()); },
    getSheetId: () => 1,
    getRange(r, c, nr = 1, nc = 1) {
      const cell = (i, j) => { const row = grid[r - 1 + i] || []; const v = row[c - 1 + j]; return v == null ? '' : v; };
      const block = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(i, j)));
      return {
        getValues: () => block(cell), getDisplayValues: () => block((i, j) => String(cell(i, j))),
        getFormulas: () => block((i, j) => formulas[(r + i) + ':' + (c + j)] || ''),
        getFormula: () => formulas[r + ':' + c] || '', getValue: () => cell(0, 0),
        setValue: v => { while (grid.length < r) grid.push([]); grid[r - 1][c - 1] = v; },
        setValues: vs => vs.forEach((row, i) => row.forEach((v, j) => { while (grid.length < r + i) grid.push([]); grid[r - 1 + i][c - 1 + j] = v; })),
        setNote: () => {}
      };
    }
  };
  return sh;
}
function gasContext(sheets) {
  const ss = { getSheetByName: n => sheets[n] || null };
  const c = {
    console, Date, JSON, Math,
    Utilities: { formatDate: (d, tz, f) => f.indexOf('HH') >= 0 ? '2026-11-30 10:00:00' : '2026-11-30', getUuid: () => crypto.randomUUID() },
    SpreadsheetApp: { openById: () => ss },
    LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => JSON.parse(t) }) }
  };
  vm.createContext(c);
  return { c, ss };
}
const pad = (row, n) => { const r = row.slice(); while (r.length < n) r.push(''); return r; };

// ---------------- Fiji (master-writeback.gs + positions-append.gs) --------
{
  const H = ['Position ID','Scholar ID','Scholar Name','Institution','Country','Department / Unit','Academic / Professional Title (verbatim)','Standardized Academic Rank','Leadership Title (verbatim)','Standardized Leadership Category','Leadership Level','Role Status','Start Year','End Year','Source URL','Evidence / Notes','Last Verified','','Institution ID','Employment Type','Profile URL','Verification Status','Record Notes','Public Display Approved','Created At','Created By','Updated At','Updated By'];
  const n = H.length, col = h => H.indexOf(h);
  const row = o => { const r = pad([], n); Object.keys(o).forEach(k => r[col(k)] = o[k]); return r; };
  const pos = mockSheet('Positions', [pad(['Positions'], n), [], [], H,
    row({ 'Position ID': 'POS-S0247-04', 'Scholar ID': 'ITK-S0247', 'Academic / Professional Title (verbatim)': 'Permanent Secretary for Foreign Affairs & External Trade', 'Institution': 'Ministry of Foreign Affairs & External Trade', 'Role Status': 'Current', 'Start Year': 2025 }),
    pad([], n),
    row({ 'Position ID': 'POS-S0503-02', 'Scholar ID': 'ITK-S0503', 'Academic / Professional Title (verbatim)': 'Lecturer', 'Role Status': 'Current' })]);
  const SH = ['Scholar ID', 'Scholar Name'];
  const sch = mockSheet('Scholars', [[], [], [], SH, ['ITK-S0247', 'Taga, Raijeli'], ['ITK-S0503', 'Someone']]);
  const log = mockSheet('Change Log', [['Version']]);
  const { c } = gasContext({ Positions: pos, Scholars: sch, 'Change Log': log });
  vm.runInContext(fs.readFileSync(path.join(root, 'apps-script/master-writeback.gs'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'apps-script/positions-append.gs'), 'utf8'), c);
  const change = { worksheet: 'Positions', scholarId: 'ITK-S0247', op: 'appendRow', field: 'New position', oldValue: '', newValue: 'Director — USP (2026–present)',
    fields: { 'Academic / Professional Title (verbatim)': 'Director Development, Grants & Strategic Partnerships', 'Institution': 'The University of the South Pacific', 'Country': 'Fiji', 'Role Status': 'Current', 'Start Year': '2026', 'Source URL': 'https://lnkd.in/p/g7-2Kg8T' } };
  const ended = { worksheet: 'Positions', scholarId: 'ITK-S0247', rowNumber: 5, field: 'Role Status', oldValue: 'Current', newValue: 'Past' };
  const endYear = { worksheet: 'Positions', scholarId: 'ITK-S0247', rowNumber: 5, field: 'End Year', oldValue: '', newValue: '2026' };
  const dry = c.handleWrite_({ changes: [change, ended, endYear], dryRun: true });
  assert.deepEqual(dry.results.map(r => r.status), ['ok', 'ok', 'ok']);
  assert.match(dry.results[0].intendedValue, /^POS-S0247-05: /);
  assert.equal(pos.grid.length, 7, 'dry run must not write');
  const res = c.handleWrite_({ changes: [change, ended, endYear], dryRun: false });
  assert.deepEqual(res.results.map(r => r.status), ['ok', 'ok', 'ok']);
  const added = pos.grid[7];
  assert.equal(res.results[0].rowNumber, 8, 'appended directly below the last record');
  assert.equal(added[col('Position ID')], 'POS-S0247-05');
  assert.equal(added[col('Scholar ID')], 'ITK-S0247');
  assert.equal(added[col('Scholar Name')], 'Taga, Raijeli');
  assert.equal(added[col('Institution')], 'The University of the South Pacific');
  assert.equal(added[col('Start Year')], 2026);
  assert.equal(added[col('Public Display Approved')], true);
  assert.equal(added[col('Created By')], 'Ron Vave (admin)');
  assert.equal(pos.grid[4][col('Role Status')], 'Past');
  assert.equal(pos.grid[4][col('End Year')], 2026);
  assert.ok(log.grid.some(r => String(r[2]).indexOf('New position POS-S0247-05') >= 0), 'change log entry');
  // Retry is idempotent.
  const again = c.handleWrite_({ changes: [change], dryRun: false });
  assert.equal(again.results[0].status, 'already_satisfied');
  assert.equal(pos.grid.length, 8);
  // Validation: unknown field, formula text, missing title, unknown scholar.
  const bad = c.handleWrite_({ changes: [
    { ...change, fields: { ...change.fields, 'Secret Column': 'x' } },
    { ...change, fields: { ...change.fields, 'Institution': '=IMPORTXML(1)' } },
    { ...change, fields: { 'Institution': 'USP' } },
    { ...change, scholarId: 'ITK-S9999' }], dryRun: false });
  assert.deepEqual(bad.results.map(r => r.status), ['rejected', 'rejected', 'rejected', 'rejected']);
  assert.equal(pos.grid.length, 8);
  // Formula cells in the target row are left alone.
  pos.formulas['9:3'] = '=ARRAY_CONSTRAIN(...)';
  const f2 = c.handleWrite_({ changes: [{ ...change, scholarId: 'ITK-S0503', fields: { 'Academic / Professional Title (verbatim)': 'Dean', 'Institution': 'FNU', 'Role Status': 'Current' } }], dryRun: false });
  assert.equal(f2.results[0].status, 'ok');
  assert.equal(pos.grid[8][col('Position ID')], 'POS-S0503-03');
  assert.equal(pos.grid[8][2] || '', '', 'formula cell not overwritten');
  console.log('PASS Fiji append: ID, placement, scholar name, flags, ended-role edits, change log, idempotency, validation, formula safety');
}

// ---------------- Samoa (built bundle: header adapter + Yes/No flag) ------
{
  const tmp = path.join(os.tmpdir(), 'samoa-bundle-test.gs');
  cp.execFileSync('python3', [path.join(root, 'scripts/build_samoa_submission_bundle.py'), tmp], { stdio: 'pipe' });
  const H = ['Position ID','Scholar ID','Title','Institution ID','Department','Country','Leadership Category','Leadership Level','Start Date','End Date','Current Flag','Source ID','Notes','Created At','Created By','Updated At','Updated By','Institution','Standardized Academic Rank','Leadership Title (verbatim)','Employment Type','Profile URL','Evidence Source ID','Verification Status','Last Verified','Public Display Approved'];
  const n = H.length, col = h => H.indexOf(h);
  const pos = mockSheet('Positions', [[], [], [], H, (() => { const r = pad([], n); r[0] = 'WSM-POS0238'; r[1] = 'WSM-S0001'; r[2] = 'Lecturer'; r[10] = 'Yes'; return r; })()]);
  const sch = mockSheet('Scholars', [[], [], [], ['Scholar ID', 'Display Name'], ['WSM-S0001', 'Test, Person']]);
  const { c } = gasContext({ Positions: pos, Scholars: sch, 'Change Log': mockSheet('Change Log', [[], [], [], ['Change ID']]) });
  vm.runInContext(fs.readFileSync(tmp, 'utf8'), c);
  const r = c.vlAppendPositionRow_(c.SpreadsheetApp.openById(), { worksheet: 'Positions', scholarId: 'WSM-S0001', op: 'appendRow', newValue: 'x',
    fields: { 'Academic / Professional Title (verbatim)': 'Senior Lecturer', 'Institution': 'NUS', 'Role Status': 'Past', 'End Year': '2024', 'Source URL': 'https://example.org' } }, false);
  assert.equal(r.status, 'ok', JSON.stringify(r));
  const a = pos.grid[5];
  assert.equal(a[col('Position ID')], 'WSM-POS0239');
  assert.equal(a[col('Title')], 'Senior Lecturer');
  assert.equal(a[col('Current Flag')], 'No');
  assert.equal(a[col('End Date')], 2024);
  assert.equal(a[col('Profile URL')], 'https://example.org');
  console.log('PASS Samoa append through header adapter (Title / Current Flag No / End Date / Profile URL)');
}

// ---------------- Solomon (header row 1, TRUE/FALSE flag) -----------------
{
  const H = ['Position ID','Scholar ID','Title','Institution ID','Department','Country','Leadership Category','Leadership Level','Start Year','End Year','Current Flag','Evidence Source ID','Notes','Institution','Standardized Academic Rank','Leadership Title (verbatim)','Employment Type','Profile URL','Verification Status','Last Verified','Public Display Approved','Created At','Created By','Updated At','Updated By'];
  const n = H.length, col = h => H.indexOf(h);
  const pos = mockSheet('Positions', [H, (() => { const r = pad([], n); r[0] = 'SOL-POS0102'; r[1] = 'SOL-S0001'; r[2] = 'Lecturer'; r[10] = 'TRUE'; return r; })()]);
  const sch = mockSheet('Scholars', [['Scholar ID', 'Scholar Name'], ['SOL-S0001', 'A B']]);
  const { c } = gasContext({ Positions: pos, Scholars: sch, 'Change Log': mockSheet('Change Log', [['x']]) });
  vm.runInContext(fs.readFileSync(path.join(root, 'apps-script/deployed/solomon-submissions-v1.gs'), 'utf8'), c);
  const res = c.handleWrite_({ dryRun: false, changes: [
    { worksheet: 'Positions', scholarId: 'SOL-S0001', op: 'appendRow', newValue: 'x', fields: { 'Title': 'Dean', 'Institution': 'SINU', 'Current Flag': 'TRUE', 'Start Year': '2026' } },
    { worksheet: 'Positions', scholarId: 'SOL-S0001', rowNumber: 2, field: 'Current Flag', oldValue: 'TRUE', newValue: 'FALSE' }] });
  assert.deepEqual(res.results.map(r => r.status), ['ok', 'ok'], JSON.stringify(res.results));
  assert.equal(pos.grid[2][col('Position ID')], 'SOL-POS0103');
  assert.equal(pos.grid[2][col('Institution')], 'SINU');
  assert.equal(pos.grid[1][col('Current Flag')], 'FALSE');
  console.log('PASS Solomon append (header row 1) and Current Flag TRUE/FALSE edit');
}

// ---------------- Vanuatu (addVanuatuPosition route) -----------------------
{
  const props = { VANUATU_WRITE_ENABLED: 'true', VANUATU_ROLES: JSON.stringify({ 'owner@x.org': 'owner' }) };
  let batches = [];
  const c = { console, Date, JSON, Math, Session: { getActiveUser: () => ({ getEmail: () => 'owner@x.org' }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) },
    Utilities: { formatDate: () => '2026-11-30 10:00', base64EncodeWebSafe: b => Buffer.from(b).toString('base64url'), computeDigest: (_, s) => crypto.createHash('sha256').update(s).digest(), DigestAlgorithm: { SHA_256: 1 }, getUuid: () => crypto.randomUUID() },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Sheets: { Spreadsheets: { batchUpdate: (b) => { batches.push(b); } } } };
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(root, 'apps-script/vanuatu-master-writeback.gs'), 'utf8'), c);
  const PH = ['Position ID','Scholar ID','Title / Role','Institution','Department / Unit','Institution Country','Start Year','End Year','Current?','Source URL','Verification Status','Public Display Approved','Created At','Created By','Last Checked'];
  const sheet = { getSheetId: () => 7, getMaxRows: () => 1500, insertRowsAfter() {}, getRange: () => ({ getFormula: () => '' }) };
  const tables = {
    Scholars: { sheet, headers: ['Scholar ID'], records: [{ value: { 'Scholar ID': 'VAN-S0001' }, row: 5 }], key: 'Scholar ID' },
    Positions: { sheet, headers: PH, records: [{ value: { 'Position ID': 'VAN-POS-00038', 'Scholar ID': 'VAN-S0001', 'Title / Role': 'Lecturer', 'Institution': 'USP' }, row: 42 }], key: 'Position ID' },
    'Change Log': { sheet, headers: ['Change ID', 'Old Value', 'New Value'], records: [], key: 'Change ID' } };
  c.vanData_ = n => tables[n];
  const r = c.addVanuatuPosition({ operationId: 'op-1234567890abcdef', scholarId: 'VAN-S0001', fields: { 'Title / Role': 'Director', 'Institution': 'VNU', 'Current?': 'Current', 'Start Year': '2026', 'Source URL': 'https://example.org' } });
  assert.equal(r.status, 'saved-to-master'); assert.equal(r.positionId, 'VAN-POS-00039'); assert.equal(r.rowNumber, 43);
  const cells = batches[0].requests.filter(q => q.updateCells).map(q => [q.updateCells.range.startRowIndex, PH[q.updateCells.range.startColumnIndex], q.updateCells.rows[0].values[0].userEnteredValue]);
  assert.ok(cells.every(x => x[0] === 42));
  const get = f => JSON.parse(JSON.stringify((cells.find(x => x[1] === f) || [])[2]));
  assert.deepEqual(get('Position ID'), { stringValue: 'VAN-POS-00039' });
  assert.deepEqual(get('Public Display Approved'), { boolValue: true });
  assert.deepEqual(get('Verification Status'), { stringValue: 'Verified' });
  const dup = c.addVanuatuPosition({ operationId: 'op-abcdef1234567890', scholarId: 'VAN-S0001', fields: { 'Title / Role': 'Lecturer', 'Institution': 'USP' } });
  assert.equal(dup.status, 'already_satisfied');
  assert.throws(() => c.addVanuatuPosition({ operationId: 'op-bbbbbbbbbbbbbbbb', scholarId: 'VAN-S0001', fields: { 'Title / Role': 'X', 'Current?': 'Maybe' } }), /controlled/);
  assert.throws(() => c.addVanuatuPosition({ operationId: 'op-cccccccccccccccc', scholarId: 'VAN-S9999', fields: { 'Title / Role': 'X' } }), /Unknown Scholar/);
  props.VANUATU_WRITE_ENABLED = 'false';
  assert.throws(() => c.addVanuatuPosition({ operationId: 'op-dddddddddddddddd', scholarId: 'VAN-S0001', fields: { 'Title / Role': 'Y' } }), /disabled/);
  console.log('PASS Vanuatu addVanuatuPosition: next ID, first free row, flags, duplicate guard, validation, kill switch');
}
