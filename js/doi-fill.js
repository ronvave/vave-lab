/* Add a publication: "Fill details from the DOI". Reads the public DOI registers (Crossref, then DataCite) and fills
   only blank fields, or fields it filled itself. Shared by fiji-admin/js/add-records.js and js/country-add-records.js.
   Nothing is saved here. */
(function () {
  'use strict';
  var TYPES = { 'journal-article': 'Journal Article', 'book-chapter': 'Book Chapter', 'book-section': 'Book Chapter', 'book-part': 'Book Chapter', 'reference-entry': 'Book Chapter', book: 'Book', monograph: 'Book', 'edited-book': 'Book', 'reference-book': 'Book', report: 'Report', 'report-component': 'Report', 'proceedings-article': 'Conference Paper', 'posted-content': 'Preprint',
    journalarticle: 'Journal Article', bookchapter: 'Book Chapter', conferencepaper: 'Conference Paper', conferenceproceeding: 'Conference Paper', preprint: 'Preprint' };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function plain(t) { return (new DOMParser().parseFromString(String(t || '').replace(/&amp;/g, '&'), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); }
  function fold(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bb\u02bc'`]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function doiOf(t) {
    t = String(t || ''); try { t = decodeURIComponent(t); } catch (_) {}
    var m = t.match(/10\.\d{4,9}\/[^\s"<>]+/); if (!m) return '';
    var d = m[0]; if (/^\s*https?:/i.test(t)) d = d.replace(/[?#].*$/, '').replace(/\/(full|abstract|pdf|epdf|html)$/i, '');
    d = d.replace(/[.,;:\]}]+$/, ''); while (/\)$/.test(d) && d.split(')').length > d.split('(').length) d = d.slice(0, -1);
    return d;
  }
  function year(d) { return d && d['date-parts'] && d['date-parts'][0] && d['date-parts'][0][0] ? String(d['date-parts'][0][0]) : ''; }
  function person(a) { return a.family ? a.family + (a.given ? ', ' + a.given : '') : a.name || ''; }
  function thesis(t) { return /master/i.test(t) ? "Master's Thesis" : /ph\.?d|doctor/i.test(t) ? 'PhD Thesis' : 'Other Thesis'; }
  function crossref(m, doi) {
    var ty = m.type === 'dissertation' ? thesis((m.degree || []).join(' ')) : TYPES[m.type] || 'Other', box = m['container-title'] || [], rel = (m.relation || {})['is-preprint-of'] || [];
    var who = (m.author || []).length ? m.author : /^Book$/.test(ty) ? m.editor || [] : [], t = plain((m.title || [])[0]), sub = plain((m.subtitle || [])[0]), pr = ty === 'Preprint';
    if (sub && fold(t).indexOf(fold(sub)) < 0) t += (/[?!:]$/.test(t) ? ' ' : ': ') + sub;
    return { from: 'Crossref', type: ty, title: t, year: year(m['published-print']) || year(m.published) || year(m.issued) || year(m.posted), authors: who.map(person).map(plain).filter(Boolean), edited: who === m.editor,
      journal: plain(box[box.length - 1] || (pr ? m['group-title'] || (m.institution || [{}])[0].name : '')), publisher: plain(/Thesis$/.test(ty) && (m.institution || [{}])[0].name || m.publisher), volume: plain(m.volume), issue: plain(m.issue), pages: plain(m.page || m['article-number']), isbn: ty === 'Book' || ty === 'Book Chapter' ? (m.ISBN || [])[0] || '' : '',
      doi: m.DOI || doi, published: (rel.filter(function (r) { return r['id-type'] === 'doi'; })[0] || {}).id || '' };
  }
  function datacite(a, doi) {
    var k = a.types || {}, g = String(k.resourceTypeGeneral || ''), c = a.container || {}, ty = g === 'Dissertation' || /thesis|dissertation/i.test(k.resourceType || '') ? thesis(k.resourceType || '') : TYPES[g.toLowerCase()] || (/^(Book|Report)$/.test(g) ? g : 'Other');
    var pub = a.publisher && a.publisher.name || a.publisher || '';
    return { from: 'DataCite', type: ty, title: plain(((a.titles || [])[0] || {}).title), year: a.publicationYear ? String(a.publicationYear) : '', authors: (a.creators || []).map(function (x) { return plain(x.familyName ? person({ family: x.familyName, given: x.givenName }) : x.name); }).filter(Boolean),
      journal: plain(c.title), publisher: plain(pub), volume: plain(c.volume), issue: plain(c.issue), pages: plain([c.firstPage, c.lastPage].filter(Boolean).join('-')), isbn: '', doi: a.doi || doi, published: '' };
  }
  async function read(url) {
    var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 20000);
    try { var r = await fetch(url, { signal: stop.signal }); if (r.status === 404) return null; if (!r.ok) throw new Error('The DOI register is not answering right now.'); return await r.json(); }
    catch (e) { throw /register/.test(e.message) ? e : new Error(e.name === 'AbortError' ? 'The DOI register took too long to answer.' : 'There is no connection to the DOI register.'); }
    finally { clearTimeout(t); }
  }
  async function lookup(doi) {
    var id = encodeURIComponent(doi), r = await read('https://api.crossref.org/works/' + id); if (r && r.message) return crossref(r.message, doi);
    r = await read('https://api.datacite.org/dois/' + id); if (r && r.data) return datacite(r.data.attributes, doi);
    throw new Error('This DOI was not found. Check it for a typing slip.');
  }
  // One scholar whose first and family names are both written out the same way. Anything less certain is left for the check.
  function match(name, roster) {
    var p = name.split(','), fam = fold(p[0]), g = fold(p.slice(1).join(' ')).split(' ').filter(Boolean); if (!fam || !g.length || g[0].length < 3) return null;
    var hit = roster.filter(function (s) { return [s.name, s.full].concat(String(s.alt || '').split(';')).filter(Boolean).some(function (x) {
      var q = x.split(','), n = fold(q.length > 1 ? q.slice(1).join(' ') + ' ' + q[0] : x); if (n.indexOf(g[0] + ' ') || n.slice(-fam.length - 1) !== ' ' + fam) return false;
      var mid = n.slice(g[0].length, n.length - fam.length).trim().split(' ').filter(Boolean), mine = g.slice(1);
      return !mid.length || !mine.length || mid.some(function (a) { return mine.some(function (b) { return a[0] === b[0]; }); });
    }); });
    return hit.length === 1 ? hit[0] : null;
  }
  // o: fields {type,title,...: field name}, get(field) -> input, roster(), authors(), setAuthors(list), lock(on), after()
  function section(o) {
    var sec = el('section', 'pf2-sec is-who'), box = el('div', 'pf2-find'), l = el('label', '', 'DOI or DOI link'), row = el('div', 'pf2-row'), q = el('input'), b = el('button', 'pf2-main', 'Fill details from the DOI'), msg = el('p', 'ar-note'), last = {}, lastA = '';
    sec.id = 'ar-doi'; q.id = 'ar-doi-q'; q.autocomplete = 'off'; q.placeholder = '10.1234/abcd or https://doi.org/10.1234/abcd'; q.style.cssText = 'flex:1 1 320px;min-width:0'; l.htmlFor = q.id; b.type = 'button'; box.style.maxWidth = 'none'; row.style.marginTop = '0'; msg.setAttribute('role', 'status');
    var HELP = 'Fills the title, year, authors, journal and other details it can find. No DOI? Fill in the form below by hand.'; msg.textContent = HELP; msg.style.marginTop = '10px';
    row.append(q, b); box.append(l, row); sec.append(el('h3', '', 'Start with the DOI'), box, msg);
    function put(k, v) { var n = o.get(o.fields[k]); if (!v || !n) return true; if (n.value.trim() && n.value !== last[k]) return n.value.trim() === v; n.value = v; last[k] = n.value; return true; }
    async function go(d) {
      if (b.disabled) return; var doi = doiOf(d || q.value); if (!doi) { msg.textContent = 'That does not look like a DOI. A DOI starts with 10. and has a slash, like 10.1016/j.gloenvcha.2026.103259.'; q.focus(); return; }
      b.disabled = true; o.lock(true); msg.textContent = 'Reading the DOI…';
      try {
        var r = await lookup(doi), kept = []; q.value = r.doi;
        // Clear what an earlier DOI filled, unless it was edited since.
        Object.keys(last).forEach(function (k) { var n = o.get(o.fields[k]); if (n && n.value === last[k]) n.value = ''; }); last = {};
        [['type', r.type], ['title', r.title], ['year', r.year], ['journal', r.journal], ['publisher', r.publisher], ['volume', r.volume], ['issue', r.issue], ['pages', r.pages], ['isbn', r.isbn], ['doi', r.doi], ['url', 'https://doi.org/' + r.doi], ['source', 'DOI record (' + r.from + ')']].forEach(function (x) { if (!put(x[0], x[1])) kept.push(x[0]); });
        var ros = o.roster(), list = r.authors.map(function (n) { var s = match(n, ros); return s ? { name: n, scholarId: s.id, who: s.name } : { name: n, scholarId: '' }; });
        list.forEach(function (a, i) { if (a.scholarId && list.some(function (z, j) { return j !== i && z.scholarId === a.scholarId; })) a.twin = 1; }); list.forEach(function (a) { if (a.twin) { a.scholarId = ''; delete a.who; delete a.twin; } });
        var had = o.authors(), same = JSON.stringify(had.map(function (a) { return [a.name, a.scholarId]; })) === lastA;
        // A scholar chosen before the DOI was read stays linked when their family name is on the paper once.
        if (!same) had.forEach(function (h) { if (!h.scholarId || list.some(function (a) { return a.scholarId === h.scholarId; })) return; var w = ' ' + fold(h.name) + ' ', f = list.filter(function (a) { return !a.scholarId && w.indexOf(' ' + fold(a.name.split(',')[0]) + ' ') >= 0; }); if (f.length === 1) { f[0].scholarId = h.scholarId; f[0].who = h.who; } });
        var safe = !had.length || same || had.every(function (h) { return h.scholarId && list.some(function (a) { return a.scholarId === h.scholarId; }); });
        if (list.length && safe) { o.setAuthors(list); lastA = JSON.stringify(list.map(function (a) { return [a.name, a.scholarId]; })); }
        var on = o.authors().filter(function (a) { return a.scholarId; }).length, text = 'Filled from the DOI. Check every field. ';
        text += !list.length ? 'No authors are listed in the DOI record, so add them by hand. ' : !safe ? 'The authors you had already added were kept. ' : list.length + (list.length === 1 ? ' author' : ' authors') + (r.edited ? ' (the editors)' : '') + ', ' + on + ' linked to scholars. Any other possible matches are suggested when you press Check before saving. ';
        if (kept.length) text += 'Fields you had already typed in were kept. ';
        msg.textContent = text.trim();
        if (r.type === 'Preprint') { var w = el('strong', '', ' This is a preprint, so it will not show on the dashboard or count as a publication. '); msg.appendChild(w); if (r.published) { var u = el('button', '', 'Use the published version'); u.type = 'button'; u.onclick = function () { q.value = r.published; go(r.published); }; msg.appendChild(u); } else msg.append('Use the DOI of the published version if there is one.'); }
        o.after();
      } catch (e) { msg.textContent = 'Could not fill the details. ' + e.message + ' Nothing in the form below was changed. You can enter the details by hand.'; }
      finally { b.disabled = false; o.lock(false); }
    }
    b.onclick = function () { go(); }; q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    ['input', 'change'].forEach(function (t) { q.addEventListener(t, function (e) { e.stopPropagation(); }); });
    sec.clear = function () { q.value = ''; msg.textContent = HELP; last = {}; lastA = ''; };
    return sec;
  }
  window.DoiFill = { section: section, lookup: lookup, doiOf: doiOf, match: match };
})();
