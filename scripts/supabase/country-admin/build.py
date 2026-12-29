"""Make one country's Supabase function from its published review code, so both behave the same.

    python3 scripts/supabase/country-admin/build.py samoa

Deploy the five files in country-admin/build/<country> as <country>-admin (sign-in check off: the
function checks sign-in itself). database.py makes the matching database part. The shared parts
(google.js, store.js, auth.js, index) are the Cook Islands ones with the country's names put in."""
import re, subprocess, sys, tempfile
from pathlib import Path
R = Path(__file__).resolve().parents[3]; K = R/'scripts/supabase/cook-admin'; H = R/'scripts/supabase/country-admin'
A = 'https://script.google.com/macros/s/%s/exec'
COUNTRY = {  # name, number of the save lock, old Google address (asked once to confirm a sign-in)
 'tonga': ('Tonga', 20261231, 'AKfycbwm6ZOEFya_NOPmMswjxjpqLsoXaYuoH5tMvc2hP29YakWf7dV9728y0iEHmx3WsKGSow'),
 'solomon': ('Solomon Islands', 20261232, 'AKfycbw4iymIpI7y7ctyn3Iaufk--QIdwBlFToWwOG1CuI_EsD9YOMkNtCe7N_n_OEWhi7PyAg'),
 'vanuatu': ('Vanuatu', 20261233, 'AKfycbwVPbJqKkMh6GXjftGz6OhPn0fHR-KxIYPWhAAwThmC0Nt2gJP7y5HsNOGiweSIqaYv'),
 'samoa': ('Samoa', 20261234, 'AKfycbxqfcXlNQRmBQxzfOELop6hRmPls09QUw5ASEl-pv7u7xde_CdP1agJaHJkDltGcYjajw'),
 'hawaii': ('Hawaiʻi', 20261235, 'AKfycbwLGQbpNunFLEHzN1vs2YdA64Q7IJyXwJ8Qo07XwI3PkVQY2yVlydESe_Gr8j1TwtXOsA'),
 'fsm': ('FSM', 20261236, 'AKfycbzWuFGHXSowmL9ssHrAFG0HcOgPisRbd0Tx76RZauLu-pllVu2gEIcarHkWcQNgMxQ'),
 'asm': ('American Samoa', 20261237, 'AKfycbw9fCUOLoh-E6vVy-Ib8hxzbT7xgBbmqMN2skozZr85li__OjrYCqUEa6kFG9GRguc04g'),
 'png': ('Papua New Guinea', 20261238, 'AKfycbzCmtvIDxUt6EwgX_QQ-4xVkxg3T1nMSiHgCt7gJ3cvWY3RRYb7Wf-H3mD1GXAoelCfuQ'),
 'nz': ('New Zealand', 20261239, 'AKfycbw_3d6l0G0eU2z3jqJjXCofHNLDFzy4xRMwbxHMpJ7vjP86fqlwohH3zgjyUaWcU558'),
 # built on Supabase from the start: no Google service of their own, so the owner is confirmed once with PNG's
 'nro': ('Naoero', 20261240, None), 'tuv': ('Tuvalu', 20261241, None), 'kir': ('Kiribati', 20261242, None),
 'mhl': ('Marshall Islands', 20261243, None), 'plw': ('Palau', 20261244, None)}
SCHEMA = {'nro': 'naoero', 'tuv': 'tuvalu', 'kir': 'kiribati', 'mhl': 'marshall', 'plw': 'palau'}  # database name where it differs from the file key
FIRST = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/png-admin'
SERVICES = 'SpreadsheetApp, DriveApp, UrlFetchApp, CacheService, Logger, Drive, DocumentApp, ScriptApp, MailApp, PropertiesService, LockService, ContentService, Utilities, Sheets, Session, MimeType'

def country_js(c):
    X, J = c.upper(), c.capitalize() + 'JWT'
    script = R/'scripts'/('build_vanuatu_writeback_bundle.py' if c == 'vanuatu' else f'build_{c}_submission_bundle.py')
    with tempfile.NamedTemporaryFile(suffix='.gs') as f:
        if c != "solomon": subprocess.run([sys.executable, str(script), f.name], check=True, stdout=subprocess.DEVNULL)
        s = Path(f.name).read_text()
    if c == 'solomon': s = (R/'apps-script/deployed/solomon-submissions-v1.gs').read_text()  # the version in use
    def once(o, n):
        nonlocal s; assert s.count(o) == 1, (c, s.count(o), o[:90]); s = s.replace(o, n)
    s = re.sub(r"'https://drive\.google\.com/file/d/' \+ fileId \+ '/view'", "'admin-file:' + fileId", s)
    once("'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1600'", "'admin-file:' + fileId")
    if c == 'vanuatu':
        a = s.index("    var expected=props.getProperty('SHARED_SECRET')"); e = "vanHttpActor_={email:'ronvave@hawaii.edu',role:'owner'};"; b = s.index(e, a) + len(e)
        s = s[:a] + "    if(!who)throw Error('Owner authentication failed.');vanHttpActor_={email:'ronvave@hawaii.edu',role:who.role};" + s[b:]
        once('if(text.length>900000)', 'if(text.length>28000000)')
        return s + VANUATU
    a = s.index(f'var {J} = (function(){{'); end = (R/'apps-script/vendor/tonga-jwt.gs').read_text().replace('TongaJWT', J)[-200:]
    s = s[:a] + s[s.index(end, a)+200:]
    s = re.sub(r' ?v5 \(one file\)\. Paste over the whole Code\.gs\.', ' v5', s)
    over = f'''
// ---- differences from the Google version ----
// Sign-in is checked before this code runs (auth.js), so only the result is used here.
{'var SOLOMON_AUTH_ERROR;' if c == 'solomon' else ''}
{c}Authorize_ = function (payload, action) {{
  {X}_REQUEST_ROLE = who ? who.role : ''; ACTOR_LABEL = who ? who.actor : ''; {X}_AUTH_ERROR = '';
  if (who && who.role !== 'owner' && {X}_REVIEW_ACTIONS.indexOf(action) < 0) {{ {X}_AUTH_ERROR = 'This action is available only to the Owner.'; return false; }}
  return !!who;
}};
'''
    if c != 'solomon':
        once("'emailed_to_owner'", "'kept_in_database'")
        once("'Not imported here; key files emailed to the Owner for separate processing'", "'Not imported here; key files kept in the database for separate processing'")
        once(f"st.ownerEmailedAt={c}Now_();o['Structured Submission JSON']=JSON.stringify(st);emailed=true;}}", '}')
        over += f'''// Headshots, CVs and reference files stay in the database for download in the Admin; no email is sent.
{c}AutoEmailKeyFiles_ = function () {{}};
{c}EmailKeyFiles_ = function () {{ return {{ sent: false, count: 0 }}; }};
// An approved degree or position goes into the columns this country has.
var rowAsBefore_ = {c}V5AppendRow_;
{c}V5AppendRow_ = function (ss, sheetName, idField, prefix, values) {{
  {X}_READ_TABLES = null; var h = {c}Table_(ss, sheetName).headers, has = function (x) {{ return h.indexOf(x) >= 0; }}, v = {{}};
  Object.keys(values).forEach(function (k) {{
    var x = values[k], to = k;
    if (!has(k)) to = k === 'Year / Status' ? 'Finish / Completion Year' : k === 'Study Date Evidence / Notes' ? (has('Evidence') ? 'Evidence' : 'Notes') : k === 'Notes' ? 'Study Date Evidence / Notes' : k;
    if (!has(to)) {{ if (k === 'Scholar Name' || x === '' || x == null) return; throw Error(sheetName + ' has no column for ' + k); }}
    v[to] = to !== k && v[to] ? v[to] + ' ' + x : x;
  }});
  if (has('Public Display Approved')) v['Public Display Approved'] = true;
  return rowAsBefore_(ss, sheetName, idField, prefix, v);
}};
'''
        if c in ('samoa', 'fsm', 'tuv', 'kir', 'mhl', 'plw'):  # these have only a finish year
            k = s.index(f'var {X}_V5_DEGREE_FIELDS'); s = s[:k] + s[k:].replace("'Year / Status'", "'Finish / Completion Year'")
    if c in ('fsm', 'tuv', 'kir', 'mhl', 'plw'): over += '''// "Add a position" did not know the FSM column names, so it was always refused.
vlPosCanon_ = fsmCanonHeaders_;
vlPosWriteValue_ = function (field, v) { return fsmWriteValue_('Positions', field, v); };
'''.replace('fsm', c).replace('FSM', X)
    return s + over + 'return { doGet: doGet, doPost: doPost, actor: function () { return ACTOR_LABEL; } };\n'

VANUATU = r'''
// ---- differences from the Google version ----
// Google's raw cell requests, applied to the stand-in worksheets.
Sheets = { Spreadsheets: { batchUpdate: function (body) {
  var put = function (c) { var v = c.userEnteredValue || {}; return 'boolValue' in v ? v.boolValue : v.stringValue; }, ss = vanBook_();
  body.requests.forEach(function (q) {
    var u = q.updateCells, a = q.appendCells;
    if (u && u.fields === 'userEnteredValue') ss.getSheetByName(u.range.sheetId).getRange(u.range.startRowIndex + 1, u.range.startColumnIndex + 1, u.rows.length, u.rows[0].values.length).setValues(u.rows.map(function (r) { return r.values.map(put); }));
    else if (a && a.fields === 'userEnteredValue') a.rows.forEach(function (r) { ss.getSheetByName(a.sheetId).appendRow(r.values.map(put)); });
    else throw Error('This kind of save is not supported here.');
  });
} } };
return { doGet: doGet, doPost: doPost, actor: function () { return who ? who.actor : ''; } };
'''

def vanuatu_shape(O):
    """The Vanuatu Admin names its request in `method` and expects {ok, result} or {ok:false, error}."""
    def edit(f, *pairs):
        t = (O/f).read_text()
        for o, n in pairs: assert t.count(o) == 1, (f, t.count(o), o); t = t.replace(o, n)
        (O/f).write_text(t)
    edit('store.js', ('request.action || "write"', 'request.action || request.method || "write"'), ('const READS = /^(read|preview|', 'const READS = /^(get|read|preview|'),
         ('KEPT.includes(body.status)', '(body.ok === true ? !["error", "conflict"].includes(body.result?.status) : KEPT.includes(body.status))'))
    edit('auth.js', ('old({ action: "ping", secret,', 'old({ method: "getVanuatuAdminState", secret,'), ('if (j.status !== "ok" || j.pong !== true) return {};', 'if (j.ok !== true || j.result?.country !== "Vanuatu") return {};'),
         ('    return e;\n', '    const [n] = await tx`select f.content from vanuatu_app.file f join vanuatu_app.setting s on s.value=f.file_id where s.key=\'VANUATU_ENRICHMENT_FILE_ID\'`;\n    if (!n) throw new Error("the approved photos and summaries are missing");\n    e.enrichment = JSON.parse(new TextDecoder().decode(n.content)); // approved photos and summaries\n    return e;\n'))
    t = (O/'index.ts').read_text()
    t = t.replace('return reply({ status: "unauthorized", reason: w.reason || "Sign in with an authorized account." });', 'return reply({ ok: false, status: "unauthorized", error: "Owner authentication failed.", reason: "Owner authentication failed." });').replace('return reply({ status: "error", error:', 'return reply({ ok: false, status: "error", error:')
    assert t.count('ok: false') == 2; (O/'index.ts').write_text(t)

LOAD = r'''    const there = new Set((await tx`select tab from cook_app.sheet_tab union select distinct tab from cook_archive.sheet_row`).map((r) => r.tab));
    const load = async (names) => {
      for (const n of names) if (!there.has(n)) data.tabs[n] = null; // a worksheet this country does not have
      Object.assign(data.tabs, (await tx`select cook_app.workbook(${names.filter((n) => there.has(n))}::text[]) w`)[0].w);
    };
'''

def build(c):
    name, lock, old = COUNTRY[c]; d = SCHEMA.get(c, c); O = H/'build'/c; O.mkdir(parents=True, exist_ok=True)
    def named(t):
        for a, b in (('const cook = ', 'const country = '), ('cook.do', 'country.do'), ('cook.actor', 'country.actor'), ('cook_app', f'{d}_app'), ('cook_archive', f'{d}_archive'), ('cook_service', f'{d}_service'), ('cook-admin', f'{c}-admin'), ('cookfile-', f'{c}file-'), ('cook.news', f'{d}.news'), ('cook.js', 'country.js'), ('makeCook', 'makeCountry'), ('runCook', 'runCountry'), ('20261223', str(lock)), ('Cook Islands', name)): t = t.replace(a, b)
        return re.sub(r'https://script\.google\.com/macros/s/[\w-]+/exec', A % old if old else FIRST, t)
    (O/'country.js').write_text(f'// Generated from apps-script/ by scripts/supabase/country-admin/build.py. Edit the originals, not this file.\n/* eslint-disable */\nexport function makeCountry({{ {SERVICES} }}, who) {{\nvar module;\n' + country_js(c) + '}\n')
    ca = 'const CA = `' + (R/'scripts/supabase-root-ca.crt').read_text().strip() + '\\n`;'
    (O/'index.ts').write_text(named((K/'index.head.ts').read_text()) + ca + '\n\n' + named((K/'index.tail.ts').read_text()))
    for f in ('google.js', 'store.js', 'auth.js'): (O/f).write_text(named((K/f).read_text()))
    p = O/'store.js'; s = p.read_text(); i = s.index('    const load = async'); s = s[:i] + named(LOAD) + s[s.index('    await load(QUEUES);'):]; p.write_text(s)
    if c == 'vanuatu': vanuatu_shape(O)
    if not old:
        p = O/'auth.js'; s = p.read_text(); o = '!["owner", "admin"].includes(j.role)'; assert s.count(o) == 1  # reviewers of PNG are not reviewers here
        p.write_text(s.replace(o, 'j.role !== "owner"').replace('the old Google service\n// already accepted: each is checked there once', 'the PNG Admin\n// already accepts: each is checked there once'))
    left = [f for f in ('google.js', 'store.js', 'auth.js', 'index.ts') if re.search('cook', (O/f).read_text(), re.I)]
    assert not left, left
    print('Ready to deploy from', O)

if __name__ == '__main__':
    for c in sys.argv[1:] or COUNTRY: build(c)
