/* Regional Scholar Directory — bottom panel of pacific-scholars.html.
 *
 * Reads D.directory from the decrypted regional bundle (gzip + base64 inside the
 * encrypted file). Nothing here is fetched from a Master file or stored outside
 * the browser's memory. Cards reuse the country dashboards' scholar-card design.
 * Card fields are limited to what the regional build exports (see
 * scripts/regional_directory.py): no share tokens, notes or contact details.
 * Share copies a link back to the scholar's card on this regional dashboard.
 * "View on <country> dashboard" opens the scholar's profile on the country
 * dashboard. No share tokens are copied into the regional bundle.
 */
(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f\u02bb\u2018\u2019'`]/g, '').toLowerCase();
  const PAGE = 24;

  const BAND = {
    FJI: { label: 'Fijian Scholar', from: '#4ECDE6', to: '#0891b2', ink: '#111' },
    TON: { label: 'Tongan Scholar', from: '#FF5A6E', to: '#c93e50', ink: '#111' },
    SLB: { label: 'Solomon Islands Scholar', from: '#2b86c5', to: '#145a8a', ink: '#fff' },
    WSM: { label: 'Samoan Scholar', from: '#3b5fc0', to: '#22397a', ink: '#fff' },
    VUT: { label: 'Ni-Vanuatu Scholar', from: '#2f9e5c', to: '#1d6b3c', ink: '#fff' },
    TUV: { label: 'Tuvaluan Scholar', from: '#FFD84A', to: '#f7b500', ink: '#111' },
    KIR: { label: 'I-Kiribati Scholar', from: '#F2994A', to: '#c9701f', ink: '#111' },
    PLW: { label: 'Palauan Scholar', from: '#56CCF2', to: '#1f8fbf', ink: '#111' },
    COK: { label: 'Cook Islands Scholar', from: '#1e3a8a', to: '#172554', ink: '#fff' },
    MHL: { label: 'Marshallese Scholar', from: '#B48CE6', to: '#7c4dbd', ink: '#fff' },
    FSM: { label: 'Micronesian Scholar', from: '#0e7490', to: '#062f35', ink: '#fff' },
    HAW: { label: 'Native Hawaiian Scholar', from: '#c0392b', to: '#7f1d12', ink: '#fff' },
    ASM: { label: 'American Samoan Scholar', from: '#1f4e9c', to: '#0b2350', ink: '#fff' },
    PNG: { label: 'Papua New Guinean Scholar', from: '#6b7f1f', to: '#2f3a0a', ink: '#fff' },
    NZL: { label: 'M\u0101ori Scholar', from: '#4a4a4a', to: '#141414', ink: '#fff' },
    NRO: { label: 'dei-Naoero Scholar', from: '#1a4fa8', to: '#06204f', ink: '#fff' }
  };
  // Share copies this link: the scholar's card on the regional dashboard, with
  // Explain their research opened (after the regional passcode).
  const regionalCardUrl = s => `${location.origin}${location.pathname}#dir=${s.id}&explain=1`;
  function profileUrl(s) {
    const dash = C[s.c] && C[s.c].dashboard;
    if (!dash) return '';
    const u = new URL(dash, location.href);
    u.searchParams.set('scholar', s.id);
    u.searchParams.set('explain', '1');
    if (s.n) u.searchParams.set('name', s.n);
    return u.href;
  }

  const TYPE = {
    journalArticle: { color: '#8a6408', bg: '#f8efd6', border: '#e6c98a', s: 'Journal article', p: 'Journal articles', bib: 'article' },
    bookSection: { color: '#9b5a60', bg: '#f7e8ea', border: '#e1a8ae', s: 'Book chapter', p: 'Book chapters', bib: 'incollection' },
    book: { color: '#7a1419', bg: '#f7e8ea', border: '#e1a8ae', s: 'Book', p: 'Books', bib: 'book' },
    thesisPhd: { color: '#1d6f1d', bg: '#e5f4e5', border: '#a4d3a4', s: 'PhD thesis', p: 'PhD theses', bib: 'phdthesis' },
    thesisMasters: { color: '#3f7a3f', bg: '#eef7ee', border: '#c9e2c9', s: "Master's thesis", p: "Master's theses", bib: 'mastersthesis' },
    report: { color: '#1e40af', bg: '#e6ecf7', border: '#a8b8dc', s: 'Report', p: 'Reports', bib: 'techreport' },
    other: { color: '#475569', bg: '#f1f5f9', border: '#cbd5e1', s: 'Other output', p: 'Other outputs', bib: 'misc' }
  };
  // Local labels: Fiji, Tonga, Solomon Islands and Vanuatu only, with the live
  // country dashboards' wording and colours.
  const PAL = ['#FF5A6E', '#4ECDE6', '#FFD84A', '#6FCF97', '#B48CE6', '#F2994A', '#56CCF2', '#BB6BD9', '#219653'];
  const DARK = ['#c93e50', '#0891b2', '#f7b500', '#2f9e5c', '#7c4dbd', '#c9701f', '#1f8fbf', '#8e3fae', '#15703c'];
  const g = i => [PAL[i], DARK[i]];
  const LOCAL = {
    FJI: { src: 'iTaukei dashboard', field: 'Paternal Province → confederacy', fmt: v => v === 'Rotuma' ? 'Rotuman Scholar' : v === 'Part Rotuma' ? 'Part Rotuman Scholar' : `${v} Confederacy`, ink: '#111', map: { Rotuma: ['#7E57C2', '#4a1f8f', '#fff'], 'Part Rotuma': ['#7E57C2', '#4a1f8f', '#fff'], Burebasaga: ['#FF5A6E', '#c93e50'], Kubuna: ['#4ECDE6', '#0891b2'], Tovata: ['#FFD84A', '#f7b500'] } },
    TON: { src: 'Tonga dashboard', field: 'Paternal island division', fmt: v => v, ink: '#111', map: { Tongatapu: ['#FF5A6E', '#c93e50'], "Vava'u": ['#4ECDE6', '#0891b2'], "Ha'apai": ['#FFD84A', '#f7b500'], "'Eua": ['#6FCF97', '#2f9e5c'], 'Ongo Niua': ['#B48CE6', '#7c4dbd'] } },
    SLB: { src: 'Solomon Islands dashboard', field: 'Paternal Province', fmt: v => `${v} Province`, ink: '#111', map: { Central: g(0), Choiseul: g(1), Guadalcanal: g(2), Isabel: g(3), 'Makira-Ulawa': g(4), Malaita: g(5), 'Rennell-Bellona': g(6), Temotu: g(7), Western: g(8) } },
    VUT: { src: 'Vanuatu dashboard', field: 'Paternal Province', fmt: v => v, ink: '#fff', map: { Torba: ['#496a9c', '#496a9c'], Sanma: ['#007d83', '#007d83'], Penama: ['#80703a', '#80703a'], Malampa: ['#a0543c', '#a0543c'], Shefa: ['#87639d', '#87639d'], Tafea: ['#486c49', '#486c49'] } }
  };
  const REGIONS = ['Pacific', 'New Zealand', 'Australia', 'North America', 'Europe', 'Asia'];
  const regionLabel = v => v === NONE ? 'Not recorded' : String(v).replace('|', ' \u203a ');
  const SECTORS = ['University or tertiary', 'Other workplace', 'Not recorded'];
  const ORCID = '<svg viewBox="0 0 256 256" aria-hidden="true"><circle cx="128" cy="128" r="128" fill="#A6CE39"/><path fill="#fff" d="M86.3 186.2H70.9V79.1h15.4v107.1zM108.9 79.1h41.6c39.6 0 57 28.3 57 53.6 0 27.5-21.5 53.6-56.8 53.6h-41.8V79.1zm15.4 93.3h24.5c34.9 0 42.9-26.5 42.9-39.7C191.7 111.5 178 92 148 92h-23.7v80.4zM88.7 56.8a10.1 10.1 0 1 1-20.2 0 10.1 10.1 0 0 1 20.2 0z"/></svg>';
  const GS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3L1 9l4 2.18v6L12 21l7-3.82v-6l2-1.09V17h2V9L12 3zm6.82 6L12 12.72 5.18 9 12 5.28 18.82 9zM17 15.99l-5 2.73-5-2.73v-3.72L12 15l5-2.73v3.72z"/></svg>';
  const SHARE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';

  let root, S = [], P = [], X = {}, C = {}, order = [], shown = [], page = 1;
  const F = { country: '', disc: '', degree: '', gender: '', work: '', region: '', sector: '', expl: '', name: '', q: '', only: '' };
  let SORT = 'pubs';
  // Cards | List switch (js/scholar-list-view.js); LSORT is a heading click in the list.
  const LV = window.ScholarListView;
  let MODE = 'cards', LSORT = null;
  const OPEN = new Set();
  // Concept-aware search (js/scholar-search.js): exact toggle, removed chips, tips open.
  const SS = window.ScholarSearch;
  const XQ = { exact: false, off: new Set(), tips: false };
  const parseQ = () => SS.parse(F.q, XQ);
  const SORT_LABEL = { pubs: 'Sorted by publications, most first', fa: 'Sorted by first-authored publications, most first', name: 'Sorted by name, A to Z', country: 'Sorted by country, then publications' };
  const LABEL = { country: 'Country', disc: 'Discipline', degree: 'Degree', gender: 'Gender', work: 'Work region', region: 'Study region', sector: 'Sector', expl: 'Research explanation', name: 'Name', q: 'Keywords', only: 'Shared scholar' };
  const IDS = { country: 'f-country', disc: 'f-disc', degree: 'f-degree', gender: 'f-gender', sector: 'f-sector', expl: 'f-expl', name: 'name', q: 'q' };
  const MENUS = { work: 'm-work', region: 'm-region' };   // Region -> Country fly-out menus
  const NONE = '__none';
  const q = id => root.querySelector('#psd-' + id);

  async function unpack(dir) {
    if (!dir) return null;
    if (!dir.gz) return dir;
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open the directory data. Please update your browser.');
    const bin = Uint8Array.from(atob(dir.gz), c => c.charCodeAt(0));
    const stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(stream).text());
  }

  function localChip(s) {
    const L = LOCAL[s.c]; if (!L || !s.loc) return '';
    const col = L.map[s.loc]; if (!col) return '';
    return `<span class="lchip" style="background:linear-gradient(135deg,${col[0]},${col[1]});color:${col[2] || L.ink}" title="Same label as the ${esc(L.src)} (from ${esc(L.field)})">${esc(L.fmt(s.loc))}</span>`;
  }
  const degLabel = s => (s.d || []).includes('P') ? ((s.d || []).includes('M') ? "Master's and PhD" : 'PhD') : ((s.d || []).includes('M') ? "Master's" : '');
  function hay(s) {
    if (s._h) return s._h;
    const L = LOCAL[s.c];
    const parts = [C[s.c].name, s.inst, s.dept, s.role, s.geo, L && s.loc ? L.fmt(s.loc) : '', s.fld, ...(s.s || []), ...(s.p || []).map(i => P[i].ti), ...(s.p || []).map(i => P[i].k), ...((X[s.id] || {}).kw || [])];
    return (s._h = fold(parts.filter(Boolean).join(' ')));
  }
  function match(s) {
    if (F.only) return s.id === F.only;
    if (F.country && s.c !== F.country) return false;
    if (F.disc && !(s.s || []).includes(F.disc)) return false;
    if (F.degree && !(s.d || []).includes(F.degree)) return false;
    if (F.gender && s.g !== F.gender) return false;
    if (F.work) {
      if (F.work === NONE) { if (s.wr) return false; }
      else { const [r, c] = F.work.split('|'); if (s.wr !== r || (c && s.wc !== c)) return false; }
    }
    if (F.region && !(F.region.includes('|') ? (s.sc || []).includes(F.region) : (s.r || []).includes(F.region))) return false;
    if (F.sector && s.sec !== F.sector) return false;
    if (F.expl) { const has = !!(X[s.id] && String(X[s.id].sm || '').trim()); if ((F.expl === 'yes') !== has) return false; }
    if (F.name) { const nm = s._nm || (s._nm = fold([s.sal, s.n].filter(Boolean).join(' '))); if (!fold(F.name).split(/\s+/).filter(Boolean).every(w => nm.includes(w))) return false; }
    if (F.q) { if (!SS.test(hay(s), parseQ())) return false; }
    return true;
  }

  // "Explain their research (AI generated)" — copied from the country cards.
  // Summaries may contain <a>, <em>, <strong>, <br>; everything else is escaped
  // and links are limited to http(s) / mailto (same rule as the Fiji card).
  function sanitizeSummaryHtml(input) {
    const src = String(input ?? '');
    if (src.indexOf('<') === -1) return esc(src);
    let out = '', i = 0;
    while (i < src.length) {
      const ch = src[i];
      if (ch !== '<') { out += ch === '&' ? '&amp;' : ch === '>' ? '&gt;' : ch === '"' ? '&quot;' : ch === "'" ? '&#39;' : ch; i++; continue; }
      const rest = src.slice(i, i + 12).toLowerCase();
      const end = src.indexOf('>', i);
      if (rest.startsWith('</a>')) { out += '</a>'; i += 4; continue; }
      if (/^<a[\s]/.test(rest) && end !== -1) {
        const attrs = src.substring(i + 2, end);
        const m = /href\s*=\s*"([^"]*)"/i.exec(attrs) || /href\s*=\s*'([^']*)'/i.exec(attrs);
        const href = m ? m[1].trim() : '';
        if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) out += `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">`;
        i = end + 1; continue;
      }
      const t = /^<\/?(em|strong|i|b)>/.exec(rest) || /^<br\s*\/?>/.exec(rest);
      if (t) { out += t[0].startsWith('<br') ? '<br>' : t[0]; i += t[0].length; continue; }
      out += '&lt;'; i++;
    }
    return out.replace(/<a [^>]*>(?![\s\S]*?<\/a>)/g, m => m + '</a>');
  }
  // Positions panel, as on the Fiji and Tonga dashboard cards: Positions sheet rows only
  // (title, leadership title, department, institution, country, years; current first).
  let POS = {};
  const posYears = r => r.s && r.e ? (r.s === r.e ? r.s : `${r.s}\u2013${r.e}`) : r.s ? (r.cur ? `since ${r.s}` : `from ${r.s}`) : r.e ? `until ${r.e}` : '';
  function positionsBlock(s) {
    const rows = (POS[s.id] || []).map((r, i) => [r, i]).sort((a, b) => (a[0].cur !== b[0].cur ? (a[0].cur ? -1 : 1) : ((parseInt(b[0].s, 10) || 0) - (parseInt(a[0].s, 10) || 0)) || a[1] - b[1])).map(x => x[0]);
    if (!rows.length) return '';
    const id = String(s.id).replace(/[^A-Za-z0-9_-]/g, '_'), nCur = rows.filter(r => r.cur).length;
    const items = rows.map(r => {
      const yr = posYears(r), cc = ISO3[String(r.c || '').trim().toLowerCase()] || '';
      const place = (r.i ? `<b class="psd-pos__inst">${esc(r.i)}</b>` : '') + (cc ? `${r.i ? ' \u00b7 ' : ''}<span class="psd-pos__cc psd-pos__cc--${({NZL:'g',AUS:'a',PNG:'p',USA:'b',GBR:'n',FJI:'t',CAN:'r',JPN:'r'})[cc] || 's'}" title="${esc(r.c)}">${cc}</span>` : (r.c ? `${r.i ? ' \u00b7 ' : ''}${esc(r.c)}` : ''));
      return `<li class="psd-pos__item"><span class="psd-pos__pill ${r.cur ? 'is-cur">Current' : 'is-past">Past'}</span><div class="psd-pos__text"><div class="psd-pos__title"><span class="psd-pos__role">${esc(r.t)}${r.l ? `; ${esc(r.l)}` : ''}</span>${yr ? ` <span class="psd-pos__yr">${esc(yr)}</span>` : ''}</div>${place ? `<div class="psd-pos__place">${place}</div>` : ''}${r.d ? `<div class="psd-pos__sub">${esc(r.d)}</div>` : ''}</div></li>`;
    }).join('');
    return `<div class="db-scholar-card__insight-wrap psd-pos">
      <button type="button" class="db-scholar-card__insight-btn psd-pos__btn" data-insight-btn aria-expanded="false" aria-controls="psd-pos-${id}">
        <span class="db-scholar-card__insight-btn-label">Positions</span>
        <span class="db-scholar-card__insight-btn-tag">(${rows.length}${nCur ? `, ${nCur} current` : ''})</span>
        <span class="db-scholar-card__insight-btn-chev" aria-hidden="true">\u25be</span>
      </button>
      <div class="db-scholar-card__insight psd-pos__panel" id="psd-pos-${id}" hidden>
        <div class="db-scholar-card__insight-heading">Positions recorded in the Master file</div>
        <ul class="psd-pos__list">${items}</ul>
      </div>
    </div>`;
  }
  // Degrees tab, as on the country cards (js/country-degrees.js): Master's and
  // PhD rows from Graduate Degrees, in progress first, then newest. No
  // thesis-link flags here: Update info lives on the country dashboards.
  const ISO3 = { 'fiji': 'FJI', 'australia': 'AUS', 'new zealand': 'NZL', 'aotearoa new zealand': 'NZL', 'united kingdom': 'GBR', 'united states': 'USA', 'united states of america': 'USA', 'usa': 'USA',
    'canada': 'CAN', 'japan': 'JPN', 'china': 'CHN', 'taiwan': 'TWN', 'south korea': 'KOR', 'republic of korea': 'KOR', 'korea': 'KOR', 'india': 'IND', 'indonesia': 'IDN', 'malaysia': 'MYS',
    'philippines': 'PHL', 'thailand': 'THA', 'singapore': 'SGP', 'sweden': 'SWE', 'norway': 'NOR', 'denmark': 'DNK', 'finland': 'FIN', 'netherlands': 'NLD', 'germany': 'DEU', 'france': 'FRA',
    'italy': 'ITA', 'spain': 'ESP', 'portugal': 'PRT', 'malta': 'MLT', 'ireland': 'IRL', 'belgium': 'BEL', 'switzerland': 'CHE', 'austria': 'AUT', 'russia': 'RUS', 'israel': 'ISR',
    'south africa': 'ZAF', 'trinidad and tobago': 'TTO', 'jamaica': 'JAM', 'papua new guinea': 'PNG', 'tonga': 'TON', 'samoa': 'WSM', 'solomon islands': 'SLB', 'vanuatu': 'VUT',
    'kiribati': 'KIR', 'tuvalu': 'TUV', 'nauru': 'NRU', 'cook islands': 'COK', 'niue': 'NIU', 'marshall islands': 'MHL', 'palau': 'PLW', 'federated states of micronesia': 'FSM', 'american samoa': 'ASM',
    'micronesia': 'FSM', 'guam': 'GUM', 'new caledonia': 'NCL', 'french polynesia': 'PYF', 'cuba': 'CUB', 'brazil': 'BRA', 'mexico': 'MEX' };
  const CAP = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path fill="currentColor" d="M20 7 37 15 20 23 3 15Z"/><path fill="currentColor" opacity=".85" d="M10 19v7c0 3 4.5 6 10 6s10-3 10-6v-7l-10 4.7Z"/><rect x="32.5" y="15" width="2.2" height="11" rx="1.1" fill="currentColor"/></svg>';
  function degreesBlock(s) {
    const rows = s.dg || [];
    if (!rows.length) return '';
    const id = 'psd-deg-' + String(s.id).replace(/[^A-Za-z0-9_-]/g, '_');
    const nCw = rows.filter(g => g.m === 'cw' || g.m === 'cwr').length;
    const items = rows.map(g => {
      const lab = g.k === 'md' ? 'Medical<br>degree' : g.k === 'pro' ? 'Professional<br>doctorate' : g.s === 'phd' ? 'PhD /<br>Doctorate' : 'Master\u2019s';
      const cc = ISO3[String(g.cn || '').trim().toLowerCase()] || '';
      const head = (g.u ? `<b>${esc(g.u)}</b>${cc ? ` <span class="cdeg-cc" title="${esc(g.cn)}">${cc}</span>` : ''}` : '') + (g.u && g.y ? ' \u00b7 ' : '') + (g.y ? esc(g.y) : '');
      const pill = g.m === 'cw' ? (g.s === 'ms' ? 'Masters by course work' : 'By coursework') : g.m === 'cwr' ? 'By coursework and research project' : g.m === 'th' ? 'By thesis' : '';
      return `<li class="cdeg-item is-${g.s}"><div class="cdeg-item__stage">${CAP}<span>${lab}</span></div><div class="cdeg-item__body">` +
        (head ? `<div class="cdeg-item__head">${head}</div>` : '') +
        (g.q ? `<div class="cdeg-item__qual">${esc(g.q)}</div>` : '') +
        (g.t ? `<div class="cdeg-item__thesis">${g.l ? `<a href="${esc(g.l)}" target="_blank" rel="noopener" title="Open the thesis">${esc(g.t)}</a>` : esc(g.t)}</div>` : '') +
        (pill ? `<div class="cdeg-item__pill"><span class="cdeg-pill ${g.m === 'th' ? 'is-th' : 'is-cw'}">${pill}</span></div>` : '') + '</div></li>';
    }).join('');
    return `<div class="db-scholar-card__insight-wrap cdeg-wrap">
      <button type="button" class="db-scholar-card__insight-btn cdeg-btn" data-insight-btn aria-expanded="false" aria-controls="${id}" data-total="${rows.length}" data-cw="${nCw}">
        <span class="db-scholar-card__insight-btn-label">Degrees</span>
        <span class="db-scholar-card__insight-btn-tag">(${rows.length})</span>
        <span class="db-scholar-card__insight-btn-chev" aria-hidden="true">\u25be</span>
      </button>
      <div class="db-scholar-card__insight cdeg-panel" id="${id}" hidden>
        <div class="cdeg-heading"><span>Degrees recorded in the Master file</span></div>
        <ul class="cdeg-list">${items}</ul>
      </div>
    </div>`;
  }
  // In the news tab, as on the country cards: shared (reviewed) Panel A2
  // stories that name this scholar, newest first. Database-generated new
  // thesis and publication items are left out, as on the country cards.
  let NEWS = {};
  const NEWS_LABEL = { Thesis: 'New thesis', Publication: 'New publication', Defense: 'Thesis defense' };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const newsDate = it => { const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(String(it.date || '')); return m ? `${m[3] ? +m[3] + ' ' : ''}${MON[+m[2] - 1]} ${m[1]}` : String(it.date || ''); };
  function indexNews(items) {
    NEWS = {};
    (Array.isArray(items) ? items : []).filter(it => !it.auto && it.url && it.head).slice()
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .forEach(it => {
        const ids = new Set((Array.isArray(it.ppl) && it.ppl.length ? it.ppl.map(p => p[1]) : [it.sid]).filter(Boolean));
        ids.forEach(id => { (NEWS[id] = NEWS[id] || []).push(it); });
      });
  }
  function newsBlock(s) {
    const rows = NEWS[s.id] || [];
    if (!rows.length) return '';
    const id = 'psd-news-' + String(s.id).replace(/[^A-Za-z0-9_-]/g, '_');
    const items = rows.map(it => {
      const ev = /^(Event|Webinar|Defense)$/.test(it.type || '');
      const sub = (ev ? [it.when || newsDate(it), it.where] : [it.outlet, newsDate(it)]).filter(Boolean).map(esc).join(' \u00b7 ');
      return `<li class="cnews-item"><span class="cnews-pill">${esc(NEWS_LABEL[it.cat] || it.cat || 'News')}</span>` +
        `<div class="cnews-item__text"><a class="cnews-item__title" href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.head)}</a>` +
        `<div class="cnews-item__sub">${sub}</div></div></li>`;
    }).join('');
    return `<div class="db-scholar-card__insight-wrap cnews-wrap">
      <button type="button" class="db-scholar-card__insight-btn cnews-btn" data-insight-btn aria-expanded="false" aria-controls="${id}">
        <span class="db-scholar-card__insight-btn-label">In the news</span>
        <span class="db-scholar-card__insight-btn-tag">(${rows.length})</span>
        <span class="db-scholar-card__insight-btn-chev" aria-hidden="true">\u25be</span>
      </button>
      <div class="db-scholar-card__insight cnews-panel" id="${id}" hidden>
        <div class="db-scholar-card__insight-heading">News stories about this scholar</div>
        <ul class="cnews-list">${items}</ul>
      </div>
    </div>`;
  }
  function insightBlock(s, ex) {
    const kw = ex.kw || [], sm = ex.sm || '';
    const id = esc(s.id);
    const tags = kw.map((k, i) => `<span class="db-scholar-card__insight-tag" data-tag-color="${i % 8}" role="button" tabindex="0" data-kw="${esc(k)}" title="Search the directory for \u201c${esc(k)}\u201d">${esc(k)}</span>`).join('');
    const summary = sm.trim()
      ? `<p class="db-scholar-card__insight-summary">${sanitizeSummaryHtml(sm)}</p>`
      : '<p class="db-scholar-card__insight-summary db-scholar-card__insight-summary--empty">Insight not yet generated for this scholar. It will appear here after the next data refresh.</p>';
    return `<div class="db-scholar-card__insight-wrap">
      <button type="button" class="db-scholar-card__insight-btn" data-insight-btn aria-expanded="false" aria-controls="psd-ins-${id}">
        <span class="db-scholar-card__insight-btn-label">Explain their research</span>
        <span class="db-scholar-card__insight-btn-tag">(AI generated)</span>
        <span class="db-scholar-card__insight-btn-chev" aria-hidden="true">\u25be</span>
      </button>
      <div class="db-scholar-card__insight" id="psd-ins-${id}" hidden>
        <div class="db-scholar-card__insight-section">
          <div class="db-scholar-card__insight-heading">Research keywords</div>
          <div class="db-scholar-card__insight-tags">${tags || '<span class="db-scholar-card__insight-caption">(none yet)</span>'}</div>
          <div class="db-scholar-card__insight-caption">Generated once from this scholar's indexed publications.</div>
        </div>
        <div class="db-scholar-card__insight-section">
          <div class="db-scholar-card__insight-heading">Plain-English summary</div>
          ${summary}
          <div class="db-scholar-card__insight-caption"><em>AI-generated summary based on this scholar's indexed publications \u2014 may not capture every nuance of their work.</em></div>
        </div>
      </div>
    </div>`;
  }


  // Panel D word search: "Matched on" box (why this card matched) and
  // relevance (how many of the scholar's publications mention the words).
  // Relevance while a word search is on: publications that match (title
  // matches and topic words count more than abstract-only or second-tier
  // matches), then profile and keyword matches.
  function relevance(s) {
    const Q = parseQ(); if (s._rq === Q.key) return s._r;
    let pubs = 0;
    (s.p || []).forEach(i => { const a = SS.hit(P[i].ti, Q); if (a) pubs += SS.weight(a); else { const b = SS.hit(P[i].k, Q); if (b) pubs += SS.weight(b) / 2; } });
    const prof = [s.fld, s.dept, s.role, s.inst, ...(s.s || []), ...((X[s.id] || {}).kw || [])].reduce((n, t) => n + SS.weight(SS.hit(t, Q)), 0);
    s._rq = Q.key; s._r = [pubs, prof]; return s._r;
  }
  function matchedOn(s) {
    if (!F.q || F.only) return '';
    const Q = parseQ(); if (!Q.active) return '';
    const hit = t => !!SS.hit(t, Q);
    const mark = t => SS.mark(t, Q);
    const short = (t, n) => t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026' : t;
    // Keep the matching word in view when a long title is shortened.
    const snip = (t, n) => { const i = SS.firstIndex(t, Q); if (i < 0 || i <= n - 20) return short(t, n); let a = t.lastIndexOf(' ', Math.max(0, i - 35)) + 1; return '\u2026' + short(t.slice(a), n); };
    const rows = [];
    const kw = ((X[s.id] || {}).kw || []).filter(hit); if (kw.length) rows.push(['Research keywords', kw.slice(0, 3).map(mark).join(', ')]);
    [['Field', s.fld], ['Department', s.dept], ['Position', s.role], ['Institution', s.inst]].forEach(([l, v]) => { if (hit(v)) rows.push([l, mark(v)]); });
    const disc = (s.s || []).filter(hit); if (disc.length) rows.push(['Discipline', disc.map(mark).join(', ')]);
    const tp = (s.p || []).filter(i => hit(P[i].ti)), ap = (s.p || []).filter(i => !hit(P[i].ti) && hit(P[i].k));
    if (tp.length) { const p = P[tp[0]]; rows.push([tp.length === 1 ? 'Publication title' : `${tp.length} publication titles`, `${mark(snip(p.ti, 90))}${p.y ? ' (' + p.y + ')' : ''}${tp.length > 1 ? ` <span class="mo-more">+ ${tp.length - 1} more</span>` : ''}`]); }
    if (ap.length) {
      const p = P[ap[0]], w = SS.words(p.k, Q, 2);
      rows.push([ap.length === 1 ? 'Abstract only' : `${ap.length} abstracts only`, `<i>${esc(short(p.ti, 70))}</i>${p.y ? ' (' + p.y + ')' : ''} mentions ${w.map(x => '<mark>' + esc(x) + '</mark>').join(', ')}${ap.length > 1 ? ` <span class="mo-more">+ ${ap.length - 1} more</span>` : ''}`]);
    }
    if (!rows.length) return '';
    return `<div class="mo-box"><div class="mo-h">Matched \u201c${esc(SS.label(Q))}\u201d on</div>${rows.slice(0, 3).map(([l, v]) => `<div class="mo-r"><b>${esc(l)}:</b> ${v}</div>`).join('')}</div>`;
  }
  function card(s) {
    const cc = C[s.c], band = BAND[s.c] || BAND.FSM;
    const words = s.n.split(/\s+/).filter(w => /^\p{L}/u.test(w));
    const initials = (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
    // Opens this scholar's profile on the country dashboard, with Explain their research open when recorded.
    const dash = cc.dashboard ? `<a href="${esc(profileUrl(s))}" target="_blank" rel="noopener" title="Open ${esc(s.n)}\u2019s profile on the ${esc(cc.name)} dashboard">View on ${esc(cc.name)} dashboard \u2197</a>`
      : `<span class="muted">${cc.dashboardStatus === 'restricted' ? `${esc(cc.name)} dashboard not included in this link` : cc.dashboardStatus === 'development' ? `${esc(cc.name)} dashboard in development` : `No ${esc(cc.name)} dashboard yet`}</span>`;
    const types = {}; (s.p || []).forEach(i => { const t = TYPE[P[i].t] ? P[i].t : 'other'; types[t] = (types[t] || 0) + 1; });
    const chips = Object.entries(TYPE).filter(([k]) => types[k]).map(([k, t]) => `<span class="tchip" style="background:${t.bg};border-color:${t.border};color:${t.color}"><span class="n">${types[k]}</span> ${types[k] === 1 ? t.s : t.p}</span>`).join('');
    const name = `${s.sal ? s.sal + ' ' : ''}${s.n}`;
    // Photo and links: Master file first, then the country dashboard's admin
    // enrichment (cardExtras), as on the country cards.
    const ex = X[s.id] || {};
    const ph = s.ph || ex.ph || '', iu = s.iu || ex.iu || '', du = s.du || ex.du || '';
    const chip = localChip(s);
    // Memorial strip (deceased only), same rules as the country cards:
    // birth + death -> "1931 – 2008"; death only -> "d. 2008"; else "In memoriam".
    const yb = s.yb || ex.yb || null, yd = s.yd || ex.yd || null;
    const memorial = s.dec ? (yb && yd ? `${yb} \u2013 ${yd}` : (yd ? `d. ${yd}` : 'In memoriam')) : '';
    const metaLine = (s.geo || chip) ? `<div class="db-scholar-card__meta">${esc(s.geo || '')}${chip ? (s.geo ? ' ' : '') + chip : ''}</div>` : '';
    const degLine = [degLabel(s), s.fld || (s.s || []).join(', ')].filter(Boolean).join(' \u00b7 ');
    return `<article class="db-scholar-card" style="--conf-from:${band.from};--conf-to:${band.to};--conf-ink:${band.ink}" data-id="${esc(s.id)}">
      <div class="db-scholar-card__banner"><span class="db-scholar-card__conf-label"><img class="band-flag" src="img/regional/flags/${s.c.toLowerCase()}.png" alt="">${esc(band.label)}</span></div>
      ${s.iso ? `<img class="db-scholar-card__flag" src="https://flagcdn.com/${esc(s.iso)}.svg" alt="Works in ${esc(s.wc)}" title="Works in ${esc(s.wc)}" loading="lazy" width="49" height="34">` : ''}
      ${s.orcid ? `<a class="db-scholar-card__orcid" href="https://orcid.org/${esc(s.orcid)}" target="_blank" rel="noopener noreferrer" title="Open ${esc(s.n)}\u2019s ORCID profile" aria-label="Open ${esc(s.n)}\u2019s ORCID profile">${ORCID}</a>` : `<span class="db-scholar-card__orcid is-missing" role="img" aria-label="ORCID profile not yet linked" title="ORCID profile not yet linked">${ORCID}</span>`}
      ${s.gs ? `<a class="db-scholar-card__gs" href="${esc(s.gs)}" target="_blank" rel="noopener noreferrer" title="Open ${esc(s.n)}\u2019s Google Scholar profile" aria-label="Open ${esc(s.n)}\u2019s Google Scholar profile">${GS}</a>` : `<span class="db-scholar-card__gs is-missing" role="img" aria-label="Google Scholar profile not yet linked" title="Google Scholar profile not yet linked">${GS}</span>`}
      ${s.md ? '<span class="db-scholar-card__md" role="img" tabindex="0" data-tip="Medical Doctor" aria-label="Medical Doctor"></span>' : ''}
      <div class="db-scholar-card__body">
        <div class="db-scholar-card__photo-col${s.dec ? ' db-scholar-card__photo-col--is-deceased' : ''}">
          <div class="db-scholar-card__photo"><div class="db-scholar-card__initials">${esc(initials)}</div>${ph ? `<img src="${esc(ph)}" alt="Photo of ${esc(s.n)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</div>
          ${memorial ? `<div class="db-scholar-card__memorial" aria-label="Memorial: ${esc(memorial)}">${esc(memorial)}</div>` : ''}
          ${s.ret && !s.dec ? '<span class="db-scholar-card__retired" title="This scholar is retired">Retired</span>' : ''}
          <button type="button" class="db-scholar-card__share" data-share="${esc(s.id)}" title="Copy a link to this scholar's card on the regional dashboard" aria-label="Copy a link to this scholar's card on the regional dashboard">${SHARE}<span>Share</span></button>
        </div>
        <div class="db-scholar-card__info">
          <h3>${esc(name)}</h3>
          ${metaLine}
          ${s.inst ? `<div class="db-scholar-card__institution">${iu ? `<a href="${esc(iu)}" target="_blank" rel="noopener noreferrer" title="Open the ${esc(s.inst)} website">${esc(s.inst)}</a>` : esc(s.inst)}</div>` : ''}
          ${s.dept ? `<div class="db-scholar-card__department">${du ? `<a href="${esc(du)}" target="_blank" rel="noopener noreferrer" title="Open the ${esc(s.dept)} page">${esc(s.dept)}</a>` : esc(s.dept)}</div>` : ''}
          ${s.role ? `<div class="db-scholar-card__title">${s.pu ? `<a href="${esc(s.pu)}" target="_blank" rel="noopener noreferrer" title="Open ${esc(s.n)}\u2019s profile">${esc(s.role)}</a>` : esc(s.role)}</div>` : (s.pu ? `<div class="db-scholar-card__title"><a href="${esc(s.pu)}" target="_blank" rel="noopener noreferrer">View profile</a></div>` : '')}
          ${degLine ? `<div class="db-scholar-card__updated">${esc(degLine)}</div>` : ''}
        </div>
      </div>
      ${matchedOn(s)}
      ${insightBlock(s, ex)}
      ${positionsBlock(s)}
      ${degreesBlock(s)}
      ${newsBlock(s)}
      <div class="db-scholar-card__stats"><div class="stat"><b>${(s.p || []).length}</b><span>Publications</span></div><div class="stat"><b class="accent">${s.fa || 0}</b><span>First-authored</span></div></div>
      ${chips ? `<div class="db-scholar-card__types">${chips}</div>` : ''}
      <div class="card-foot">${dash}</div>
    </article>`;
  }

  const HAW = { M: 'K\u0101ne', F: 'Wahine' };
  function listItem(s) {
    const g = s.g === 'M' ? 'male' : s.g === 'F' ? 'female' : '', dg = s.dg || [], done = dg.filter(x => x.y !== 'In progress');
    const phd = dg.length ? done.some(x => x.s === 'phd' && !x.k) : (s.d || []).includes('P');
    const deg = phd ? 'phd' : done.some(x => x.k === 'pro') ? 'doc' : (s.d || []).includes('M') ? 'masters' : (s.md || done.some(x => x.k === 'md')) ? 'md' : (s.d || []).includes('P') ? 'doc' : dg.some(x => x.s === 'phd') ? 'phdip' : dg.length ? 'mip' : '';
    return { id: s.id, name: `${s.sal ? s.sal + ' ' : ''}${s.n}`, bare: s.n, photo: s.ph || (X[s.id] || {}).ph || '', href: '#dir=' + s.id, gender: g,
      glab: g ? (s.c === 'HAW' ? HAW[s.g] : g === 'male' ? 'Male' : 'Female') : '', deg, loc: { text: C[s.c].name, flag: `img/regional/flags-rect/${s.c.toLowerCase()}.webp` },
      field: s.fld || (s.s || []).join(', '), role: s.role || '', inst: s.inst || '', country: s.wc || '', cc: s.iso || '', pubs: (s.p || []).length, fa: s.fa || 0, s };
  }
  function renderList(grid, size, byRel) {
    const cur = LSORT || (byRel ? null : { pubs: { key: 'pubs', dir: -1 }, fa: { key: 'fa', dir: -1 }, name: { key: 'name', dir: 1 } }[SORT] || null);
    grid.innerHTML = LV.table(shown.slice((page - 1) * size, page * size).map(listItem), { cols: LV.columns('Country', true), sort: cur });
    LV.wire(grid, {
      open: OPEN,
      card: id => { const s = S.find(x => x.id === id), t = document.createElement('template'); if (!s) return null; t.innerHTML = card(s).trim(); return t.content.firstElementChild; },
      onSort: k => { LSORT = LV.next(cur, k); OPEN.clear(); render(); const b = grid.querySelector(`[data-slv-sort="${k}"]`); if (b) b.focus({ preventScroll: true }); }
    });
  }
  function render(keepPage) {
    if (!keepPage) page = 1;
    shown = S.filter(match);
    if (SORT !== 'pubs') {
      const fam = x => fold(String(x.n || '').split(/\s+/).pop());
      const ord = c => order.indexOf(c);
      const cmp = SORT === 'fa' ? (a, b) => (b.fa || 0) - (a.fa || 0) || (b.p || []).length - (a.p || []).length || a._o - b._o
        : SORT === 'name' ? (a, b) => fold(a.n).localeCompare(fold(b.n)) || a._o - b._o
        : (a, b) => ord(a.c) - ord(b.c) || a._o - b._o;
      shown = shown.slice().sort(cmp);
    }
    // A word search with the default sort ranks by relevance: most
    // publications mentioning the words first, then profile and keyword
    // matches, then total publications.
    const byRel = SORT === 'pubs' && F.q && !F.only && parseQ().active;
    if (byRel) {
      shown = shown.slice().sort((a, b) => { const ra = relevance(a), rb = relevance(b); return rb[0] - ra[0] || rb[1] - ra[1] || (b.p || []).length - (a.p || []).length || a._o - b._o; });
    }
    const sl = q('sortlabel'); if (sl) sl.textContent = byRel ? `Sorted by relevance: strongest match to \u201c${SS.label(parseQ())}\u201d first` : SORT_LABEL[SORT];
    let xb = root.querySelector('#psd-xq');
    if (!xb) { xb = document.createElement('div'); xb.id = 'psd-xq'; xb.className = 'ss-bar'; q('chips').before(xb); }
    SS.bar(xb, F.only ? '' : F.q, XQ, () => render());
    const list = !!LV && MODE === 'list', size = list ? LV.PAGE : PAGE;
    if (list && LSORT) {
      shown = LV.sort(shown.map(listItem), LSORT).map(x => x.s);
      if (sl) sl.textContent = LV.caption(LSORT, 'Country');
    }
    const pages = Math.max(1, Math.ceil(shown.length / size));
    page = Math.min(Math.max(1, page), pages);
    const grid = q('grid');
    const lb = q('mode'); if (lb && LV) lb.innerHTML = LV.bar(MODE);
    grid.classList.toggle('is-list', list && !!shown.length);
    if (list && shown.length) renderList(grid, size, byRel);
    else grid.innerHTML = shown.length ? shown.slice((page - 1) * PAGE, page * PAGE).map(card).join('') : '<div class="empty">No scholars match these filters. Try removing one.</div>';
    const active = Object.entries(F).filter(([, v]) => v);
    q('chips').innerHTML = active.map(([k, v]) => `<span class="db-filter-chip"><span>${LABEL[k]}:</span>${esc(k === 'country' ? C[v].name : k === 'degree' ? (v === 'P' ? 'PhD or doctorate' : "Master's") : k === 'gender' ? (v === 'F' ? 'Female' : 'Male') : k === 'expl' ? (v === 'yes' ? 'Recorded' : 'Not yet recorded') : k === 'only' ? (S.find(s => s.id === v) || {}).n || '' : (k === 'work' || k === 'region') ? regionLabel(v) : v)}<button type="button" data-rm="${k}" aria-label="Remove ${LABEL[k]} filter">\u00d7</button></span>`).join('');
    q('clear').classList.toggle('is-hidden', !active.length);
    const from = shown.length ? (page - 1) * size + 1 : 0, to = Math.min(page * size, shown.length);
    q('count').textContent = `Showing ${from.toLocaleString()}\u2013${to.toLocaleString()} of ${shown.length.toLocaleString()} matching scholars \u00b7 ${S.length.toLocaleString()} in the directory`;
    renderPager(pages);
    for (const k of Object.keys(MENUS)) syncMenu(k);
    // Panel E follows a Panel D word search: it lists the matching scholars'
    // publications that themselves mention the words (Ron 2026-11-25).
    if (window.PSPublications && window.PSPublications.follow) {
      try { window.PSPublications.follow(F.q && !F.only ? { q: F.q, key: parseQ().key, test: t => SS.test(t, parseQ()), ids: shown.map(s => s.id) } : null); } catch (e) { console.error(e); }
    }
  }

  // Page-number pager, same layout as the Fiji dashboard:
  // ‹ Prev  1 … 4 5 6 … 51  Next ›   1,205 scholars · page 5 of 51
  function renderPager(pages) {
    const el = q('pager');
    if (pages <= 1) { el.innerHTML = shown.length ? `<span class="db-pager__info">${shown.length.toLocaleString()} scholar${shown.length === 1 ? '' : 's'}</span>` : ''; return; }
    const set = new Set([1, page - 1, page, page + 1, pages].filter(n => n >= 1 && n <= pages));
    const list = [...set].sort((a, b) => a - b);
    let html = `<button type="button" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="Previous page">\u2039 Prev</button>`;
    let prev = 0;
    for (const n of list) {
      if (prev && n - prev > 1) html += '<span class="db-pager__gap" aria-hidden="true">\u2026</span>';
      html += `<button type="button" data-page="${n}" class="${n === page ? 'is-active' : ''}" ${n === page ? 'aria-current="page"' : ''} aria-label="Page ${n}">${n}</button>`;
      prev = n;
    }
    html += `<button type="button" data-page="${page + 1}" ${page === pages ? 'disabled' : ''} aria-label="Next page">Next \u203a</button>`;
    html += `<span class="db-pager__info">${shown.length.toLocaleString()} scholars \u00b7 page ${page} of ${pages}</span>`;
    el.innerHTML = html;
  }

  // ---- Region -> Country fly-out menus (Work region, Study region) ----
  function menuData(k) {
    const groups = new Map(REGIONS.map(r => [r, new Map()]));
    let none = 0;
    for (const s of S) {
      if (k === 'work') {
        if (!s.wr) { none++; continue; }
        if (!groups.has(s.wr)) groups.set(s.wr, new Map());
        const g = groups.get(s.wr); g.set(s.wc, (g.get(s.wc) || 0) + 1);
      } else {
        for (const v of s.sc || []) { const [r, c] = v.split('|'); if (!groups.has(r)) groups.set(r, new Map()); const g = groups.get(r); g.set(c, (g.get(c) || 0) + 1); }
      }
    }
    const total = r => k === 'work' ? S.filter(s => s.wr === r).length : S.filter(s => (s.r || []).includes(r)).length;
    return { groups: [...groups].filter(([, m]) => m.size).map(([r, m]) => ({ r, n: total(r), cs: [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) })), none };
  }
  function buildMenu(k) {
    const box = q(MENUS[k]); const { groups, none } = menuData(k);
    const all = k === 'work' ? 'All work regions' : 'All study regions';
    box.innerHTML = `<button type="button" class="cmenu__btn db-filter" aria-haspopup="menu" aria-expanded="false"><span class="cmenu__val">${all}</span><span class="cmenu__chev" aria-hidden="true">\u25be</span></button>
      <div class="cmenu__pop" role="menu" hidden>
        <button type="button" role="menuitem" class="cmenu__item" data-v="">${all}</button>
        ${groups.map(g => `<div class="cmenu__row">
          <button type="button" role="menuitem" class="cmenu__item cmenu__reg" aria-haspopup="menu" aria-expanded="false" data-reg="${esc(g.r)}"><span>${esc(g.r)}</span><span class="cmenu__n">${g.n.toLocaleString()}</span><span class="cmenu__arrow" aria-hidden="true">\u203a</span></button>
          <div class="cmenu__sub" role="menu" hidden>
            <button type="button" role="menuitem" class="cmenu__item cmenu__item--all" data-v="${esc(g.r)}">All of ${esc(g.r)}<span class="cmenu__n">${g.n.toLocaleString()}</span></button>
            ${g.cs.map(([c, n]) => `<button type="button" role="menuitem" class="cmenu__item" data-v="${esc(g.r + '|' + c)}">${esc(c)}<span class="cmenu__n">${n.toLocaleString()}</span></button>`).join('')}
          </div></div>`).join('')}
        ${k === 'work' && none ? `<button type="button" role="menuitem" class="cmenu__item" data-v="${NONE}">Not recorded<span class="cmenu__n">${none.toLocaleString()}</span></button>` : ''}
      </div>`;
    const btn = box.querySelector('.cmenu__btn'), pop = box.querySelector('.cmenu__pop');
    const closeSubs = except => box.querySelectorAll('.cmenu__reg').forEach(r => { if (r !== except) { r.setAttribute('aria-expanded', 'false'); r.nextElementSibling.hidden = true; r.closest('.cmenu__row').classList.remove('is-open'); } });
    const openSub = reg => {
      closeSubs(reg);
      const sub = reg.nextElementSibling; sub.hidden = false; reg.setAttribute('aria-expanded', 'true'); reg.closest('.cmenu__row').classList.add('is-open');
      sub.classList.remove('to-left', 'inline');
      if (innerWidth < 640) sub.classList.add('inline');
      else if (sub.getBoundingClientRect().right > innerWidth - 8) sub.classList.add('to-left');
    };
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); closeSubs(); };
    box._close = close;
    btn.addEventListener('click', () => { const open = pop.hidden; document.querySelectorAll('#ps-dir .cmenu').forEach(m => m._close && m._close()); if (open) { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); pop.style.left = ''; pop.style.right = ''; if (pop.getBoundingClientRect().right > innerWidth - 8) { pop.style.left = 'auto'; pop.style.right = '0'; } const cur = F[k] && F[k] !== NONE ? box.querySelector(`.cmenu__reg[data-reg="${CSS.escape(F[k].split('|')[0])}"]`) : null; if (cur) openSub(cur); (pop.querySelector('.cmenu__item')).focus(); } });
    box.querySelectorAll('.cmenu__reg').forEach(reg => {
      reg.addEventListener('click', () => (reg.getAttribute('aria-expanded') === 'true' && innerWidth < 640) ? closeSubs() : openSub(reg));
      reg.addEventListener('mouseenter', () => { if (matchMedia('(hover:hover)').matches && innerWidth >= 640) openSub(reg); });
      reg.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); openSub(reg); reg.nextElementSibling.querySelector('.cmenu__item').focus(); } });
    });
    box.querySelectorAll('.cmenu__sub').forEach(sub => sub.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); const reg = sub.previousElementSibling; closeSubs(); reg.focus(); } }));
    pop.addEventListener('click', e => { const it = e.target.closest('[data-v]'); if (!it) return; F[k] = it.dataset.v; F.only = ''; clearHash(); close(); btn.focus(); render(); });
    pop.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const scope = e.target.closest('.cmenu__sub') || pop;
        const items = [...scope.querySelectorAll(':scope > .cmenu__item, :scope > .cmenu__row > .cmenu__reg')].filter(x => x.offsetParent !== null);
        const i = items.indexOf(e.target); const nx = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]; nx && nx.focus();
      }
    });
  }
  function syncMenu(k) {
    const box = q(MENUS[k]); if (!box) return;
    const v = F[k];
    box.querySelector('.cmenu__val').textContent = v ? regionLabel(v) : (k === 'work' ? 'All work regions' : 'All study regions');
    box.querySelectorAll('[data-v]').forEach(it => it.classList.toggle('is-current', it.dataset.v === v));
    box.classList.toggle('is-set', !!v);
  }

  const toast = msg => { const t = q('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3600); };

  function readHash() {
    const m = /(?:^|[#&])dir=([A-Z]{2,3}-S-?\d+)/i.exec(location.hash);
    return m && S.some(s => s.id === m[1].toUpperCase()) ? m[1].toUpperCase() : '';
  }
  function clearHash() {
    if (/dir=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
  }

  function setup() {
    const countries = order.filter(c => C[c]);
    const n = c => S.filter(s => s.c === c).length;
    q('kpis').innerHTML = `<span><svg class="kpi-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg><b>${S.length.toLocaleString()}</b>scholars in the directory</span><span><svg class="kpi-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C7.58 2 4 3.57 4 5.5v13C4 20.43 7.58 22 12 22s8-1.57 8-3.5v-13C20 3.57 16.42 2 12 2zm6 16.5c-.4.6-2.6 1.5-6 1.5s-5.6-.9-6-1.5v-2.23c1.52.8 3.69 1.23 6 1.23s4.48-.43 6-1.23v2.23zm0-4.5c-.4.6-2.6 1.5-6 1.5S6.4 14.6 6 14v-2.23c1.52.8 3.69 1.23 6 1.23s4.48-.43 6-1.23V14zm-6-3.5c-3.4 0-5.6-.9-6-1.5V7.27C7.52 8.07 9.69 8.5 12 8.5s4.48-.43 6-1.23V9c-.4.6-2.6 1.5-6 1.5zm0-4C8.6 6.5 6.4 5.6 6 5.5 6.4 4.9 8.6 4 12 4s5.6.9 6 1.5c-.4.1-2.6 1-6 1z"/></svg><b>${countries.length}</b>country databases</span><span><svg class="kpi-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21 3H3a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7v2H8v2h8v-2h-2v-2h7a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 13H3V5h18v11z"/></svg><b>${countries.filter(c => C[c].dashboard).length}</b>with a live country dashboard</span>`;
    q('f-country').innerHTML = '<option value="">All countries</option>' + countries.map(c => `<option value="${c}">${esc(C[c].name)} (${n(c)})</option>`).join('');
    q('f-disc').innerHTML = '<option value="">All disciplines</option>' + (window.PSDirectoryDisciplines || []).map(d => `<option>${esc(d)}</option>`).join('');
    for (const k of Object.keys(MENUS)) buildMenu(k);
    document.addEventListener('click', e => { if (!e.target.closest('#ps-dir .cmenu')) root.querySelectorAll('.cmenu').forEach(m => m._close && m._close()); });
    q('f-sector').innerHTML = '<option value="">All sectors</option>' + SECTORS.map(d => `<option>${esc(d)}</option>`).join('');
    const withEx = S.filter(s => X[s.id] && String(X[s.id].sm || '').trim()).length;
    if (q('f-expl')) q('f-expl').innerHTML = `<option value="">All scholars</option><option value="yes">Explanation recorded (${withEx.toLocaleString()})</option><option value="no">Not yet recorded (${(S.length - withEx).toLocaleString()})</option>`;
    if (q('sort')) q('sort').addEventListener('change', e => { SORT = e.target.value; LSORT = null; render(); });
    if (q('mode')) q('mode').addEventListener('click', e => {
      const b = e.target.closest('[data-slv-mode]'); if (!b || b.dataset.slvMode === MODE) return;
      MODE = b.dataset.slvMode; LSORT = null; OPEN.clear(); render();
      const f = q('mode').querySelector(`[data-slv-mode="${MODE}"]`); if (f) f.focus({ preventScroll: true });
    });
    for (const [k, id] of Object.entries(IDS)) q(id).addEventListener(k === 'q' || k === 'name' ? 'input' : 'change', e => { F[k] = e.target.value.trim(); F.only = ''; clearHash(); render(); });
    q('clear').addEventListener('click', () => { for (const [k, id] of Object.entries(IDS)) { F[k] = ''; q(id).value = ''; } F.work = F.region = ''; F.only = ''; clearHash(); render(); });
    q('chips').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; const k = b.dataset.rm; F[k] = ''; if (IDS[k]) q(IDS[k]).value = ''; if (k === 'only') clearHash(); render(); });
    q('pager').addEventListener('click', e => {
      const b = e.target.closest('[data-page]'); if (!b || b.disabled) return;
      page = +b.dataset.page; render(true);
      q('resultbar').scrollIntoView({ behavior: 'smooth', block: 'start' });
      const act = q('pager').querySelector(`[data-page="${page}"].is-active`); act && act.focus({ preventScroll: true });
    });
    q('grid').addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.db-scholar-card__photo')) e.target.remove(); }, true);
    const searchKw = k => { q('q').value = k; F.q = k; F.only = ''; clearHash(); render(); q('resultbar').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    q('grid').addEventListener('keydown', e => { const t = e.target.closest('[data-kw]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); searchKw(t.dataset.kw); } });
    // Regional card links have no editable fields, so holding Share copies the same link.
    if (window.VaveShareHold) window.VaveShareHold.resolver('[data-share]', b => { const s = S.find(x => x.id === b.dataset.share); return s ? regionalCardUrl(s) : ''; });
    q('grid').addEventListener('click', async e => {
      const ib = e.target.closest('[data-insight-btn]');
      if (ib) { const open = ib.getAttribute('aria-expanded') === 'true'; ib.setAttribute('aria-expanded', open ? 'false' : 'true'); document.getElementById(ib.getAttribute('aria-controls')).hidden = open; return; }
      const kwt = e.target.closest('[data-kw]'); if (kwt) { searchKw(kwt.dataset.kw); return; }
      const sh = e.target.closest('[data-share]'); if (!sh || sh.disabled) return;
      const s = S.find(x => x.id === sh.dataset.share); if (!s) return;
      const url = regionalCardUrl(s);
      let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch (_) {
        const f = document.createElement('textarea'); f.value = url; f.setAttribute('readonly', ''); f.style.position = 'fixed'; f.style.opacity = '0';
        document.body.appendChild(f); f.select(); try { ok = document.execCommand('copy'); } catch (_) { ok = false; } f.remove();
      }
      if (!ok) { window.prompt('Copy this link:', url); return; }
      // Same feedback as the country dashboard cards: green "Copied", then back to the red Share button.
      clearTimeout(sh._copyT);
      sh.classList.add('is-copied'); sh.innerHTML = `${SHARE}<span>Copied</span>`; sh.setAttribute('aria-label', 'Link copied to clipboard');
      sh._copyT = setTimeout(() => { sh.classList.remove('is-copied'); sh.innerHTML = `${SHARE}<span>Share</span>`; sh.setAttribute('aria-label', "Copy a link to this scholar's card on the regional dashboard"); }, 1600);
    });
    q('lkey').innerHTML = Object.entries(LOCAL).map(([c, L]) => `<div class="lk"><div class="lk-h"><img src="img/regional/flags/${c.toLowerCase()}.png" alt="">${esc(C[c] ? C[c].name : c)}<span>Same as the ${esc(L.src)}</span></div><div class="lk-f">Field: ${esc(L.field)}</div><div class="lk-c">${Object.entries(L.map).map(([k, [f, t, i]]) => `<span class="lchip" style="background:linear-gradient(135deg,${f},${t});color:${i || L.ink}">${esc(L.fmt(k))}</span>`).join('')}</div></div>`).join('');
    q('lkey-none').textContent = `No local label shown: ${countries.filter(c => !LOCAL[c]).map(c => C[c].name).join(', ')}.`;
    addEventListener('hashchange', () => { const id = readHash(); if (id) { MODE = 'cards'; F.only = id; render(); focusTarget(); } });
  }
  function focusTarget() {
    const el = q('grid').querySelector('.db-scholar-card');
    if (!el) return;
    el.classList.add('is-target');
    if (/(?:^|[#&])explain=1(?:&|$)/.test(location.hash)) {
      const ib = el.querySelector('[data-insight-btn]');
      if (ib && ib.getAttribute('aria-expanded') !== 'true') { ib.setAttribute('aria-expanded', 'true'); const pnl = document.getElementById(ib.getAttribute('aria-controls')); if (pnl) pnl.hidden = false; }
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function init(D) {
    root = document.getElementById('ps-dir');
    const panel = document.getElementById('ps-dir-panel');
    if (!root || !panel || !D || !D.directory) return;
    try {
      const dir = await unpack(D.directory);
      S = dir.scholars || []; P = dir.pubs || []; X = D.cardExtras || {}; POS = D.posCards || {}; indexNews(D.news && D.news.items);
      // Rule: like the country cards, only the six main publication types count.
      // Other outputs (conference papers, misc, unpublished, etc.) are left out of
      // card totals, first-authored counts, chips, sorting, search and Panel E.
      const MAIN = i => P[i] && TYPE[P[i].t] && P[i].t !== 'other';
      S.forEach(s => { s.p = (s.p || []).filter(MAIN); s.f = (s.f || []).filter(MAIN); s.fa = s.f.length; });
      order = (D.countries || []).map(c => c.code);
      // Most publications first; ties by first-authored count, then country order
      // and family name (the build's order).
      S.forEach((s, i) => { s._o = i; });
      S.sort((a, b) => (b.p || []).length - (a.p || []).length || (b.fa || 0) - (a.fa || 0) || a._o - b._o);
      C = Object.fromEntries((D.countries || []).map(c => [c.code, c]));
      window.PSDirectoryDisciplines = D.disciplineCategories || [];
      // Panel E (Publications) lists the same linked publications.
      if (window.PSPublications) { try { window.PSPublications.init({ S, P, C, order, TYPE }); } catch (e) { console.error(e); } }
      panel.hidden = false;
      setup();
      const id = readHash();
      if (id) F.only = id;
      render();
      if (id) focusTarget();
    } catch (err) {
      panel.hidden = false;
      root.innerHTML = `<p class="dir__intro">${esc(err.message || 'The directory could not be opened.')}</p>`;
    }
  }
  // Panel B1 uses the same profile photo as the regional card, for every
  // country. A unique name match is required so a shared family name never
  // shows the wrong person.
  const bare = person => fold(person).replace(/^(dr|mr|ms|prof|sir)\s+/, '');
  function scholarPhoto(code, person) {
    const want = bare(person).split(/\s+/).filter(Boolean);
    if (want.length < 2) return '';
    const given = want[0], fam = want.slice(1);
    const hits = S.filter(s => {
      if (s.c !== code) return false;
      const toks = fold(s.n).split(/[^a-z0-9]+/).filter(Boolean);
      if (!toks.includes(given) || toks.length < fam.length) return false;
      return fam.every((t, i) => toks[toks.length - fam.length + i] === t);
    });
    if (hits.length !== 1) return '';
    const s = hits[0];
    const ex = X[s.id] && X[s.id].ph;
    if (ex) return ex;
    const file = window.PSFirstsById && window.PSFirstsById[s.id];
    if (file) return file;
    return s.ph || '';
  }
  // Panel B1 list: link a first to the directory card only on a unique name match.
  function findId(code, person) {
    const want = bare(person).split(/\s+/).filter(Boolean);
    if (want.length < 2) return '';
    const given = want[0], fam = want.slice(1);
    const hits = S.filter(s => {
      if (s.c !== code) return false;
      const toks = fold(s.n).split(/[^a-z0-9]+/).filter(Boolean);
      if (!toks.includes(given) || toks.length < fam.length) return false;
      return fam.every((t, i) => toks[toks.length - fam.length + i] === t);
    });
    return hits.length === 1 ? hits[0].id : '';
  }
  // Panel B2 list: the same profile photo as the directory card, by Scholar ID.
  function photoById(id) {
    const s = S.find(x => x.id === id);
    // Position holders outside the directory: their country profile photo only.
    if (!s) return (X[id] && X[id].ph) || '';
    return s.ph || (X[id] && X[id].ph) || (window.PSFirstsById && window.PSFirstsById[id]) || '';
  }
  window.PSDirectory = { init, scholarPhoto, findId, photoById, scholars: () => S };
})();
