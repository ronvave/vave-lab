// Add a scholar, degree or publication to one country's main records. Adapted from the Fiji Admin.
// Every save repeats the check, inside one all-or-nothing transaction. c = { sql, w: schema, g: country config, who, day }.
import { CONFIG } from './config.js';
const J = (o) => JSON.stringify(o), str = (v) => String(v == null ? '' : v).trim();
const HOMOG = /[\u2018\u2019\u02bb\u02bc'`]/g;
export const fold = (t) => str(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(HOMOG, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const words = (t) => fold(t).split(' ').filter(Boolean);
const doiOf = (v) => str(v).replace(/^(https?:\/\/(dx\.)?doi\.org\/|doi:\s*)/i, '').replace(/[.,;\s]+$/, '');
const urlKey = (v) => str(v).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/#.*$/, '').replace(/\/+$/, '');
const near = (a, b) => { // same, or one letter different
  if (a === b) return true; if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};
const flip = (n) => { const p = str(n).split(','); if (p.length > 1) return { family: p[0].trim(), given: p.slice(1).join(',').trim() }; const w = str(n).split(/\s+/); return { family: w.length > 1 ? w[w.length - 1] : str(n), given: w.slice(0, -1).join(' ') }; };
const tidyAuthor = (n) => { const a = flip(n); return a.given ? a.family + ', ' + a.given : a.family; };
// Countries and territories come from the UN list, with everyday names. They are never read from existing records.
const COUNTRIES = ["Afghanistan", "Albania", "Algeria", "American Samoa", "Andorra", "Angola", "Anguilla", "Antigua and Barbuda", "Argentina", "Armenia", "Aruba", "Australia", "Austria", "Azerbaijan", "Åland Islands", "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bermuda", "Bhutan", "Bolivia", "Bonaire, Sint Eustatius and Saba", "Bosnia and Herzegovina", "Botswana", "Brazil", "British Virgin Islands", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Cayman Islands", "Central African Republic", "Chad", "Chile", "China", "Christmas Island", "Cocos (Keeling) Islands", "Colombia", "Comoros", "Congo", "Cook Islands", "Costa Rica", "Côte d’Ivoire", "Croatia", "Cuba", "Curaçao", "Cyprus", "Czechia", "Democratic Republic of the Congo", "Denmark", "Djibouti", "Dominica", "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini", "Ethiopia", "Falkland Islands", "Faroe Islands", "Federated States of Micronesia", "Fiji", "Finland", "France", "French Guiana", "French Polynesia", "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Gibraltar", "Greece", "Greenland", "Grenada", "Guadeloupe", "Guam", "Guatemala", "Guernsey", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Holy See", "Honduras", "Hong Kong", "Hungary", "Iceland", "India", "Indonesia", "Iran", "Iraq", "Ireland", "Isle of Man", "Israel", "Italy", "Jamaica", "Japan", "Jersey", "Jordan", "Kazakhstan", "Kenya", "Kiribati", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Macao", "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands", "Martinique", "Mauritania", "Mauritius", "Mayotte", "Mexico", "Moldova", "Monaco", "Mongolia", "Montenegro", "Montserrat", "Morocco", "Mozambique", "Myanmar", "Namibia", "Naoero", "Nepal", "Netherlands", "New Caledonia", "New Zealand", "Nicaragua", "Niger", "Nigeria", "Niue", "Norfolk Island", "North Korea", "North Macedonia", "Northern Mariana Islands", "Norway", "Oman", "Pakistan", "Palau", "Palestine", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Pitcairn Islands", "Poland", "Portugal", "Puerto Rico", "Qatar", "Réunion", "Romania", "Russia", "Rwanda", "Saint Barthélemy", "Saint Helena", "Saint Kitts and Nevis", "Saint Lucia", "Saint Martin", "Saint Pierre and Miquelon", "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore", "Sint Maarten", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Svalbard and Jan Mayen", "Sweden", "Switzerland", "Syria", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tokelau", "Tonga", "Trinidad and Tobago", "Tunisia", "Turkmenistan", "Turks and Caicos Islands", "Tuvalu", "Türkiye", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "United States Virgin Islands", "Uruguay", "Uzbekistan", "Vanuatu", "Venezuela", "Vietnam", "Wallis and Futuna", "Western Sahara", "Yemen", "Zambia", "Zimbabwe"];
const COUNTRY = new Map([...COUNTRIES.map((c) => [c, c]), ...Object.entries({"Bolivia (Plurinational State of)": "Bolivia", "Brunei Darussalam": "Brunei", "China, Hong Kong Special Administrative Region": "Hong Kong", "China, Macao Special Administrative Region": "Macao", "Democratic People's Republic of Korea": "North Korea", "Falkland Islands (Malvinas)": "Falkland Islands", "Iran (Islamic Republic of)": "Iran", "Lao People's Democratic Republic": "Laos", "Micronesia (Federated States of)": "Federated States of Micronesia", "Netherlands (Kingdom of the)": "Netherlands", "Republic of Korea": "South Korea", "Republic of Moldova": "Moldova", "Russian Federation": "Russia", "State of Palestine": "Palestine", "Syrian Arab Republic": "Syria", "United Republic of Tanzania": "Tanzania", "United Kingdom of Great Britain and Northern Ireland": "United Kingdom", "United States of America": "United States", "Venezuela (Bolivarian Republic of)": "Venezuela", "Viet Nam": "Vietnam", "Wallis and Futuna Islands": "Wallis and Futuna", "Pitcairn": "Pitcairn Islands", "Svalbard and Jan Mayen Islands": "Svalbard and Jan Mayen", "Saint Martin (French Part)": "Saint Martin", "Sint Maarten (Dutch part)": "Sint Maarten", "Nauru": "Naoero", "USA": "United States", "US": "United States", "UK": "United Kingdom", "England": "United Kingdom", "Scotland": "United Kingdom", "Wales": "United Kingdom", "Northern Ireland": "United Kingdom", "FSM": "Federated States of Micronesia", "PNG": "Papua New Guinea", "Korea": "South Korea", "Turkey": "Türkiye", "Aotearoa New Zealand": "New Zealand", "Hawaii": "United States"})].map(([k, v]) => [fold(k), v]));
function country(row, errors, notes, col, field) {
  if (!row[col] || errors[field]) return; const c = COUNTRY.get(fold(row[col]).replace(/^the /, ''));
  if (!c) errors[field] = 'Choose a country from the list'; else { if (fold(c) !== fold(row[col])) notes.push('Country: “' + row[col] + '” is saved as ' + c + '.'); row[col] = c; }
}
const NOUNI = /^(not (found|known|stated)|unknown|unresolved|none|tbc|n\/?a)\b/i, IN = 'In progress', DONE = 'Completed', NOYEAR = 'Completed, year not known';

// ---------- forms: the browser draws these, and only these fields can be saved ----------
const YES = [['TRUE', 'Yes'], ['FALSE', 'No']];
const VERIFY = ['Verified', 'Probable', ['Not checked', 'Not yet verified']];
const TYPES = ['Journal Article', 'Book Chapter', 'Book', 'Report', 'PhD Thesis', "Master's Thesis", 'Other Thesis', 'Conference Paper', 'Working Paper', 'Book Review', 'Preprint', 'Unpublished', 'Other'];
const HAW = { 'Journal Article': 'Journal article', 'Book Chapter': 'Book chapter', 'PhD Thesis': 'Doctoral dissertation', "Master's Thesis": "Master's thesis", 'Conference Paper': 'Conference paper', 'Other Thesis': 'Other thesis', 'Working Paper': 'Working paper', 'Book Review': 'Book review' };
export function forms(w) {
  const g = CONFIG[w], S = g.study, D = g.cols.degree, sides = g.sides || ['Father’s side', 'Mother’s side'];
  const home = (k) => g.home[k].map(([col, label, type, list]) => [col, label, type, list || 0, type === 'places' ? 'Separate more than one with a semicolon' : list === 'ethnicities' ? 'Admin only. Never shown on the dashboard' : '']);
  const out = {
    scholar: [
      ['Name', '', [['family_name', 'Family name', 'text', 0, '', 0, 1], ['given_names', 'Given names', 'text', 0, 'First and middle names', 0, 1], ['title_salutation', 'Title', 'select', ['Dr', 'Prof', 'Rev', 'Rev Dr', 'Mr', 'Mrs', 'Ms']], ['gender', 'Gender', 'select', [...g.gender, 'Unknown / verify']], ['name_variants_aliases', 'Other names used', 'text', 0, 'Separate each name with a semicolon', 1]]],
      [g.people + ' identity', 'Needed before anyone is added.', [['_basis', 'How do you know this person is ' + (/^FSM/.test(g.people) ? 'Indigenous to FSM' : g.people) + '?', 'select', [['owner', 'I confirm it myself'], ['source', 'A source says so']], '', 0, 1], ['source_basis', 'Where did this record come from?', 'text', 0, 'For example, a graduation list or a colleague', 0, 1], ['identity_evidence', 'Evidence', 'area', 0, 'Needed if a source says so. Name the source and give its link.', 1]]],
      ['Current work', '', [['current_title_role', 'Title or role', 'text'], ['primary_discipline_field', 'Main field', 'list', 'fields'], ['current_institution', 'Institution', 'list', 'institutions'], ['current_department_unit', 'Department or unit', 'text'], ['institution_country', 'Country of institution', 'list', 'countries', 'Choose from the list'], ['medical_doctor', 'Medical doctor?', 'select', YES], ['retired', 'Retired?', 'select', YES]]],
      [sides[0], 'Leave blank if not known.', home('f')],
      [sides[1], 'Leave blank if not known.', [...home('m'), [g.notes, 'Notes about home places', 'area', 0, '', 1]]],
      ['Links, dates and notes', 'Do not enter emails or phone numbers.', [['current_profile_url', 'Profile page', 'url'], ['google_scholar_url', 'Google Scholar page', 'url'], ['orcid_researcher_id', 'ORCID', 'text'], ['alive_deceased', 'Alive or deceased', 'select', ['Alive', 'Deceased', 'Unknown']], ['year_of_birth', 'Year of birth', 'year'], ['year_of_death', 'Year of death', 'year'], ['record_notes', 'Record notes', 'area', 0, 'Put bachelor’s and medical degrees here', 1]]]
    ],
    degree: [
      ['Scholar', 'Not in the list? Add the scholar first.', 'person'],
      ['Degree', 'Master’s and doctoral degrees only.', [['degree_stage', 'Level', 'select', [["Master's", 'Master’s'], [g.phd, g.prof ? 'PhD' : 'PhD or other doctorate'], ...(g.prof ? ['Professional Doctorate'] : [])], '', 0, 1], ['degree_qualification', 'Degree name', 'text', 0, 'For example, Master of Science', 0, 1], ['field_discipline', 'Field', 'list', 'fields', '', 0, 1], ['broad_discipline', 'Broad field', 'list', 'broad', 'Worked out if left blank'], ['study_mode', 'How was it studied?', 'select', ['Coursework', 'By thesis']]]],
      ['University', '', [['university_as_recorded', 'University', 'list', 'universities', 'Type it as the source does. The usual name is worked out for you.', 1], ['country', 'Country', 'list', 'countries', 'Choose from the list. Filled in for known universities'], ['city', 'City', 'text'], ...(w === 'hawaii' ? [['region', 'State', 'text', 0, 'If it is in the United States']] : [])]],
      ['Dates', '', [['completion_status', 'Finished?', 'select', [DONE, IN, NOYEAR], '', 0, 1], ['finish_completion_year', 'Year completed', 'year'], ['start_year', 'Start year', 'year']]],
      ['Thesis', 'Leave blank for coursework degrees.', [['thesis_research_title', 'Thesis title', 'area', 0, '', 1], ['thesis_repository_url', 'Link to the thesis', 'url', 0, '', 1]]],
      ['Evidence', '', [['verification', 'How sure is this?', 'select', VERIFY, w === 'vanuatu' ? 'Only Verified degrees show on the dashboard' : '', 0, 1], ['_evidence', 'Evidence link', 'url'], ...(D.evidence_url_2 ? [['evidence_url_2', 'Second evidence link', 'url']] : []), ['notes', 'Notes', 'area', 0, '', 1]]]
    ],
    publication: [
      ['Publication', '', [['publication_type', 'Type', 'select', TYPES, '', 0, 1], ['year', 'Year', 'year', 0, '', 0, 1], ['title', 'Title', 'area', 0, '', 1, 1]]],
      ['Authors, in printed order', 'Add every author. Scholars you choose by name get this publication on their card.', 'authors'],
      ['Where it was published', '', [['journal_book_title', 'Journal or book title', 'list', 'journals', '', 1], ['publisher_institution_school', 'Publisher', 'list', 'universities', '', 1], ['volume', 'Volume', 'text'], ['issue', 'Issue', 'text'], ['pages', 'Pages', 'text'], ['handle_isbn', 'Handle or ISBN', 'text'], ['doi', 'DOI', 'text', 0, 'For example, 10.1234/abcd'], ['url', 'Link', 'url', 0, 'Made from the DOI if left blank']]],
      ['Where the study was done', 'Tick the ' + S.word + ' the study covers, or the general option at the end. Leave blank if it was done elsewhere.', 'provinces'],
      ['Record', '', [['record_source', 'Where did this record come from?', 'text', 0, 'For example, the journal page or a CV', 0, 1], ['about_country', 'Is it about ' + (w === 'fsm' ? 'FSM' : w === 'marshall' ? 'the Marshall Islands' : g.name) + '?', 'select', YES, 'Worked out from the places if left blank'], ['record_notes', 'Notes', 'area', 0, '', 1]]]
    ]
  };
  return out;
}
const places = (g) => Object.values(g.groups).flat(), groupOf = (g, p) => Object.keys(g.groups).find((k) => g.groups[k].includes(p)) || null;
function studyPlaces(g) { // [value, label, heading]
  const S = g.study, names = Object.keys(g.groups);
  if (S.islands || S.states) return names.map((k) => [k, k, '']);
  return names.flatMap((k) => [...(S.whole ? [['*' + k, k + ' — ' + S.whole, k]] : []), ...g.groups[k].map((p) => [p, p, names.length > 1 ? k : ''])]);
}

// ---------- helpers ----------
function clean(c, kind, input) {
  const errors = {}, row = {}, defs = new Map(forms(c.w)[kind].flatMap((s) => Array.isArray(s[2]) ? s[2] : []).map((f) => [f[0], f]));
  for (const [k, raw] of Object.entries(input && typeof input === 'object' ? input : {})) {
    const v = str(raw).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); if (!v) continue;
    const f = defs.get(k); if (!f) { errors[str(k)] = 'This field cannot be saved'; continue; } const t = f[2];
    if (v.length > (t === 'area' ? 6000 : 1000)) errors[k] = 'This is too long';
    else if (t === 'select') { const ok = f[3].map((o) => Array.isArray(o) ? o[0] : o); if (!ok.includes(v)) errors[k] = 'Choose one from the list'; else row[k] = f[3] === YES ? v === 'TRUE' : v; }
    else if (t === 'year') { if (!/^(1[89]|20)\d\d$/.test(v)) errors[k] = 'Give a four-digit year'; else row[k] = +v; }
    else if (t === 'url') { let u; try { u = new URL(v); } catch { u = null; } if (!u || !/^https?:$/.test(u.protocol) || /\s/.test(v) || u.username || u.password) errors[k] = 'Give a full web address starting with https://'; else row[k] = v; }
    else if (t === 'group') { if (!c.g.groups[v]) errors[k] = 'Choose one from the list'; else row[k] = v; }
    else if (t === 'place') { if (!places(c.g).includes(v)) errors[k] = 'Choose one from the list'; else row[k] = v; }
    else if (t === 'places') { const all = places(c.g), got = v.split(';').map((x) => x.trim()).filter(Boolean).map((x) => all.find((p) => fold(p) === fold(x))); if (got.some((x) => !x)) errors[k] = 'Choose from the list'; else row[k] = [...new Set(got)].join('; '); }
    else if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(v)) errors[k] = 'Remove the email address. Private contact details are not kept here';
    else if (/\+\d{1,3}[\s-]?\d{3}/.test(v)) errors[k] = 'Remove the phone number. Private contact details are not kept here';
    else row[k] = v;
  }
  return { row, errors };
}
const need = (row, errors, list) => { for (const [col, text] of list) if (row[col] == null && !errors[col]) errors[col] = text || 'This is needed'; };
const T = (c, table) => c.sql(c.w + '.' + table);
// Keep only columns this country has, and store Yes/No the way each column does.
function fit(c, table, row) {
  const have = c.g.cols[table], out = {};
  for (const [k, v] of Object.entries(row)) if (have[k] && v !== undefined && v !== null && v !== '') out[k] = have[k] === 'b' ? v === true || v === 'Yes' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v;
  return out;
}
const insert = (c, table, row) => { const r = fit(c, table, row), cols = Object.keys(r); return c.sql`insert into ${T(c, table)} (${c.sql(cols)}) select ${c.sql(cols)} from jsonb_populate_record(null::${T(c, table)}, ${J(r)}::text::jsonb)`; };
async function change(c, table, key, id, row) {
  const have = c.g.cols[table], r = Object.fromEntries(Object.entries({ ...row, updated_at: c.day, updated_by: c.who }).filter(([k]) => have[k])), cols = Object.keys(r);
  for (const k of cols) if (r[k] !== null) r[k] = fit(c, table, { [k]: r[k] })[k] ?? null;
  await c.sql`update ${T(c, table)} t set ${cols.map((k, i) => c.sql`${i ? c.sql`,` : c.sql``}${c.sql(k)}=x.${c.sql(k)}`)} from jsonb_populate_record(null::${T(c, table)}, ${J(r)}::text::jsonb) x where t.${c.sql(key)}=${id}`;
}
const KEY = { scholar: 'scholar_id', degree: 'degree_id', authorship: 'authorship_id', publication: 'publication_id', research_geography: 'geography_record_id' };
// The next number also counts records in Recently deleted, so an ID is never given to someone else.
async function nextId(c, table) {
  const [stem, width] = c.g.ids[table], [r] = await c.sql`select scholar_links.last_number(${c.w}::text, ${table}::text, ${stem}::text)+1 n`;
  return stem + String(r.n).padStart(width, '0');
}
const scholarOf = async (c, id) => (await c.sql`select scholar_id id, scholar_name name, family_name f, given_names g, highest_degree_recorded hi, pg_status_recorded pg, roster from ${T(c, 'scholar')} where scholar_id=${str(id).toUpperCase()}`)[0];
// Names are stored "Given Family" in these countries.
const parts = (s) => { const a = flip(s.name); return { f: fold(s.f || a.family), g: words(s.g || a.given) }; };
const printed = (s) => { const a = flip(s.name), f = str(s.f) || a.family, g = str(s.g) || a.given; return g ? f + ', ' + g : f; };

// ---------- scholar ----------
async function checkScholar(c, body) {
  const { row, errors } = clean(c, 'scholar', body.fields), dups = [], notes = [], g = c.g, basis = row._basis; delete row._basis;
  need(row, errors, [['family_name'], ['given_names'], ['source_basis', 'Say where this information came from']]);
  if (!basis && !errors._basis) errors._basis = 'Choose how you know this person is ' + (/^FSM/.test(g.people) ? 'Indigenous to FSM' : g.people);
  if (basis === 'source' && !row.identity_evidence && !errors.identity_evidence) errors.identity_evidence = 'Name the source that says so';
  country(row, errors, notes, 'institution_country', 'institution_country');
  if (row.year_of_birth && row.year_of_death && row.year_of_death < row.year_of_birth) errors.year_of_death = 'This is before the year of birth';
  if (row.year_of_death && row.alive_deceased !== 'Deceased') errors.alive_deceased = 'A year of death is given, so choose Deceased';
  for (const side of ['f', 'm']) {
    const col = (g.home[side].find((f) => /^places?$/.test(f[2])) || [])[0]; if (!col || !row[col]) continue; const top = groupOf(g, row[col].split(';')[0].trim());
    const auto = g.auto && (side === 'f' ? g.auto : g.auto.replace('_1_', '_2_').replace('paternal', 'maternal')); if (!auto || !g.cols.scholar[auto] || !top) continue;
    if (row[auto] && row[auto] !== top) errors[col] = row[col] + ' is in ' + top + ', not ' + row[auto]; else row[auto] = top;
  }
  const F = fold(row.family_name), G = words(row.given_names), orcid = (str(row.orcid_researcher_id).match(/\d{4}-\d{4}-\d{4}-\d{3}[\dX]/i) || [''])[0].toUpperCase();
  if (row.orcid_researcher_id && !orcid) errors.orcid_researcher_id = 'An ORCID looks like 0000-0002-1825-0097';
  if (F && G.length) for (const s of await c.sql`select scholar_id id, scholar_name name, family_name f, given_names g, preferred_family_name pf, name_variants_aliases al, orcid_researcher_id o, current_institution inst, primary_discipline_field d, roster from ${T(c, 'scholar')}`) {
    const { f: sf, g: sg } = parts(s), aliases = str(s.al).split(/[;|]/).map((x) => words(x).sort().join(' ')), mine = [...words(F), ...G].sort().join(' ');
    let why = '', strong = false;
    if (orcid && str(s.o).toUpperCase().includes(orcid)) { why = 'Same ORCID'; strong = true; }
    else if (mine === [...words(sf), ...sg].sort().join(' ') || mine === words(s.name).sort().join(' ')) { why = 'Same name'; strong = true; }
    else if (aliases.includes(mine)) { why = 'Same as another name on this record'; strong = true; }
    else {
      const fam = near(F, sf) || (s.pf && near(F, fold(s.pf))), a = G[0], b = sg[0] || '';
      if (fam && a && b && (near(a, b) || G.some((x) => x.length > 2 && sg.some((y) => near(x, y))) || ((a.length === 1 || b.length === 1) && a[0] === b[0]))) why = 'Very similar name';
      else if (G.length > 1 && G.join(' ') === sg.join(' ')) why = 'Same given names, different family name';
    }
    if (why) dups.push({ id: s.id, scholarId: s.id, title: s.name, detail: [s.d, s.inst, s.roster === 'core' ? '' : 'On the part-' + g.people + ' list'].filter(Boolean).join(' · '), why, strong, block: why === 'Same ORCID' });
  }
  if (![...g.home.f, ...g.home.m].some((f) => f[3] !== 'ethnicities' && row[f[0]])) notes.push('No home place was entered.');
  const id = await nextId(c, 'scholar'), alive = !row.alive_deceased || row.alive_deceased === 'Alive' ? g.alive : row.alive_deceased;
  const out = { medical_doctor: false, retired: false, ...g.new, ...row, scholar_id: id, scholar_name: [row.given_names, row.family_name].filter(Boolean).join(' '), alive_deceased: alive };
  if (g.identity) out.identity_verification_status = g.identity[basis === 'source' ? 1 : 0];
  if (!out.identity_evidence) out.identity_evidence = 'Owner-confirmed ' + g.people + ' identity (' + c.day + ').';
  Object.assign(out, { roster: 'core', identity_last_checked: c.day, public_display_approved: true, created_at: c.day, created_by: c.who });
  if (out.medical_doctor) notes.push('Medical doctors are always kept, even when the medical school or year is not known. A bachelor’s medical degree goes in Record notes, not in a degree row.');
  return { id, scholarId: id, errors, dups, notes, table: 'scholar', row: out, extra: [], save: () => insert(c, 'scholar', out) };
}

// ---------- degree ----------
async function checkDegree(c, body) {
  const { row, errors } = clean(c, 'degree', body.fields), dups = [], notes = [], s = await scholarOf(c, body.scholarId), g = c.g, D = T(c, 'degree'), H = g.cols.degree;
  if (!s) errors.Scholar = 'Choose the scholar this degree belongs to';
  need(row, errors, [['degree_stage', 'Choose the level'], ['degree_qualification'], ['field_discipline'], ['completion_status', 'Choose one'], ['verification', 'Choose how sure this is']]);
  if (/^(bachelor|b\.?\s?a\b|b\.?\s?sc|b\.?\s?ed\b|mbbs|diploma|certificate|postgraduate (diploma|certificate)|pg\s?dip)/i.test(str(row.degree_qualification))) errors.degree_qualification = 'Only Master’s and doctoral degrees are kept as degree rows. Put this one in the scholar’s Record notes';
  const st = row.completion_status, y = row.finish_completion_year, now = +c.day.slice(0, 4);
  if (st === DONE && !errors.finish_completion_year) { if (!y) errors.finish_completion_year = 'Give the four-digit year, or choose “Completed, year not known”'; else if (y > now) errors.finish_completion_year = 'A completed degree needs a year up to ' + now; }
  if (st === IN && y) errors.finish_completion_year = 'Leave the year blank while the degree is in progress';
  if (st === NOYEAR && y) errors.finish_completion_year = 'A year is given, so choose Completed';
  if (row.start_year && y && row.start_year > y) errors.start_year = 'This is after the completion year';
  if (row.start_year && row.start_year > now + 1) errors.start_year = 'This is too far in the future';
  country(row, errors, notes, 'country', 'country'); const typed = row.university_as_recorded;
  if (NOUNI.test(str(typed))) errors.university_as_recorded = 'Leave this blank if the university is not known';
  else if (/ \/ /.test(str(typed))) errors.university_as_recorded = 'This looks like a field of study. Give the university’s name';
  else if (typed && COUNTRY.has(fold(typed))) errors.university_as_recorded = 'This is a country. Give the university’s name';
  else if (typed) {
    const known = await c.sql`select university u, university_as_recorded o, country, city, region, institution_id i, count(*)::int n from ${D} where university is not null group by 1,2,3,4,5,6 order by n desc`;
    const k = fold(typed), hit = known.find((x) => fold(x.u) === k) || known.find((x) => fold(x.o) === k), same = hit ? known.filter((x) => x.u === hit.u) : [], first = (col) => (same.find((x) => x[col]) || {})[col];
    row.university = hit ? hit.u : typed;
    if (!hit) notes.push('“' + typed + '” is not used on any other degree yet. Check the spelling.');
    if (!row.country && first('country')) { row.country = first('country'); notes.push('Country filled in from other degrees at this university: ' + row.country + '.'); }
    if (first('country') === row.country) { row.city ||= first('city'); row.region ||= first('region'); row.institution_id = first('i'); }
    if (!row.institution_id) { const inst = (await c.sql`select institution_id i, institution n from ${T(c, 'institution')} where institution is not null`).find((x) => fold(x.n) === fold(row.university)); if (inst) row.institution_id = inst.i; }
  } else notes.push('No university was entered. The degree will be saved without one.');
  if (row.country) { if (c.w === 'png' && row.country === 'Czechia') row.country = 'Czech Republic'; const [r] = await c.sql`select mode() within group (order by region) filter (where region is not null) r, count(*)::int n from ${D} where country=${row.country}`; if (r.r && !row.region && row.country !== 'United States') row.region = r.r; if (!r.n) notes.push('“' + row.country + '” is not used as a country on any other degree yet. Check the spelling.'); }
  else if (typed && !errors.country) errors.country = 'Give the country of this university';
  if (c.w === 'hawaii' && row.country === 'United States' && !row.region && !errors.region) errors.region = 'Give the state';
  if (!row._evidence) notes.push('No evidence link was entered.');
  if (row.field_discipline && (!row.broad_discipline || !row.short_discipline)) { const [b] = await c.sql`select mode() within group (order by broad_discipline) filter (where broad_discipline is not null) b, mode() within group (order by short_discipline) filter (where short_discipline is not null) s from ${D} where lower(field_discipline)=lower(${row.field_discipline}::text)`; row.broad_discipline ||= b.b; row.short_discipline = b.s; }
  if (row.field_discipline && !row.broad_discipline && !['tonga', 'hawaii', 'png', 'nz'].includes(c.w)) notes.push('The broad field could not be worked out. Choose one if you can, so this degree is counted in the field charts.');
  const level = (v) => /professional/i.test(v || '') ? 'pro' : /phd|doctor/i.test(v || '') ? 'phd' : /master/i.test(v || '') ? 'ma' : '', L = level(row.degree_stage);
  if (s) for (const d of await c.sql`select degree_id id, degree_stage st, degree_qualification q, field_discipline f, university u, finish_completion_year y, completion_status c from ${D} where scholar_id=${s.id} order by degree_id`) {
    if (level(d.st) !== L || !L) continue; const uni = row.university && fold(d.u) === fold(row.university), q = fold(d.q) === fold(row.degree_qualification), same = uni && q && (!d.y || !y || +str(d.y).slice(0, 4) === y);
    dups.push({ id: d.id, scholarId: s.id, title: d.q || d.st, detail: [d.f, d.u, d.y, d.c].filter(Boolean).join(' · '), why: same ? 'Same degree, university and year' : uni ? 'Same level at the same university' : 'This scholar already has a ' + d.st + ' degree', strong: uni || q || L === 'phd', block: same });
  }
  const sid = s ? s.id : '', ev = row._evidence, f = { ...row }; delete f._evidence;
  if (ev && H.evidence_url_1) f.evidence_url_1 = ev; else if (ev) f.notes = [f.notes, 'Evidence: ' + ev].filter(Boolean).join(' ');
  if (st === NOYEAR) { f.completion_status = g.unknownYear || DONE; f.year_status = 'Year unresolved'; if (!H.year_status) f.notes = [f.notes, 'Completion year not known.'].filter(Boolean).join(' '); }
  else f.year_status = st === IN ? 'Current' : y && String(y);
  const away = row.country ? row.country !== (g.country || g.name) : null;
  for (const k of ['international', 'international_study', 'international_from_tonga', 'international_from_american_samoa', 'international_from_png', 'international_from_new_zealand', 'international_from_naoero']) f[k] = away;
  if (c.w === 'hawaii' && row.country) f.outside_hawaii = !(row.country === 'United States' && fold(row.region) === 'hawaii');
  if (y && row.start_year) f.duration_years = y - row.start_year; if (g.year2 && y) f[g.year2] = y;
  if (row.thesis_repository_url) f.thesis_url_handle = row.thesis_repository_url;
  const out = { ...f, degree_id: s ? await nextId(c, 'degree') : '', scholar_id: sid, country_project: g.degree_project, last_checked: c.day, public_display_approved: true, created_at: c.day, created_by: c.who };
  // The scholar's own summary follows the new degree (four countries do this by themselves).
  const up = {}, had = level(s?.hi), finished = st && st !== IN;
  if (s && L && !['hawaii', 'png', 'nz', 'naoero'].includes(c.w) && !(st === IN && L === 'ma' && had === 'phd')) {
    if (finished && c.w !== 'tonga') { if (L === 'phd' && had !== 'phd') up.highest_degree_recorded = g.high; else if (L === 'ma' && !had) up.highest_degree_recorded = "Master's"; else if (L === 'pro' && had !== 'phd' && had !== 'pro') up.highest_degree_recorded = 'Professional Doctorate'; }
    if (g.pg) { if (st === IN) up.pg_status_recorded = IN; else if (!s.pg || (/progress/i.test(s.pg) && L !== 'ma')) up.pg_status_recorded = g.pg; }
    else if (st === IN) up.pg_status_recorded = (L === 'ma' ? "Master's" : 'PhD') + ' in progress';
    else if (/progress/i.test(s.pg || '') && level(s.pg) === (L === 'pro' ? 'phd' : L)) up.pg_status_recorded = null;
  }
  return { id: out.degree_id, scholarId: sid, scholarName: s?.name, errors, dups, notes, table: 'degree', row: out, extra: [['Scholar', s ? s.name : '']], save: async () => { await insert(c, 'degree', out); if (Object.keys(up).length) await change(c, 'scholar', 'scholar_id', sid, up); } };
}

// ---------- publication ----------
const ENTRY = { 'Journal Article': 'article', 'Book Review': 'article', 'Book Chapter': 'incollection', Book: 'book', Report: 'techreport', 'Working Paper': 'techreport', 'PhD Thesis': 'phdthesis', "Master's Thesis": 'mastersthesis', 'Conference Paper': 'inproceedings', Unpublished: 'unpublished' };
const STOP = new Set('a an and the of in on at for to from with by as is are its their into towards toward o na e ni te he i ki'.split(' '));
const ascii = (t) => fold(t).replace(/[^a-z0-9 ]/g, '').trim();
async function pubId(c, author, title, year) {
  if (c.g.ids.publication) return nextId(c, 'publication');
  const w = ascii(title).split(' ').filter((x) => x.length > 2 && !STOP.has(x)), base = [ascii(flip(author).family).replace(/ /g, '') || 'unknown', w[0] || 'untitled', year || 'nd'].join('_').slice(0, 110);
  for (let i = 1; ; i++) { const id = i === 1 ? base : base + '_' + i; if (!(await c.sql`select 1 from ${T(c, 'publication')} where publication_id=${id}`).length) return id; }
}
const similar = (a, b) => { const x = new Set(a), y = new Set(b); let n = 0; x.forEach((w) => { if (y.has(w)) n++; }); return n / (x.size + y.size - n || 1); };
function nameFits(author, s) { const a = flip(author), f = fold(a.family), g = words(a.given), { f: sf, g: sg } = parts(s); return !!f && f === sf && !!g.length && !!sg.length && (g[0] === sg[0] || ((g[0].length === 1 || sg[0].length === 1) && g[0][0] === sg[0][0])); }
async function authorsOf(c, body, errors) {
  const list = (Array.isArray(body.authors) ? body.authors : []).slice(0, 201).map((a) => ({ name: tidyAuthor(str(a?.name).replace(/[;\s]+$/, '')).slice(0, 200), id: str(a?.scholarId).toUpperCase() })).filter((a) => a.name);
  if (list.length > 200) errors.Authors = 'The limit is 200 authors'; else if (list.some((a) => /;/.test(a.name))) errors.Authors = 'Put each author on a separate line'; else if (list.some((a) => /@/.test(a.name))) errors.Authors = 'Remove the email address';
  const seen = new Set();
  for (const a of list) if (a.id) { a.scholar = await scholarOf(c, a.id); if (!a.scholar) errors.Authors = 'One chosen scholar was not found. Choose again'; else if (seen.has(a.id)) errors.Authors = a.scholar.name + ' is in the author list twice'; seen.add(a.id); }
  return list;
}
async function addAuthors(c, pid, list, basis) {
  for (const a of list) await insert(c, 'authorship', { authorship_id: await nextId(c, 'authorship'), scholar_id: a.scholar.id, publication_id: pid, author_name_as_recorded: a.name, author_position: a.pos, is_first_author: a.pos == null ? null : a.pos === 1, match_basis: basis, verification_status: 'Verified', country_project: c.g.project, created_at: c.day, created_by: c.who });
}
// Columns on the publication that repeat who is linked to it.
function links(c, all) { // people on the part list are linked, but not counted as Indigenous scholars
  const list = all.filter((a) => a.roster === 'core');
  const lead = list.find((a) => a.pos === 1), count = Object.keys(c.g.cols.publication).find((k) => /^linked_.*_scholar_count$/.test(k));
  return { auth_lead_scholar_id: lead?.id || null, co_auth_scholar_ids: list.filter((a) => a !== lead).map((a) => a.id).join('; ') || null, ...(count ? { [count]: list.length } : {}), ...(c.g.tags ? { [c.g.tags[1]]: list.length > 0 } : {}), verified_indigenous_scholar_linked: list.length > 0, verified_indigenous_lead: !!lead };
}
async function checkPublication(c, body) {
  const { row, errors } = clean(c, 'publication', body.fields), dups = [], notes = [], now = +c.day.slice(0, 4), ty = row.publication_type, thesis = /Thesis$/.test(ty || ''), g = c.g, S = g.study;
  need(row, errors, [['publication_type', 'Choose one'], ['title'], ['record_source', 'Say where this record came from']]);
  if (!row.year && !errors.year && ty !== 'Unpublished') errors.year = 'Give the year'; if (row.year && row.year > now + 1) errors.year = 'This is too far in the future';
  if (row.doi) { row.doi = doiOf(row.doi); if (!/^10\.\d{4,9}\/\S+$/.test(row.doi)) errors.doi = 'A DOI looks like 10.1234/abcd'; else if (!row.url && !errors.url) row.url = 'https://doi.org/' + row.doi; }
  if (ty === 'Journal Article' && !row.journal_book_title && !errors.journal_book_title) errors.journal_book_title = 'Give the journal name';
  if (ty === 'Book Chapter' && !row.journal_book_title && !errors.journal_book_title) errors.journal_book_title = 'Give the book title';
  if (thesis && !row.publisher_institution_school && !errors.publisher_institution_school) errors.publisher_institution_school = 'Give the university';
  if (!row.url) notes.push('No link was entered.');
  const authors = await authorsOf(c, body, errors); authors.forEach((a, i) => { a.pos = i + 1; });
  if (!authors.length && !errors.Authors) errors.Authors = 'Add at least one author, in the order printed on the publication';
  const linked = authors.filter((a) => a.scholar), all = await c.sql`select scholar_id id, scholar_name name, family_name f, given_names g from ${T(c, 'scholar')}`;
  if (!linked.length && authors.length) notes.push('No author is linked to a scholar, so this will not appear on any scholar’s card.');
  const suggest = authors.flatMap((a, i) => a.scholar ? [] : all.filter((s) => nameFits(a.name, s) && !linked.some((l) => l.scholar.id === s.id)).slice(0, 3).map((s) => ({ index: i, author: a.name, scholarId: s.id, name: s.name })));
  if (thesis && authors.length > 1) notes.push('A thesis usually has one author. Leave supervisors out.');
  const stored = c.w === 'hawaii' ? HAW[ty] || ty : ty, kind = (v) => fold(v).replace('doctoral dissertation', 'phd thesis').replace(/^(peer reviewed|scholarly) /, '').replace(/ research article$/, ' article'), tw = words(row.title), t = tw.join(' '), u = urlKey(row.url);
  if (t) for (const p of await c.sql`select publication_id id, title, year, publication_type ty, doi, url, journal_book_title jb, ${c.sql(g.cols.publication.authors_full_ordered_list ? 'authors_full_ordered_list' : 'authors_as_published_string')} au from ${T(c, 'publication')}`) {
    const doi = row.doi && doiOf(p.doi).toLowerCase() === row.doi.toLowerCase(), pt = words(p.title), sameT = pt.join(' ') === t, gap = Math.abs((p.year || 0) - (row.year || 0)), sameK = kind(p.ty) === kind(ty);
    const why = doi ? 'Same DOI' : u && urlKey(p.url) === u ? 'Same link' : sameT && sameK && gap === 0 ? 'Same title, year and type' : sameT ? 'Same title' : tw.length > 3 && similar(tw, pt) >= 0.75 ? 'Very similar title' : ''; if (!why) continue;
    const have = await c.sql`select distinct a.scholar_id id, s.scholar_name name from ${T(c, 'authorship')} a join ${T(c, 'scholar')} s using (scholar_id) where a.publication_id=${p.id}`;
    dups.push({ id: p.id, title: p.title, detail: [p.ty, p.year, p.jb, p.au].filter(Boolean).join(' · ').slice(0, 400), why, strong: why !== 'Very similar title', block: !!doi || (sameT && sameK && gap === 0 && (!row.doi || !p.doi)), linked: have.map((x) => x.name), canLink: linked.filter((a) => !have.some((x) => x.id === a.scholar.id)).map((a) => ({ scholarId: a.scholar.id, name: a.name })) });
  }
  dups.sort((a, b) => (b.block - a.block) || (b.strong - a.strong));
  const national = body.national === true, options = studyPlaces(g), picked = [...new Set((Array.isArray(body.provinces) ? body.provinces : []).map(str))];
  if (picked.some((p) => !options.some((o) => o[0] === p))) errors.Provinces = 'Choose from the list'; if (national && picked.length) errors.Provinces = 'Choose places or the general option, not both';
  const spots = picked.map((p) => p[0] === '*' ? { top: p.slice(1) } : S.islands || S.states ? { place: p } : { place: p, top: groupOf(g, p) });
  // Place names can also be ordinary words or surnames, so the title only prompts and never decides.
  const seen = options.filter((o) => o[0][0] !== '*' && fold(o[0]).length > 4 && !/^(central|western|eastern)$/i.test(o[0]) && (' ' + t + ' ').includes(' ' + fold(o[0].replace(/ \(.*/, '')) + ' ') && !picked.includes(o[0])).map((o) => o[1]);
  if (seen.length && !national) notes.push('The title mentions ' + seen.join(', ') + '. Tick it above if the study was done there.');
  const about = row.about_country === true || !!spots.length || national, tops = new Set(spots.map((x) => x.top || x.place)); if (row.about_country === false && (spots.length || national)) notes.push('A place in ' + g.name + ' is ticked, so this is saved as being about ' + g.name + '.');
  const names = authors.map((a) => a.name).join('; '), flags = {};
  for (const x of spots) for (const k of [x.place, x.top]) if (k && g.columns?.[k]) flags[g.columns[k]] = true;
  if (national && S.national) flags[S.national] = true; if (about && !spots.length && !national && !S.islands) flags.unsure = true;
  const ref = linked.map((a) => ({ id: a.scholar.id, pos: a.pos, roster: a.scholar.roster }));
  const out = { entry_type: ENTRY[ty] || 'misc', ...row, publication_id: await pubId(c, authors[0]?.name || '', row.title || '', row.year), publication_type: stored, about_country: g.about ? (about ? g.about : null) : about, country_focus: about ? g.name : null, thesis_level: ty === 'PhD Thesis' ? 'PhD' : ty === "Master's Thesis" ? "Master's" : null, authors_full_ordered_list: names, authors_as_published_string: names, bibliographic_lead_author: authors[0]?.name || null, bibliographic_author_count: authors.length,
    publication_status: ty === 'Unpublished' ? 'Unpublished' : ty === 'Preprint' ? 'Preprint' : 'Published', language: 'English', dedup_status: 'Unique', verification_status: 'Verified', v2_inclusion_flag: 'Included', ...links(c, ref), ...(g.tags ? { [g.tags[0]]: about } : {}), ...flags, research_geography_count: spots.length + (national ? 1 : 0), date_added: c.day, last_checked: c.day, public_display_approved: true, created_at: c.day, created_by: c.who };
  let degree = null;
  if (body.degreeId) { [degree] = await c.sql`select degree_id id, scholar_id sid, thesis_publication_id t from ${T(c, 'degree')} where degree_id=${str(body.degreeId)}`; if (!degree || degree.t || !linked.some((a) => a.scholar.id === degree.sid) || !thesis) { degree = null; notes.push('This will not be linked back to the degree, because the type or author no longer matches it.'); } }
  const geo = [...spots.map((x) => ({ ...(x.place ? { [S.place]: x.place } : {}), ...(x.top && S.group ? { [S.group]: x.top } : {}), ...(S.scale ? { [S.scale]: x.place === 'Honiara City' ? 'City title scope' : S.scales[x.place ? 0 : 1] } : {}), ...S.extra })), ...(national ? [{ ...(S.nationalValue ? { [S.place]: S.nationalValue } : {}), ...(S.scale ? { [S.scale]: S.scales[2] } : {}), ...S.extra }] : [])];
  return { id: out.publication_id, scholarId: linked[0]?.scholar.id || '', errors, dups, notes, suggest, table: 'publication', row: out, extra: [['Linked scholars', linked.map((a) => a.pos + '. ' + a.scholar.name).join('; ')], ['Where the study was done', national ? g.name + ' — general study' : spots.map((x) => x.place && x.top && x.top !== x.place ? x.place + ' (' + x.top + ')' : x.place || x.top).join('; ')], ...(degree ? [['Thesis linked to degree', degree.id]] : [])],
    save: async () => {
      await insert(c, 'publication', out); await addAuthors(c, out.publication_id, linked, 'Matched by hand when the publication was added in Admin');
      for (const x of geo) await insert(c, 'research_geography', { ...x, geography_record_id: await nextId(c, 'research_geography'), publication_id: out.publication_id, country: g.country || g.name, coding_basis_evidence: 'Entered when the publication was added in Admin', verification: 'Verified', last_checked: c.day, public_display_approved: true, created_at: c.day, created_by: c.who });
      if (degree) await change(c, 'degree', 'degree_id', degree.id, { thesis_publication_id: out.publication_id });
    } };
}

// ---------- requests ----------
const KIND = { scholar: checkScholar, degree: checkDegree, publication: checkPublication };
const HIDE = new Set(['created_by', 'created_at', 'last_checked', 'identity_last_checked', 'date_added', 'authors_as_published_string', 'v2_inclusion_flag', 'roster']);
export async function addRecord(c, body) {
  if (!Object.hasOwn(KIND, str(body.kind))) return { status: 'bad_request', reason: 'unknown kind' };
  const r = await KIND[body.kind](c, body), ack = new Set((Array.isArray(body.different) ? body.different : []).map(str)), dry = body.dryRun !== false;
  const labels = Object.fromEntries(forms(c.w)[body.kind].flatMap((s) => Array.isArray(s[2]) ? s[2].map((f) => [f[0], f[1]]) : [])); if (body.kind === 'scholar') for (const [i, k] of ['f', 'm'].entries()) for (const f of c.g.home[k]) labels[f[0]] = f[1] + ' (' + (c.g.sides || ['father’s side', 'mother’s side'])[i].toLowerCase() + ')';
  Object.assign(labels, { university_as_recorded: 'University as typed', university: 'University (usual name)', authors_full_ordered_list: 'Authors', about_country: 'About ' + c.g.name });
  const show = [...r.extra, ...Object.entries(fit(c, r.table, r.row)).filter(([k]) => !HIDE.has(k)).map(([k, v]) => [labels[k] || k.replace(/_/g, ' ').replace(/^./, (x) => x.toUpperCase()), v === true ? 'Yes' : v === false ? 'No' : String(v)])].filter(([, v]) => v);
  const base = { kind: body.kind, id: r.id, scholarId: r.scholarId, errors: r.errors, duplicates: r.dups.slice(0, 12), notes: r.notes, suggest: r.suggest || [], values: show, university: r.row.university || '' };
  if (Object.keys(r.errors).length) return { status: 'rejected', saved: false, ...base };
  if (r.dups.some((d) => d.block)) return { status: 'duplicate', saved: false, ...base };
  const open = r.dups.filter((d) => d.strong || body.kind !== 'degree').filter((d) => !ack.has(d.id));
  if (open.length) return { status: 'needs_confirmation', saved: false, ...base, confirm: open.map((d) => d.id), duplicates: r.dups.filter((d, i) => i < 12 || open.includes(d)) };
  if (dry) return { status: 'ok', saved: false, ...base };
  await r.save(); return { status: 'ok', saved: true, ...base };
}
// Link chosen scholars to a publication that is already recorded.
export async function linkAuthors(c, body) {
  const errors = {}, P = T(c, 'publication'), [p] = await c.sql`select publication_id id, title, ${c.sql(c.g.cols.publication.authors_full_ordered_list ? 'authors_full_ordered_list' : 'authors_as_published_string')} au from ${P} where publication_id=${str(body.publicationId)}`; if (!p) return { status: 'not_found', reason: 'That publication was not found' };
  const list = (await authorsOf(c, body, errors)).filter((a) => a.scholar); if (errors.Authors || !list.length) return { status: 'rejected', reason: errors.Authors || 'Choose at least one scholar' };
  const names = str(p.au).split(/;| and /).map((x) => x.trim()).filter(Boolean), add = [];
  for (const a of list) { if ((await c.sql`select 1 from ${T(c, 'authorship')} where scholar_id=${a.scholar.id} and publication_id=${p.id}`).length) continue;
    const at = names.flatMap((n, i) => fold(tidyAuthor(n)) === fold(a.name) || nameFits(n, a.scholar) ? [i] : []); a.pos = at.length === 1 ? at[0] + 1 : null; if (a.pos) a.name = names[a.pos - 1]; add.push(a); }
  await addAuthors(c, p.id, add, 'Matched by hand to an existing publication in Admin');
  if (add.length) {
    const now = await c.sql`select a.scholar_id id, s.roster, min(case when a.is_first_author or a.author_position=1 then 1 end) pos from ${T(c, 'authorship')} a join ${T(c, 'scholar')} s using (scholar_id) where a.publication_id=${p.id} group by 1,2 order by 1`, l = links(c, now.map((a) => a));
    if (!l.auth_lead_scholar_id) { delete l.auth_lead_scholar_id; delete l.verified_indigenous_lead; }
    if (Object.keys(l).some((k) => c.g.cols.publication[k])) await change(c, 'publication', 'publication_id', p.id, l);
  }
  return { status: 'ok', saved: true, added: add.map((a) => ({ scholarId: a.scholar.id, name: a.scholar.name, position: a.pos })), title: p.title };
}
export async function addOptions(c) {
  const D = T(c, 'degree'), g = c.g, col = async (q) => (await q).map((x) => x.v), [unis, fields, broad, journals, insts, people] = [
    await c.sql`select university n, mode() within group (order by country) c, mode() within group (order by city) t, mode() within group (order by region) r from ${D} where university is not null and university not like '% / %' and university !~* '^(not found|unknown|unresolved)' group by university order by 1`,
    await col(c.sql`select distinct field_discipline v from ${D} where field_discipline is not null order by 1`), await col(c.sql`select broad_discipline v from ${D} where broad_discipline is not null and broad_discipline !~* '^un(resolved|classified)' group by 1 order by 1`),
    await col(c.sql`select journal_book_title v from ${T(c, 'publication')} where publication_type ilike '%journal%article%' and journal_book_title is not null group by 1 having count(*)>1 order by 1`),
    await col(c.sql`select distinct current_institution v from ${T(c, 'scholar')} where current_institution is not null order by 1`),
    await c.sql`select scholar_id id, scholar_name name, family_name f, given_names g, name_variants_aliases al, current_institution inst, roster from ${T(c, 'scholar')} order by scholar_name`];
  return { status: 'ok', name: g.name, forms: forms(c.w), groups: g.groups, wards: g.wards || [], lists: g.lists || {}, places: studyPlaces(g), national: g.name + ' — general or national study', phd: g.phd, universities: unis, fields, broad, journals, institutions: insts, countries: COUNTRIES, roster: people.map((s) => ({ id: s.id, name: s.name, full: printed(s), alt: s.al || '', inst: [s.inst, s.roster === 'core' ? '' : 'part list'].filter(Boolean).join(' · ') })) };
}
export const context = async (sql, w, who) => ({ sql, w, g: CONFIG[w], who, day: (await sql`select (now() at time zone 'Pacific/Honolulu')::date::text d`)[0].d });
