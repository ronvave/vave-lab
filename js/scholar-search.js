/* Shared concept-aware search for the Regional Directory and the six country
 * dashboards (Ron approved 2026-12-14, "Scholar Database Search Improvements").
 *
 *  - Whole-word matching with simple word endings: "climate" finds climates,
 *    climatic; "fish" finds fishing, fisheries but not zebrafish.
 *  - Topic thesaurus: a plain word that names a topic also searches its
 *    related phrases, shown as removable chips.
 *  - "Quotation marks" and the Exact words only box turn expansion off.
 *  - AND (default), OR, NOT / leading minus. Brackets are ignored.
 *
 * window.ScholarSearch = { parse, test, hit, mark, firstIndex, weight, bar, THES }
 */
(() => {
  'use strict';
  const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bb\u02bc`']/g, '').toLowerCase();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Starter thesaurus. Phrases, not bare words, so expansion stays precise.
  // Tiers: core and local rank with the typed word; the second tier ranks a
  // little lower. Several typed words can point at one topic (aliases).
  const THES = {
    climate: {
      core: ['climate change', 'global warming', 'sea level rise', 'ocean warming', 'ocean acidification', 'coral bleaching', 'climate adaptation', 'climate mobility', 'planned relocation', 'loss and damage'],
      hazards: ['cyclone', 'hurricane', 'typhoon', 'flood', 'drought', 'storm surge', 'king tide', 'coastal erosion', 'El Nino', 'ENSO', 'disaster risk'],
      local: ['veisau ni draki']
    },
    fisheries: {
      core: ['fish', 'fishing', 'tuna', 'reef fish', 'coastal fisheries', 'small-scale fisheries', 'aquaculture', 'mariculture', 'seafood', 'beche-de-mer', 'sea cucumber', 'giant clam', 'fish aggregating device', 'marine protected area', 'locally managed marine area', 'tabu area', 'qoliqoli'],
      related: ['coral reef', 'mangrove', 'seagrass', 'marine resource', 'ocean governance', 'exclusive economic zone', 'deep sea mining', 'blue economy']
    },
    ocean: {
      core: ['marine', 'coral reef', 'mangrove', 'seagrass', 'ocean governance', 'exclusive economic zone', 'deep sea mining', 'blue economy', 'marine protected area', 'locally managed marine area', 'marine biodiversity', 'coastal', 'sea level rise', 'ocean acidification'],
      related: ['fisheries', 'tuna', 'reef fish', 'oceanography', 'maritime boundary', 'law of the sea', 'UNCLOS']
    },
    health: {
      core: ['public health', 'non-communicable disease', 'NCD', 'diabetes', 'hypertension', 'obesity', 'cardiovascular', 'cancer', 'maternal health', 'child health', 'mental health', 'nutrition', 'infectious disease', 'tuberculosis', 'dengue', 'HIV', 'COVID-19', 'vaccination', 'primary health care', 'health system', 'medicine', 'medical', 'nursing', 'surgery', 'epidemiology'],
      related: ['wellbeing', 'well-being', 'food security', 'traditional medicine', 'kava', 'tobacco', 'alcohol']
    },
    education: {
      core: ['teacher', 'teaching', 'learning', 'school', 'curriculum', 'pedagogy', 'literacy', 'numeracy', 'higher education', 'tertiary education', 'early childhood', 'student', 'Indigenous education', 'Pacific education', 'educational leadership', 'inclusive education'],
      related: ['vernacular', 'Indigenous language', 'mother tongue', 'bilingual', 'language policy', 'Rethinking Pacific Education']
    },
    language: {
      core: ['linguistics', 'Indigenous language', 'vernacular', 'mother tongue', 'bilingual', 'multilingual', 'language policy', 'language revitalisation', 'language revitalization', 'language maintenance', 'language shift', 'oral tradition', 'grammar', 'dialect', 'translation'],
      local: ['vosa vakaviti', 'iTaukei language', 'lea faka-Tonga', 'gagana Samoa', 'Bislama', 'Pijin', 'olelo Hawaii', 'Hawaiian language']
    },
    land: {
      core: ['land tenure', 'customary land', 'customary tenure', 'native land', 'land rights', 'land ownership', 'land use', 'land dispute', 'land reform', 'landowner', 'resource owner', 'mataqali', 'iTaukei Land Trust Board', 'TLTB', 'NLTB', 'native title', 'ahupuaa', 'kuleana'],
      related: ['customary law', 'customary rights', 'resource governance', 'land lease', 'vanua']
    }
  };
  const ALIAS = { fishery: 'fisheries', fish: null, fishing: null, oceans: 'ocean', sea: null, marine: null, tenure: 'land', customary: null, educational: 'education', schooling: 'education', languages: 'language', climatic: 'climate' };
  const TW = { q: 3, core: 3, local: 3, hazards: 2, related: 2 };
  const LABEL = { core: 'core', local: 'local', hazards: 'hazards', related: 'related' };

  // Simple stemmer: strip one common ending so word forms share a stem.
  const stem = w => { for (const x of ['ations', 'ation', 'ical', 'ing', 'ies', 'ed', 'es', 'ic', 'e', 's']) if (w.endsWith(x) && w.length - x.length >= 4) return w.slice(0, -x.length); return w; };
  const esR = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function termRe(t, exact) {
    const ws = fold(t).split(/[\s\-\u2010-\u2015]+/).filter(Boolean);
    if (!ws.length) return null;
    const body = ws.map(w => exact ? esR(w) : esR(stem(w)) + '\\p{L}*').join('[\\s\\-\\u2010-\\u2015]+');
    return new RegExp('(?<![\\p{L}\\p{N}])' + body + (exact ? '(?![\\p{L}\\p{N}])' : ''), 'u');
  }
  const topicOf = w => { const f = fold(w); if (THES[f]) return f; if (Object.prototype.hasOwnProperty.call(ALIAS, f)) return ALIAS[f]; const s = stem(f); return Object.keys(THES).find(k => stem(k) === s) || null; };

  // opts: { exact:bool, off:Set of removed expansion phrases }
  const cache = new Map();
  function parse(q, opts) {
    opts = opts || {};
    const off = opts.off || new Set();
    const key = String(q || '') + '\u0001' + !!opts.exact + '\u0001' + [...off].join('\u0002');
    if (cache.has(key)) return cache.get(key);
    const toks = (String(q || '').match(/"[^"]*"|\S+/g) || []).map(t => t.replace(/[()]/g, '')).filter(t => t && t !== '""');
    const groups = [], not = [], exp = [], words = [], notWords = [];
    let neg = false, or = false;
    for (let t of toks) {
      const u = t.toUpperCase();
      if (u === 'AND' || u === '&&') continue;
      if (u === 'OR' || u === '||') { or = true; continue; }
      if (u === 'NOT') { neg = true; continue; }
      if (t[0] === '-' && t.length > 1) { neg = true; t = t.slice(1); }
      const phrase = t[0] === '"';
      const w = t.replace(/"/g, '').trim(); if (!w) continue;
      const re = termRe(w, phrase || opts.exact); if (!re) continue;
      const terms = [{ t: w, tier: 'q', re }];
      const topic = !phrase && !opts.exact && !neg ? topicOf(w) : null;
      if (topic) for (const [tier, list] of Object.entries(THES[topic])) for (const x of list) {
        if (fold(x) === fold(w) || exp.some(e => e.t === x)) continue;
        exp.push({ t: x, tier, root: w });
        if (!off.has(x)) terms.push({ t: x, tier, re: termRe(x, false) });
      }
      if (neg) { not.push(...terms); notWords.push(w); neg = false; or = false; continue; }
      if (or && groups.length) { groups[groups.length - 1].push(...terms); words[words.length - 1].push(w); }
      else { groups.push(terms); words.push([w]); }
      or = false;
    }
    const all = groups.flat();
    const out = { key, groups, not, exp, all, words, notWords, active: groups.length > 0, expanded: exp.filter(x => !off.has(x.t)) };
    out.markRe = all.length ? new RegExp('(' + all.map(x => x.re.source).join('|') + ')', 'giu') : null;
    if (cache.size > 200) cache.clear();
    cache.set(key, out);
    return out;
  }
  // Does the record text satisfy the query? (every AND group, no NOT term)
  function test(text, Q) {
    if (!Q || !Q.active) return true;
    const f = fold(text);
    return Q.groups.every(g => g.some(x => x.re.test(f))) && !Q.not.some(x => x.re.test(f));
  }
  // First matching term for one field (or null).
  function hit(text, Q) {
    if (!text || !Q || !Q.active) return null;
    const f = fold(text);
    return Q.all.find(x => x.re.test(f)) || null;
  }
  const weight = x => (x ? TW[x.tier] || 1 : 0);
  // Escaped HTML with every matching word wrapped in <mark>.
  function mark(text, Q) {
    const t = String(text == null ? '' : text);
    if (!Q || !Q.markRe) return esc(t);
    const f = fold(t);
    if (f.length !== t.length) return esc(t).replace(new RegExp(Q.markRe.source, 'giu'), '<mark>$1</mark>');
    let o = '', last = 0;
    for (const m of f.matchAll(new RegExp(Q.markRe.source, 'giu'))) {
      if (!m[0]) continue;
      o += esc(t.slice(last, m.index)) + '<mark>' + esc(t.slice(m.index, m.index + m[0].length)) + '</mark>';
      last = m.index + m[0].length;
    }
    return o + esc(t.slice(last));
  }
  function firstIndex(text, Q) {
    if (!Q || !Q.markRe) return -1;
    const m = fold(text).match(new RegExp(Q.markRe.source, 'iu'));
    return m ? m.index : -1;
  }
  // Matched words in a text (for "abstract mentions ..." lines).
  function words(text, Q, n) {
    if (!Q || !Q.markRe) return [];
    const t = String(text || ''), f = fold(t), out = [];
    for (const m of f.matchAll(new RegExp(Q.markRe.source, 'giu'))) { const w = (f.length === t.length ? t : f).slice(m.index, m.index + m[0].length); if (!out.includes(w)) out.push(w); if (out.length >= (n || 2)) break; }
    return out;
  }
  // Heading words for the Matched box: "climate" / "cyclone or hurricane".
  const label = Q => Q ? Q.words.map(g => g.join(' or ')).join(' and ') : '';

  // Expansion bar under a search box. state = { exact, off:Set, tips }.
  // onChange() re-runs the page's search.
  function bar(el, q, state, onChange, note) {
    if (!el) return;
    if (!el._ssBound) {
      el._ssBound = true;
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-ss-off]'); if (b) { state.off.add(b.getAttribute('data-ss-off')); onChange(); return; }
        if (e.target.closest('[data-ss-reset]')) { state.off.clear(); onChange(); return; }
        if (e.target.closest('[data-ss-tips]')) { state.tips = !state.tips; el.classList.toggle('ss-tips-open', state.tips); }
      });
      el.addEventListener('change', e => { if (e.target.matches('[data-ss-exact]')) { state.exact = e.target.checked; onChange(); } });
    }
    const Q = parse(q, state);
    if (!Q.active) { el.innerHTML = ''; el.hidden = true; return; }
    el.hidden = false;
    el.classList.toggle('ss-tips-open', !!state.tips);
    const on = Q.expanded;
    const interp = Q.words.map(g => {
      const n = on.filter(x => g.includes(x.root)).length;
      return `<b>${esc(g.join(' or '))}</b>${n ? ` (+${n} related term${n === 1 ? '' : 's'})` : ''}`;
    }).join(' and ') + (Q.notWords.length ? `, excluding <b>${esc(Q.notWords.join(', '))}</b>` : '');
    const chip = x => `<span class="ss-chip ss-${LABEL[x.tier] || 'core'}">${esc(x.t)}<button type="button" data-ss-off="${esc(x.t)}" title="Stop searching for ${esc(x.t)}" aria-label="Remove ${esc(x.t)}">\u00d7</button></span>`;
    el.innerHTML = `<div class="ss-top"><div class="ss-interp">Searching for ${interp}${state.exact ? ' <span class="ss-note">exact words only</span>' : ''}${note ? ` <span class="ss-sort">${esc(note)}</span>` : ''}</div>
      <div class="ss-tools"><label class="ss-exact"><input type="checkbox" data-ss-exact ${state.exact ? 'checked' : ''}> Exact words only</label><button type="button" class="ss-tipsbtn" data-ss-tips>Search tips</button></div></div>
      ${on.length || state.off.size ? `<div class="ss-chips"><span class="ss-lab">Also searching:</span>${on.map(chip).join('')}${state.off.size ? `<button type="button" class="ss-reset" data-ss-reset>Restore ${state.off.size} removed</button>` : ''}</div>` : ''}
      <div class="ss-tips"><div class="ss-tips-h">Search tips</div><table>
        <tr><td><code>climate</code></td><td>Also finds climatic, climates and related topics such as sea level rise, cyclones and floods. Topics so far: climate, fisheries, ocean, health, education, language and land.</td></tr>
        <tr><td><code>"climate"</code></td><td>Quotation marks search the exact word or phrase only, with no related topics.</td></tr>
        <tr><td><code>climate Kadavu</code></td><td>Both words must appear.</td></tr>
        <tr><td><code>cyclone OR hurricane</code></td><td>Either word may appear.</td></tr>
        <tr><td><code>climate NOT coral</code></td><td>Leaves out scholars whose records mention coral.</td></tr></table></div>`;
  }

  window.ScholarSearch = { parse, test, hit, mark, firstIndex, words, weight, label, bar, fold, THES };
})();
