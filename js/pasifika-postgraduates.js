/* Help us find Our Postgraduates, one page for each country (the page's
   <body data-country> says which): name check and submissions through the Supabase
   function `pasifika-postgrads`. This file and the page hold no scholar data. When both
   names match one scholar, the function returns that scholar's card (made by scripts/pasifika_cards.py)
   and which fields are still missing; every other reply is only possible / no / a count. */
(function () {
  'use strict';
  var API = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/pasifika-postgrads';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  // Wording for each country. Origin fields are as its records hold them, in the order of scripts/pasifika_postgrads_index.py.
  var SITES = {
    FJI: { name: 'Fiji', origins: ['Province', 'District (tikina)', 'Village (koro)'], area: 'province', topic: 'Province, district and village', near: 'From the same village, district or province',
      areas: ['Ba', 'Bua', 'Cakaudrove', 'Kadavu', 'Lau', 'Lomaiviti', 'Macuata', 'Nadroga/Navosa', 'Naitasiri', 'Namosi', 'Ra', 'Rewa', 'Serua', 'Tailevu'] },
    TON: { name: 'Tongan', origins: ['Island Division', 'District', 'Village or town (kolo)'], area: 'island division', topic: 'Island, district and village', near: 'From the same village, district or island',
      areas: ['Tongatapu', 'Haʻapai', 'Vavaʻu', 'ʻEua', 'Niuas'] },
    SLB: { name: 'Solomon Islands', origins: ['Province', 'Specific island', 'Village or community'], area: 'province', topic: 'Province, island and village', near: 'From the same village, island or province',
      areas: ['Central', 'Choiseul', 'Guadalcanal', 'Honiara City', 'Isabel', 'Makira-Ulawa', 'Malaita', 'Rennell-Bellona', 'Temotu', 'Western'] },
    WSM: { name: 'Samoan', origins: ['Island', 'Traditional district (itūmālō)', 'Village (nuʻu)'], area: 'island', topic: 'Island, district and village', near: 'From the same village, district or island',
      areas: ['Upolu', 'Savaiʻi', 'Manono', 'Apolima'] },
    VUT: { name: 'Vanuatu', origins: ['Province', 'Island', 'Village or community'], area: 'province', topic: 'Province, island and village', near: 'From the same village, island or province',
      areas: ['Malampa', 'Penama', 'Sanma', 'Shefa', 'Tafea', 'Torba'] },
    COK: { name: 'Cook Islands', origins: ['Island', 'Village or tapere'], area: 'island', topic: 'Island and village or tapere', near: 'From the same village, tapere or island',
      areas: ['Aitutaki', 'Atiu', 'Mangaia', 'Manihiki', 'Maʻuke', 'Mitiʻaro', 'Nassau', 'Palmerston', 'Penrhyn (Tongareva)', 'Pukapuka', 'Rakahanga', 'Rarotonga'] },
    FSM: { name: 'FSM', origins: ['State', 'Island or island group', 'Village', 'Ethnicity'], area: 'state', topic: 'Community affiliations', near: 'From the same village, island or state',
      sides: ['Community affiliation 1', 'Community affiliation 2'],
      areas: ['Chuuk', 'Kosrae', 'Pohnpei', 'Yap'] },
    ASM: { name: 'American Samoa', origins: ['District', 'County', 'Village'], area: 'district', topic: 'District, county and village', near: 'From the same village, county or district',
      areas: ['Eastern', 'Western', 'Manuʻa', 'Swains Island'] },
    PNG: { name: 'Papua New Guinea', origins: ['Province', 'District', 'Village'], area: 'province', topic: 'Province, district and village', near: 'From the same village, district or province',
      areas: ['Bougainville', 'Central', 'Chimbu (Simbu)', 'East New Britain', 'East Sepik', 'Eastern Highlands', 'Enga', 'Gulf', 'Hela', 'Jiwaka', 'Madang', 'Manus', 'Milne Bay', 'Morobe', 'National Capital District', 'New Ireland', 'Northern (Oro)', 'Southern Highlands', 'West New Britain', 'West Sepik (Sandaun)', 'Western', 'Western Highlands'] },
    NZL: { name: 'Māori', origins: ['Iwi', 'Rohe', 'Marae'], area: 'iwi', topic: 'Iwi, rohe and marae', near: 'From the same iwi, rohe or marae',
      areas: null },
    HAW: { name: 'Native Hawaiian', origins: ['Island (mokupuni)', 'Moku', 'Ahupuaʻa'], area: 'island', topic: 'Island, moku and ahupuaʻa', near: 'From the same ahupuaʻa, moku or island',
      areas: ['Hawaiʻi', 'Maui', 'Molokaʻi', 'Lānaʻi', 'Kahoʻolawe', 'Oʻahu', 'Kauaʻi', 'Niʻihau'] },
    TUV: { name: 'Tuvaluan', origins: ['Island', 'Village or community'], area: 'island', topic: 'Island and village', near: 'From the same village or island',
      areas: ['Nanumea', 'Nanumaga', 'Niutao', 'Nui', 'Vaitupu', 'Nukufetau', 'Funafuti', 'Nukulaelae', 'Niulakita'] },
    KIR: { name: 'I-Kiribati', origins: ['Island', 'Village or community'], area: 'island', topic: 'Island and village', near: 'From the same village or island',
      areas: ['Abaiang', 'Abemama', 'Aranuka', 'Arorae', 'Banaba', 'Beru', 'Betio', 'Butaritari', 'Kanton', 'Kiritimati', 'Kuria', 'Maiana', 'Makin', 'Marakei', 'Nikunau', 'Nonouti', 'North Tarawa', 'Onotoa', 'South Tarawa', 'Tabiteuea North', 'Tabiteuea South', 'Tabuaeran', 'Tamana', 'Teraina'] },
    PLW: { name: 'Palauan', origins: ['State', 'Hamlet', 'Village or community'], area: 'state', topic: 'State, hamlet and village', near: 'From the same village, hamlet or state',
      areas: ['Aimeliik', 'Airai', 'Angaur', 'Hatohobei', 'Kayangel', 'Koror', 'Melekeok', 'Ngaraard', 'Ngarchelong', 'Ngardmau', 'Ngatpang', 'Ngchesar', 'Ngeremlengui', 'Ngiwal', 'Peleliu', 'Sonsorol'] },
    MHL: { name: 'Marshallese', origins: ['Atoll or island', 'Village or community'], area: 'atoll or island', topic: 'Atoll or island and village', near: 'From the same village or atoll',
      areas: ['Ailinglaplap', 'Ailuk', 'Arno', 'Aur', 'Ebon', 'Enewetak', 'Jabat', 'Jaluit', 'Kili', 'Kwajalein', 'Lae', 'Lib', 'Likiep', 'Majuro', 'Maloelap', 'Mejit', 'Mili', 'Namdrik', 'Namu', 'Rongelap', 'Ujae', 'Utirik', 'Wotho', 'Wotje'] },
    NRO: { name: 'dei-Naoero', origins: ['District', 'Village'], area: 'district', topic: 'District and village', near: 'From the same village or district',
      areas: ['Aiwo', 'Anabar', 'Anetan', 'Anibare', 'Baitsi', 'Boe', 'Buada', 'Denigomodu', 'Ewa', 'Ijuw', 'Meneng', 'Nibok', 'Uaboe', 'Yaren'] }
  };
  var COUNTRY = document.body.dataset.country || 'FJI', SITE = SITES[COUNTRY], last = null;
  var ORIGINS = SITE.origins;
  var side = function (s) { return SITE.sides ? SITE.sides[s === 'p' ? 0 : 1] : s === 'p' ? 'Paternal origins (father’s side)' : 'Maternal origins (mother’s side)'; };
  var GAP = { m_mode: 'Master’s: by coursework or by thesis', m_uni: 'Master’s university', m_year: 'Master’s year', m_title: 'Master’s thesis title', m_link: 'Master’s thesis link or official evidence', m_proof: 'Official evidence that the Master’s was completed', d_uni: 'PhD university', d_year: 'PhD year', d_title: 'PhD thesis title', d_link: 'PhD thesis link or official evidence', degree: 'Master’s or PhD details', work: 'Current workplace', profile: 'Research profile links' };
  var PROVINCES = SITE.areas, FIRST = (SITE.sides ? 'State of community affiliation 1' : 'Paternal ' + SITE.area) + ', if known';
  var RELATION = ['I am the scholar', 'Family member or relative', SITE.near, 'Academic colleague', 'Former or current student', 'Friend or acquaintance', 'University or institutional representative', 'Other'];

  /* Test mode, for Ron's own browsers: searches work as usual but are not recorded. A page address ending in ?test=on or ?test=off sets it
     for this browser on every country page; js/admin-scholar-links.js also turns it on when the Owner signs in to an Admin. */
  var QUIET = 'vavelab_test_mode';
  function quiet(v) { try { if (v) localStorage.setItem(QUIET, v); return localStorage.getItem(QUIET) === 'on'; } catch (_) { return v === 'on'; } }
  var testing = quiet((/[?&]test=(on|off)\b/.exec(location.search) || [])[1]);
  if (testing) {
    var bar = document.createElement('div'); bar.className = 'pp-test'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>Test mode: your searches are not recorded</span><button type="button">Turn off</button>';
    $('button', bar).onclick = function () { testing = quiet('off'); bar.remove(); }; document.body.appendChild(bar);
  }

  async function call(body) {
    var res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return res.json();
  }
  var trouble = 'We could not reach the database just now. Please try again in a minute.';
  function fail(el, msg) { el.textContent = msg; el.hidden = !msg; }

  /* ---- progress figures ---- */
  function showStats(rows) {
    var r = rows.find(function (x) { return x[0] === COUNTRY; });
    ['scholars', 'masters', 'phd', 'works', 'led'].forEach(function (k, i) { $('[data-k="' + k + '"]').textContent = r && r[i + 1] != null ? r[i + 1].toLocaleString() : '–'; });
    // Fiji: the same five figures for iTaukei, then for Rotumans
    var s = r && r[6], rows2 = document.querySelectorAll('[data-split]');
    if (!s || !s[0] || !rows2.length) return;
    ['i', 'r'].forEach(function (g, n) {
      s[0].slice(n * 3, n * 3 + 3).concat(s[1] ? s[1].slice(n * 2, n * 2 + 2) : [null, null]).forEach(function (v, i) {
        $('[data-k="' + g + '-' + ['scholars', 'masters', 'phd', 'works', 'led'][i] + '"]').textContent = v == null ? '–' : v.toLocaleString();
      });
    });
    rows2.forEach(function (x) { x.hidden = false; });
  }
  // Degrees in progress: Master's, PhDs; then the same two for iTaukei and for Rotumans on Fiji's page
  var GOING = ['masters', 'phd', 'i-masters', 'i-phd', 'r-masters', 'r-phd'];
  function showGoing(now) {
    GOING.forEach(function (k, i) { var el = $('[data-k="' + k + '-go"]'); if (el && now && now[i] != null) el.textContent = now[i].toLocaleString(); });
  }
  /* ---- change since the survey started, and what people have sent that was added ---- */
  function showSince(r, p, go) {
    if (!r) return;
    var KEYS = ['scholars', 'masters', 'phd', 'works', 'led'], day = +p.start.slice(8) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][p.start.slice(5, 7) - 1];
    function put(key, now, then, home) {
      var el = $('[data-k="' + key + '"]');
      if (!el || now == null || then == null) return;
      var x = document.createElement('span'), n = now - then;
      x.className = 'pp-since';
      x.innerHTML = (n ? '<i class="' + (n > 0 ? 'up' : 'down') + '"></i><strong>' + (n > 0 ? '+' : '−') + Math.abs(n).toLocaleString() + '</strong>' : 'No change') + ' since ' + day;
      (el.parentNode.querySelector('.pp-two-t') || el.closest(home)).appendChild(x);
    }
    KEYS.forEach(function (k, i) { put(k, r[i + 1], p.base[i], '.db-kpi'); });
    var a = r[6], b = p.base[5];
    if (a && b) ['i', 'r'].forEach(function (g, n) {
      KEYS.forEach(function (k, i) { var s = i < 3 ? 0 : 1, at = s ? n * 2 + i - 3 : n * 3 + i; put(g + '-' + k, a[s] && a[s][at], b[s] && b[s][at], '.pp-split-row > div'); });
    });
    if (go && go[0] && go[1]) GOING.forEach(function (k, i) { put(k + '-go', go[0][i], go[1][i], 'div'); });
    var box = $('#pp-sent'), s = p.sent || [0, 0, 0];
    function num(n, one, many) { return '<span><b>' + n.toLocaleString() + '</b> ' + (n === 1 ? one : many) + '</span>'; }
    box.innerHTML = '<strong>Sent in through this form<br>and added so far</strong>' + (s[0] ? num(s[0], 'submission', 'submissions') + num(s[1], 'new scholar', 'new scholars') + num(s[2], 'profile updated', 'profiles updated') : '<span>None yet. Yours could be the first.</span>');
    box.hidden = false;
  }
  // The visitor's own time zone, such as HST. Browsers show most Pacific zones only as GMT+12, so those are named here.
  var ZONES = { Fiji: 'FJT', Tongatapu: 'TOT', Apia: 'WST', Port_Moresby: 'PGT', Guadalcanal: 'SBT', Efate: 'VUT', Tarawa: 'GILT', Kiritimati: 'LINT', Funafuti: 'TVT', Nauru: 'NRT', Palau: 'PWT', Majuro: 'MHT', Kwajalein: 'MHT', Chuuk: 'CHUT', Truk: 'CHUT', Pohnpei: 'PONT', Ponape: 'PONT', Kosrae: 'KOST', Rarotonga: 'CKT', Tahiti: 'TAHT', Noumea: 'NCT', Pago_Pago: 'SST', Guam: 'ChST', Saipan: 'ChST' };
  function zone(d) {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '', own = tz.indexOf('Pacific/') === 0 && ZONES[tz.slice(8)];
      var name = function (style) { return new Intl.DateTimeFormat('en-US', { timeZoneName: style }).formatToParts(d).find(function (x) { return x.type === 'timeZoneName'; }).value; };
      return ' ' + (own || (/^(Australia\/|Pacific\/Auckland)/.test(tz) ? name('long').split(' ').map(function (w) { return w[0]; }).join('') : name('short').replace('GMT+0', 'GMT')));
    } catch (e) { return ''; }
  }
  function live(ok) { var p = $('#pp-live'); p.classList.toggle('is-stale', !ok); p.lastElementChild.textContent = ok ? 'Survey is open' : 'Survey is unavailable'; }
  call({ action: 'stats' }).then(function (r) {
    if (r.status !== 'ok' || !r.countries.length) return live(false);
    var go = r.going && r.going[COUNTRY];
    live(true); showStats(r.countries); showGoing(go && go[0]);
    if (r.progress && r.progress[COUNTRY]) showSince(r.countries.find(function (x) { return x[0] === COUNTRY; }), r.progress[COUNTRY], go);
    // The most recent update, in the visitor's own date and time
    var d = new Date(r.updated), n = d.getDate(), h = d.getHours(), u = $('#pp-updated');
    u.textContent = 'Last updated: ' + d.toLocaleDateString('en-US', { weekday: 'short' }) + ', ' + n + (n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th') + ' ' + d.toLocaleDateString('en-US', { month: 'short' }) + ' ' + d.getFullYear() + ', ' + (h % 12 || 12) + '.' + String(d.getMinutes()).padStart(2, '0') + (h < 12 ? 'am' : 'pm') + zone(d);
    u.hidden = false;
  }).catch(function () { live(false); });

  function clear() { $('#pp-result').innerHTML = ''; closeForm(); fail($('#pp-search-err'), ''); }
  function again() { // empty the boxes, the result and the form, ready for the next name
    clear(); $('#q-given').value = ''; $('#q-surname').value = '';
    if (location.search) history.replaceState(null, '', location.pathname);
    $('#t-a2').closest('section').scrollIntoView({ block: 'start', behavior: 'smooth' }); $('#q-given').focus({ preventScroll: true });
  }
  function closeForm() { var f = $('#pp-form'); f.hidden = true; f.innerHTML = ''; }

  /* ---- search ---- */
  $('#pp-search').addEventListener('submit', function (e) { e.preventDefault(); search({}, $('.pp-btn', this)); });
  async function search(extra, btn) {
    var given = $('#q-given').value.trim(), sur = $('#q-surname').value.trim(), err = $('#pp-search-err');
    clear();
    if (given && sur ? sur.length < 2 : (given || sur).length < 2) { fail(err, 'Enter a first name or a surname, with at least two letters.'); $(sur ? '#q-surname' : '#q-given').focus(); return; }
    var word = btn.textContent; btn.disabled = true; btn.textContent = 'Checking';
    try {
      var r = await call(Object.assign({ action: 'search', country: COUNTRY, given: given, surname: sur }, testing ? { quiet: true } : {}, extra));
      last = { given: given, surname: sur, extra: extra, ref: r.ref, gaps: r.gaps || [], people: r.people || [], at: 0 };
      if (!/^(found|partial|possible|none)$/.test(r.status)) { fail(err, r.reason || trouble); return; }
      result(r); addAgain();
      $('#pp-result').focus({ preventScroll: true });
      $('#pp-result').scrollIntoView({ block: 'nearest' });
    } catch (_) { fail(err, trouble); }
    finally { btn.disabled = false; btn.textContent = word; }
  }
  function addAgain() { $('#pp-result .pp-out h3').insertAdjacentHTML('afterend', '<button type="button" class="pp-again" data-again>Search for another scholar</button>'); }
  /* Several scholars with exactly the same name: move to the next or previous one, going round at the ends. */
  function step(by) {
    var n = last.people.length, p;
    last.at = (last.at + by + n) % n; p = last.people[last.at];
    last.ref = p.ref; last.gaps = p.gaps || [];
    closeForm(); result({ status: 'found', gaps: last.gaps, card: p.card }); addAgain();
    $('#pp-result [data-step="' + by + '"]').focus({ preventScroll: true });
  }
  function box(cls, title, html) { $('#pp-result').innerHTML = '<div class="pp-out ' + cls + '"><h3>' + title + '</h3><div>' + html + '</div></div>'; }
  function gapLabels(gaps) {
    var out = [];
    ['p', 'm'].forEach(function (s) {
      var miss = gaps.filter(function (g) { return g[0] === s && /^\d$/.test(g[1]) && g.length === 2; });
      if (!miss.length) return;
      var lead = SITE.sides ? side(s) : s === 'p' ? 'Paternal' : 'Maternal';
      out.push(lead + ': ' + miss.map(function (g) { return ORIGINS[+g[1]].replace(/ \(.*/, '').toLowerCase(); }).join(', '));
    });
    gaps.forEach(function (g) { if (GAP[g]) out.push(GAP[g]); });
    return out;
  }
  var CARD_NOTE = '<div class="pp-about"><p><strong>About this card.</strong> It is part of <strong class="pp-soon">the ' + SITE.name + ' Scholar Database and Dashboard, which is yet to be launched</strong>. After the launch, every tab on the card (Explain their research, In the news, Positions and Degrees) will open.</p>' +
    '<p><strong>Is this you?</strong> The easiest way to complete your profile is to send your CV. The ' + SITE.name + ' team takes the details for your profile from it, then deletes it. It is not shared with anyone. Sending a CV is optional, so please do so only if you are comfortable.</p>' +
    '<button type="button" class="pp-btn pp-btn--quiet" data-open="files">Send my CV or photo</button></div>';
  /* The scholar's own card, as on the country's dashboard: Degrees open, the other tabs shown but closed. */
  function profile(card, who, tags, near) {
    if (near) { var d = document.createElement('div'); d.innerHTML = card; var nm = $('.db-scholar-card__name', d); if (nm) who = '<strong>' + esc(nm.textContent.trim()) + '</strong>'; }
    var many = last.people.length;
    $('#pp-result').innerHTML = '<div class="pp-out is-yes"><h3>' + (many > 1 ? 'YES: ' + many + ' scholars have this name' : near ? 'LIKELY MATCH: is this the scholar?' : 'YES: this scholar is already included') + '</h3>' + (many > 1 ? '<div><p>They are recorded as different people. Use the buttons to see each one.</p></div>' : '') + '</div>' + (many > 1 ? '<div class="pp-cycle" role="group" aria-label="Scholars with this name"><button type="button" class="pp-btn" data-step="-1">Previous</button><strong aria-live="polite">Scholar ' + (last.at + 1) + ' of ' + many + '</strong><button type="button" class="pp-btn" data-step="1">Next scholar</button></div>' : '') + '<div class="pp-found"><div class="pp-card">' + card + '</div>' +
      '<aside class="pp-side">' + (near ? '<div class="pp-near"><p>You typed <strong>' + esc((last.given + ' ' + last.surname).trim()) + '</strong>. The closest name we have is ' + who + '.</p><button type="button" class="pp-btn pp-btn--quiet" data-open="possible">No, this is someone else</button></div>' : '') + CARD_NOTE + '<h3>Can you add to this profile?</h3>' + (tags.length ? '<p>We are still looking for this information about ' + who + ':</p><ul class="pp-tags"><li>' + tags.map(esc).join('</li><li>') + '</li></ul>' : '<p>The key details for ' + who + ' are recorded. You can still suggest a change.</p>') +
      '<button type="button" class="pp-btn" data-open="' + (tags.length ? 'missing' : 'correction') + '">' + (tags.length ? 'Add missing information' : 'Suggest a change') + '</button>' +
      '<button type="button" class="pp-btn pp-btn--quiet" data-open="progress">Add a Master’s or PhD in progress</button></aside></div>';
    var news = $('.pp-card .cnews-wrap'), first = $('.pp-card .cpos-wrap') || $('.pp-card .cdeg-wrap');
    if (news && first) first.parentNode.insertBefore(news, first); // Degrees last, so the open list closes the tabs
    $('#pp-result').querySelectorAll('.sct-btn:not(.cdeg-btn)').forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
    $('#pp-result').querySelectorAll('[data-card-share]').forEach(function (b) { b.disabled = true; b.title = 'Sharing is not available on this page'; });
  }
  function result(r) {
    // A close spelling with no card to compare is not a certain match: ask for another detail
    if (r.near && !r.card) { r = { status: 'possible' }; last.ref = undefined; last.gaps = []; }
    var who = '<strong>' + esc((last.given + ' ' + last.surname).trim()) + '</strong>';
    if (r.status === 'found') {
      var tags = gapLabels(r.gaps);
      if (r.card) return profile(r.card, who, tags, r.near);
      if (tags.length) {
        box('is-yes', 'YES: this scholar is already included', '<p>' + who + ' is in the database. We are still seeking the information below. Please contribute what you know.</p><ul class="pp-tags"><li>' + tags.map(esc).join('</li><li>') + '</li></ul>');
        form('missing');
      } else {
        box('is-yes', 'YES: this scholar is already included', '<p>' + who + ' is in the database. Thank you for checking. There are no obvious gaps in the key profile fields.</p><button type="button" class="pp-btn pp-btn--quiet" data-open="correction">Suggest additional information or a correction</button>');
      }
    } else if (r.status === 'partial') { // one name only: a count, then ask for the other name
      var isSur = r.part === 'surname', need = isSur ? 'First name' : 'Surname', one = r.count === 1;
      box('is-maybe', r.starts ? (one ? '1 SCHOLAR HAS A NAME' : r.count.toLocaleString() + ' SCHOLARS HAVE A NAME') + ' STARTING THIS WAY' : one ? '1 SCHOLAR HAS THIS NAME' : r.count.toLocaleString() + ' SCHOLARS HAVE THIS NAME', '<p>' + (one ? 'One scholar' : r.count.toLocaleString() + ' scholars') + ' with ' + (r.starts ? 'a ' : 'the ') + (isSur ? 'surname ' : 'first or middle name ') + (r.starts ? 'starting with ' : '') + who + (one ? ' is' : ' are') + ' in the ' + SITE.name + ' list. ' +
        'Add the ' + need.toLowerCase() + ' to check whether ' + (one ? 'this is' : 'one of them is') + ' the person you know.</p><div class="pp-row"><label>' + need + '<input id="r-need" data-side="' + (isSur ? 'given' : 'surname') + '" maxlength="120" autocomplete="off"></label><label>University attended (optional)<input id="r-uni" maxlength="160" autocomplete="off" value="' + esc(last.extra.university) + '"></label><label>Year completed (optional)<input id="r-year" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(last.extra.year) + '"></label></div>' +
        '<div class="pp-actions"><button type="button" class="pp-btn" id="r-go">Check again</button><button type="button" class="pp-btn pp-btn--quiet" data-open="possible">Send what I know</button></div>');
      if (r.swapped) { last.given = isSur ? '' : last.surname || last.given; last.surname = isSur ? last.surname || $('#q-given').value.trim() : ''; }
    } else if (r.status === 'possible') {
      var again = last.extra.other || last.extra.university || last.extra.year;
      box('is-maybe', 'POSSIBLE MATCH', '<p>' + (r.elsewhere ? 'This name is not in the ' + SITE.name + ' list, but a similar name is recorded under another Pacific country. Add another detail below, or send us what you know.' : r.count ? r.count + ' scholars have names that start with the letters in ' + who + '. Type more of the first name or surname above, or add another detail below.' : again ? 'We still cannot be certain. Try a different detail, or send us what you know and we will check it.' : 'We may have ' + who + ' recorded, perhaps under a different form of the name. Another detail will help us check.') +
        '</p><div class="pp-row"><label>Alternative, maiden or married name<input id="r-other" maxlength="160" autocomplete="off" value="' + esc(last.extra.other) + '"></label><label>University attended<input id="r-uni" maxlength="160" autocomplete="off" value="' + esc(last.extra.university) + '"></label><label>Year a degree was completed<input id="r-year" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(last.extra.year) + '"></label></div>' +
        '<div class="pp-actions"><button type="button" class="pp-btn" id="r-go">Check again</button><button type="button" class="pp-btn pp-btn--quiet" data-open="possible">Send what I know</button></div>');
    } else {
      box('is-no', 'NO MATCH FOUND', '<p>' + who + ' may not yet be included, or may be recorded under another name. You can add them now.</p><button type="button" class="pp-btn pp-add" data-open="new">Add this scholar</button>');
    }
  }
  $('#pp-result').addEventListener('click', function (e) {
    if (e.target.closest('[data-again]')) return again();
    var st = e.target.closest('[data-step]');
    if (st) return step(+st.dataset.step);
    var o = e.target.closest('[data-open]'), up = e.target.closest('[data-submit-info], [data-cdeg-flag]');
    if (up) o = $('.pp-side > [data-open]');
    if (o) {
      form(o.dataset.open); var to = $('#pp-form');
      if (up && up.matches('[data-cdeg-flag]')) { // the red thesis text opens the matching degree
        var it = up.closest('.cdeg-item'), t = up.dataset.cdegFlag === 'ip' ? 'ip' : it && it.classList.contains('is-phd') ? 'd' : 'm', c = $('[data-topic="' + t + '"]');
        if (c) { c.checked = true; topics(); to = $('[data-sect="' + t + '"]'); }
      }
      if (o.dataset.open === 'files') to = $('[data-sect="files"]');
      to.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    if (e.target.id === 'r-go') {
      var need = $('#r-need'), alt = $('#r-other');
      if (need && need.value.trim()) { $('#q-given').value = need.dataset.side === 'given' ? need.value.trim() : last.given; $('#q-surname').value = need.dataset.side === 'surname' ? need.value.trim() : last.surname; }
      var x = { other: alt ? alt.value.trim() : '', university: $('#r-uni').value.trim(), year: $('#r-year').value.trim() };
      if (x.other || x.university || x.year) search(x, e.target); else if (need && need.value.trim()) search({}, e.target); else (need || alt).focus();
    }
  });
  $('#pp-result').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('#r-go').click(); } });

  /* ---- contribution form ---- */
  function input(k, label, o) { o = o || {}; return '<label' + (o.wide ? ' class="pp-wide"' : '') + '>' + label + '<input data-f="' + k + '" maxlength="500" autocomplete="off"' + (o.ph ? ' placeholder="' + o.ph + '"' : '') + (o.num ? ' inputmode="numeric"' : '') + (o.val ? ' value="' + esc(o.val) + '"' : '') + '></label>'; }
  function select(k, label, list, first) { return '<label>' + label + '<select data-f="' + k + '"><option value="">' + (first || 'Choose') + '</option><option>' + list.join('</option><option>') + '</option></select></label>'; }
  /* Country of study: countries already in the degree records first, then every other country, then a box to type one. */
  var STUDIED = 'Australia|Barbados|Canada|China|Cook Islands|Cuba|Czech Republic|Federated States of Micronesia|Fiji|France|French Polynesia|Germany|Guam|India|Indonesia|Ireland|Israel|Italy|Japan|Kiribati|Malta|Marshall Islands|Naoero|Netherlands|New Caledonia|New Zealand|Norway|Palau|Papua New Guinea|Philippines|Portugal|Samoa|Singapore|Solomon Islands|South Africa|South Korea|Spain|Sweden|Switzerland|Taiwan|Thailand|Tonga|Trinidad and Tobago|Türkiye|Tuvalu|United Kingdom|United States|United States Virgin Islands|Vanuatu'.split('|');
  var ELSEWHERE = 'Afghanistan|Albania|Algeria|American Samoa|Andorra|Angola|Antigua and Barbuda|Argentina|Armenia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia and Herzegovina|Botswana|Brazil|Brunei|Bulgaria|Burkina Faso|Burundi|Cabo Verde|Cambodia|Cameroon|Central African Republic|Chad|Chile|Colombia|Comoros|Costa Rica|Côte d’Ivoire|Croatia|Cyprus|Democratic Republic of the Congo|Denmark|Djibouti|Dominica|Dominican Republic|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Finland|Gabon|Gambia|Georgia|Ghana|Greece|Grenada|Guatemala|Guinea|Guinea-Bissau|Guyana|Haiti|Honduras|Hong Kong|Hungary|Iceland|Iran|Iraq|Jamaica|Jordan|Kazakhstan|Kenya|Kosovo|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Macau|Madagascar|Malawi|Malaysia|Maldives|Mali|Mauritania|Mauritius|Mexico|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique|Myanmar|Namibia|Nepal|Nicaragua|Niger|Nigeria|Niue|North Korea|North Macedonia|Northern Mariana Islands|Oman|Pakistan|Palestine|Panama|Paraguay|Peru|Poland|Puerto Rico|Qatar|Republic of the Congo|Romania|Russia|Rwanda|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|San Marino|São Tomé and Príncipe|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Slovakia|Slovenia|Somalia|South Sudan|Sri Lanka|Sudan|Suriname|Syria|Tajikistan|Tanzania|Timor-Leste|Togo|Tokelau|Tunisia|Turkmenistan|Uganda|Ukraine|United Arab Emirates|Uruguay|Uzbekistan|Vatican City|Venezuela|Vietnam|Wallis and Futuna|Yemen|Zambia|Zimbabwe'.split('|');
  function land(k) {
    var set = function (name, list) { return '<optgroup label="' + name + '"><option>' + list.join('</option><option>') + '</option></optgroup>'; };
    return '<div class="pp-land"><label>Country of study<select data-land data-f="' + k + '"><option value="">Choose a country</option>' + set('Where our scholars have studied', STUDIED) + set('All other countries', ELSEWHERE) +
      '<optgroup label="Not in this list"><option value="+">Add another country</option></optgroup></select></label><label hidden>Name of the country<input data-f="' + k + '" maxlength="120" autocomplete="off"></label></div>';
  }
  // Coloured section header: icon, title, then the pattern and hibiscus from css (one colour per section).
  var ICONS = {
    m: '<path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5V16c0 1.4 2.7 2.7 6 2.7s6-1.3 6-2.7v-4.5M21 10v5.5"/>',
    work: '<rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M8.5 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v2M3 12.5h7.5m3 0H21M10.5 11.5h3v2.5h-3z"/>',
    scholar: '<circle cx="12" cy="8" r="4"/><path d="M4 20.5c.6-4 3.8-6 8-6s7.4 2 8 6"/>',
    ip: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.5 2"/>',
    p: '<path d="M12 21s7-6.3 7-11.5a7 7 0 0 0-14 0C5 14.7 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    pos: '<path d="M3 9.5 12 4l9 5.5zM5.5 10v8M10 10v8M14 10v8M18.5 10v8M3 20h18"/>',
    prof: '<path d="M10 14a4.2 4.2 0 0 0 6 0l3.3-3.3a4.2 4.2 0 0 0-6-6L12 6"/><path d="M14 10a4.2 4.2 0 0 0-6 0l-3.3 3.3a4.2 4.2 0 0 0 6 6L12 18"/>',
    other: '<path d="M4 5h16v11.5H11L6.5 20v-3.5H4z"/><path d="M8 9.3h8M8 12.3h5"/>',
    evidence: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5V8.5h5M9 12.5h7M9 16h7"/>',
    files: '<path d="M12 15.5V4.5M7.5 8.5 12 4l4.5 4.5M4 15v4.5h16V15"/>',
    you: '<rect x="3" y="5.5" width="18" height="13.5" rx="2"/><path d="m3.5 7 8.5 6.5L20.5 7"/>'
  };
  ICONS.d = ICONS.m; ICONS.ma = ICONS.p;
  function head(title, look) { return '<legend class="pp-head"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[look] + '</svg><span>' + title + '</span></legend>'; }
  function group(title, note, html, cls, sect, look) { look = look || sect; return '<fieldset class="pp-group ' + (cls || '') + '" data-look="' + look + '"' + (sect ? ' data-sect="' + sect + '"' : '') + '>' + head(title, look) + (note ? (note.indexOf('<div') ? '<p>' + note + '</p>' : note) : '') + '<div class="pp-row">' + html + '</div></fieldset>'; }
  // First question about the scholar, worded for each country. Shown in Admin as part of the submission.
  var IDENTITY = { FJI: 'Indigeneity?', TON: 'Indigenous Tongan?', SLB: 'Indigenous Solomon Islander?', WSM: 'Indigenous Samoan?', VUT: 'ni-Vanuatu?', COK: 'Indigenous Cook Islander?', FSM: 'Indigenous to FSM?', ASM: 'Indigenous American Samoan?', PNG: 'Indigenous Papua New Guinean?', NZL: 'Māori?', HAW: 'Native Hawaiian?', TUV: 'Indigenous Tuvaluan?', KIR: 'I-Kiribati?', PLW: 'Indigenous Palauan?', MHL: 'Indigenous Marshallese?', NRO: 'dei-Naoero?' };
  // Every country asks one question, father's side first: Indigenous (the father is), Part (only the mother is) or neither.
  // Fiji has two peoples, so five answers. The server keeps the same list of answers.
  var ANSWERS = COUNTRY === 'FJI' ? ['Indigenous Fijian (iTaukei)', 'Part iTaukei', 'Rotuman', 'Part Rotuman', 'None of the above'] : ({
    VUT: ['ni-Vanuatu', 'Part ni-Vanuatu'], NZL: ['Māori', 'Part Māori'], HAW: ['Native Hawaiian', 'Part Native Hawaiian'], KIR: ['I-Kiribati', 'Part I-Kiribati'], NRO: ['dei-Naoero', 'Part dei-Naoero'],
    FSM: ['Indigenous to FSM', 'Part Indigenous to FSM']
  }[COUNTRY] || [IDENTITY[COUNTRY].slice(0, -1), IDENTITY[COUNTRY].slice(0, -1).replace('Indigenous', 'Part')]).concat('Neither of the above'), NONE = ANSWERS[ANSWERS.length - 1];
  // None or Neither of the above, and the other ethnicities that open with it, are hidden on every form at the owner's request (1 Jan 2027).
  // Set this to true to show them again, with their explanation.
  var SHOW_NONE = false;
  var PLACE = { FJI: 'Fiji', TON: 'Tonga', SLB: 'Solomon Islands', WSM: 'Samoa', VUT: 'Vanuatu', COK: 'the Cook Islands', FSM: 'the Federated States of Micronesia', ASM: 'American Samoa', PNG: 'Papua New Guinea', NZL: 'New Zealand', HAW: 'Hawaiʻi', TUV: 'Tuvalu', KIR: 'Kiribati', PLW: 'Palau', MHL: 'the Marshall Islands', NRO: 'Naoero' }[COUNTRY];
  /* Ethnicities for someone who is not Indigenous here: the groups from outside the Pacific in each country's own census.
     Samoa and Papua New Guinea have no census ethnicity question, and Tuvalu's names no group from outside the Pacific. */
  var USA = ['White', 'Black or African American', 'American Indian or Alaska Native', 'Chinese', 'Filipino', 'Asian Indian', 'Vietnamese', 'Korean', 'Japanese', 'Other Asian'], NZR = 'New Zealander (not Māori)';
  var MICRO = 'https://microdata.pacificdata.org/index.php/catalog/', USDOC = 'https://www2.census.gov/programs-surveys/decennial/2020/technical-documentation/';
  var CENSUS = {
    FJI: [['Indo-Fijian', 'Chinese / Part-Chinese', 'European', 'Part-European'], 'Indo-Fijian, Chinese / Part-Chinese, European or Part-European', 'Fiji’s 2007 national census (PDF)', 'https://unstats.un.org/unsd/Demographic/sources/census/quest/FJI2007en.pdf'],
    ASM: [USA, 'White, Filipino or Chinese', 'the 2020 U.S. census of American Samoa (PDF)', USDOC + 'island-areas-tech-docs/detailed-cross-tabulations/2020-iac-dct-technical-documentation.pdf#page=132'],
    HAW: [USA, 'White, Filipino or Japanese', 'the 2020 U.S. census (PDF)', USDOC + 'questionnaires-and-instructions/questionnaires/2020-informational-questionnaire-english_DI-Q1.pdf'],
    COK: [['New Zealand European'], 'New Zealand European', 'the Cook Islands’ 2021 national census (PDF)', 'https://stats.gov.ck/download/83/census-2021/1497/2021-census-report-with-tables-and-questionnaire.pdf#page=185'],
    FSM: [['U.S. American', 'Australian / ' + NZR, 'Other Caucasian / White', 'Filipino', 'Chinese / Taiwanese', 'Japanese', 'Other Asian'], 'U.S. American, Filipino or Japanese', 'the FSM’s 2010 national census', MICRO + '9/variable/F1/V131?name=SINGLE_ETHNICITY'],
    KIR: [['Chinese', 'Australian', NZR, 'Asian', 'European', 'American (USA)'], 'Chinese, Australian or European', 'Kiribati’s 2020 national census', MICRO + '767/variable/V2508'],
    MHL: [['Taiwanese', 'Chinese', 'Japanese', 'South Korean', 'Filipino', 'American (USA)', NZR, 'Australian'], 'Filipino, American (USA) or Chinese', 'the Marshall Islands’ 2021 national census (PDF)', 'https://rmihealth.org/media/attachments/2025/08/08/marshall_islands_2021_census_vol1_table_report.pdf'],
    NRO: [['Australian', NZR, 'Filipino', 'Chinese', 'Taiwanese', 'Indian'], 'Australian, Filipino or Chinese', 'Naoero’s 2021 national census', MICRO + '816/variable/V895'],
    NZL: [['New Zealand European', 'Chinese', 'Indian'], 'New Zealand European, Chinese or Indian', 'New Zealand’s 2023 national census (PDF)', 'https://www.census.govt.nz/assets/Alternate-formats/Large-Print/2023-Census-Individual-Form_Large-Print_SAMPLE.pdf'],
    PLW: [['Asian', 'Caucasian', 'Black'], 'Asian, Caucasian or Black', 'Palau’s 2020 national census', MICRO + '866/variable/V213'],
    SLB: [['Chinese', 'European', 'Australian', NZR, 'Malaysian', 'Indonesian'], 'Chinese, European or Australian', 'Solomon Islands’ 2019 national census (PDF)', 'https://solomons.gov.sb/wp-content/uploads/2023/09/Solomon-Islands-2019-Population-and-Housing-Census_National-Report-Vol-1-2.pdf#page=131'],
    TON: [['European', 'Indian', 'Chinese', 'Other Asian'], 'European, Indian or Chinese', 'Tonga’s 2021 national census', MICRO + '861/data-dictionary/F9'],
    TUV: [[], '', 'Tuvalu’s 2022 national census (PDF)', 'https://stats.gov.tv/download/85/population-and-housing-census/1836/tuvalu_2022_census_report#page=24'],
    VUT: [['European', 'Asian', 'African'], 'European, Asian or African', 'Vanuatu’s 2020 national census', MICRO + '769/variable/V1084'],
    WSM: [['Asian', 'European'], 'Asian or European'], PNG: [['Asian', 'European'], 'Asian or European']
  }[COUNTRY];
  function source(t, u) { return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + t + '</a>'; }
  // Heading of the ethnicity choices, naming the census they come from. Samoa, Papua New Guinea and Tuvalu have no census list to name.
  var AS_PER = CENSUS[2] && CENSUS[1] ? ' (as per ' + source(({ ASM: 'U.S. Census of American Samoa', HAW: 'U.S. Census', COK: 'Cook Islands National Census', MHL: 'Marshall Islands National Census', FSM: 'FSM National Census' }[COUNTRY] || PLACE + ' National Census') + ' ' + /\d{4}/.exec(CENSUS[2])[0], CENSUS[3]) + ')' : '';
  var CHOICES = ' If you choose this, a new section will open below where you can ' + (CENSUS[1] ? 'select their ethnicity, such as ' + CENSUS[1] + '.' : 'type their ethnicity.') +
    (!CENSUS[2] ? '' : CENSUS[1] ? ' The choices are based on the ' + (CENSUS[0] === USA ? 'race' : 'ethnic') + ' groups used in ' + source(CENSUS[2], CENSUS[3]) + '.' : ' There is no list to choose from because ' + source(CENSUS[2], CENSUS[3]) + ' does not name any ethnic group from outside the Pacific.');
  var OTHERS = ' This includes permanent residents of ' + PLACE + ' who are of another ethnicity, and anyone from another Pacific Island country.';
  // Shown while that choice is hidden. The other countries' pages are still changing, so people are asked to email for the form (1 Jan 2027).
  var OWN_PAGE = SHOW_NONE ? '' : '<p class="pp-elsewhere"><strong>From another Pacific Island country?</strong> Please email Ron Vave at <a href="mailto:ronvave@hawaii.edu">ronvave@hawaii.edu</a> for your country’s survey form.</p>';
  // Shown above the question. Each reason follows that page's own introduction.
  var WHY = (function () {
    if (COUNTRY === 'FJI') return '<div class="pp-why"><p class="pp-for">This database is ' + (SHOW_NONE ? 'primarily ' : '') + 'for iTaukei or Indigenous Fijians, and Rotumans' + (SHOW_NONE ? ', but can accommodate others who call Fiji home' : '') + '</p><ul>' +
      ['the scholar’s father is iTaukei.', 'the scholar’s mother is iTaukei, but their father is not iTaukei or Rotuman, or is not known.', 'the scholar’s father is Rotuman.', 'the scholar’s mother is Rotuman, but their father is not iTaukei or Rotuman, or is not known.', 'neither the scholar’s father nor mother is iTaukei or Rotuman.' + OTHERS + CHOICES].slice(0, SHOW_NONE ? 5 : 4).map(function (t, i) { return '<li><strong>' + ANSWERS[i] + ':</strong> ' + t + '</li>'; }).join('') +
      '</ul>' + OWN_PAGE + '<p class="pp-info">Your answer helps us organise the database. It does not decide anyone’s identity, land rights or place in their vanua.</p></div>';
    var both = function (n) { return [(/-/.test(n) ? n : 'Indigenous ' + n + (/ese$/.test(n) ? '' : 's')), (/Islander$/.test(n) ? 'a ' : '') + n]; };
    var who = { TON: both('Tongan'), SLB: both('Solomon Islander'), WSM: both('Samoan'), VUT: both('ni-Vanuatu'), COK: both('Cook Islander'), ASM: both('American Samoan'), PNG: both('Papua New Guinean'), TUV: both('Tuvaluan'), KIR: both('I-Kiribati'), PLW: both('Palauan'), MHL: both('Marshallese'), NRO: both('dei-Naoero'),
      FSM: ['scholars Indigenous to the Federated States of Micronesia (Yap, Chuuk, Pohnpei and Kosrae)', 'Indigenous to the Federated States of Micronesia'], NZL: ['Māori', 'Māori'], HAW: ['Native Hawaiians', 'Native Hawaiian'] }[COUNTRY];
    return '<div class="pp-why"><p class="pp-for">This database is ' + (SHOW_NONE ? 'primarily ' : '') + 'for ' + who[0] + (SHOW_NONE ? ', but can accommodate others who call ' + PLACE + ' home' : '') + '</p><ul>' +
      '<li><strong>' + ANSWERS[0] + ':</strong> the scholar’s father is ' + who[1] + '.</li>' +
      '<li><strong>' + ANSWERS[1] + ':</strong> the scholar’s father is not ' + who[1] + ', but their mother is.</li>' +
      (SHOW_NONE ? '<li><strong>' + ANSWERS[2] + ':</strong> neither the scholar’s father nor mother is ' + who[1] + '.' + OTHERS + CHOICES + '</li>' : '') + '</ul>' + OWN_PAGE +
      '<p class="pp-info">Your answer helps us organise the database. It does not decide anyone’s identity, land rights or place in their community.</p></div>';
  })();
  function identity() { return select('indigenous', IDENTITY[COUNTRY] + ' <span class="pp-req">(Required)</span>', SHOW_NONE ? ANSWERS : ANSWERS.slice(0, -1)).replace('<select', '<select required'); }
  function title() { return select('salutation', 'Title/Salutation', ['Dr', 'Prof', 'Rev', 'Rev Dr', 'Mr', 'Mrs', 'Ms'], '(no title)').replace('<label', '<label class="pp-start"'); } // starts the name row
  /* Retired and Deceased, each with an optional year. Typing a year answers Yes; No puts the year box away. */
  var LIFE = { retired: 'Year retired', deceased: 'Year of passing' };
  function life(sect) {
    return group('Retired or deceased (optional)', 'Leave this blank if it does not apply. The year can be left blank too.', Object.keys(LIFE).map(function (k) { return select(k, k === 'retired' ? 'Retired?' : 'Deceased?', ['Yes', 'No']) + input(k + '_year', LIFE[k] + ', if known', { num: 1, ph: 'e.g. 2020' }).replace('maxlength="500"', 'maxlength="4"'); }).join(''), 'pp-life', sect, 'scholar');
  }
  function gender() { return select('gender', 'Gender', ['Male', 'Female', 'Other', 'Prefer not to say']); }
  /* Fiji: the first question decides what each parent's section asks. p0-p3 and m0-m3 are province, district, village and
     island; a Rotuman side is kept as province Rotuma with its district. A parent who is neither has that section switched off. */
  var ROTUMA = ['Ituʻtiʻu', 'Ituʻmuta', 'Juju', 'Malhaʻa', 'Noaʻtau', 'Oinafa', 'Pepjei'];
  var PARENT = [['iTaukei', 'Yes, iTaukei'], ['Rotuman', 'Yes, Rotuman'], ['No', 'No'], ['Don’t know', 'Don’t know'], ['Prefer not to say', 'Prefer not to say']], kept = {};
  var REQ = ' <span class="pp-req">(Required)</span>';
  // Fiji: the father's province is required for iTaukei and the mother's for Part iTaukei, unless the scholar's record already has it.
  function needs(s) { return FJI && kin() === (s === 'p' ? 'iTaukei' : 'Part iTaukei') && (!!$('#f-given') || last.gaps.indexOf(s + '0') >= 0); }
  function places(s, who) {
    if (who === 'Rotuman') return '<input type="hidden" data-f="' + s + '0" value="Rotuma">' + select(s + '1', 'District', ROTUMA, 'Choose a district') + input(s + '2', 'Village');
    return input(s + '2', 'Village (koro)') + input(s + '1', 'District (tikina)') + input(s + '3', 'Island') + select(s + '0', 'Province' + (needs(s) ? REQ : ''), PROVINCES, 'Choose a province');
  }
  function answer() { var i = $('#pp-form [data-f="indigenous"]'); return i ? i.value : ''; }
  // The answer as kept in the database, and what it says about each parent.
  function kin() { var a = answer(); return a === ANSWERS[0] ? 'iTaukei' : a === NONE ? 'Not iTaukei' : a; }
  function parents() { var a = kin(), m = /^Part (.+)$/.exec(a); return !a ? ['', ''] : m ? ['No', m[1]] : a === 'Not iTaukei' ? ['No', 'No'] : [a, kept.mother || '']; }
  function vanua() {
    var box = $('[data-vanua]'); if (!box) return;
    box.querySelectorAll('[data-f]:not([type=hidden]):not(:disabled)').forEach(function (i) { kept[i.dataset.f] = i.value; });
    var two = parents(), own = /^(iTaukei|Rotuman)$/.test(two[0]);
    box.innerHTML = [['p', 'Paternal info (father’s side)'], ['m', 'Maternal info (mother’s side)']].map(function (x, n) {
      var who = two[n], off = who === 'No', at = places(x[0], who).replace(/<label>/g, '<label data-sect="origins">');
      if (off) at = at.replace(/<label /g, '<label class="pp-off" ').replace(/<(input|select) /g, '<$1 disabled ');
      return group(x[1], off ? offNote(n && own) : needs(x[0]) ? 'The province is required. Fill in the rest if you know it.' : 'Fill in what you know. Share only if you are comfortable doing so.',
        (n && own ? '<label data-sect="origins">Is the mother iTaukei or Rotuman?<select data-f="mother"><option value="">Choose, if known</option>' + PARENT.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>' : '') + at, 'pp-vanua', '', x[0] === 'p' ? 'p' : 'ma');
    }).join('');
    var tick = $('[data-topic="origins"]'); if (tick && (needs('p') || needs('m'))) tick.checked = true;
    Object.keys(kept).forEach(function (k) { var i = $('[data-f="' + k + '"]:not([type=hidden]):not(:disabled)', box); if (i && kept[k]) { i.value = kept[k]; if (i.selectedIndex === -1) i.value = ''; } });
    ethnicity();
  }
  function offNote(below) { return '<strong>Switched off</strong> because the answer ' + (below ? 'below is No.' : 'to the first question is ' + answer() + '.'); }
  /* Other countries: neither parent is from here, so both origin sections are switched off; for Part, only the father's.
     FSM's two sections are community affiliations, not parents, so Part leaves both open. */
  function sides() {
    var none = answer() === NONE, part = /^Part /.test(answer()) && !SITE.sides;
    $('#pp-form').querySelectorAll('[data-side]').forEach(function (s) {
      s.disabled = none || (part && s.dataset.side === 'p');
      $('.pp-side-note', s).innerHTML = s.disabled ? offNote() : SIDE_NOTE;
    });
    ethnicity();
  }
  var SIDE_NOTE = 'Voluntary. Share only if you are comfortable doing so.' + (COUNTRY !== 'FSM' ? '' : '<br><strong>About the choices:</strong> the ethnicities are the 13 FSM groups in ' + source(CENSUS[2], CENSUS[3]) + '. The islands and states follow the FSM government’s pages for ' + ['Yap', 'Chuuk', 'Pohnpei', 'Kosrae'].map(function (t, i) { return (i === 3 ? ' and ' : i ? ', ' : '') + source(t, 'https://personnel.gov.fm/' + t.toLowerCase() + '-government/'); }).join('') + '. If the island or ethnicity is not listed, choose Another island or Another ethnicity and type it.');
  /* Every country, when the answer is None or Neither of the above: ethnicity, then either residency or, for a Pacific
     Islander from elsewhere, the home country. The details can be sent here and are passed to that country's Admin, wherever
     the scholar lives. Fiji also asks for the father's Pacific country when only the mother is iTaukei or Rotuman. */
  var ETHNIC = CENSUS[0].concat('Other Pacific Islander', 'Prefer not to say');
  var HOMES = ['American Samoa', 'Cook Islands', 'Federated States of Micronesia', 'Hawaiʻi', 'Kiribati', 'Marshall Islands', 'Naoero (Nauru)', 'New Zealand (Māori)', 'Palau', 'Papua New Guinea', 'Samoa', 'Solomon Islands', 'Tonga', 'Tuvalu', 'Vanuatu'].filter(function (n) { return n.replace(/ \(.*/, '') !== PLACE.replace(/^the /, ''); });
  if (COUNTRY !== 'FJI') HOMES.splice(HOMES.indexOf('Hawaiʻi') < 0 ? HOMES.indexOf('Kiribati') : HOMES.indexOf('Hawaiʻi'), 0, 'Fiji (iTaukei)', 'Fiji (Rotuman)');
  var LATER = ['French Polynesia', 'Guam', 'New Caledonia', 'Niue', 'Northern Mariana Islands', 'Pitcairn Islands', 'Rapa Nui (Easter Island)', 'Tokelau', 'Wallis and Futuna', 'West Papua'];
  function ethnic() {
    var col = function (t, list, cls) { return '<div class="' + cls + '" role="group" aria-label="' + t + '"><p>' + t + '</p>' + list.map(function (n) { return '<label><input type="checkbox" name="pp-home" value="' + n + '">' + n + '<b class="pp-nth" hidden></b></label>'; }).join('') + '</div>'; };
    return group('<bdi data-title></bdi>', '<span data-why></span>',
      '<p class="pp-wide pp-home-note" data-mode="dad">Is the father Indigenous to another Pacific Island country? If yes, the scholar belongs in that country’s scholar database, not Fiji’s. This applies wherever the scholar lives and whatever their citizenship. Choose Yes below and choose the father’s country 1st, and we will move the details there.</p>' +
      select('father_pacific', 'Is the father Indigenous to another Pacific Island country?' + REQ, ['Yes', 'No', 'Don’t know', 'Prefer not to say']).replace('<label', '<label class="pp-wide pp-dad" data-mode="dad"') +
      '<p class="pp-wide pp-home-note" data-mode="own">From another Pacific Island country? You can still send the details here. Tick “Other Pacific Islander” below and choose the home country. We will pass the details to the project team for that country to check and, if approved, the scholar will be added to their home country’s scholar database. This applies wherever the scholar lives, studies or works, temporarily or permanently.</p>' +
      '<div class="pp-wide pp-ethnic" data-mode="own" role="group" aria-labelledby="pp-eth-l"><span class="pp-lab" id="pp-eth-l">Ethnicity' + (AS_PER ? AS_PER + ' <span class="pp-req">(Choose all that apply. Required)</span>' : ' (choose all that apply)' + REQ) + '</span>' + ETHNIC.map(function (n) { return '<label><input type="checkbox" data-eth value="' + n + '">' + n + '</label>'; }).join('') + '</div>' +
      '<div class="pp-wide pp-home" data-home hidden><div class="pp-home-rule" id="pp-home-r" data-rule></div><span class="pp-lab" id="pp-home-l"><span data-who></span>' + REQ + '</span><button type="button" class="pp-home-btn" aria-describedby="pp-home-r" data-home-open aria-expanded="false" aria-controls="pp-home-list" aria-labelledby="pp-home-l pp-home-v"><span id="pp-home-v">Choose a country</span></button><input type="hidden" data-f="pacific"><input type="hidden" data-f="pacific_more">' +
      '<div class="pp-home-list" id="pp-home-list" role="group" aria-labelledby="pp-home-l" hidden>' + col('Has a scholar database', HOMES, 'is-ready') + col('No database yet', LATER, 'is-later') + '<div class="pp-home-done"><button type="button" data-home-done>Done</button></div></div><ol class="pp-home-picks" data-picks></ol>' + input('origin_note', 'Province, island or village in that country, if known').replace('<label', '<label class="pp-home-at"') + '</div>' +
      input('ethnicity_other', 'Other ethnicity, in their own words') + select('resident', (COUNTRY === 'HAW' ? 'Permanent resident of ' : 'Citizen or permanent resident of ') + PLACE + '?' + REQ, ['Yes', 'No', 'Don’t know', 'Prefer not to say']), 'pp-eth', '', 'scholar').replace('<fieldset', '<fieldset data-ethnic hidden');
  }
  function ethnicity() {
    var e = $('[data-ethnic]'); if (!e) return;
    var none = answer() === NONE, father = FJI && /^Part /.test(answer()); // Fiji: only the mother is iTaukei or Rotuman
    e.hidden = !none && !father;
    e.querySelectorAll('[data-mode]').forEach(function (x) { x.hidden = (x.dataset.mode === 'dad') !== father; });
    $('[data-f="ethnicity_other"]', e).parentNode.hidden = father;
    $('[data-title]', e).textContent = father ? 'Father’s Pacific Island country' : 'Ethnicity and home country';
    $('[data-why]', e).textContent = father ? 'Shown because the mother is ' + parents()[1] + ' and the father is not recorded as iTaukei or Rotuman.' : 'Shown because the answer to the first question is ' + NONE + '.';
    $('[data-who]', e).textContent = father ? 'Which Pacific Island country is the father Indigenous to? Add any others the scholar has links to.' : 'Which Pacific Island country or countries is the scholar Indigenous to, or has ancestral links to?';
    $('[data-rule]', e).innerHTML = '<p>How to choose and rank countries</p><ul><li>Choose one or more. They are marked 1st, 2nd, 3rd in the order you choose them.</li><li>' + (father ? 'Choose the father’s country 1st. ' : '') + 'The country marked 1st is the scholar database the scholar will primarily be in.</li><li>The 2nd, 3rd and any others are also recorded, such as ' + (father ? 'other' : 'the other parent’s country or other') + ' ancestral links.</li><li>To change the order, choose Make 1st beside a country after you close the list.</li></ul>';
    var pac = father ? $('[data-f="father_pacific"]', e).value === 'Yes' : $('[value="Other Pacific Islander"]', e).checked, list = homePicks(), v = $('#pp-home-v');
    $('[data-home]', e).hidden = !pac; $('[data-f="resident"]', e).parentNode.hidden = pac || father;
    v.textContent = !list.length ? 'Choose one or more countries' : list.length === 1 ? '1st: ' + list[0] : list.length + ' countries chosen. 1st: ' + list[0]; v.className = HOMES.indexOf(list[0]) > -1 ? 'is-ready' : '';
    e.querySelectorAll('[name="pp-home"]').forEach(function (i) { var n = list.indexOf(i.value), b = i.parentNode.querySelector('.pp-nth'); i.checked = n > -1; b.hidden = n < 0; b.textContent = n < 0 ? '' : nth(n + 1); });
    $('[data-picks]', e).innerHTML = list.map(function (c, n) {
      var ready = HOMES.indexOf(c) > -1;
      return '<li><b class="pp-nth">' + nth(n + 1) + '</b><span class="' + (ready ? 'is-ready' : '') + '">' + c + '</span>' + (n ? '<button type="button" data-first="' + c + '" aria-label="Make ' + c + ' 1st">Make 1st</button>' : '<em>' + (ready ? 'Primary database' : 'Primary country. No database yet') + '</em>') + '<button type="button" data-unpick="' + c + '" aria-label="Remove ' + c + '">Remove</button></li>';
    }).join('');
  }
  /* Countries in the order chosen. The 1st ("pacific") decides the database; the others ("pacific_more") are kept with it. */
  function nth(n) { return n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  function homePicks(list) {
    var a = $('[data-f="pacific"]'), b = $('[data-f="pacific_more"]');
    if (list) { a.value = list[0] || ''; b.value = list.slice(1).join('; '); }
    return a.value ? [a.value].concat(b.value ? b.value.split('; ') : []) : [];
  }
  function homePick(c, on, first) { var l = homePicks().filter(function (x) { return x !== c; }); if (on) l[first ? 'unshift' : 'push'](c); homePicks(l); ethnicity(); }
  function homes(open) { var l = $('#pp-home-list'), b = $('[data-home-open]'); if (!l) return; l.hidden = !open; $('[data-picks]').hidden = open; b.setAttribute('aria-expanded', open); if (open) ($('input:checked', l) || $('input', l)).focus(); }
  $('#pp-form').addEventListener('click', function (e) {
    if (e.target.closest('[data-home-open]')) homes($('#pp-home-list').hidden);
    else if (e.target.closest('[data-home-done]')) { homes(false); $('[data-home-open]').focus(); }
    else if (e.target.dataset.first || e.target.dataset.unpick) { homePick(e.target.dataset.first || e.target.dataset.unpick, !!e.target.dataset.first, true); fail($('#f-err'), ''); $('[data-home-open]').focus(); }
    else if (!e.target.closest('[data-home]')) homes(false);
  });
  $('#pp-form').addEventListener('keydown', function (e) {
    if (e.target.name === 'pp-home' && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); homes(false); $('[data-home-open]').focus(); }
  });
  /* FSM: 13 ethnicities, each with its island or island group and state. Choosing a state shortens the island list, and
     choosing an island fills in a blank state. Ethnicity is never filled in for anyone. */
  var FSM = [['Yapese', 'Yap Main Islands', 'Yap'], ['Ulithian', 'Ulithi Atoll', 'Yap'], ['Woleaian', 'Woleai Atoll', 'Yap'], ['Satawalese', 'Satawal Island', 'Yap'], ['Chuukese', 'Chuuk Lagoon and surrounding islands', 'Chuuk'], ['Mortlockese', 'Mortlock Islands', 'Chuuk'], ['Pohnpeian', 'Pohnpei Island', 'Pohnpei'], ['Sapwuahfikese', 'Sapwuahfik (Ngatik) Atoll', 'Pohnpei'], ['Pingelapese', 'Pingelap Atoll', 'Pohnpei'], ['Mwoakilese', 'Mwoakilloa (Mokil) Atoll', 'Pohnpei'], ['Nukuoroan', 'Nukuoro Atoll', 'Pohnpei'], ['Kapingamarangian', 'Kapingamarangi Atoll', 'Pohnpei'], ['Kosraean', 'Kosrae Island', 'Kosrae']];
  function fsmList(n, state) {
    return '<option value="">Choose ' + (n ? 'an island or island group' : 'an ethnicity') + '</option>' + ['Yap', 'Chuuk', 'Pohnpei', 'Kosrae'].filter(function (t) { return !state || t === state; }).map(function (t) {
      return '<optgroup label="' + t + '">' + FSM.filter(function (x) { return x[2] === t; }).map(function (x) { return '<option>' + x[n] + '</option>'; }).join('') + '</optgroup>'; }).join('') +
      '<optgroup label="Not in this list"><option value="+">' + (n ? 'Another island' : 'Another ethnicity') + '</option></optgroup><option hidden>Unknown</option><option hidden>Prefer not to disclose</option>';
  }
  function fsmField(k, n) { return '<div class="pp-land"><label>' + (n ? ORIGINS[1] : 'Ethnicity<span class="pp-req">' + AS_PER + '</span>') + '<select data-land data-f="' + k + '">' + fsmList(n) + '</select></label><label hidden>Name of the ' + (n ? 'island' : 'ethnicity') + '<input data-f="' + k + '" maxlength="120" autocomplete="off"></label></div>'; }
  function fsmPlace(f, k) {
    var st = $('[data-f="' + k[0] + '0"]', f), is = $('select[data-f="' + k[0] + '1"]', f), at = is && is.value; if (!st || !is) return;
    var own = FSM.filter(function (x) { return x[1] === at; })[0];
    if (k[1] === '1' && own && !st.value) st.value = own[2];
    is.innerHTML = fsmList(1, st.value); is.value = at; if (is.selectedIndex < 0) is.value = '';
  }
  function origins(want) {
    if (FJI) return '';
    return ['p', 'm'].map(function (s) {
      var f = ORIGINS.map(function (l, i) { return want && want.indexOf(s + i) < 0 && l !== 'Ethnicity' ? '' : COUNTRY === 'FSM' && i % 2 ? fsmField(s + i, i === 1 ? 1 : 0) : i ? input(s + i, l) : province(s + i, l); });
      if (COUNTRY === 'FSM') f.splice(2, 0, f.pop()); // ethnicity before village
      f = f.join('');
      return f && group(side(s), '<span class="pp-side-note">' + SIDE_NOTE + '</span>', f + '<label>Or choose<select data-origin="' + s + '"><option value="">I can share this</option><option>Unknown</option><option>Prefer not to disclose</option></select></label>', '', 'origins', s === 'p' ? 'p' : 'ma').replace('<fieldset', '<fieldset data-side="' + s + '"');
    }).join('');
  }
  // Typed when a country has no short list (iwi). Otherwise the provinces or island divisions, plus the two answers the "Or choose" list fills in.
  function province(k, label) { return !PROVINCES ? input(k, label) : select(k, label, PROVINCES, 'Choose ' + (/^[aeiou]/.test(SITE.area) ? 'an ' : 'a ') + SITE.area).replace('</select>', '<option hidden>Unknown</option><option hidden>Prefer not to disclose</option></select>'); }
  var MODES = ['Coursework', 'Research (thesis)', 'Mixed coursework and research', 'Unknown'], STATES = ['Completed', 'In progress', 'Not completed', 'Unknown'];
  var LINK_HINT = 'A library or repository page for the thesis is fine. Please do not use a staff or student profile page.';
  // Field of study, coursework evidence, and more than one Master's or PhD (kept as m_, m2_, m3_, m4_ and d_, d2_ ...).
  var FJI = COUNTRY === 'FJI', MORE = 4, SETS = ['m', 'd'].reduce(function (a, t) { for (var n = 1; n <= MORE; n++) a.push(t + (n > 1 ? n : '')); return a; }, []);
  // Evidence (asked for by Ron, 1 Jan 2027): a completed degree needs a link or an attachment. Files are kept as m_a1, m_a2 ... d2_a1.
  var EV_MOST = 5, EV_MAX = 25 * 1048576, EV_TYPES = /\.(pdf|jpe?g|png)$/i;
  var EV_NOTE = '<div class="pp-ev-note"><p class="pp-ev-h">Evidence is required for every completed Master’s or PhD</p>' +
    '<p><strong>By research (Master’s or PhD):</strong> preferably a direct link to the thesis or dissertation in the university’s theses repository.</p>' +
    '<p><strong>Master’s by coursework:</strong> one or more of the following:</p><ul><li>an official university graduation list, for example <a href="https://www.usp.ac.fj/sas/wp-content/uploads/sites/165/2026/09/2026-Graduation-Booklet-September.pdf" target="_blank" rel="noopener noreferrer">USP, September 2026</a></li>' +
    '<li>a news article on the graduation</li><li>a university graduation photo or video (please give the direct link to your photo or video)</li><li>the official degree certificate</li></ul>' +
    '<p><strong>Still in progress?</strong> No evidence is needed.</p>' +
    '<p><strong>None of the evidence documents you provide will be shared, except the thesis link.</strong></p></div>';
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function evRow(t, n) { return '<div class="pp-att-row"><label><span>Attachment ' + n + '</span><input type="file" data-ev="' + t + '_a' + n + '" accept=".pdf,.jpg,.jpeg,.png"></label><p data-ev-as></p></div>'; }
  function attach(t) {
    return '<div class="pp-att" data-att="' + t + '"><p class="pp-ev-h">Attach your evidence</p><p>Only if you are attaching files. PDF, JPG or PNG, up to 25 MB each. Files are renamed for you from the details above.</p>' +
      '<label class="pp-att-n">Number of attachments (up to ' + EV_MOST + ')<input type="number" data-att-n min="1" max="' + EV_MOST + '" step="1" value="1" inputmode="numeric"></label><div data-att-rows>' + evRow(t, 1) + '</div></div>';
  }
  // As many file boxes as the number typed. Files already chosen in the boxes that stay are kept.
  function attCount(i, done) {
    var n = parseInt(i.value, 10), box = i.closest('.pp-att'), rows = $('[data-att-rows]', box);
    if (!(n >= 1)) { if (!done) return; n = 1; }
    n = Math.min(n, EV_MOST); if (done || +i.value > EV_MOST) i.value = n;
    while (rows.children.length > n) rows.lastElementChild.remove();
    while (rows.children.length < n) rows.insertAdjacentHTML('beforeend', evRow(box.dataset.att, rows.children.length + 1));
    evNames();
  }
  // "Master of Science" gives MS, "MSc" stays MSc, anything else Masters, PhD or Doctorate.
  function shortDegree(name, phd) {
    var d = name.replace(/\./g, '').trim(), first = d.split(/[\s(,]+/)[0];
    if (/^[A-Z][A-Za-z]{0,6}$/.test(first) && (first.match(/[A-Z]/g) || []).length > 1) return first;
    var k = [[/^masters?( degree)? (of|in) business admin/i, 'MBA'], [/^masters? of science/i, 'MS'], [/^masters? of arts/i, 'MA'], [/^masters? of education/i, 'MEd'], [/^masters? of philosophy/i, 'MPhil'], [/^masters? of public health/i, 'MPH'], [/^masters? of laws?/i, 'LLM'], [/^masters? of commerce/i, 'MCom'], [/^masters? of engineering/i, 'MEng'], [/^masters? of social work/i, 'MSW'], [/^masters? of fine arts/i, 'MFA'], [/^masters? of public admin/i, 'MPA'], [/^masters? of public policy/i, 'MPP'], [/^doctor(ate)? (of|in) philosophy/i, 'PhD'], [/^doctor(ate)? (of|in) education/i, 'EdD']].find(function (x) { return x[0].test(d); });
    return k ? k[1] : !phd ? 'Masters' : /^doctor/i.test(d) ? 'Doctorate' : 'PhD';
  }
  // ron vave_MS-Dec2005.pdf, with _1, _2 and so on when there is more than one file for the degree.
  function evName(i) {
    var f = $('#pp-form'), t = i.dataset.ev.split('_')[0], q = function (k) { var x = $('[data-f="' + t + '_' + k + '"]', f); return x && !x.closest('label[hidden]') ? x.value.trim() : ''; };
    var full = $('#f-given'), who = (full ? full.value : last.given).trim().split(/\s+/)[0] + ' ' + (full ? $('#f-surname').value : last.surname).trim();
    var phd = t[0] === 'd' || /^PhD/.test(q('level')), when = (q('month') && q('year') ? q('month').slice(0, 3) : '') + q('year').replace(/\D/g, '').slice(0, 4);
    var many = [].filter.call(i.closest('.pp-att').querySelectorAll('[data-ev]'), function (x) { return x.files[0]; }).length > 1;
    return (who.toLowerCase() + '_' + shortDegree(q('degree'), phd) + (when ? '-' + when : '')).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').slice(0, 120) + (many ? '_' + i.dataset.ev.slice(-1) : '') + i.files[0].name.match(/\.[a-z]+$/i)[0].toLowerCase();
  }
  function evNames() {
    $('#pp-form').querySelectorAll('[data-ev]').forEach(function (i) { var as = $('[data-ev-as]', i.closest('.pp-att-row')); as.innerHTML = i.files[0] ? 'Will be saved as <strong>' + esc(evName(i)) + '</strong>' : ''; });
  }
  function study(k) { return input(k + '_field', 'Major or field of study', { ph: 'e.g. International Affairs' }); }
  // done: a completed degree, added to or corrected on an existing record. Otherwise the scholar form, with a status.
  function degree(t, done) {
    var n = t === 'm' ? 'Master’s' : 'PhD or doctorate';
    var h = group(done ? 'Completed ' + n + ': add or correct' : n, done ? 'Fill in only what is missing or wrong. If this scholar has more than one ' + n + ', give the degree name so we know which one you mean.' : '', degreeFields(t, done), '', done ? t : '', t);
    return h.replace(/<\/fieldset>$/, '<button type="button" class="pp-btn pp-btn--quiet pp-pos-add" data-deg-add="' + t + '">Add another ' + (t === 'm' ? 'Master’s' : 'PhD') + '</button></fieldset>');
  }
  function degreeFields(t, done) {
    var m = t[0] === 'm';
    return EV_NOTE + (done ? '' : select(t + '_status', 'Status', STATES)) + input(t + '_degree', 'Degree name', { ph: m ? 'e.g. Master of Arts' : 'e.g. PhD in Education' }) + study(t) +
      input(t + '_uni', 'University') + land(t + '_country') + select(t + '_month', 'Month completed', MONTHS) + input(t + '_year', 'Year completed', { num: 1 }) + select(t + '_mode', 'Pathway (coursework or thesis)<span class="pp-req" data-mode-req> (Required)</span>', MODES) +
      '<label class="pp-wide" hidden>Link to evidence<input data-f="' + t + '_proof" type="url" maxlength="500" autocomplete="off" placeholder="https://"><small>Graduation list, news article, or direct link to the graduation photo or video. Leave blank if you are attaching files below.</small></label>' +
      input(t + '_title', 'Thesis title', { wide: 1 }) + '<label class="pp-wide"><span data-lab>Thesis link or DOI</span><input data-f="' + t + '_link" type="url" maxlength="500" autocomplete="off" placeholder="https://"><small>' + LINK_HINT + '</small></label><label class="pp-wide">Notes/Comments<textarea data-f="' + t + '_note" maxlength="3000"></textarea></label>' + attach(t);
  }
  function moreDegree(t, n, done) {
    return '<div class="pp-pos pp-deg" data-deg="' + t + n + '"><div class="pp-pos-top"><span>' + (t === 'm' ? 'Master’s ' : 'PhD or doctorate ') + n + '</span><button type="button" data-deg-remove>Remove</button></div><div class="pp-row">' + degreeFields(t + n, done) + '</div></div>';
  }
  // A degree the scholar is studying for now, kept apart from the degrees already recorded.
  function progress() {
    return group('Master’s or PhD in progress', 'For a scholar who is still studying. Leave this blank if it does not apply.', select('ip_level', 'Degree in progress', ['Master’s', 'PhD or doctorate']) + input('ip_degree', 'Degree name', { ph: 'e.g. PhD in Education' }) + study('ip') + input('ip_uni', 'University') + land('ip_country') + input('ip_year', 'Expected year of completion', { num: 1 }) + input('ip_title', 'Thesis title or research topic, if known', { wide: 1 }), '', 'ip');
  }
  function work() {
    return group('Current work', '', input('work_place', 'Current institution or employer') + input('work_role', 'Position') +
      '<label class="pp-wide">Profile link at current institution<input data-f="profile" type="url" maxlength="500" autocomplete="off" placeholder="https://"><small>The scholar’s own page on the website of the university or organisation where they work now.</small></label>', '', 'work');
  }
  /* Positions at universities, past and present: one block each, up to eight. Sent as pos1_rank, pos1_lead and so on. */
  var RANKS = ['Teaching or Graduate Assistant', 'Tutor', 'Assistant Lecturer', 'Lecturer', 'Senior Lecturer', 'Assistant Professor', 'Associate Professor', 'Professor', 'Emeritus Professor', 'Research Fellow or Postdoctoral Fellow', 'Adjunct, Honorary or Visiting', 'Other'];
  var LEADS = ['Head of Department', 'Head of School', 'Associate or Deputy Dean', 'Dean', 'Director of a centre or institute', 'Pro Vice-Chancellor', 'Deputy Vice-Chancellor', 'Vice-Chancellor or President', 'Pro-Chancellor', 'Chancellor', 'Other'];
  var MOST = 8;
  function position(n) {
    var k = 'pos' + n + '_';
    return '<div class="pp-pos" data-pos="' + n + '"><div class="pp-pos-top"><span>Position ' + n + '</span>' + (n > 1 ? '<button type="button" data-pos-remove>Remove</button>' : '') + '</div><div class="pp-row">' +
      select(k + 'rank', 'Academic rank', RANKS, 'Choose, if any') + select(k + 'lead', 'University leadership position', LEADS, 'Choose, if any') + input(k + 'title', 'Exact title, if different') +
      input(k + 'uni', 'University') + input(k + 'unit', 'School, faculty or department') + input(k + 'country', 'Country') +
      select(k + 'now', 'Past or present', ['Present', 'Past']) + input(k + 'from', 'Start year', { num: 1 }) + input(k + 'to', 'End year', { num: 1 }) + '</div></div>';
  }
  function positions() {
    return '<fieldset class="pp-group" data-look="pos" data-sect="pos">' + head('University positions, past and present', 'pos') + '<p>Add each academic rank or university leadership position the scholar has held, one at a time. Once checked, these go in the Positions tab on the scholar’s profile and are counted in the positions summary.</p>' +
      '<div class="pp-pos-cv"><strong>A CV is ideal here.</strong> It shows past and present positions together, so there is no need to type them in. If you are the scholar, you can send your CV instead of filling in this part.<button type="button" class="pp-btn pp-btn--quiet" data-to-cv>Send my CV instead</button></div>' +
      position(1) + '<button type="button" class="pp-btn pp-btn--quiet pp-pos-add" data-pos-add>Add another position</button></fieldset>';
  }
  function posYears(p) { var now = $('[data-f$="_now"]', p), to = $('[data-f$="_to"]', p); to.parentNode.hidden = now.value === 'Present'; }
  $('#pp-form').addEventListener('click', function (e) {
    if (e.target.matches('[data-to-cv]')) { var c = $('[data-sect="files"]', this); c.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('[data-file="cv"]', c).focus({ preventScroll: true }); }
    if (e.target.matches('[data-deg-remove]')) { var set = e.target.closest('.pp-group'); e.target.closest('.pp-deg').remove(); $('[data-deg-add]', set).hidden = false; $('[data-deg-add]', set).focus(); }
    if (e.target.matches('[data-deg-add]')) {
      var t = e.target.dataset.degAdd, box = e.target.parentNode, i = 2; while ($('[data-deg="' + t + i + '"]', box)) i++;
      e.target.insertAdjacentHTML('beforebegin', moreDegree(t, i, !$('#f-given'))); degrees(); $('input, select', $('[data-deg="' + t + i + '"]', box)).focus();
      e.target.hidden = box.querySelectorAll('.pp-deg').length >= MORE - 1;
    }
    if (e.target.matches('[data-pos-remove]')) { e.target.closest('.pp-pos').remove(); $('[data-pos-add]', this).hidden = false; }
    if (e.target.matches('[data-pos-add]')) {
      var all = this.querySelectorAll('.pp-pos'), n = 1; while ($('[data-pos="' + n + '"]', this)) n++;
      var at = all[n - 2]; at.insertAdjacentHTML('afterend', position(n)); $('select', at.nextElementSibling).focus();
      e.target.hidden = this.querySelectorAll('.pp-pos').length >= MOST;
    }
  });
  // What a visitor can add to, or correct on, a scholar already recorded. Gaps are ticked first.
  var TOPICS = [['life', 'Retired or deceased'], ['m', 'Completed Master’s'], ['d', 'Completed PhD'], ['ip', 'Master’s or PhD in progress'], ['origins', SITE.topic], ['work', 'Current work and profile link'], ['pos', 'University positions, past and present'], ['prof', 'ORCID and Google Scholar'], ['other', 'Something else']];
  function form(kind) {
    var f = $('#pp-form'), g = last.gaps, full = kind === 'new' || kind === 'possible', h = '';
    var intro = { 'new': ['Add this scholar', 'Fill in what you know and leave the rest blank. For someone still studying, choose In progress.'], possible: ['Send what you know', 'We will check whether this scholar is already recorded.'], progress: ['Add a Master’s or PhD in progress', 'Fill in what you know and leave the rest blank.'], asked: ['We need a little more information', 'For each degree below, please tell us whether it was by coursework or by thesis, and add a link or official evidence that it was completed.'], files: ['Send your CV or photo', 'You can also tick anything below that you would like to type in yourself.'] }[kind] || ['Add or correct information', 'Tick what you would like to add or correct. Fill in what you know and leave the rest blank.'];
    h += '<h3 class="pp-form-title">' + intro[0] + '</h3><p class="pp-note" style="margin-top:0">' + intro[1] + '</p>';
    if (full) h += group('The scholar', WHY, identity() + gender().replace('Gender<select', 'Gender <span class="pp-req">(Required)</span><select required') + title() + '<label>First (and middle names if known) <span class="pp-req">(Required)</span><input id="f-given" required maxlength="120" value="' + esc(last.given) + '"></label><label>Surname <span class="pp-req">(Required)</span><input id="f-surname" required maxlength="120" value="' + esc(last.surname) + '"></label>', '', '', 'scholar') + ethnic() + (FJI ? '<div data-vanua></div>' : '') + life('') + origins() + degree('m') + degree('d') + work() + positions();
    else {
      var gap = function (re) { return g.some(function (x) { return re.test(x); }); }, og = gap(/^[pm]\d$/);
      var on = kind === 'progress' ? { ip: 1 } : /^(files|asked)$/.test(kind) ? {} : { m: gap(/^m_|^degree$/), d: gap(/^d_|^degree$/), origins: og, work: gap(/^(work|profile)$/), pos: 1, prof: gap(/^profile$/), other: !g.length };
      h += '<fieldset class="pp-topics"><legend>What would you like to add or correct?</legend>' + TOPICS.map(function (t) { return '<label class="pp-chip"><input type="checkbox" data-topic="' + t[0] + '"' + (on[t[0]] ? ' checked' : '') + '>' + t[1] + '</label>'; }).join('') + '</fieldset>';
      h += group('The scholar', WHY, identity() + gender(), '', '', 'scholar') + ethnic() + (FJI ? '<div data-vanua></div>' : '') + life('life') + degree('m', 1) + degree('d', 1) + progress() + origins(og ? g : null) +
        work() + positions() +
        group('ORCID and Google Scholar', '', input('orcid', 'ORCID') + input('scholar', 'Google Scholar link', { ph: 'https://' }), '', 'prof') +
        group('Something else', '', '<label class="pp-wide">Details<textarea data-f="correction" maxlength="3000"></textarea></label>', '', 'other');
    }
    h += group('Notes/Comments/Feedback', 'For example a graduation announcement, university repository page or news story.', '<label class="pp-wide">Links or a short description<textarea data-f="evidence" maxlength="3000"></textarea></label>', '', '', 'evidence');
    h += group('CV and photo (optional)', 'If you are the scholar, sending your CV saves you filling in this form. The ' + SITE.name + ' team takes the details for your profile from it, then deletes it. It is not shared with anyone. Please send one only if you are comfortable, and please do not send another person’s CV without their permission.',
      upload('cv', 'CV', 'PDF or Word, up to 100 MB', '.pdf,.doc,.docx') + upload('photo', 'Preferred profile photo (headshot only)', 'JPG, PNG or WebP, up to 100 MB. This photo may be shown on the profile card.', '.jpg,.jpeg,.png,.webp'), '', 'files');
    h += group('About you', 'All three are required. Your name and email are used only to follow up and are never published.', '<label>Your relationship to this postgraduate<select id="f-rel" required><option value="">Choose</option><option>' + RELATION.join('</option><option>') + '</option></select></label><label>Your name<input id="f-name" maxlength="160" autocomplete="name" required></label><label>Your email<input id="f-email" type="email" maxlength="200" autocomplete="email" required></label>', 'is-you', '', 'you');
    h += '<div class="pp-trap" aria-hidden="true"><label>Website<input id="f-web" tabindex="-1" autocomplete="off"></label></div><div class="pp-actions" style="margin-top:18px"><button type="submit" class="pp-btn">Send for review</button></div><p class="pp-err" id="f-err" role="alert" hidden></p>';
    f.innerHTML = h; f.dataset.kind = kind; f.hidden = false;
    kept = {}; if (FJI) vanua(); else sides();
    topics(); degrees();
  }
  function upload(k, label, note, accept) { return '<label class="pp-file">' + label + '<input type="file" data-file="' + k + '" accept="' + accept + '"><small>' + note + '</small></label>'; }
  function topics() { $('#pp-form').querySelectorAll('[data-topic]').forEach(function (c) { $('#pp-form').querySelectorAll('[data-sect="' + c.dataset.topic + '"]').forEach(function (s) { s.hidden = !c.checked; }); }); }
  /* Coursework has no thesis; a degree in progress has an expected year and no link yet;
     a completed degree needs a link or an attachment, for a thesis preferably its link.
     A degree in progress needs no evidence, so neither the note nor the attachments are shown. */
  function thesis(t) {
    var f = $('#pp-form'), q = function (k) { return $('[data-f="' + t + '_' + k + '"]', f); }, st = q('status'), l = q('link');
    if (!l) return null;
    var going = !!st && st.value === 'In progress', cw = q('mode').value === 'Coursework', need = q('mode').value === 'Research (thesis)' && (!st || st.value === 'Completed');
    return { year: q('year'), month: q('month'), status: st, mode: q('mode'),  title: q('title'), link: l, proof: q('proof'), going: going, cw: cw, need: need };
  }
  function degrees() {
    SETS.forEach(function (t) {
      var x = thesis(t); if (!x) return;
      if (x.proof) x.proof.parentNode.hidden = x.going || !/^(Coursework|Mixed|Unknown)/.test(x.mode.value);
      x.month.parentNode.hidden = x.going;
      // Nothing to prove yet for a degree in progress (asked for by Ron, 1 Jan 2027). Files in a hidden box are not sent.
      var att = $('[data-att="' + t + '"]', $('#pp-form')), note = att.parentNode.querySelector('.pp-ev-note'); att.hidden = x.going; if (note) note.hidden = x.going;
      $('[data-mode-req]', x.mode.parentNode).hidden = !!x.status && x.status.value !== 'Completed';
      x.year.parentNode.firstChild.data = x.going ? 'Expected year of completion' : 'Year completed';
      x.title.parentNode.firstChild.data = x.going ? 'Thesis title or research topic, if known' : 'Thesis title';
      x.title.parentNode.hidden = x.cw; x.link.parentNode.hidden = x.going || x.cw;
      $('[data-lab]', x.link.parentNode).textContent = 'Thesis link or DOI' + (x.need ? ' (or attach evidence below)' : '');
    });
    evNames();
  }
  var MAX = 100 * 1048576, TYPES = { cv: /\.(pdf|docx?)$/i, photo: /\.(jpe?g|png|webp)$/i };
  function fileFault(i) {
    var x = i.files[0]; if (!x) return '';
    var n = i.dataset.file === 'cv' ? 'CV' : 'photo';
    if (x.size > MAX) return 'The ' + n + ' is larger than 100 MB, so it was not accepted. Please choose a smaller file.';
    if (!x.size) return 'The ' + n + ' file is empty. Please choose another file.';
    return TYPES[i.dataset.file].test(x.name) ? '' : i.dataset.file === 'cv' ? 'The CV must be a PDF or Word file.' : 'The photo must be a JPG, PNG or WebP image.';
  }
  function evFault(x) { return !x ? '' : !EV_TYPES.test(x.name) ? 'Evidence must be a PDF, JPG or PNG file.' : x.size > EV_MAX ? 'This file is larger than 25 MB, so it was not accepted. Please choose a smaller file.' : x.size ? '' : 'This file is empty. Please choose another file.'; }
  $('#pp-form').addEventListener('input', function (e) { if (e.target.matches('[data-att-n]')) attCount(e.target); else if (/^(f-given|f-surname)$/.test(e.target.id) || /_(degree|year)$/.test(e.target.dataset.f || '')) evNames(); });
  $('#pp-form').addEventListener('change', function (e) {
    if (e.target.matches('[data-att-n]')) attCount(e.target, true);
    if (/_(month|level)$/.test(e.target.dataset.f || '')) evNames();
    if (e.target.dataset.ev) {
      var evBad = evFault(e.target.files[0]), evOld = $('.pp-file-err', e.target.closest('.pp-att-row')); if (evOld) evOld.remove();
      if (evBad) { e.target.value = ''; e.target.insertAdjacentHTML('afterend', '<span class="pp-file-err" role="alert">' + evBad + '</span>'); }
      evNames();
    }
    fail($('#f-err'), '');
    if (e.target.dataset.topic) topics();
    if (!FJI && e.target.dataset.f === 'indigenous') sides();
    if (FJI && /^(indigenous|mother)$/.test(e.target.dataset.f)) { var at = e.target.dataset.f; vanua(); topics(); $('[data-f="' + at + '"]', this).focus(); }
    if (e.target.name === 'pp-home') homePick(e.target.value, e.target.checked);
    if (e.target.hasAttribute('data-eth') || e.target.dataset.f === 'father_pacific') ethnicity();
    if (e.target.matches('[data-land]')) { var own = e.target.parentNode.nextElementSibling; own.hidden = e.target.value !== '+'; if (!own.hidden) $('input', own).focus(); }
    if (COUNTRY === 'FSM' && /^[pm][01]$/.test(e.target.dataset.f)) fsmPlace(this, e.target.dataset.f);
    var lf = /^(retired|deceased)(_year)?$/.exec(e.target.dataset.f || '');
    if (lf) { var ans = $('[data-f="' + lf[1] + '"]', this), yr = $('[data-f="' + lf[1] + '_year"]', this); if (lf[2] && yr.value.trim() && !ans.value) ans.value = 'Yes'; yr.parentNode.hidden = ans.value === 'No'; }
    if (/^pos\d_now$/.test(e.target.dataset.f)) posYears(e.target.closest('.pp-pos'));
    if (/^[md]\d?_(mode|status)$/.test(e.target.dataset.f)) degrees();
    if (e.target.dataset.file) {
      var bad = fileFault(e.target), old = $('.pp-file-err', e.target.parentNode); if (old) old.remove();
      if (bad) { e.target.value = ''; e.target.insertAdjacentHTML('afterend', '<span class="pp-file-err" role="alert">' + bad + '</span>'); }
    }
    var s = e.target.dataset.origin;
    if (s) this.querySelectorAll('[data-f^="' + s + '"]').forEach(function (i) { if (new RegExp('^' + s + '\\d$').test(i.dataset.f)) { i.disabled = !!e.target.value; i.value = e.target.value; if (i.matches('[data-land]')) i.parentNode.nextElementSibling.hidden = true; } });
    if (s && COUNTRY === 'FSM' && !e.target.value) fsmPlace(this, s + '0');
  });
  $('#pp-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var f = this, full = !!$('#f-given'), err = $('#f-err'), btn = $('button[type=submit]', f), fields = {};
    f.querySelectorAll('[data-f]').forEach(function (i) { if (i.value.trim() && i.value !== '+' && !i.closest('[hidden], fieldset:disabled')) fields[i.dataset.f] = i.value.trim(); });
    var eth = [].filter.call(f.querySelectorAll('[data-eth]:checked'), function (i) { return !i.closest('[hidden]'); }).map(function (i) { return i.value; });
    if (eth.length) fields.ethnicity = eth.join('; ');
    if (FJI && fields.indigenous) { var two = parents(); fields.indigenous = kin(); if (/^(iTaukei|Rotuman)$/.test(two[0])) fields.father = two[0]; else if (two[1] !== 'No') fields.mother = two[1]; }
    var none = answer() === NONE;
    if (fields.pacific) fields.indigenous = 'Other Pacific Islander';
    if (!full) SETS.forEach(function (t) { if (Object.keys(fields).some(function (k) { return k.indexOf(t + '_') === 0; })) fields[t + '_status'] = 'Completed'; });
    var files = [].map.call(f.querySelectorAll('[data-file]'), function (i) { return i.files[0] && { kind: i.dataset.file, name: i.files[0].name, size: i.files[0].size, blob: i.files[0] }; }).filter(Boolean);
    var proofs = [].filter.call(f.querySelectorAll('[data-ev]'), function (i) { return i.files[0] && !i.closest('[hidden]'); }).map(function (i) { return { kind: i.dataset.ev, name: evName(i), size: i.files[0].size, blob: i.files[0] }; }), filed = function (t) { return proofs.some(function (x) { return x.kind.split('_')[0] === t; }); };
    files = files.concat(proofs);
    if (!full) SETS.forEach(function (t) { if (filed(t)) fields[t + '_status'] = 'Completed'; });
    if (last.extra.other && full) fields.alt_names = last.extra.other;
    if (last.extra.university && full) fields.evidence = [fields.evidence, 'University given in the search: ' + last.extra.university + (last.extra.year ? ', ' + last.extra.year : '')].filter(Boolean).join('\n');
    var body = { action: 'submit', evidence: 1, rules: 2, kind: /^(progress|files|asked)$/.test(f.dataset.kind) ? 'correction' : f.dataset.kind, files: files.map(function (x) { return { kind: x.kind, name: x.name, size: x.size }; }), ref: full ? null : last.ref, country: COUNTRY, given: full ? $('#f-given').value.trim() : last.given, surname: full ? $('#f-surname').value.trim() : last.surname, fields: fields, relationship: $('#f-rel').value, name: $('#f-name').value.trim(), email: $('#f-email').value.trim(), website: $('#f-web').value };
    fail(err, '');
    if (full && (!body.given || !body.surname)) { fail(err, 'Enter the scholar’s first name and surname.'); $(body.given ? '#f-surname' : '#f-given').focus(); return; }
    if (!fields.indigenous) { fail(err, 'Answer the first question: ' + IDENTITY[COUNTRY]); $('[data-f="indigenous"]', f).focus(); return; }
    var miss = FJI && /^Part /.test(answer()) && !fields.father_pacific ? ['Answer whether the father is Indigenous to another Pacific Island country. Choose Don’t know if you do not know.', '[data-f="father_pacific"]'] :
      (eth.indexOf('Other Pacific Islander') > -1 || fields.father_pacific === 'Yes') && !fields.pacific ? ['Choose at least one Pacific Island country. The 1st one is ' + (fields.father_pacific ? 'the country the father is Indigenous to.' : 'the scholar database the scholar will primarily be in.'), '[data-home-open]'] :
      none && !eth.length && !fields.ethnicity_other ? ['Choose the scholar’s ethnicity. Prefer not to say is one of the choices.', '[data-eth]'] :
      none && !fields.pacific && !fields.resident ? ['Answer whether the scholar is a ' + (COUNTRY === 'HAW' ? '' : 'citizen or ') + 'permanent resident of ' + PLACE + '. Choose Don’t know if you do not know.', '[data-f="resident"]'] : null;
    if (miss) { fail(err, miss[0]); $(miss[1], f).focus(); return; }
    var side0 = needs('p') ? 'p' : needs('m') ? 'm' : '';
    if (side0 && !fields[side0 + '0']) {
      var tk = $('[data-topic="origins"]', f); if (tk) { tk.checked = true; topics(); }
      fail(err, side0 === 'p' ? 'Choose the father’s province. It is required for an iTaukei scholar.' : 'Choose the mother’s province. It is required for a Part iTaukei scholar.'); $('[data-f="' + side0 + '0"]', f).focus(); return;
    }
    if (full && !fields.gender) { fail(err, 'Choose the scholar’s gender.'); $('[data-f="gender"]', f).focus(); return; }
    for (var lk in LIFE) {
      var ly = fields[lk + '_year'];
      if (ly && (!/^(19|20)\d\d$/.test(ly) || +ly > new Date().getFullYear())) { fail(err, LIFE[lk] + ' should be a four-digit year, no later than this year.'); $('[data-f="' + lk + '_year"]', f).focus(); return; }
      if (ly && !fields[lk]) fields[lk] = 'Yes';
    }
    var bare = [].find.call(f.querySelectorAll('.pp-pos'), function (p) { var k = 'pos' + p.dataset.pos + '_'; return !p.closest('[hidden]') && Object.keys(fields).some(function (x) { return x.indexOf(k) === 0; }) && !fields[k + 'rank'] && !fields[k + 'lead'] && !fields[k + 'title']; });
    if (bare) { fail(err, 'Choose an academic rank or a leadership position for Position ' + bare.dataset.pos + ', or type the title.'); $('select', bare).focus(); return; }
    // On a scholar already recorded, iTaukei, Unsure or the country's first answer alone tells us nothing new; the other answers do.
    if (!full && ['iTaukei', 'Unsure', ANSWERS[0]].indexOf(fields.indigenous) > -1 && !Object.keys(fields).some(function (k) { return !/^(indigenous|father|mother|father_pacific)$/.test(k); }) && !files.length) { fail(err, 'Fill in at least one detail, or attach a CV or photo, before sending.'); return; }
    var typed = [].find.call(f.querySelectorAll('[data-land]'), function (x) { return x.value === '+' && !x.closest('[hidden], fieldset:disabled') && !fields[x.dataset.f]; });
    if (typed) { fail(err, 'Type the name' + (/^[pm]\d$/.test(typed.dataset.f) ? '' : ' of the country') + ', or choose one from the list.'); $('input', typed.closest('.pp-land')).focus(); return; }
    var LINK = /^(https?:\/\/\S+\.\S+|(doi\.org\/|doi:\s*)?10\.\d{4,}\/\S+)$/i;
    for (var t of SETS) {
      var x = thesis(t), v = fields[t + '_link'];
      if (x && x.proof && fields[t + '_proof'] && !LINK.test(fields[t + '_proof'])) { fail(err, 'The link to evidence should start with https://'); x.proof.focus(); return; }
      if (!x) continue;
      var deg = t[0] === 'm' ? 'Master’s' : 'PhD', att = $('[data-att="' + t + '"]', f);
      if (!fields[t + '_status'] && (filed(t) || Object.keys(fields).some(function (k) { return k.indexOf(t + '_') === 0; }))) { fail(err, 'Choose the status of the ' + deg + ', for example Completed or In progress.'); x.status.focus(); return; }
      if (fields[t + '_status'] === 'Completed' && !fields[t + '_mode']) { fail(err, 'Choose whether the ' + deg + ' was by coursework or by thesis. Choose Unknown if you do not know.'); x.mode.focus(); return; }
      if (fields[t + '_status'] === 'Completed' && !v && !fields[t + '_proof'] && !filed(t)) { fail(err, 'Evidence is required for a completed ' + deg + '. Add a link to it, or attach at least one file.'); (x.link.closest('[hidden]') ? x.proof.closest('[hidden]') ? $('[data-ev]', att) : x.proof : x.link).focus(); return; }
      if (v && !LINK.test(v)) { fail(err, 'The thesis link should start with https:// or be a DOI.'); x.link.focus(); return; }
    }
    if (!body.relationship) { fail(err, 'Choose your relationship to this postgraduate.'); $('#f-rel').focus(); return; }
    if (!body.name) { fail(err, 'Enter your name.'); $('#f-name').focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) { fail(err, 'Enter your email address.'); $('#f-email').focus(); return; }
    btn.disabled = true; btn.textContent = 'Sending';
    try {
      var r = await call(body);
      if (r.status !== 'ok') { fail(err, r.reason || trouble); return; }
      closeForm(); $('#q-given').value = ''; $('#q-surname').value = '';
      box('is-yes', 'THANK YOU', '<p>Your information about <strong>' + esc(body.given + ' ' + body.surname) + '</strong> has been received and will be checked before anything is added to the database.</p><div id="pp-up"></div><button type="button" class="pp-btn pp-btn--quiet" id="pp-next">Search for another scholar</button>');
      if (files.length) sendFiles(r, files, $('#pp-up'));
      $('#pp-next').addEventListener('click', again);
      $('#pp-result').scrollIntoView({ block: 'center' }); $('#pp-result').focus({ preventScroll: true });
    } catch (_) { fail(err, trouble); }
    finally { btn.disabled = false; btn.textContent = 'Send for review'; }
  });

  /* Files go straight to private storage, through addresses that work once and only for this submission.
     A large file is sent in parts. A failed upload can be tried again without sending the form twice. */
  function put(part, onProgress) {
    return new Promise(function (ok, no) {
      var x = new XMLHttpRequest(); x.open('PUT', part.url); x.setRequestHeader('Content-Type', part.type);
      x.upload.onprogress = function (e) { onProgress(e.loaded); };
      x.onload = function () { x.status < 300 || /Duplicate|already exists/i.test(x.responseText) ? ok() : no(new Error(x.status)); }; x.onerror = no; x.send(part.blob);
    });
  }
  async function sendFiles(r, files, el) {
    var NAME = new Proxy({ cv: 'CV', photo: 'Photo' }, { get: function (o, k) { return o[k] || 'Evidence'; } }), parts = [], total = 0;
    (r.uploads || []).forEach(function (u) {
      var file = files.find(function (x) { return x.kind === u.kind; }); total += file.size;
      u.urls.forEach(function (url, i) { parts.push({ url: url, type: u.type, blob: file.blob.slice(i * r.part, (i + 1) * r.part, u.type) }); });
    });
    if (!parts.length) { el.innerHTML = '<p class="pp-err" role="alert">Your details were received, but the file could not be accepted just now. Please email it to <a href="mailto:ronvave@hawaii.edu">ronvave@hawaii.edu</a>.</p>'; return; }
    var leave = function (e) { e.preventDefault(); }; addEventListener('beforeunload', leave);
    el.innerHTML = '<p role="status">Uploading. Please keep this page open.</p><progress max="100" value="0"></progress>';
    var bar = $('progress', el), next = $('#pp-next'), done = 0; next.disabled = true;
    try {
      for (var p of parts) { if (!p.sent) await put(p, function (n) { bar.value = 100 * (done + n) / total; }); p.sent = true; done += p.blob.size; }
      var v = await call({ action: 'files', id: r.id });
      if (v.status !== 'ok') throw 0;
      el.innerHTML = files.map(function (x) { return v.received.indexOf(x.kind) >= 0 ? '<p class="pp-got">' + NAME[x.kind] + ' received: ' + esc(x.name) + '</p>' : '<p class="pp-err" role="alert">' + NAME[x.kind] + ' not accepted: ' + esc(x.name) + ' is not a file we can open. Please email it to <a href="mailto:ronvave@hawaii.edu">ronvave@hawaii.edu</a>.</p>'; }).join('');
    } catch (_) {
      el.innerHTML = '<p class="pp-err" role="alert">Your details were received, but the upload did not finish.</p><p><button type="button" class="pp-btn">Try the upload again</button></p>';
      $('button', el).addEventListener('click', function () { sendFiles(r, files, el); });
    } finally { next.disabled = false; removeEventListener('beforeunload', leave); }
  }

  /* The site bar hides 2 seconds after the page loads. Moving the pointer to the top edge, or tabbing to its links, brings it back. */
  (function () {
    var bar = $('.site-header'), t, leaving = false; if (!bar) return;
    bar.classList.add('pp-bar');
    var busy = function () { return bar.matches(':hover') || !!bar.querySelector(':focus-visible'); };
    function rest() { clearTimeout(t); leaving = true; t = setTimeout(function () { leaving = false; if (!busy()) bar.classList.remove('pp-bar--peek'); }, 500); }
    function away() {
      if (busy()) bar.classList.add('pp-bar--peek');
      bar.style.setProperty('--bar-h', bar.offsetHeight + 'px'); bar.classList.add('pp-bar--away');
    }
    function peek() { clearTimeout(t); leaving = false; bar.classList.add('pp-bar--peek'); }
    document.addEventListener('mousemove', function (e) { if (e.clientY <= 10 && bar.classList.contains('pp-bar--away')) peek();
      else if (e.clientY > bar.offsetHeight && bar.classList.contains('pp-bar--peek') && !leaving) rest(); }); // a quick pass never enters the bar itself
    document.documentElement.addEventListener('mouseleave', rest);
    bar.addEventListener('mouseenter', peek); bar.addEventListener('mouseleave', rest);
    bar.addEventListener('focusin', peek); bar.addEventListener('focusout', rest);
    var go = function () { setTimeout(away, 2000); };
    if (document.readyState === 'complete') go(); else addEventListener('load', go);
  })();

  /* A shared link opens the same search. */
  var q = new URLSearchParams(location.search);
  if (q.get('given') && q.get('surname')) {
    $('#q-given').value = q.get('given').slice(0, 120); $('#q-surname').value = q.get('surname').slice(0, 120);
    var need = (q.get('need') || '').split(',').filter(function (t) { return t === 'm' || t === 'd'; });
    search({}, $('#pp-search .pp-btn')).then(function () {
      if (!need.length || !last.ref || last.people.length > 1) return;
      form('asked'); need.forEach(function (t) { $('[data-topic="' + t + '"]').checked = true; }); topics();
      $('#pp-form').scrollIntoView({ block: 'start' });
    });
  }
})();
