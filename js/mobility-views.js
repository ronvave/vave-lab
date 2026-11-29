/* B3 simple views, shared by every country mobility page: Pathway grid (default),
   At a glance and Country flow. The university chord is no longer shown (Ron Vave,
   2026-11-29); the chord page still builds its model and filters, and these views read
   the same filtered model that draw() receives, so filters, counts and scholar lists
   stay consistent. Source data is never modified. */
(function () {
  const VIEWS = [
    {id: 'grid', label: 'Pathway grid'},
    {id: 'glance', label: 'At a glance'},
    {id: 'flow', label: 'Country flow'}
  ];
  // Home country per cohort page (body class is-<cohort>, or ?cohort= on the shared page).
  const HOMES = {itaukei: 'Fiji', solomon: 'Solomon Islands', tongan: 'Tonga', samoa: 'Samoa', vanuatu: 'Vanuatu', hawaii: 'United States'};
  function cohortKey() {
    const q = new URLSearchParams(location.search).get('cohort');
    if (q && HOMES[q]) return q;
    return Object.keys(HOMES).find(k => document.body.classList.contains('is-' + k)) || 'itaukei';
  }
  let HOME = 'Fiji';
  const SHORT = {'United States of America': 'United States', 'USA': 'United States',
    'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom', 'UK': 'United Kingdom'};
  // Country flags beside grid labels: local copies first, flagcdn otherwise.
  const ISO = {
    'Tonga': 'to', 'Fiji': 'fj', 'Samoa': 'ws', 'Western Samoa': 'ws', 'American Samoa': 'as',
    'New Zealand': 'nz', 'Aotearoa': 'nz', 'Australia': 'au',
    'United States': 'us', 'United States of America': 'us', 'USA': 'us', 'Hawaii': 'us', 'Hawai\u02bbi': 'us',
    'United Kingdom': 'gb', 'UK': 'gb', 'England': 'gb', 'Scotland': 'gb', 'Wales': 'gb', 'Great Britain': 'gb',
    'Canada': 'ca', 'Japan': 'jp', 'China': 'cn', 'Malta': 'mt', 'India': 'in', 'Philippines': 'ph',
    'Papua New Guinea': 'pg', 'Solomon Islands': 'sb', 'Vanuatu': 'vu', 'Kiribati': 'ki',
    'Cook Islands': 'ck', 'Niue': 'nu', 'Tuvalu': 'tv', 'Nauru': 'nr', 'Naoero': 'nr', 'Palau': 'pw',
    'Federated States of Micronesia': 'fm', 'Micronesia': 'fm', 'Marshall Islands': 'mh',
    'French Polynesia': 'pf', 'New Caledonia': 'nc', 'Wallis and Futuna': 'wf', 'Tokelau': 'tk',
    'Guam': 'gu', 'Northern Mariana Islands': 'mp', 'Pitcairn Islands': 'pn',
    'Germany': 'de', 'France': 'fr', 'Netherlands': 'nl', 'Belgium': 'be', 'Switzerland': 'ch', 'Austria': 'at',
    'Ireland': 'ie', 'Italy': 'it', 'Spain': 'es', 'Portugal': 'pt', 'Norway': 'no', 'Sweden': 'se',
    'Denmark': 'dk', 'Finland': 'fi', 'Iceland': 'is', 'Greece': 'gr', 'Poland': 'pl', 'Russia': 'ru',
    'Israel': 'il', 'Turkey': 'tr', 'United Arab Emirates': 'ae', 'Saudi Arabia': 'sa', 'Qatar': 'qa',
    'Singapore': 'sg', 'Malaysia': 'my', 'Indonesia': 'id', 'Thailand': 'th', 'Vietnam': 'vn', 'Viet Nam': 'vn',
    'Cambodia': 'kh', 'Bangladesh': 'bd', 'Pakistan': 'pk', 'Sri Lanka': 'lk', 'Nepal': 'np',
    'South Korea': 'kr', 'Republic of Korea': 'kr', 'Korea': 'kr', 'Taiwan': 'tw', 'Hong Kong': 'hk',
    'Timor-Leste': 'tl', 'East Timor': 'tl', 'Mongolia': 'mn',
    'Mexico': 'mx', 'Brazil': 'br', 'Argentina': 'ar', 'Chile': 'cl', 'Peru': 'pe', 'Colombia': 'co',
    'South Africa': 'za', 'Kenya': 'ke', 'Nigeria': 'ng', 'Egypt': 'eg', 'Ghana': 'gh', 'Ethiopia': 'et',
    'Trinidad and Tobago': 'tt', 'Tahiti': 'pf'
  };
  const LOCAL_FLAGS = new Set(["ae", "as", "at", "au", "be", "br", "ca", "ch", "ck", "cn", "cu", "de", "dk", "es", "fj", "fm", "fr", "gb", "gu", "id", "ie", "in", "it", "jp", "ke", "ki", "kr", "mh", "mt", "my", "nc", "nl", "no", "nr", "nu", "nz", "pf", "pg", "ph", "pw", "sb", "se", "sg", "th", "to", "tv", "tw", "us", "vu", "ws", "za"]);
  function flagSrc(c) {
    const iso = ISO[c];
    return iso ? (LOCAL_FLAGS.has(iso) ? 'img/regional/flags-uni/' + iso + '.png' : 'https://flagcdn.com/w80/' + iso + '.png') : '';
  }
  function flag(c) {
    const iso = ISO[c];
    if (!iso) return c === OTHER ? '<span class="mv-flag mv-flag--other" aria-hidden="true"></span>' : '<span class="mv-flag mv-flag--none" aria-hidden="true"></span>';
    const src = LOCAL_FLAGS.has(iso) ? 'img/regional/flags-uni/' + iso + '.png' : 'https://flagcdn.com/w80/' + iso + '.png';
    return '<img class="mv-flag" src="' + src + '" alt="" loading="lazy" width="30" height="20">';
  }
  const CSS = `.mv-toggle { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin:6px 0 10px; }
.mv-toggle__btn { font:inherit; font-size:14px; font-weight:700; padding:8px 18px; border-radius:999px; border:2px solid #0f5f6a; background:#fff; color:#0f5f6a; cursor:pointer; }
.mv-toggle__btn:hover { background:#e3f2f3; }
.mv-toggle__btn.is-on { background:#0f5f6a; color:#fff; }
.mv-toggle__btn:focus-visible, .mv-hit:focus-visible { outline:3px solid #007e8c; outline-offset:2px; }
body.mv-simple #legend-flank, body.mv-simple .mobility-figure-fit, body.mv-simple .chord-subtitle, body.mv-simple #legend { display:none !important; }
.mv-host { max-width:1100px; margin:0 auto; padding:0 12px 6px; color:#132c39; }
.mv-host[hidden] { display:none; }
.mv-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); }
.mv-note { font-size:12.5px; color:#5b6572; margin:10px 0 0; }
.mv-note--center { text-align:center; }
.mv-hit { cursor:pointer; }
.mv-grid { border-collapse:separate; border-spacing:4px; margin:0 auto; font-size:14px; }
.mv-grid th { font-weight:700; font-size:13px; padding:4px 6px; }
.mv-grid thead th { border-bottom:4px solid transparent; vertical-align:bottom; }
.mv-grid__axis { color:#0b3a66; font-size:14px !important; border-bottom:0 !important; }
.mv-grid__corner { color:#0b3a66; text-align:right; vertical-align:bottom !important; border-bottom:0 !important; }
.mv-grid__tot-h { border-bottom:0 !important; }
.mv-grid__row { text-align:right; white-space:nowrap; border-right:4px solid transparent; }
.mv-flag { display:inline-block; width:30px; height:20px; object-fit:cover; border-radius:3px; box-shadow:0 0 0 1px #0002; vertical-align:middle; background:#eef1f3; }
.mv-flag--none { visibility:hidden; }
.mv-flag--other { background:repeating-linear-gradient(135deg,#c9d0d6 0 4px,#e3e7ea 4px 8px); }
.mv-grid tbody .mv-grid__row { text-align:left; padding-left:2px; }
.mv-grid__row .mv-flag { margin-right:10px; }
.mv-grid__col { display:flex; flex-direction:column; align-items:center; gap:5px; line-height:1.15; }
.mv-grid__col .mv-flag { width:33px; height:22px; }
.mv-grid tfoot .mv-grid__row { border-right:0; }
.mv-grid td { min-width:86px; height:40px; text-align:center; border-radius:8px; font-weight:700; transition:transform .12s; }
.mv-grid td.mv-hit:hover { transform:scale(1.06); box-shadow:0 2px 8px #0003; }
.mv-grid__cell.is-empty { color:#9aa3ad; }
.mv-grid__cell.is-same { outline:2px dashed #0b3a66; outline-offset:-3px; }
.mv-grid__tot { background:#f1f3f5; }
.mv-grid__all { background:#e3e7ea; }
.mv-cards { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; margin-bottom:18px; }
.mv-card { border:2px solid; border-radius:14px; padding:14px 18px; }
.mv-card:hover { box-shadow:0 3px 10px #0002; }
.mv-card__n { font-size:38px; font-weight:800; line-height:1; }
.mv-card__t { font-size:15px; font-weight:700; margin-top:6px; }
.mv-card__s { font-size:13px; color:#4c5862; margin-top:3px; }
.mv-two { display:grid; grid-template-columns:1fr 1fr; gap:28px; }
.mv-list h4 { margin:0 0 8px; font-family:inherit; font-weight:700; font-size:15px; color:#0b3a66; border-bottom:2px solid #0b3a66; padding-bottom:5px; }
.mv-bar { display:grid; grid-template-columns:minmax(180px,42%) 1fr 34px; align-items:center; gap:10px; font-size:14px; padding:3px 4px; border-radius:6px; }
.mv-bar:hover { background:#f1f6f7; }
.mv-bar__track { display:block; height:16px; }
.mv-bar__fill { display:block; height:100%; border-radius:4px; }
.mv-bar__n { text-align:right; }
.mv-flow { display:block; width:100%; height:auto; max-height:470px; }
.mv-flow__axis { font-size:15px; font-weight:800; fill:#0b3a66; letter-spacing:.5px; }
.mv-flow__label { font-size:15px; font-weight:700; fill:#132c39; }
.mv-flow__num { font-weight:400; fill:#5b6572; }
.mv-flow__link { transition:stroke-opacity .12s; }
.mv-flow g.is-dim .mv-flow__link { stroke-opacity:.12; }
.mv-flow g.is-dim .mv-flow__link.is-on { stroke-opacity:.75; }
.mv-detail { max-width:1076px; margin:12px auto 4px; border:2px solid #0f5f6a; border-radius:12px; padding:10px 16px; background:#f6fbfb; color:#132c39; cursor:auto; }
.mv-detail[hidden] { display:none; }
.mv-detail__head { display:flex; align-items:center; gap:6px; font-size:14px; margin-bottom:6px; }
.mv-detail__close { margin-left:auto; font:inherit; font-size:13px; border:1px solid #ccd3d5; border-radius:8px; background:#fff; padding:4px 10px; cursor:pointer; }
.mv-detail__list { columns:2; column-gap:28px; margin:0; padding-left:22px; font-size:13px; }
.mv-detail__list li { break-inside:avoid; margin:0 0 5px; }
.mv-detail__list span { display:block; color:#5b6572; font-size:12px; }
#chord-tip ol { margin:4px 0 0; padding-left:18px; }
/* Ron 2026-11-29: no B3 filter bar on any country; views always show every pathway. */
#mobility-filters, .mobility-filters { display:none !important; }
body.is-embed-fullscreen .mv-toggle { padding-top:42px; }
body.is-embed-fullscreen .mv-host { max-width:1300px; }
body.is-embed-fullscreen .mv-grid { font-size:16px; }
body.is-embed-fullscreen .mv-grid td { min-width:110px; height:52px; }
body.is-embed-fullscreen .mv-flow { max-height:calc(100vh - 260px); }
`;
  function injectCss() {
    if (document.getElementById('mv-style')) return;
    const st = document.createElement('style');
    st.id = 'mv-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const OTHER = 'Other';
  const OTHER_COLOR = '#8C96A0';
  let current = 'grid';
  let lastData = null;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  function ensureHost() {
    let bar = document.getElementById('mv-toggle');
    if (bar) return;
    bar = el('div', 'mv-toggle');
    bar.id = 'mv-toggle';
    bar.setAttribute('role', 'tablist');
    bar.setAttribute('aria-label', 'Choose how to show study pathways');
    VIEWS.forEach(v => {
      const b = el('button', 'mv-toggle__btn', esc(v.label));
      b.type = 'button';
      b.dataset.view = v.id;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', ev => { ev.stopPropagation(); setView(v.id); });
      bar.appendChild(b);
    });
    const summary = document.getElementById('mobility-summary');
    summary.parentNode.insertBefore(bar, summary);
    const host = el('div', 'mv-host');
    host.id = 'mv-host';
    // Place the views outside the (hidden) chord figure: per-country pages wrap the
    // chord in .mobility-figure-fit, the shared page does not.
    const anchor = document.querySelector('.mobility-figure-fit') || document.getElementById('legend-flank');
    anchor.parentNode.insertBefore(host, anchor);
    const detail = el('div', 'mv-detail');
    detail.id = 'mv-detail';
    detail.hidden = true;
    host.after(detail);
  }

  function setView(id) {
    current = id;
    hideDetail();
    if (lastData) render(lastData);
  }

  /* ---- shared helpers ------------------------------------------------------ */
  const countryOf = (data, uni) => { const c = ((data.unis[uni] || {}).country || '').trim() || 'Unknown'; return SHORT[c] || c; };
  const fullOf = (data, uni) => (data.unis[uni] || {}).full || uni;
  const colorOf = c => {
    if (c === OTHER || typeof countryColor === 'undefined') return OTHER_COLOR;
    const long = Object.keys(SHORT).filter(k => SHORT[k] === c);
    return countryColor[c] || long.map(k => countryColor[k]).find(Boolean) || OTHER_COLOR;
  };

  // Up to six named countries (largest by Master's + PhD), the rest grouped as Other.
  // If only seven or fewer countries remain after filtering, show them all.
  function groups(data) {
    const tally = {};
    data.flows.forEach(f => {
      [countryOf(data, f.source), countryOf(data, f.target)].forEach(c => { tally[c] = (tally[c] || 0) + 1; });
    });
    const ranked = Object.keys(tally).sort((a, b) => (b === HOME) - (a === HOME) || tally[b] - tally[a] || a.localeCompare(b));
    const named = ranked.length <= 7 ? ranked : ranked.slice(0, 6);
    const rest = ranked.filter(c => !named.includes(c)).sort();
    const g = c => named.includes(c) ? c : OTHER;
    return {order: rest.length ? named.concat(OTHER) : named, rest, g};
  }

  function tipHtml(title, flows) {
    const SHOW = 10;
    const items = flows.slice(0, SHOW).map(f => {
      const yrs = [f.m_year, f.p_year].filter(Boolean).join(' → ');
      return '<li><span class="tip-name">' + esc(f.scholar || '(unnamed)') + '</span>' +
        (yrs ? ' <span class="tip-year">(' + esc(yrs) + ')</span>' : '') +
        '<span class="tip-title">' + esc((f.m_full || f.source) + ' → ' + (f.p_full || f.target)) + '</span></li>';
    }).join('');
    const more = flows.length > SHOW ? '<div class="tip-more">+ ' + (flows.length - SHOW) + ' more — click to list all</div>' : '';
    return '<div class="tip-path">' + esc(title) + '</div><div class="tip-count">' + plural(flows.length, 'scholar', 'scholars') + '</div><ol>' + items + '</ol>' + more;
  }

  // Hover shows the scholar tooltip; click lists every scholar below the view.
  // stopPropagation keeps clicks from toggling the parent dashboard's fullscreen.
  function wire(node, title, flows) {
    if (!flows.length) return;
    node.classList.add('mv-hit');
    node.setAttribute('tabindex', '0');
    node.setAttribute('aria-label', title + ': ' + plural(flows.length, 'scholar', 'scholars'));
    node.addEventListener('mouseenter', ev => showTip(ev, tipHtml(title, flows)));
    node.addEventListener('mousemove', moveTip);
    node.addEventListener('mouseleave', hideTip);
    const open = ev => { ev.stopPropagation(); hideTip(); showDetail(title, flows); };
    node.addEventListener('click', open);
    node.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(ev); } });
  }

  function showDetail(title, flows) {
    const d = document.getElementById('mv-detail');
    const sorted = flows.slice().sort((a, b) => String(a.scholar).localeCompare(String(b.scholar)));
    d.innerHTML = '<div class="mv-detail__head"><b>' + esc(title) + '</b> — ' + plural(flows.length, 'scholar', 'scholars') +
      '<button type="button" class="mv-detail__close" aria-label="Close scholar list">Close ×</button></div><ol class="mv-detail__list">' +
      sorted.map(f => {
        const yrs = [f.m_year, f.p_year].filter(Boolean).join(' → ');
        return '<li><b>' + esc(f.scholar || '(unnamed)') + '</b><span>' + esc((f.m_full || f.source) + ' → ' + (f.p_full || f.target)) + (yrs ? ' · ' + esc(yrs) : '') + '</span></li>';
      }).join('') + '</ol>';
    d.hidden = false;
    d.querySelector('.mv-detail__close').addEventListener('click', ev => { ev.stopPropagation(); hideDetail(); });
    d.addEventListener('click', ev => ev.stopPropagation());
    d.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  }
  function hideDetail() { const d = document.getElementById('mv-detail'); if (d) { d.hidden = true; d.innerHTML = ''; } }

  function otherNote(G) {
    const d = lastData || {};
    const gap = d.excludedPathways ? '<p class="mv-note">' + plural(d.excludedPathways, 'further pathway', 'further pathways') + ' across the full dataset ' + (d.excludedPathways === 1 ? 'awaits' : 'await') + ' verified institution details and ' + (d.excludedPathways === 1 ? 'is' : 'are') + ' not shown.</p>' : '';
    return (G.rest.length ? '<p class="mv-note">“Other” = ' + esc(G.rest.join(', ')) + '.</p>' : '') + gap;
  }

  /* ---- Option 2: pathway grid ---------------------------------------------- */
  function renderGrid(host, data) {
    const G = groups(data);
    const cell = {}, rowT = {}, colT = {};
    data.flows.forEach(f => {
      const a = G.g(countryOf(data, f.source)), b = G.g(countryOf(data, f.target));
      (cell[a + '|' + b] = cell[a + '|' + b] || []).push(f);
      (rowT[a] = rowT[a] || []).push(f);
      (colT[b] = colT[b] || []).push(f);
    });
    const max = Math.max(1, ...Object.values(cell).map(v => v.length));
    const t = el('table', 'mv-grid');
    let h = '<caption class="mv-sr">Master’s country by PhD country</caption><thead><tr><th class="mv-grid__corner" rowspan="2"><span>Master’s country ↓</span></th><th class="mv-grid__axis" colspan="' + G.order.length + '">PhD country →</th><th rowspan="2" class="mv-grid__tot-h">Total</th></tr><tr>';
    G.order.forEach(c => { h += '<th scope="col" style="border-bottom-color:' + colorOf(c) + '"><span class="mv-grid__col">' + flag(c) + '<span>' + esc(c) + '</span></span></th>'; });
    h += '</tr></thead><tbody></tbody><tfoot></tfoot>';
    t.innerHTML = h;
    const body = t.querySelector('tbody');
    G.order.forEach(a => {
      const tr = el('tr');
      const th = el('th', 'mv-grid__row', flag(a) + '<span>' + esc(a) + '</span>');
      th.scope = 'row';
      th.style.borderRightColor = colorOf(a);
      tr.appendChild(th);
      G.order.forEach(b => {
        const list = cell[a + '|' + b] || [];
        const td = el('td', 'mv-grid__cell' + (a === b ? ' is-same' : ''), list.length ? String(list.length) : '·');
        if (list.length) {
          const alpha = 0.12 + 0.88 * list.length / max;
          td.style.background = 'rgba(15,95,106,' + alpha.toFixed(3) + ')';
          td.style.color = alpha > 0.5 ? '#fff' : '#132c39';
        } else td.classList.add('is-empty');
        wire(td, a === b ? 'Master’s and PhD in ' + a : 'Master’s in ' + a + ' → PhD in ' + b, list);
        tr.appendChild(td);
      });
      const tot = el('td', 'mv-grid__tot', String((rowT[a] || []).length));
      wire(tot, 'Master’s in ' + a, rowT[a] || []);
      tr.appendChild(tot);
      body.appendChild(tr);
    });
    const ft = el('tr');
    ft.appendChild(el('th', 'mv-grid__row', 'Total'));
    G.order.forEach(b => {
      const td = el('td', 'mv-grid__tot', String((colT[b] || []).length));
      wire(td, 'PhD in ' + b, colT[b] || []);
      ft.appendChild(td);
    });
    const all = el('td', 'mv-grid__tot mv-grid__all', String(data.flows.length));
    wire(all, 'All pathways shown', data.flows);
    ft.appendChild(all);
    t.querySelector('tfoot').appendChild(ft);
    host.appendChild(t);
    host.appendChild(el('p', 'mv-note mv-note--center', 'Read across a row to see where scholars who did their Master’s in that country went for their PhD. Darker = more scholars; dashed outline = same country for both degrees. Hover a number for names; click to list them all.'));
    host.insertAdjacentHTML('beforeend', otherNote(G));
  }

  /* ---- Option 4: at a glance ----------------------------------------------- */
  function renderGlance(host, data) {
    const F = data.flows;
    const same = F.filter(f => (f.m_full || f.source) === (f.p_full || f.target) || f.source === f.target);
    const sameC = F.filter(f => !same.includes(f) && countryOf(data, f.source) === countryOf(data, f.target));
    const moved = F.filter(f => countryOf(data, f.source) !== countryOf(data, f.target));
    const cards = el('div', 'mv-cards');
    [[same, 'Same university', 'Master’s and PhD at the same university', '#167a7a', '#eaf5f5'],
     [sameC, 'Same country, new university', 'Changed university but stayed in the same country', '#c4620a', '#fdf1e6'],
     [moved, 'Moved country', 'PhD in a different country from the Master’s', '#0b3a66', '#e9eff6']].forEach(([list, t, s, c, bg]) => {
      const card = el('div', 'mv-card', '<div class="mv-card__n" style="color:' + c + '">' + list.length + '</div><div class="mv-card__t">' + esc(t) + '</div><div class="mv-card__s">' + esc(s) + '</div>');
      card.style.borderColor = c; card.style.background = bg;
      wire(card, t, list);
      cards.appendChild(card);
    });
    host.appendChild(cards);

    const two = el('div', 'mv-two');
    const pw = {};
    F.forEach(f => { const k = countryOf(data, f.source) + ' → ' + countryOf(data, f.target); (pw[k] = pw[k] || []).push(f); });
    const top = Object.entries(pw).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 8);
    const left = el('div', 'mv-list', '<h4>Most common country pathways</h4>');
    const maxP = top.length ? top[0][1].length : 1;
    top.forEach(([k, list]) => left.appendChild(bar(k, list, list.length / maxP, colorOf(k.split(' → ')[0]))));
    const hm = f => countryOf(data, f.source) === HOME, hp = f => countryOf(data, f.target) === HOME;
    const splits = [
      [HOME + ' for both degrees', F.filter(f => hm(f) && hp(f)), '#167a7a'],
      ['Master’s in ' + HOME + ', PhD overseas', F.filter(f => hm(f) && !hp(f)), '#c4620a'],
      ['Master’s overseas, PhD in ' + HOME, F.filter(f => !hm(f) && hp(f)), '#3f78c0'],
      ['Overseas for both degrees', F.filter(f => !hm(f) && !hp(f)), '#7a4fa3']
    ];
    const right = el('div', 'mv-list', '<h4>' + HOME + ' and overseas study</h4>');
    const maxS = Math.max(1, ...splits.map(s => s[1].length));
    splits.forEach(([k, list, c]) => right.appendChild(bar(k, list, list.length / maxS, c)));
    two.append(left, right);
    host.appendChild(two);
    host.appendChild(el('p', 'mv-note mv-note--center', 'Hover any card or bar for names; click to list them all.'));
    host.insertAdjacentHTML('beforeend', otherNote({rest: []}));
  }
  function bar(label, list, frac, color) {
    const r = el('div', 'mv-bar', '<span class="mv-bar__l">' + esc(label) + '</span><span class="mv-bar__track"><span class="mv-bar__fill" style="width:' + Math.max(frac * 100, list.length ? 2 : 0).toFixed(1) + '%;background:' + color + '"></span></span><b class="mv-bar__n">' + list.length + '</b>');
    wire(r, label, list);
    return r;
  }

  /* ---- Option 1: country flow ---------------------------------------------- */
  function renderFlow(host, data) {
    const G = groups(data);
    const N = data.flows.length;
    const W = 1060, H = Math.max(300, Math.min(470, 160 + G.order.length * 44)), nw = 22, gap = 12, top = 30, x0 = 260, x1 = W - 260 - nw;
    const scale = (H - top - 10 - gap * (G.order.length - 1)) / N;
    const by = {}, mC = {}, pC = {};
    data.flows.forEach(f => {
      const a = G.g(countryOf(data, f.source)), b = G.g(countryOf(data, f.target));
      (by[a + '|' + b] = by[a + '|' + b] || []).push(f);
      (mC[a] = mC[a] || []).push(f);
      (pC[b] = pC[b] || []).push(f);
    });
    const layout = C => { let y = top; const o = {}; G.order.forEach(k => { const v = (C[k] || []).length; o[k] = {y, h: v * scale, v}; y += v * scale + (v ? gap : 0); }); return o; };
    const L = layout(mC), R = layout(pC);
    const lo = {}, ro = {};
    G.order.forEach(k => { lo[k] = L[k].y; ro[k] = R[k].y; });
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('class', 'mv-flow');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Master’s country to PhD country flow');
    const mk = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (text != null) n.textContent = text; return n; };
    svg.appendChild(mk('text', {x: x0 + nw / 2, y: 16, 'text-anchor': 'middle', class: 'mv-flow__axis'}, 'MASTER’S'));
    svg.appendChild(mk('text', {x: x1 + nw / 2, y: 16, 'text-anchor': 'middle', class: 'mv-flow__axis'}, 'PhD'));
    const links = [];
    G.order.forEach(a => G.order.forEach(b => { if (by[a + '|' + b]) links.push([a, b, by[a + '|' + b]]); }));
    const gl = mk('g', {});
    links.forEach(([a, b, list]) => {
      const h = list.length * scale, y0 = lo[a] + h / 2, y1 = ro[b] + h / 2;
      lo[a] += h; ro[b] += h;
      const mx = (x0 + nw + x1) / 2;
      const p = mk('path', {d: 'M' + (x0 + nw) + ',' + y0 + ' C' + mx + ',' + y0 + ' ' + mx + ',' + y1 + ' ' + x1 + ',' + y1, stroke: colorOf(a), 'stroke-opacity': '0.42', 'stroke-width': Math.max(h, 1.5), fill: 'none', class: 'mv-flow__link'});
      wire(p, a === b ? 'Master’s and PhD in ' + a : 'Master’s in ' + a + ' → PhD in ' + b, list);
      p.addEventListener('mouseenter', () => { gl.classList.add('is-dim'); p.classList.add('is-on'); });
      p.addEventListener('mouseleave', () => { gl.classList.remove('is-dim'); p.classList.remove('is-on'); });
      gl.appendChild(p);
    });
    svg.appendChild(gl);
    const defs = mk('defs', {}), pat = mk('pattern', {id: 'mv-other-tile', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'});
    pat.appendChild(mk('rect', {width: 8, height: 8, fill: '#e3e7ea'}));
    pat.appendChild(mk('rect', {width: 4, height: 8, fill: '#c9d0d6'}));
    defs.appendChild(pat); svg.insertBefore(defs, svg.firstChild);
    G.order.forEach(k => {
      // Flags sit beside the bars (aligned columns); names sit outside the flags.
      const FW = 30, FH = 20, FG = 10, TG = 8;
      [[L, mC, x0, 'end', x0 - FG, -1, 'Master’s in '], [R, pC, x1, 'start', x1 + nw + FG, 1, 'PhD in ']].forEach(([S, C, x, anchor, fx, dir, pre]) => {
        if (!S[k].v) return;
        const g = mk('g', {});
        g.appendChild(mk('rect', {x, y: S[k].y, width: nw, height: Math.max(S[k].h, 2), rx: 3, fill: colorOf(k)}));
        const cy = S[k].y + S[k].h / 2, left = dir < 0 ? fx - FW : fx, src = flagSrc(k);
        if (src) {
          g.appendChild(mk('rect', {x: left - 0.5, y: cy - FH / 2 - 0.5, width: FW + 1, height: FH + 1, rx: 3, fill: '#0002'}));
          g.appendChild(mk('image', {href: src, x: left, y: cy - FH / 2, width: FW, height: FH, preserveAspectRatio: 'xMidYMid slice'}));
        } else if (k === OTHER) {
          g.appendChild(mk('rect', {x: left, y: cy - FH / 2, width: FW, height: FH, rx: 3, fill: 'url(#mv-other-tile)'}));
        }
        const tx = dir < 0 ? left - TG : left + FW + TG;
        const t = mk('text', {x: tx, y: cy + 5, 'text-anchor': anchor, class: 'mv-flow__label'});
        t.appendChild(mk('tspan', {}, k + ' '));
        t.appendChild(mk('tspan', {class: 'mv-flow__num'}, String(S[k].v)));
        g.appendChild(t);
        wire(g, pre + k, C[k]);
        svg.appendChild(g);
      });
    });
    host.appendChild(svg);
    host.appendChild(el('p', 'mv-note mv-note--center', 'Left = where the Master’s was done; right = where the PhD was done. Ribbon width = number of scholars. Hover a ribbon or country for names; click to list them all.'));
    host.insertAdjacentHTML('beforeend', otherNote(G));
  }

  /* ---- entry point, called from draw() on every country mobility page -------- */
  // Count each scholar pathway once: duplicate Master rows (same Scholar ID and same
  // Master's -> PhD universities) must not inflate grid, card or flow totals.
  function dedupe(data) {
    const seen = new Set();
    const flows = data.flows.filter(f => {
      const k = (f.scholar_id || f.scholar) + '\u0001' + f.source + '\u0001' + f.target;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return flows.length === data.flows.length ? data : Object.assign({}, data, {flows});
  }

  function render(data) {
    data = dedupe(data);
    lastData = data;
    HOME = HOMES[cohortKey()];
    injectCss();
    document.body.classList.add('mv-simple');
    ensureHost();
    document.querySelectorAll('#mv-toggle .mv-toggle__btn').forEach(b => {
      const on = b.dataset.view === current;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const host = document.getElementById('mv-host');
    host.replaceChildren();
    hideTip();
    if (!data.flows.length) { host.hidden = true; return; }
    host.hidden = false;
    if (current === 'grid') renderGrid(host, data);
    else if (current === 'glance') renderGlance(host, data);
    else renderFlow(host, data);
  }

  injectCss(); // hide the filter bar from first paint
  window.renderMobilityViews = render;
})();
