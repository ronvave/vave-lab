/*
 * Admin "Edit Access Requests" tab (Fiji pilot).
 * Requests come from the Request edit access form on the dashboard. Approving
 * creates a private, single-use link that expires after 7 days. The link is
 * shown here once (only a hash is stored). Contact details are deleted when a
 * request is declined, cancelled, used, expired or closed.
 */
(function () {
  'use strict';
  var rowsById = {}, view = 'Waiting', freshLinks = {};
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function endpoint() { return window.adminWriteback && window.adminWriteback.getEndpoint ? window.adminWriteback.getEndpoint() : ''; }
  function secret() { return window.adminWriteback && window.adminWriteback.getSecret ? window.adminWriteback.getSecret() : ''; }
  async function apiGet(action, extra) {
    var q = new URLSearchParams(Object.assign({ action: action, secret: secret(), clientTs: String(Date.now()) }, extra || {}));
    var r = await fetch(endpoint() + '?' + q.toString(), { cache: 'no-store' }), j = await r.json();
    if (!j || j.status !== 'ok') throw new Error(j && (j.error || j.reason || j.status) || 'Request failed');
    return j;
  }
  async function apiPost(body) {
    var r = await fetch(endpoint(), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ secret: secret(), clientTs: Date.now() }, body)) });
    var j = await r.json();
    if (!j || j.status !== 'ok') throw new Error(j && (j.error || j.reason || j.status) || 'Request failed');
    return j;
  }
  function isEmail(c) { return /@/.test(String(c || '')); }
  function mask(c) {
    c = String(c || ''); if (!c) return '(deleted)';
    if (isEmail(c)) { var p = c.split('@'); return p[0].charAt(0) + '\u00b7\u00b7\u00b7\u00b7@' + p[1]; }
    var d = c.replace(/\s+/g, ''); return d.slice(0, 4) + ' \u00b7\u00b7\u00b7\u00b7\u00b7\u00b7' + d.slice(-2);
  }
  function fmt(ts) {
    var d = new Date(String(ts || '').replace(' ', 'T')); if (isNaN(d)) return esc(ts);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
  }
  function day(ts) { var d = new Date(String(ts || '').replace(' ', 'T')); return isNaN(d) ? esc(ts) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }

  var STYLE = [
    '#tab-edit-access .ea-tabs{display:flex;gap:8px;margin:6px 0 16px}',
    '#tab-edit-access .ea-tab{border:1px solid #c4c4cc;border-radius:999px;padding:6px 14px;font-size:13.5px;font-weight:600;background:#fff;color:#18181b;cursor:pointer}',
    '#tab-edit-access .ea-tab.on{background:#062f35;color:#fff;border-color:#062f35}',
    '#tab-edit-access .ea-cnt{background:#b23a48;color:#fff;border-radius:999px;padding:0 7px;font-size:12px;margin-left:6px}',
    '#tab-edit-access .ea-card{border:1px solid #d4d4d8;border-radius:12px;padding:14px 16px;margin-bottom:14px;background:#fff;color:#18181b}',
    '#tab-edit-access .ea-card.ok{border-color:#86efac}',
    '#tab-edit-access .ea-ch{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}',
    '#tab-edit-access .ea-ch b{font-size:16px}',
    '#tab-edit-access .ea-st{border-radius:999px;font-size:12px;font-weight:700;padding:3px 10px;white-space:nowrap}',
    '#tab-edit-access .st-wait{background:#fef3c7;color:#78350f}#tab-edit-access .st-ok{background:#dcfce7;color:#14532d}#tab-edit-access .st-closed{background:#e5e7eb;color:#18181b}',
    '#tab-edit-access .ea-kv{display:grid;grid-template-columns:150px 1fr 150px 1fr;gap:6px 12px;font-size:13.5px}',
    '#tab-edit-access .ea-kv>span:nth-child(odd){font-weight:600}',
    '#tab-edit-access .ea-quote{background:#faf7ef;border-left:3px solid #976533;padding:8px 10px;font-size:13.5px;margin:10px 0;border-radius:4px;white-space:pre-wrap}',
    '#tab-edit-access .ea-linkbox{display:flex;gap:10px;align-items:center;background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:9px 12px;font-size:13.5px;margin-top:8px}',
    '#tab-edit-access .ea-mono{font-family:monospace;background:#fff;border:1px solid #c4c4cc;border-radius:6px;padding:5px 8px;flex:1;word-break:break-all;font-size:12.5px}',
    '#tab-edit-access .ea-act{display:flex;justify-content:flex-end;gap:10px;margin-top:12px}',
    '#tab-edit-access .ea-b{border-radius:8px;padding:8px 14px;font-weight:600;font-size:13.5px;border:1px solid #a1a1aa;background:#fff;color:#18181b;cursor:pointer}',
    '#tab-edit-access .ea-b.approve{background:#1f8a4c;color:#fff;border-color:#1f8a4c}',
    '#tab-edit-access .ea-b.decline{color:#b23a48;border-color:#b23a48}',
    '#tab-edit-access .ea-show{color:#0b4a8a;cursor:pointer;margin-left:6px;text-decoration:underline;background:none;border:0;font:inherit;padding:0}',
    '#tab-edit-access .ea-small{font-size:12.5px;margin-top:6px;color:#18181b}'
  ].join('\n');

  function statusPill(r) {
    if (r.Status === 'Waiting') return '<span class="ea-st st-wait">Waiting \u00b7 received ' + fmt(r['Received At']) + '</span>';
    if (r.Status === 'Approved') return '<span class="ea-st st-ok">Approved \u00b7 link active until ' + day(r['Link Expires At']) + '</span>';
    var when = r.Status === 'Used' ? r['Link Used At'] : r['Reviewed At'] || r['Link Expires At'];
    return '<span class="ea-st st-closed">' + esc(r.Status) + (when ? ' \u00b7 ' + day(when) : '') + '</span>';
  }

  function cardHtml(r) {
    var id = r['Request ID'], contact = r['Contact (deleted when closed)'], link = freshLinks[id];
    var scholarStatus = (r.deceased ? 'Deceased \u00b7 family permission required' : 'Living') + (r.deceased ? '' : (r.hasOrcid ? ' \u00b7 ORCID on profile' : ' \u00b7 no ORCID on profile'));
    var h = '<article class="ea-card' + (r.Status === 'Approved' ? ' ok' : '') + '" data-ea-card="' + esc(id) + '">' +
      '<div class="ea-ch"><b>' + esc(r['Scholar Name']) + ' <span style="font-weight:400">' + esc(r['Scholar ID']) + '</span></b>' + statusPill(r) + '</div>' +
      '<div class="ea-kv"><span>Requested by</span><span>' + esc(r['Requester Name']) + '</span><span>Relationship</span><span>' + esc(r.Relationship) + '</span>' +
      (/^\[Personal email\]/.test(r['Helps Confirm'] || '') ? '<span>Email type</span><span style="grid-column:2/5"><b style="color:#9a3412">Personal email, not institutional.</b> Check the explanation below before approving.</span>' : '') +
      '<span>Send link to</span><span><span data-ea-contact="' + esc(id) + '">' + esc(mask(contact)) + '</span>' + (contact ? '<button type="button" class="ea-show" data-ea-show="' + esc(id) + '">show</button>' : '') + '</span>' +
      '<span>Scholar status</span><span>' + esc(scholarStatus) + '</span></div>' +
      '<div class="ea-quote"><strong>Wants to update:</strong> ' + esc(r['What To Update']) + '</div>' +
      '<div class="ea-kv">' + (r['Helps Confirm'] ? '<span>Helps confirm</span><span style="grid-column:2/5">' + esc(r['Helps Confirm']) + '</span>' : '') +
      '<span>Agreement ticked</span><span>' + esc(r.Agreement || 'Yes') + '</span><span>Other requests</span><span>' + (r.otherRequests ? r.otherRequests + ' for this scholar' : 'None for this scholar') + '</span>' +
      (r['Admin Note'] ? '<span>Admin note</span><span style="grid-column:2/5">' + esc(r['Admin Note']) + '</span>' : '') + '</div>';
    if (r.Status === 'Waiting') {
      h += '<div class="ea-act"><button type="button" class="ea-b" data-ea-ask="' + esc(id) + '">Ask a question</button><button type="button" class="ea-b decline" data-ea-decline="' + esc(id) + '">Decline</button><button type="button" class="ea-b approve" data-ea-approve="' + esc(id) + '">Approve and email link</button></div>';
    } else if (r.Status === 'Approved') {
      h += link
        ? '<div class="ea-linkbox"><span class="ea-mono">' + esc(link.link) + '</span><button type="button" class="ea-b" data-ea-copy="' + esc(id) + '">Copy link</button><button type="button" class="ea-b" data-ea-copymsg="' + esc(id) + '">Copy email text</button></div>' +
          '<p class="ea-small">' + (link.emailed ? '<b style="color:#14532d">Emailed to ' + esc(link.to || 'the requester') + ' from your Google account.</b> You do not need to send it yourself. ' : '<b style="color:#9a3412">The email could not be sent' + (link.err ? ' (' + esc(link.err) + ')' : '') + '.</b> Send this to ' + esc(r['Requester Name']) + ' yourself with Copy email text. ') + 'It opens the verified Update info form for this scholar only, works once, and expires on ' + day(r['Link Expires At']) + '. This is the only time the link is shown. Their submission comes back to Scholar Update Submissions and the Change Log.</p>'
        : '<p class="ea-small">The private link was shown once when you approved this request. If it was lost, cancel this link and ask the person to send a new request.</p>';
      h += '<div class="ea-act"><button type="button" class="ea-b decline" data-ea-cancel="' + esc(id) + '">Cancel link</button></div>';
    }
    return h + '</article>';
  }

  function message(r, link) {
    var first = String(r['Requester Name'] || '').split(/\s+/)[0] || 'there';
    return 'Bula ' + first + ',\n\nThank you for your request to update the profile of ' + r['Scholar Name'] + ' on the Fiji Scholar Dashboard. Here is your private link:\n\n' + link.link +
      '\n\nThe link works once and expires on ' + day(link.expires) + '. It opens the full Update info form, including the family and home-place details we hold. Your changes are reviewed by the Country collaboration team before they appear on the dashboard.\n\nVinaka vakalevu,\nRon Vave\nVave Lab';
  }

  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); var t = btn.textContent; btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = t; }, 1400); }
    catch (_) { prompt('Copy this:', text); }
  }

  function wire() {
    document.querySelectorAll('[data-ea-show]').forEach(function (b) { b.onclick = function () { var r = rowsById[b.dataset.eaShow]; $('[data-ea-contact="' + CSS.escape(b.dataset.eaShow) + '"]').textContent = r['Contact (deleted when closed)']; b.remove(); }; });
    document.querySelectorAll('[data-ea-ask]').forEach(function (b) { b.onclick = function () {
      var r = rowsById[b.dataset.eaAsk], c = r['Contact (deleted when closed)'];
      if (isEmail(c)) location.href = 'mailto:' + encodeURIComponent(c) + '?subject=' + encodeURIComponent('Your request to update ' + r['Scholar Name'] + '\u2019s profile');
      else copy(c, b);
    }; });
    document.querySelectorAll('[data-ea-decline]').forEach(function (b) { b.onclick = function () { resolve(b.dataset.eaDecline, 'decline', 'Decline this request? The requester\u2019s contact details will be deleted.'); }; });
    document.querySelectorAll('[data-ea-cancel]').forEach(function (b) { b.onclick = function () { resolve(b.dataset.eaCancel, 'cancel', 'Cancel this link? It will stop working straight away and the contact details will be deleted.'); }; });
    document.querySelectorAll('[data-ea-approve]').forEach(function (b) { b.onclick = function () { approve(b.dataset.eaApprove, b); }; });
    document.querySelectorAll('[data-ea-copy]').forEach(function (b) { b.onclick = function () { copy(freshLinks[b.dataset.eaCopy].link, b); }; });
    document.querySelectorAll('[data-ea-copymsg]').forEach(function (b) { b.onclick = function () { var id = b.dataset.eaCopymsg; copy(message(rowsById[id], freshLinks[id]), b); }; });
  }

  async function approve(id, btn) {
    var r = rowsById[id];
    if (!confirm('Approve this request and email a private link to ' + r['Requester Name'] + ' so they can update ' + r['Scholar Name'] + '\u2019s profile?')) return;
    btn.disabled = true; btn.textContent = 'Creating and emailing link\u2026';
    try {
      var j = await apiPost({ action: 'resolveEditAccessRequest', requestId: id, decision: 'approve', reviewedBy: 'Ron Vave (admin)' });
      freshLinks[id] = { link: j.link, expires: j.expires, emailed: !!j.emailed, err: j.emailError || '', to: j.contact || '' };
      view = 'Approved'; await load(id);
    } catch (e) { btn.disabled = false; btn.textContent = 'Approve and email link'; alert('The link was not created: ' + e.message); }
  }

  async function resolve(id, decision, question) {
    if (!confirm(question)) return;
    var note = decision === 'decline' ? prompt('Optional note for the record (not sent to anyone):', '') : '';
    if (note === null) return;
    try { await apiPost({ action: 'resolveEditAccessRequest', requestId: id, decision: decision, note: note || '', reviewedBy: 'Ron Vave (admin)' }); delete freshLinks[id]; await load(); }
    catch (e) { alert('Not completed: ' + e.message); }
  }

  async function load(focusId) {
    var out = $('#ea-list'), label = $('#ea-state'); if (!out) return;
    label.textContent = 'loading\u2026';
    try {
      var j = await apiGet('readEditAccessRequests', { status: view }), rows = j.rows || [];
      rowsById = {}; rows.forEach(function (r) { rowsById[r['Request ID']] = r; });
      document.querySelectorAll('#tab-edit-access .ea-tab').forEach(function (t) { t.classList.toggle('on', t.dataset.eaView === view); });
      var wc = $('#ea-wait-count'); wc.textContent = j.counts.Waiting; wc.style.display = j.counts.Waiting ? 'inline' : 'none';
      setBadge(j.counts.Waiting);
      label.textContent = rows.length + ' request' + (rows.length === 1 ? '' : 's');
      out.innerHTML = rows.length ? rows.map(cardHtml).join('') : '<p class="meta">No requests in this view.</p>';
      wire();
      if (focusId) { var c = $('[data-ea-card="' + CSS.escape(focusId) + '"]'); if (c) c.scrollIntoView({ block: 'center' }); }
    } catch (e) { label.textContent = 'error'; out.innerHTML = '<div style="padding:12px;background:#fee2e2;color:#991b1b;border-radius:8px">' + esc(e.message) + '</div>'; }
  }

  function setBadge(n) { var b = $('#ea-badge'); if (b) { b.textContent = n; b.style.display = n ? 'inline-block' : 'none'; } }
  async function badge() { try { var j = await apiGet('readEditAccessRequests', { status: 'Waiting' }); setBadge(j.counts.Waiting); } catch (_) {} }

  function inject() {
    if ($('[data-tab="edit-access"]')) return;
    var tabs = $('.tabs'); if (!tabs) return;
    var st = document.createElement('style'); st.textContent = STYLE; document.head.appendChild(st);
    var btn = document.createElement('button');
    btn.className = 'tab-btn'; btn.dataset.tab = 'edit-access';
    btn.innerHTML = 'Edit Access Requests <span id="ea-badge" style="display:none;background:#b23a48;color:#fff;border-radius:999px;padding:1px 7px;margin-left:5px;font-size:.7rem"></span>';
    var before = tabs.querySelector('[data-tab="geo-submissions"]') || tabs.querySelector('[data-tab="changelog"]');
    tabs.insertBefore(btn, before || null);
    var panel = document.createElement('div');
    panel.className = 'tab-panel'; panel.id = 'tab-edit-access';
    panel.innerHTML = '<div class="card"><h2>Edit Access Requests</h2><p class="meta" style="color:#18181b">Requests from the Request edit access form on the Fiji dashboard. Approving creates a private, single-use link that expires after 7 days and emails it to the requester from your Google account. Full edit links you copy from the Share button also appear under Approved, so you can cancel them. Contact details are deleted when a request is closed.</p>' +
      '<div class="ea-tabs"><button type="button" class="ea-tab on" data-ea-view="Waiting">Waiting<span class="ea-cnt" id="ea-wait-count" style="display:none"></span></button><button type="button" class="ea-tab" data-ea-view="Approved">Approved, link active</button><button type="button" class="ea-tab" data-ea-view="Closed">Closed</button>' +
      '<button type="button" class="btn-secondary" id="ea-refresh" style="margin-left:auto">Refresh</button><span id="ea-state" class="row-count" style="color:#18181b"></span></div><div id="ea-list"></div></div>';
    var changelog = $('#tab-changelog');
    (changelog && changelog.parentNode ? changelog.parentNode : document.querySelector('main')).insertBefore(panel, changelog || null);
    btn.addEventListener('click', function () {
      document.querySelectorAll('.tab-btn').forEach(function (x) { x.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function (x) { x.classList.remove('active'); });
      btn.classList.add('active'); panel.classList.add('active'); load();
    });
    panel.querySelectorAll('[data-ea-view]').forEach(function (t) { t.onclick = function () { view = t.dataset.eaView; load(); }; });
    $('#ea-refresh').onclick = function () { load(); };
    setTimeout(badge, 1600);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(inject, 0); }); else setTimeout(inject, 0);
})();
