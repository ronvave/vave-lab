// Admin "Add a new role" panel: concurrent / ended choices, headline sync and
// the appendRow change it contributes. Run: node tests/admin-add-position-ui.test.cjs
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'js/admin-add-position.js'), 'utf8');

function page(url, rowsHtml, summary) {
  const dom = new JSDOM(`<!doctype html><body><div id="edit-modal">
    <fieldset id="fs-current"><legend>Current position</legend>
      <input id="me-title" data-ws="Scholars" data-field="Current Title / Role" data-loaded="${summary.title}" value="${summary.title}">
      <input id="me-institution" data-ws="Scholars" data-field="Current Institution" data-loaded="${summary.inst}" value="${summary.inst}">
      <input id="me-inst-country" data-ws="Scholars" data-field="Institution Country" data-loaded="Fiji" value="Fiji">
      <input id="me-department" data-ws="Scholars" data-field="Current Department / Unit" data-loaded="" value="">
    </fieldset>
    <div id="positions-container">${rowsHtml}</div></div></body>`, { url, runScripts: 'outside-only' });
  dom.window.eval(src);
  return dom.window;
}
const rowBlock = (n, fields) => '<div class="row-block"><div class="mono">Row ' + n + '</div><div class="form-grid">' +
  Object.keys(fields).map(f => `<input class="me-row-input" data-ws="Positions" data-field="${f}" data-row="${n}" data-loaded="${fields[f]}" value="${fields[f]}">`).join('') + '</div></div>';
const fire = (w, el, type) => el.dispatchEvent(new w.Event(type, { bubbles: true }));

// Fiji: existing current row, new headline role, old role ended in 2026.
{
  const fields = { 'Role Status': 'Current', 'Academic / Professional Title (verbatim)': 'Permanent Secretary', 'Institution': 'Ministry of Foreign Affairs', 'Start Year': '2025', 'End Year': '' };
  const w = page('https://ronvave.github.io/vave-lab/admin-master.html', rowBlock(5, fields), { title: 'Permanent Secretary', inst: 'Ministry of Foreign Affairs' });
  const d = w.document;
  const rows = [{ rowNumber: 5, fields }];
  w.AdminAddPosition.attach('ITK-S0247', rows, d.getElementById('positions-container'));
  assert.equal(w.AdminAddPosition.country, 'fiji');
  const panel = d.getElementById('vl-roles-panel');
  assert.ok(panel && d.getElementById('fs-current').contains(panel), 'panel sits in the Current position fieldset');
  assert.equal(panel.querySelectorAll('.vl-existing').length, 1, 'summary role matches the Positions row, so only one entry');
  assert.ok(d.querySelector('.vl-row-ended'), 'per-row ended bar');
  assert.equal(w.AdminAddPosition.collect('ITK-S0247').length, 0);

  fire(w, panel.querySelector('[data-vl-add]'), 'click');
  const set = (k, v) => { const el = panel.querySelector('[data-vl-key="' + k + '"]'); el.value = v; fire(w, el, 'input'); };
  set('title', 'Director Development, Grants & Strategic Partnerships');
  set('inst', 'The University of the South Pacific');
  set('start', '2026');
  set('source', 'https://lnkd.in/p/g7-2Kg8T');
  assert.equal(d.getElementById('me-title').value, 'Director Development, Grants & Strategic Partnerships', 'headline synced');
  assert.equal(d.getElementById('me-institution').value, 'The University of the South Pacific');

  // Mark the earlier role as ended, 2026.
  const endedRadio = panel.querySelector('.vl-existing input[value="ended"]');
  endedRadio.checked = true; fire(w, endedRadio, 'change');
  const yr = d.querySelector('#vl-roles-panel [data-vl-endyear="row5"]');
  yr.value = '2026'; fire(w, yr, 'input');
  const st = d.querySelector('.me-row-input[data-field="Role Status"][data-row="5"]');
  const en = d.querySelector('.me-row-input[data-field="End Year"][data-row="5"]');
  assert.equal(st.value, 'Past'); assert.equal(en.value, '2026');
  assert.ok(d.querySelector('[data-vl-rowcheck]').checked, 'row bar mirrors the choice');

  const out = w.AdminAddPosition.collect('ITK-S0247');
  assert.equal(out.length, 1);
  assert.equal(out[0].op, 'appendRow');
  assert.equal(out[0].fields['Academic / Professional Title (verbatim)'], 'Director Development, Grants & Strategic Partnerships');
  assert.equal(out[0].fields['Role Status'], 'Current');
  assert.equal(out[0].fields['Start Year'], '2026');
  assert.equal(out[0].fields['Source URL'], 'https://lnkd.in/p/g7-2Kg8T');
  assert.match(out[0].newValue, /2026–present/);
  assert.equal(w.AdminAddPosition.collect('ITK-S0001').length, 0, 'other scholars never receive these changes');

  // Concurrent: switch back, status restored.
  const cont = panel.querySelector('.vl-existing input[value="continue"]');
  cont.checked = true; fire(w, cont, 'change');
  assert.equal(st.value, 'Current'); assert.equal(en.value, '');

  // Unchecking headline restores the loaded summary.
  const hl = d.querySelector('#vl-roles-panel [data-vl-key="headline"]');
  hl.checked = false; fire(w, hl, 'change');
  assert.equal(d.getElementById('me-title').value, 'Permanent Secretary');
  console.log('PASS Fiji panel: new headline role, concurrent/ended choice, end year, row mirror, restore');
}

// Scholars-only headline role (no Positions rows) is preserved when replaced.
{
  const w = page('https://ronvave.github.io/vave-lab/admin-hawaii-master.html', '', { title: 'Professor', inst: 'UH Manoa' });
  const d = w.document;
  w.AdminAddPosition.attach('HAW-S0001', [], d.getElementById('positions-container'));
  assert.match(d.getElementById('positions-container').textContent, /Add a new role/);
  const panel = d.getElementById('vl-roles-panel');
  assert.equal(panel.querySelectorAll('[data-vl-summary]').length, 1);
  fire(w, panel.querySelector('[data-vl-add]'), 'click');
  const t = panel.querySelector('[data-vl-key="title"]'); t.value = 'Dean'; fire(w, t, 'input');
  const i = panel.querySelector('[data-vl-key="inst"]'); i.value = 'UH Hilo'; fire(w, i, 'input');
  let out = w.AdminAddPosition.collect('HAW-S0001');
  assert.equal(out.length, 2, 'earlier headline role kept as concurrent row + new role');
  assert.equal(out[0].fields['Academic / Professional Title (verbatim)'], 'Professor');
  assert.equal(out[0].fields['Role Status'], 'Current');
  const ended = panel.querySelector('[data-vl-summary] input[value="ended"]'); ended.checked = true; fire(w, ended, 'change');
  const y = panel.querySelector('[data-vl-endyear="summary"]'); y.value = '2024'; fire(w, y, 'input');
  out = w.AdminAddPosition.collect('HAW-S0001');
  assert.equal(out[0].fields['Role Status'], 'Former');
  assert.equal(out[0].fields['End Year'], '2024');
  console.log('PASS Hawaii panel: Scholars-only headline role preserved as concurrent or Former with end year');
}

// Solomon and Vanuatu field names / status values.
{
  const w = page('https://ronvave.github.io/vave-lab/admin-solomon-islands-master.html', '', { title: '', inst: '' });
  w.AdminAddPosition.attach('SOL-S0001', [], w.document.getElementById('positions-container'));
  const p = w.document.getElementById('vl-roles-panel');
  fire(w, p.querySelector('[data-vl-add]'), 'click');
  const t = p.querySelector('[data-vl-key="title"]'); t.value = 'Dean'; fire(w, t, 'input');
  const out = w.AdminAddPosition.collect('SOL-S0001');
  assert.equal(Object.keys(out[0].fields).sort().join('|'), 'Current Flag|Title');
  assert.equal(out[0].fields['Current Flag'], 'TRUE');
  const v = page('https://ronvave.github.io/vave-lab/admin-vanuatu-master.html', '', { title: '', inst: '' });
  v.AdminAddPosition.attach('VAN-S0001', [], v.document.getElementById('positions-container'));
  const vp = v.document.getElementById('vl-roles-panel');
  fire(v, vp.querySelector('[data-vl-add]'), 'click');
  const vt = vp.querySelector('[data-vl-key="title"]'); vt.value = 'Director'; fire(v, vt, 'input');
  const pr = vp.querySelector('[data-vl-key="status"][value="ended"]'); pr.checked = true; fire(v, pr, 'change');
  const ve = vp.querySelector('[data-vl-key="end"]'); ve.value = '2020'; fire(v, ve, 'input');
  const vo = v.AdminAddPosition.collect('VAN-S0001');
  assert.equal(vo[0].fields['Title / Role'], 'Director');
  assert.equal(vo[0].fields['Current?'], 'Former');
  assert.equal(vo[0].fields['End Year'], '2020');
  console.log('PASS Solomon (Title / Current Flag TRUE) and Vanuatu (Title / Role / Current? Former + End Year) mappings');
}
