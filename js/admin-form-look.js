/* Edit-scholar form look: colours each section, adds the icons and tidies label capitals.
   Display only. It never touches a field's value, name or what is saved. Styles: css/admin-form-look.css */
(function (d) {
  'use strict';
  var modal = d.getElementById('edit-modal'); if (!modal) return;
  var P = {
    person: "<circle cx='12' cy='7.5' r='4'/><path d='M4 21v-1.500a5.500 5.500 0 0 1 5.500-5.500h5a5.500 5.500 0 0 1 5.500 5.500V21z'/>",
    family: "<circle cx='9.500' cy='7.500' r='3.700' fill='#000'/><path d='M2.500 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1z' fill='#000'/><circle cx='18.500' cy='9.500' r='1.900' fill='#000'/>",
    cap: "<path d='m12 4.500 10 4.700-10 4.700L2 9.200z'/><path d='M6 11.500v5c1.600 1.700 3.700 2.500 6 2.500s4.400-.8 6-2.500v-5M21.500 9.500v5.500'/>",
    gender: "<circle cx='10' cy='11.500' r='4.700'/><path d='M13.500 8 20 1.800M15.500 1.800H20v4.500M10 16.200V22.500M7 19.500h6'/>",
    cal: "<path d='M3.500 5h17v15.500h-17zM3.500 9.500h17M8 2.500V6M16 2.500V6'/><path d='M8 13h.01M12 13h.01M16 13h.01M8 16.700h.01M12 16.700h.01' stroke-width='2.600'/>",
    calx: "<path d='M20.500 10V5h-17v15.500H13M3.500 9.500h17M8 2.500V6M16 2.500V6M18 13v9M15 16h6'/>",
    heart: "<path d='M12 20.500C5 15.500 2.500 12 2.500 8.500A4.900 4.900 0 0 1 12 6.700a4.900 4.900 0 0 1 9.500 1.800c0 3.500-2.500 7-9.500 12z'/><path d='M3.500 12H8l1.700-3 2.600 6 1.700-3h6'/>",
    stack: "<path d='m12 3 9.500 4.500L12 12 2.500 7.500zM2.500 12 12 16.500 21.500 12M2.500 16.500 12 21l9.500-4.500'/>",
    desk: "<circle cx='12' cy='5.500' r='2.700'/><path d='M7 14v-1.500a3.500 3.500 0 0 1 3.500-3.500h3a3.500 3.500 0 0 1 3.500 3.500V14M2 14.500h20M5 14.500V21M19 14.500V21M10 12h4'/>",
    kit: "<rect x='2.500' y='7' width='19' height='13.500' rx='2.200'/><path d='M8.500 7V4.200h7V7M12 10.500v6.500M8.700 13.700h6.600'/>",
    pin: "<path fill='#000' fill-rule='evenodd' d='M12 1.800A7.200 7.200 0 0 0 4.800 9c0 5.200 7.200 13.200 7.200 13.200S19.200 14.200 19.200 9A7.200 7.200 0 0 0 12 1.800zm0 4.500a2.800 2.800 0 1 1 0 5.600 2.800 2.800 0 0 1 0-5.600z' stroke='none'/>",
    house: "<path fill='#000' fill-rule='evenodd' stroke='none' d='M12 3 1.500 12h3v9h15v-9h3zM9.700 21v-6.500h4.600V21z'/>",
    houses: "<path d='M2 20.500v-7l5.500-5 5.500 5v7zM11 10l5-5.500 6 6v10h-9M6 20.500v-4h3v4M16 20.500v-5h3v5'/>",
    people: "<g fill='#000' stroke='none'><circle cx='12' cy='7.700' r='3.200'/><path d='M6.200 19v-2a4.500 4.500 0 0 1 4.500-4.500h2.600a4.500 4.500 0 0 1 4.500 4.500v2z'/><circle cx='4.700' cy='9.500' r='2.200'/><path d='M.5 17.500V16a3.300 3.300 0 0 1 3.300-3.200h1.700C4.700 14 4.500 15.500 4.500 17.500z'/><circle cx='19.300' cy='9.500' r='2.200'/><path d='M23.500 17.500V16a3.300 3.300 0 0 0-3.300-3.200h-1.700c.8 1.200 1 2.700 1 4.700z'/></g>",
    hall: "<path d='M1.500 11c3-.5 5.500-2.500 6.500-5h8c1 2.500 3.500 4.500 6.500 5zM5 11v7M19 11v7M9.500 18v-3.500h5V18M1.500 21h21M3 18h18M9 3.500h6'/>",
    sprig: "<path d='M3 21.500C8 17 13 11 17 4M8 16.500c-3 .3-4.700-1-5-3.800 2.900-.2 4.600 1 5 3.800zM11.500 12.500c-2.800 0-4.300-1.500-4.300-4.300 2.800.1 4.300 1.600 4.300 4.300zM14.500 8.500c-2.200-.8-3.200-2.500-2.500-5 2.400.9 3.200 2.600 2.500 5zM9.500 15.500c.8 2.500 2.500 3.500 5.200 2.900-.6-2.600-2.400-3.600-5.200-2.900zM13 11.200c1.200 2.200 3 2.800 5.400 1.700-1-2.400-2.900-3-5.400-1.700zM16 7c1.500 1.500 3.300 1.600 5 0-1.400-1.800-3.300-1.800-5 0z'/>",
    weave: "<path d='M12 2.500 21.500 12 12 21.500 2.500 12zM12 7.200 16.800 12 12 16.800 7.200 12zM7.200 7.200 16.800 16.800M16.800 7.200 7.200 16.800M2.500 7 7 2.500M17 2.500 21.500 7M2.500 17 7 21.500M17 21.500l4.500-4.500'/>",
    home: "<path d='M1.800 12 12 3l10.200 9M4.800 10v10.800h14.400V10M9.700 20.800V14h4.600v6.800'/>",
    palm: "<path d='M12.500 9.500c-1.300 3.300-2 6.500-2 10M12.500 9.500C10.500 6.300 7 5.700 3.800 8c2.700-.4 5.700.2 8.700 1.500zM12.500 9.500C8.700 9 6 10.700 5.200 14c2-2 4.300-3.500 7.300-4.500zM12.500 9.500c0-3.800-2-6-5.700-6.300 2.500 1.500 4.500 3.300 5.700 6.300zM12.500 9.500c.7-3.700 3.300-5.500 7-4.700-2.800.8-5 2.200-7 4.700zM12.500 9.500c3.300-1.300 6.300-.2 8 3-2.500-1.500-5-2.500-8-3z' fill='#000' stroke-width='1.100'/><path d='M2 21.500c3-3 16-3 20 0z' fill='#000'/>",
    leaf: "<path d='M2.500 21c3-5.500 8-9.500 14-12.500M5.500 17c-1.500-7 4.500-13 16-13.500C21 14.500 14.500 20 7 17.500'/><path d='M10 13V8.500M13.500 10.500V6.500M9 14.200l5.500.8M12.700 11.200l5 .3'/>",
    paddles: "<path d='m2.500 5.500 3-3 5 5.500L8 10.500zM8.800 9.200 20 20.500M21.500 5.500l-3-3-5 5.500 2.500 2.500zM15.200 9.200 4 20.500M2.500 19l3 3M18.500 22l3-3M5 5l3 3M19 5l-3 3'/>",
    brief: "<rect x='2.500' y='7' width='19' height='13' rx='2'/><path d='M8.500 7V4h7v3M2.500 12.500h19M12 11.300v2.700'/>",
    building: "<path d='M3 21.500h18M5 21.500V3h14v18.500M10 21.500v-4h4v4M9 7h.01M12 7h.01M15 7h.01M9 10.500h.01M12 10.500h.01M15 10.500h.01M9 14h.01M12 14h.01M15 14h.01'/>",
    globe: "<circle cx='12' cy='12' r='9.500'/><path d='M2.500 12h19M12 2.500c3.300 3 4.500 6 4.500 9.500s-1.200 6.500-4.500 9.500c-3.300-3-4.500-6-4.500-9.500s1.200-6.500 4.500-9.500z'/>",
    link: "<path d='M10 14a4.300 4.300 0 0 0 6.100 0l4-4a4.300 4.300 0 0 0-6.100-6.100L12 5.900M14 10a4.300 4.300 0 0 0-6.100 0l-4 4A4.300 4.300 0 0 0 10 20.100l2-2'/>",
    note: "<path d='M5 2.500h10l4.500 4.500v14.500H5zM14.500 2.500V7.500h5M8.500 11.500h7.500M8.500 15h7.500M8.500 18.300h4.500'/>",
    id: "<rect x='2' y='4.500' width='20' height='15' rx='2'/><circle cx='8' cy='10.500' r='2.300'/><path d='M4.500 16.500a3.500 3.500 0 0 1 7 0M14.500 9.500h4.500M14.500 13h4.500'/>",
    star: "<path d='m12 2.500 2.900 6.200 6.800.8-5 4.600 1.300 6.700L12 17.500l-6 3.300 1.300-6.700-5-4.600 6.800-.8z'/>",
    check: "<circle cx='12' cy='12' r='9.500'/><path d='m7.500 12.300 3.200 3.200 6-6.500'/>",
    clock: "<circle cx='12' cy='12' r='9.500'/><path d='M12 6.500V12l4 2.500'/>",
    camera: "<path d='M2.500 8.500a2 2 0 0 1 2-2h3L9 4h6l1.500 2.500h3a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2z'/><circle cx='12' cy='13' r='4'/>",
    sliders: "<path d='M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3'/><circle cx='15' cy='6' r='2'/><circle cx='9' cy='12' r='2'/><circle cx='15' cy='18' r='2'/>",
    chart: "<path d='M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z'/>"
  };
  function icon(k) {
    var s = d.createElement('span'); s.className = 'fl-ic'; s.setAttribute('aria-hidden', 'true');
    s.style.setProperty('--i', 'url("data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>" + P[k] + '</svg>').replace(/'/g, '%27') + '")');
    return s;
  }
  // first match wins; colours go purple, teal, blue, green down the form
  var COLOUR = ['purple', 'teal', 'blue', 'green'];
  var SECTION = [[/connections/, 'link'], [/photo/, 'camera'], [/identity ver/, 'check'], [/identity/, 'person'], [/paternal geo|affiliation 1/, 'palm'], [/maternal geo|affiliation 2/, 'leaf'],
    [/cultural/, 'paddles'], [/current position/, 'brief'], [/profile url/, 'globe'], [/provenance|notes/, 'note'], [/^positions/, 'clock'], [/degree/, 'cap'], [/admin-owned/, 'sliders'], [/insight/, 'chart']];
  var FIELD = [[/retired/, 'desk'], [/medical doctor/, 'kit'], [/salutation|^degree|^stage|completion status|study mode/, 'cap'], [/family name/, 'family'], [/given|variant/, 'person'], [/gender/, 'gender'], [/year of death/, 'calx'],
    [/year|duration|last (ver|check)/, 'cal'], [/alive|living/, 'heart'], [/disciplin/, 'stack'], [/url|doi|orcid|repository|link/, 'link'], [/estate/, 'hall'], [/haʻa|ha'a/, 'sprig'], [/kāinga/, 'weave'], [/self-ident|marae/, 'home'], [/cultural aff|iwi|hapū|āiga|mataqali|constit/, 'people'], [/lineage \/ prov|vanua|notes|evidence|thesis/, 'note'],
    [/lineage|clan/, 'people'], [/village/, 'houses'], [/hamlet|district|county|municip|council|moku/, 'house'], [/atoll|puna|(paternal|maternal|^) ?island$/, 'palm'], [/countr|international/, 'globe'], [/state$|division|province|confed|region|island|city/, 'pin'], [/leadership|rank/, 'star'], [/status|verif|approved|flag/, 'check'], [/title|role/, 'brief'], [/institution|universit|department|sector|unit/, 'building']];
  function find(list, text) { for (var i = 0; i < list.length; i++) if (list[i][0].test(text)) return list[i]; return null; }
  function ownText(el) { return Array.prototype.filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); })[0]; }
  // "Family name" to "Family Name"; short joining words and anything in brackets stay as they are
  function capitals(s) { return s.replace(/(^|[\s\/-])([a-zāēīōū])(?=[^\s\/-]*)/g, function (m, a, b, at) { return /^(of|if|and|or|the|from|in|by|to)\b/.test(s.slice(at + a.length)) || s.lastIndexOf('(', at) > s.lastIndexOf(')', at) ? m : a + b.toUpperCase(); }); }

  function group(g) {
    if (g.dataset.fl) return; g.dataset.fl = '1';
    var label = g.querySelector('label'), t = label && ownText(label); if (!t) return;
    var hit = find(FIELD, t.nodeValue.trim().toLowerCase());
    t.nodeValue = capitals(t.nodeValue);
    g.insertBefore(icon(hit ? hit[1] : 'id'), g.firstChild);
  }
  // Column dividers and the last row are worked out from the page, because some rows are full width.
  function grid(gr) {
    var col = 0, items = Array.prototype.filter.call(gr.children, function (x) { return x.classList.contains('form-group') && !x.hidden; }), rows = [];
    items.forEach(function (x) {
      var wide = /span 2|1 \/ -1/.test(x.style.gridColumn);
      x.classList.remove('fl-left', 'fl-last');
      if (wide || col === 0) rows.push([]);
      rows[rows.length - 1].push(x);
      if (!wide && col === 0) x.classList.add('fl-left');
      col = wide ? 0 : 1 - col;
    });
    (rows[rows.length - 1] || []).forEach(function (x) { x.classList.add('fl-last'); });
  }
  function fields(root) { root.querySelectorAll('.form-grid > .form-group').forEach(group); root.querySelectorAll('.form-grid').forEach(grid); }

  var n = 0;
  modal.querySelectorAll('.modal-body > fieldset.fieldset').forEach(function (fs) {
    var lg = fs.querySelector('legend'), t = lg && ownText(lg); if (!t) return;
    var hit = find(SECTION, t.nodeValue.trim().toLowerCase().replace(/^master fields\s*—\s*/, '')) || [0, 'note'];
    fs.classList.remove('section-border-black', 'section-border-blue'); fs.classList.add('fl-sec', 'fl-' + (fs.id === 'sl-box' ? 'green' : COLOUR[n++ % 4]));
    var name = d.createElement('span'); name.textContent = t.nodeValue.trim(); lg.replaceChild(name, t);
    var note = lg.querySelector('.hint');
    if (note) { note.removeAttribute('style'); note.className = 'fl-note'; var p = d.createElement('p'); p.className = 'fl-note'; p.textContent = note.textContent; note.remove(); lg.after(p); }
    lg.insertBefore(icon(hit[1]), lg.firstChild);
  });
  modal.classList.add('fl'); fields(modal);
  // Positions, degrees and new-role cards are drawn after the scholar loads.
  new MutationObserver(function (list) {
    if (list.some(function (m) { return Array.prototype.some.call(m.addedNodes, function (n) { return n.nodeType === 1 && !n.classList.contains('fl-ic'); }); })) fields(modal);
  }).observe(modal.querySelector('.modal-body'), { childList: true, subtree: true });
})(document);
