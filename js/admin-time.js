/* One date style for every Supabase Admin: "Tue, 22nd Dec 2026, 6.52pm", in the viewer's own time zone. */
(function (root) {
  'use strict';
  var DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function ordinal(n) { var t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ({1:'st',2:'nd',3:'rd'}[n % 10] || 'th')); }
  // Returns {at:Date, timed:Boolean}, or null when the text is not a date.
  function parse(v) {
    if (v instanceof Date || typeof v === 'number') { var g = new Date(v); return isNaN(g) ? null : {at:g, timed:true}; }
    var s = String(v == null ? '' : v).trim(), m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/), d;
    if (m) { d = new Date(+m[1], +m[2] - 1, +m[3]); return isNaN(d) ? null : {at:d, timed:false}; }
    m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(UTC|Z|[+-]\d{2}:?\d{2})?$/i);
    if (!m) return null;
    // Times saved without a zone are Hawaiʻi time (UTC-10, no daylight saving).
    var z = !m[3] ? '-10:00' : /^(UTC|Z)$/i.test(m[3]) ? 'Z' : m[3].replace(/^(.\d{2}):?(\d{2})$/, '$1:$2');
    d = new Date(m[1] + 'T' + m[2] + z);
    return isNaN(d) ? null : {at:d, timed:true};
  }
  function format(v) {
    var p = parse(v); if (!p) return v == null ? '' : String(v);
    var d = p.at, h = d.getHours(), mm = d.getMinutes();
    return DAYS[d.getDay()] + ', ' + ordinal(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() +
      (p.timed ? ', ' + (h % 12 || 12) + '.' + (mm < 10 ? '0' : '') + mm + (h < 12 ? 'am' : 'pm') : '');
  }
  function zone() {
    try { return new Intl.DateTimeFormat('en-US', {timeZoneName:'short'}).formatToParts(new Date()).filter(function (x) { return x.type === 'timeZoneName'; })[0].value; }
    catch (_) { return 'local time'; }
  }
  var api = {parse:parse, format:format, zone:zone};
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.AdminTime = api;
})(typeof window !== 'undefined' ? window : globalThis);
