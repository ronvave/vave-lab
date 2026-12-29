/* Fiji Admin: sends the real queue and form screens to the database, and replaces browser pop-ups with in-page ones. */
(function () {
  'use strict';
  var W = window.adminWriteback, FAKE = 'https://script.google.com/fiji-admin', realFetch = window.fetch.bind(window);
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  // Times are stored in UTC and shown in this computer's time zone.
  function local(v) {
    if (typeof v === 'string') {
      if (!/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v)) return v;
      var d = new Date(v); return isNaN(d) ? v : d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    }
    if (Array.isArray(v)) return v.map(local);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).forEach(function (k) { o[k] = local(v[k]); }); return o; }
    return v;
  }
  async function call(req) {
    delete req.secret; delete req.clientTs;
    var raw = await W.call(req), out = local(raw);
    if (/^(submit|resolve|approve|ban|createOwner)/.test(req.action) && out && out.status === 'ok') {
      if (req.action === 'submitNewsStory') FT.newsStale = true;
      badges(); if (FT.changed) FT.changed(req);
    }
    return out;
  }
  window.fetch = async function (url, opts) {
    var u = String(url && url.url || url), json = function (o) { return new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
    if (u.indexOf('data/public-submit-endpoint.json') >= 0) return json({ endpoint: FAKE });
    if (u.indexOf(FAKE) !== 0) return realFetch(url, opts);
    return json(await call(opts && opts.body ? JSON.parse(opts.body) : Object.fromEntries(new URL(u).searchParams)));
  };
  W.getEndpoint = function () { return FAKE; }; W.getSecret = function () { return ''; };
  W.readNewsSubmissions = function (s) { return call({ action: 'readNewsSubmissions', status: s }); };
  W.previewNewsLink = function (u, s) { return call({ action: 'previewNewsLink', url: u, scholars: s }); };
  W.resolveNewsSubmission = function (id, d, story, notes) { return call({ action: 'resolveNewsSubmission', submissionId: id, decision: d, story: story, reviewNotes: notes }); };
  W.newsService = function (code, request) { return call(request); };
  W.reviewQueueCounts = function () { return call({ action: 'reviewQueueCounts' }); };

  function badges() {
    return W.reviewQueueCounts().then(function (r) {
      if (r.status !== 'ok') return;
      [['#scholar-submission-badge', r.profiles], ['#geo-submission-badge', r.locations], ['#ea-badge', r.requests]].forEach(function (x) { var b = document.querySelector(x[0]); if (b) { b.textContent = x[1]; b.style.display = x[1] ? 'inline-block' : 'none'; } });
      var n = document.querySelector('.tonga-submission-badge'); if (n) { n.textContent = r.news; n.hidden = !r.news; }
    }).catch(function () {});
  }
  function ask(text, kind, value) {
    return new Promise(function (done) {
      var d = document.createElement('dialog'), p = document.createElement('p'), row = document.createElement('div'), inp = null, res = kind === 'alert' ? undefined : kind === 'prompt' ? null : false;
      d.className = 'ft-dialog'; p.textContent = text; d.appendChild(p);
      if (kind === 'prompt') { inp = document.createElement('textarea'); inp.rows = 3; inp.value = value || ''; inp.setAttribute('aria-label', text); d.appendChild(inp); }
      row.className = 'ft-row'; d.appendChild(row);
      function b(t, cls, v) { var x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.className = cls; x.onclick = function () { res = v(); d.close(); }; row.appendChild(x); return x; }
      if (kind !== 'alert') b('Cancel', 'btn-secondary', function () { return res; });
      var ok = b(kind === 'confirm' ? 'Continue' : 'OK', 'btn-primary', function () { return kind === 'prompt' ? inp.value : kind === 'alert' ? undefined : true; });
      d.addEventListener('close', function () { d.remove(); done(res); });
      document.body.appendChild(d); d.showModal(); (inp || ok).focus();
    });
  }
  function square(dataUrl) {
    return new Promise(function (ok, bad) {
      var im = new Image();
      im.onerror = function () { bad(new Error('The photo could not be opened.')); };
      im.onload = function () {
        var c = document.createElement('canvas'), s = Math.min(im.naturalWidth, im.naturalHeight), x = c.getContext('2d'); c.width = c.height = 400;
        x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 400); x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 400, 400); ok(c.toDataURL('image/jpeg', 0.9));
      };
      im.src = dataUrl;
    });
  }
  // Submitted files are always downloaded, never opened inside this page.
  async function download(req) {
    try {
      var f = await call(req); if (f.status !== 'ok') throw new Error(f.reason || f.status);
      var bin = atob(f.data), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      var l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([a], { type: 'application/octet-stream' })); l.download = f.name || 'file'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 10000);
    } catch (e) { FT.alert('The file could not be downloaded: ' + e.message); }
  }
  var FT = window.FT = { call: call, badges: badges, square: square, download: download, newsStale: false,
    confirm: function (t) { return ask(t, 'confirm'); }, prompt: function (t, v) { return ask(t, 'prompt', v); }, alert: function (t) { return ask(t, 'alert'); } };
})();
