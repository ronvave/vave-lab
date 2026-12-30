/* Talks to the Fiji Admin service only. The password stays in this page's memory and is gone on reload. */
(function () {
  'use strict';
  var URL_ = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/fiji-admin', pw = '';
  async function call(request) {
    if (!pw) throw new Error('Please log in again.');
    var res = await fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ password: pw, request: request }) });
    try { return await res.json(); } catch (_) { return { status: 'error', reason: 'unexpected reply (' + res.status + ')' }; }
  }
  // Find postgraduate submissions (Fiji) use the same password but their own service.
  async function pasifika(request) {
    if (!pw) throw new Error('Please log in again.');
    var res = await fetch('https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/pasifika-postgrads-review', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ password: pw, request: request }) });
    try { return await res.json(); } catch (_) { return { status: 'error', reason: 'unexpected reply (' + res.status + ')' }; }
  }
  // Deleting a position and bringing it back also use the same password and their own service.
  async function positions(request) {
    if (!pw) throw new Error('Please log in again.');
    var res = await fetch('https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/country-positions', { method: 'POST', cache: 'no-store', body: JSON.stringify({ country: 'fiji', secret: pw, request: request }) });
    try { return await res.json(); } catch (_) { return { status: 'error' }; }
  }
  window.adminWriteback = {
    call: call, pasifika: pasifika, positions: positions,
    getOwnerKey: function () { return pw; }, // for js/admin-scholar-links.js only; bridge.js keeps getSecret blank on purpose
    setPassword: function (v) { pw = v; }, clear: function () { pw = ''; }, isConfigured: function () { return !!pw; },
    loadAll: function () { return call({ action: 'loadAll' }); },
    readScholar: function (id) { return call({ action: 'readScholar', scholarId: id }); },
    readRows: function (ws, id) { return call({ action: 'readRows', worksheet: ws, scholarId: id }); },
    readWebProfile: function (id) { return call({ action: 'readWebProfile', scholarId: id }); },
    importWebProfile: function (rows, done) { return call({ action: 'importWebProfile', rows: rows, done: done }); },
    readChangeLog: function () { return call({ action: 'readChangeLog' }); },
    write: function (changes, opts) {
      return call({ action: 'write', dryRun: !!(opts && opts.dryRun), changes: changes.map(function (c) { return Object.assign({}, c, { recordId: c.rowNumber }); }) });
    }
  };
})();
