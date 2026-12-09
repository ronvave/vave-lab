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
  const CSS = `body.mv-simple #legend-flank, body.mv-simple .mobility-figure-fit, body.mv-simple .chord-subtitle, body.mv-simple #legend { display:none !important; }
.mv-host[hidden] { display:none; }
.mv-sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); }
.mv-note--center { text-align:center; }
.mv-hit { cursor:pointer; }
.mv-flow { display:block; width:100%; height:auto; max-height:470px; }
.mv-flow__link { transition:stroke-opacity .12s; }
.mv-flow g.is-dim .mv-flow__link { stroke-opacity:.12; }
.mv-flow g.is-dim .mv-flow__link.is-on { stroke-opacity:.75; }
.mv-detail[hidden] { display:none; }
.mv-detail__head { display:flex; align-items:center; gap:6px; font-size:14px; margin-bottom:6px; }
.mv-detail__list { columns:2; column-gap:28px; margin:0; padding-left:22px; font-size:13px; }
.mv-detail__list li { break-inside:avoid; margin:0 0 5px; }
.mv-detail__list span { display:block; color:#5b6572; font-size:12px; }
/* Ron 2026-11-29: no B3 filter bar on any country; views always show every pathway. */
#mobility-filters, .mobility-filters { display:none !important; }
body.is-embed-fullscreen .mv-host { max-width:1300px; }
body.is-embed-fullscreen .mv-flow { max-height:calc(100vh - 260px); }

/* ---- Regional B2 look: navy ink, Arial, banner headers, banded heatmap ---- */
.mv-toggle { display:flex; justify-content:center; margin:6px 0 12px; }
.mv-toggle__grp { display:inline-flex; gap:2px; padding:4px; border-radius:999px; background:rgba(5,28,54,.92); border:1px solid rgba(127,227,230,.18); }
.mv-toggle__btn { font-family:Arial,Helvetica,'Helvetica Neue',sans-serif; font-size:14px; font-weight:700; padding:8px 18px; border-radius:999px; border:0; background:transparent; color:#eaf3fb; cursor:pointer; transition:background .2s,color .2s; white-space:nowrap; }
.mv-toggle__btn:hover { background:rgba(63,208,216,.14); }
.mv-toggle__btn.is-on { background:linear-gradient(180deg,#3fd0d8,#19b5c4); color:#031327; box-shadow:0 2px 10px rgba(25,181,196,.35); }
.mv-toggle__btn:focus-visible, .mv-hit:focus-visible { outline:3px solid #19b5c4; outline-offset:2px; }
.mv-host { max-width:1180px; margin:0 auto; padding:0 12px 6px; color:#0c2140; font-family:Arial,Helvetica,'Helvetica Neue',sans-serif; }
.mv-note { font-size:12.5px; color:#4a5d78; margin:10px 0 0; line-height:1.45; }
.mv-flag { display:inline-block; width:30px; height:20px; object-fit:cover; border-radius:3px; box-shadow:0 0 0 1px #cfd9e5, 0 1px 2px rgba(10,45,82,.25); vertical-align:middle; background:#eef1f3; }
.mv-flag--none { visibility:hidden; }
.mv-flag--other { background:repeating-linear-gradient(135deg,#c9d0d6 0 4px,#e3e7ea 4px 8px); }
.mv-ban { position:relative; display:flex; align-items:center; gap:12px; height:56px; padding:0 14px 0 8px; border-radius:8px; color:#fff; background:#0d47b8 url("img/regional/b2/banner-blue.webp") right 62% / cover no-repeat; box-shadow:0 3px 8px rgba(6,30,70,.18); text-align:left; }
.mv-ban--green { background-color:#1d6b2e; background-image:url("img/regional/b2/banner-green.webp"); }
.mv-ban__ic { flex:none; display:grid; place-items:center; width:34px; height:34px; border-radius:50%; background:#fff; color:#0d47b8; }
.mv-ban--green .mv-ban__ic { color:#1d6b2e; }
.mv-ban__ic svg { width:20px; height:20px; fill:currentColor; }
.mv-ban__tx { display:flex; flex-direction:column; line-height:1.15; }
.mv-ban__t { font-size:17px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; text-shadow:0 1px 3px rgba(0,0,0,.3); }
.mv-ban__s { font-size:11.5px; font-weight:600; opacity:.92; text-shadow:0 1px 2px rgba(0,0,0,.35); }
.mv-ban__fl { position:absolute; inset:0; pointer-events:none; }
.mv-ban__f { position:absolute; top:0; bottom:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; }
.mv-ban__f .mv-flag { box-shadow:0 0 0 1.5px rgba(255,255,255,.9), 0 2px 4px rgba(0,0,0,.35); }
.mv-ban__f b { font-size:11.5px; font-weight:700; color:#fff; text-shadow:0 1px 3px rgba(0,0,0,.55); white-space:nowrap; }
.mv-ban__f--tot b { font-size:12.5px; }
.mv-list .mv-ban { height:46px; margin-bottom:8px; }
.mv-list .mv-ban__t { font-size:14px; }
.mv-list .mv-ban__ic { width:28px; height:28px; } .mv-list .mv-ban__ic svg { width:17px; height:17px; }
.mv-grid-wrap { overflow-x:auto; }
.mv-grid { width:100%; border-collapse:separate; border-spacing:0; font-size:14px; font-variant-numeric:tabular-nums; }
.mv-grid th, .mv-grid td { padding:9px 6px; text-align:center; border-bottom:1px solid #dfe6ef; }
.mv-grid__banrow th { padding:7px 0 5px; border-bottom:0; }
.mv-grid__cols { visibility:collapse; }
.mv-grid__cols th { padding:0 6px; border:0; font-size:11.5px; white-space:nowrap; }
.mv-grid__row { text-align:left !important; white-space:nowrap; font-weight:700; color:#0c2140; padding-left:8px !important; padding-right:12px !important; background:#f6f8fb; }
.mv-grid__row .mv-flag { margin-right:10px; }
.mv-grid td { min-width:72px; font-weight:700; color:#0c2140; border-left:2px solid #fff; border-radius:4px; white-space:nowrap; transition:box-shadow .12s; }
.mv-grid td small { font-weight:500; font-size:.82em; opacity:.85; }
.mv-grid td.mv-hit:hover { box-shadow:inset 0 0 0 2px #19b5c4; }
.mv-grid__cell.is-empty { background:#f6f7f9; color:#a3aebb; font-weight:400; }
.mv-grid__cell.is-same { outline:2px dashed #0c2140; outline-offset:-4px; }
.mv-grid__tot { background:#fdf3da; color:#0a2d52; }
.mv-grid__foot th, .mv-grid__foot td { background:#32CD32; color:#0a2d52; font-weight:700; border-bottom:0; font-size:13px; }
.mv-grid__foot .mv-grid__all { background:#2bb52b; }
/* Fiji B3 axis labels: PhD destination (columns) and Master's (rows) (Ron Vave, 2026-12-09). */
.mv-grid-wrap--ax { position:relative; padding:66px 0 0 86px; overflow:visible; }
.mv-grid-wrap--ax .mv-ban__t { font-size:14px; }
.mv-ax { position:absolute; box-sizing:border-box; pointer-events:none; }
.mv-ax--pill { height:40px; width:320px; background:#0c3b78; border-radius:20px; color:#fff; display:flex; align-items:center; justify-content:center; gap:10px; font-weight:700; font-size:17px; line-height:1; box-shadow:0 2px 6px rgba(0,0,0,.18); }
.mv-ax--pill svg { width:22px; height:22px; fill:#fff; }
.mv-ax--tbr { height:10px; border:2.5px solid #0c3b78; border-bottom:0; border-radius:8px 8px 0 0; }
.mv-ax--ttk { width:2.5px; height:7px; background:#0c3b78; }
.mv-ax--box { left:2px; width:62px; background:#0c3b78; border-radius:10px; color:#fff; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; text-align:center; font-weight:700; font-size:13.5px; line-height:1.25; box-shadow:0 2px 6px rgba(0,0,0,.18); }
.mv-ax--lbr { width:12px; border:2.5px solid #0c3b78; border-right:0; border-radius:8px 0 0 8px; }
.mv-ax--ltk { width:7px; height:2.5px; background:#0c3b78; }
body.is-embed-fullscreen .mv-ax--box { font-size:15px; }
.mv-cards { display:grid; grid-template-columns:repeat(3,1fr); gap:16px; margin-bottom:18px; }
.mv-card { border:1px solid #dfe6ef; border-top:6px solid; border-radius:10px; padding:14px 18px; box-shadow:0 2px 6px rgba(6,30,70,.08); }
.mv-card:hover { box-shadow:0 0 0 2px #19b5c4, 0 3px 10px rgba(6,30,70,.15); }
.mv-card__n { font-size:38px; font-weight:800; line-height:1; color:#0c2140 !important; }
.mv-card__t { font-size:15px; font-weight:700; margin-top:6px; color:#0c2140; }
.mv-card__s { font-size:13px; color:#4a5d78; margin-top:3px; }
.mv-two { display:grid; grid-template-columns:1fr 1fr; gap:28px; }
.mv-bar { display:grid; grid-template-columns:minmax(180px,42%) 1fr 34px; align-items:center; gap:10px; font-size:14px; padding:4px 6px; border-radius:4px; border-bottom:1px solid #dfe6ef; }
.mv-bar:hover { box-shadow:inset 0 0 0 2px #19b5c4; }
.mv-bar__track { display:block; height:16px; background:#f6f7f9; border-radius:4px; }
.mv-bar__fill { display:block; height:100%; border-radius:4px; }
.mv-bar__n { text-align:right; }
.mv-flow__axis { font-size:15px; font-weight:800; fill:#0c2140; letter-spacing:.06em; }
.mv-flow__label { font-size:15px; font-weight:700; fill:#0c2140; }
.mv-flow__num { font-weight:400; fill:#4a5d78; }
.mv-detail { max-width:1156px; margin:12px auto 4px; border:1px solid #dfe6ef; border-top:6px solid #0d47b8; border-radius:10px; padding:10px 16px; background:#f6f8fb; color:#0c2140; cursor:auto; font-family:Arial,Helvetica,'Helvetica Neue',sans-serif; }
.mv-detail__close { margin-left:auto; font:inherit; font-size:13px; border:1px solid #d3dde8; border-radius:999px; background:#fff; padding:4px 12px; cursor:pointer; color:#0c2140; }
#chord-tip { background:#0a2240 !important; color:#eaf3fb !important; border-radius:10px !important; font-family:Arial,Helvetica,'Helvetica Neue',sans-serif; box-shadow:0 12px 30px rgba(0,0,0,.45) !important; }
#chord-tip ol { margin:4px 0 0; padding-left:18px; }
body.is-embed-fullscreen .mv-toggle { padding-top:42px; }
body.is-embed-fullscreen .mv-grid { font-size:16px; }
body.is-embed-fullscreen .mv-grid th, body.is-embed-fullscreen .mv-grid td { padding:12px 8px; }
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
    const grp = el('div', 'mv-toggle__grp');
    bar.appendChild(grp);
    VIEWS.forEach(v => {
      const b = el('button', 'mv-toggle__btn', esc(v.label));
      b.type = 'button';
      b.dataset.view = v.id;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', ev => { ev.stopPropagation(); setView(v.id); });
      grp.appendChild(b);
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
  // Regional B2 banded heatmap colours, chosen by the displayed (rounded) percentage.
  const BANDS = [[3, '#E2E5E9', '#0b1626'], [7, '#8CB9DC', '#0b1626'], [9, '#F4D35E', '#0b1626'], [14, '#E6A052', '#0b1626'], [24, '#C76C70', '#ffffff'], [Infinity, '#842D48', '#ffffff']];
  const band = t => { const p = Math.round(100 * Math.max(0, t)); const [, bg, fg] = BANDS.find(([m]) => p <= m); return {bg, fg}; };
  const pctTxt = (n, N) => { if (!n) return '–'; const p = N ? 100 * n / N : 0; return (p > 0 && p < 0.5 ? '<1' : String(Math.round(p))) + '% <small>(' + n + ')</small>'; };
  const ICON_CAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 1 9l11 6 9-4.91V17h2V9L12 3zm-6.82 9.36v4L12 20l6.82-3.64v-4L12 16l-6.82-3.64z"/></svg>';
  function banner(kind, title, sub) {
    return '<div class="mv-ban mv-ban--' + kind + '"><span class="mv-ban__ic">' + ICON_CAP + '</span><span class="mv-ban__tx"><span class="mv-ban__t">' + esc(title) + '</span>' + (sub ? '<span class="mv-ban__s">' + esc(sub) + '</span>' : '') + '</span><span class="mv-ban__fl" aria-hidden="true"></span></div>';
  }
  // Line the banner flags up with the grid's PhD-country columns (as Regional B2 does).
  function placeBanFlags(t) {
    const fl = t.querySelector('.mv-ban__fl'), row = t.querySelector('tbody tr');
    if (!fl || !row || !t.offsetWidth) return;
    const base = fl.getBoundingClientRect().left;
    fl.querySelectorAll('.mv-ban__f').forEach((f, i) => {
      const c = row.children[i + 1]; if (!c) return;
      const r = c.getBoundingClientRect();
      f.style.left = (r.left - base) + 'px'; f.style.width = r.width + 'px';
    });
  }
  const ICON_SCROLL = '<svg viewBox="0 0 32 24" width="30" height="23" aria-hidden="true"><rect x="4" y="6" width="22" height="10" rx="2" fill="#fff"/><circle cx="4.5" cy="11" r="4" fill="#fff" stroke="#0c3b78" stroke-width="1.4"/><circle cx="26" cy="11" r="4" fill="#fff" stroke="#0c3b78" stroke-width="1.4"/><circle cx="15" cy="15" r="3.4" fill="#e8b830"/><path d="M13 17l-1.5 5 3.5-2 3.5 2-1.5-5z" fill="#e8b830"/></svg>';
  function addAxes(wrap) {
    wrap.classList.add('mv-grid-wrap--ax');
    wrap.insertAdjacentHTML('beforeend',
      '<div class="mv-ax mv-ax--pill" aria-hidden="true">' + ICON_CAP + '<span>PhD destination (columns)</span></div>' +
      '<div class="mv-ax mv-ax--tbr" aria-hidden="true"></div><div class="mv-ax mv-ax--ttk" aria-hidden="true"></div>' +
      '<div class="mv-ax mv-ax--box" aria-hidden="true">' + ICON_SCROLL + '<span>Master’s<br>(rows)</span></div>' +
      '<div class="mv-ax mv-ax--lbr" aria-hidden="true"></div><div class="mv-ax mv-ax--ltk" aria-hidden="true"></div>');
  }
  function placeAxes(wrap, t) {
    if (!wrap.classList.contains('mv-grid-wrap--ax') || !t.offsetWidth) return;
    const row = t.querySelector('tbody tr'), ban = t.querySelector('.mv-grid__banrow'), body = t.querySelector('tbody');
    if (!row || !ban || !body || row.children.length < 3) return;
    const W = wrap.getBoundingClientRect(), a = row.children[1].getBoundingClientRect(), z = row.children[row.children.length - 2].getBoundingClientRect();
    const B = ban.getBoundingClientRect(), Y = body.getBoundingClientRect(), T = t.getBoundingClientRect();
    const L = a.left - W.left, R = z.right - W.left, top = B.top - W.top, mid = (L + R) / 2;
    const q = c => wrap.querySelector('.mv-ax--' + c).style;
    let s = q('pill'); s.left = (mid - 160) + 'px'; s.top = (top - 60) + 'px';
    s = q('tbr'); s.left = (L + 4) + 'px'; s.top = (top - 14) + 'px'; s.width = (R - L - 8) + 'px';
    s = q('ttk'); s.left = (mid - 1) + 'px'; s.top = (top - 20) + 'px';
    const bt = Y.top - W.top, bb = Y.bottom - W.top, bx = T.left - W.left, h = Math.min(200, bb - bt - 20);
    s = q('box'); s.top = ((bt + bb) / 2 - h / 2) + 'px'; s.height = h + 'px';
    s = q('lbr'); s.left = (bx - 20) + 'px'; s.top = (bt + 4) + 'px'; s.height = (bb - bt - 8) + 'px';
    s = q('ltk'); s.left = (bx - 27) + 'px'; s.top = ((bt + bb) / 2 - 1) + 'px';
  }
  function renderGrid(host, data) {
    const G = groups(data);
    const N = data.flows.length;
    const cell = {}, rowT = {}, colT = {};
    data.flows.forEach(f => {
      const a = G.g(countryOf(data, f.source)), b = G.g(countryOf(data, f.target));
      (cell[a + '|' + b] = cell[a + '|' + b] || []).push(f);
      (rowT[a] = rowT[a] || []).push(f);
      (colT[b] = colT[b] || []).push(f);
    });
    const t = el('table', 'mv-grid');
    let h = '<caption class="mv-sr">Master’s country (rows) by PhD country (columns)</caption><thead><tr class="mv-grid__banrow"><th colspan="' + (G.order.length + 2) + '">' +
      banner('blue', 'Study pathways') + '</th></tr><tr class="mv-grid__cols">' +
      '<th scope="col"><span class="mv-sr">Master’s country</span></th>';
    G.order.forEach(c => { h += '<th scope="col">' + esc(c) + '</th>'; });
    h += '<th scope="col">Total</th></tr></thead><tbody></tbody><tfoot></tfoot>';
    t.innerHTML = h;
    const fl = t.querySelector('.mv-ban__fl');
    G.order.concat('Total').forEach(c => {
      fl.insertAdjacentHTML('beforeend', '<span class="mv-ban__f' + (c === 'Total' ? ' mv-ban__f--tot' : '') + '">' + (c === 'Total' ? '' : flag(c)) + '<b>' + esc(c) + '</b></span>');
    });
    const body = t.querySelector('tbody');
    G.order.forEach(a => {
      const tr = el('tr');
      const th = el('th', 'mv-grid__row', flag(a) + '<span>' + esc(a) + '</span>');
      th.scope = 'row';
      tr.appendChild(th);
      G.order.forEach(b => {
        const list = cell[a + '|' + b] || [];
        const td = el('td', 'mv-grid__cell' + (a === b && list.length ? ' is-same' : ''), list.length ? pctTxt(list.length, N) : '–');
        if (list.length) { const c = band(list.length / N); td.style.background = c.bg; td.style.color = c.fg; }
        else td.classList.add('is-empty');
        wire(td, a === b ? 'Master’s and PhD in ' + a : 'Master’s in ' + a + ' → PhD in ' + b, list);
        tr.appendChild(td);
      });
      const tot = el('td', 'mv-grid__tot', pctTxt((rowT[a] || []).length, N));
      wire(tot, 'Master’s in ' + a, rowT[a] || []);
      tr.appendChild(tot);
      body.appendChild(tr);
    });
    const ft = el('tr', 'mv-grid__foot');
    ft.appendChild(el('th', 'mv-grid__row', '<span>PhD totals</span>'));
    G.order.forEach(b => {
      const td = el('td', '', pctTxt((colT[b] || []).length, N));
      wire(td, 'PhD in ' + b, colT[b] || []);
      ft.appendChild(td);
    });
    const all = el('td', 'mv-grid__all', '100% <small>(' + N + ')</small>');
    wire(all, 'All pathways shown', data.flows);
    ft.appendChild(all);
    t.querySelector('tfoot').appendChild(ft);
    const wrap = el('div', 'mv-grid-wrap');
    wrap.appendChild(t);
    if (cohortKey() === 'itaukei') addAxes(wrap);
    host.appendChild(wrap);
    requestAnimationFrame(() => { placeBanFlags(t); placeAxes(wrap, t); });
    if (window.ResizeObserver) new ResizeObserver(() => { placeBanFlags(t); placeAxes(wrap, t); }).observe(t);
    host.appendChild(el('p', 'mv-note', 'Each cell shows the share of all ' + N + ' pathways shown, with the number of scholars in brackets. Rows are Master’s countries and columns are PhD countries: read across a row to see where scholars who did their Master’s in that country went for their PhD; dashed outline = same country for both degrees. Colours by share: grey 1–3%, blue 4–7%, yellow 8–9%, orange 10–14%, rose 15–24%, maroon 25% and over. Hover a cell for names; click to list them all.'));
    host.insertAdjacentHTML('beforeend', otherNote(G));
  }

  /* ---- Option 4: at a glance ----------------------------------------------- */
  function renderGlance(host, data) {
    const F = data.flows;
    const same = F.filter(f => (f.m_full || f.source) === (f.p_full || f.target) || f.source === f.target);
    const sameC = F.filter(f => !same.includes(f) && countryOf(data, f.source) === countryOf(data, f.target));
    const moved = F.filter(f => countryOf(data, f.source) !== countryOf(data, f.target));
    const cards = el('div', 'mv-cards');
    [[same, 'Same university', 'Master’s and PhD at the same university', '#0d47b8', '#eef3fc'],
     [sameC, 'Same country, new university', 'Changed university but stayed in the same country', '#1d6b2e', '#eef6ef'],
     [moved, 'Moved country', 'PhD in a different country from the Master’s', '#842D48', '#f8eef1']].forEach(([list, t, s, c, bg]) => {
      const card = el('div', 'mv-card', '<div class="mv-card__n" style="color:' + c + '">' + list.length + '</div><div class="mv-card__t">' + esc(t) + '</div><div class="mv-card__s">' + esc(s) + '</div>');
      card.style.borderTopColor = c; card.style.background = bg;
      wire(card, t, list);
      cards.appendChild(card);
    });
    host.appendChild(cards);

    const two = el('div', 'mv-two');
    const pw = {};
    F.forEach(f => { const k = countryOf(data, f.source) + ' → ' + countryOf(data, f.target); (pw[k] = pw[k] || []).push(f); });
    const top = Object.entries(pw).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 8);
    const left = el('div', 'mv-list', banner('blue', 'Most common country pathways'));
    const maxP = top.length ? top[0][1].length : 1;
    top.forEach(([k, list]) => left.appendChild(bar(k, list, list.length / maxP, '#0d47b8')));
    const hm = f => countryOf(data, f.source) === HOME, hp = f => countryOf(data, f.target) === HOME;
    const splits = [
      [HOME + ' for both degrees', F.filter(f => hm(f) && hp(f)), '#1d6b2e'],
      ['Master’s in ' + HOME + ', PhD overseas', F.filter(f => hm(f) && !hp(f)), '#E6A052'],
      ['Master’s overseas, PhD in ' + HOME, F.filter(f => !hm(f) && hp(f)), '#8CB9DC'],
      ['Overseas for both degrees', F.filter(f => !hm(f) && !hp(f)), '#842D48']
    ];
    const right = el('div', 'mv-list', banner('green', HOME + ' and overseas study'));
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
