/*
 * Edit access on the country dashboard Update info form (Fiji pilot).
 *
 * 1. Adds a notice at the top of the Update info form explaining that family
 *    and home-place details on file are private, with two ways to verify:
 *    "Sign in with ORCID" (only when ORCID is switched on and the profile has
 *    an ORCID iD) and "Request edit access".
 * 2. Provides the Request edit access form. Requests go to the Admin
 *    "Edit Access Requests" queue through the Apps Script. The requester's
 *    contact is kept only in that queue and deleted when the request closes.
 *
 * Configure with data attributes on the script tag:
 *   data-update-page="fiji-scholar-update.html"
 *   data-endpoint-file="data/public-submit-endpoint.json"
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var UPDATE_PAGE = (me && me.dataset.updatePage) || 'fiji-scholar-update.html';
  var ENDPOINT_FILE = (me && me.dataset.endpointFile) || 'data/public-submit-endpoint.json';
  var RELS = ['I am this scholar', 'Spouse or partner', 'Son or daughter', 'Parent', 'Brother or sister', 'Grandchild', 'Other family member', 'Authorised representative'];
  var endpointPromise = null;

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function endpointInfo() {
    if (!endpointPromise) endpointPromise = fetch(ENDPOINT_FILE, { cache: 'no-store' }).then(function (r) { return r.json(); });
    return endpointPromise;
  }

  var css = document.createElement('style');
  css.id = 'edit-access-style';
  css.textContent = [
    '#db-submit-modal .ea-lock{border:2px dashed #976533;background:#fbf6ee;border-radius:10px;padding:14px 16px;margin:0 0 16px}',
    '#db-submit-modal .ea-lock h3{margin:0 0 6px;font-family:"DM Sans",system-ui,sans-serif;font-size:15px;font-weight:700;color:#5b3a17}',
    '#db-submit-modal .ea-lock p{margin:0 0 10px;font-size:14px;color:#18181b;line-height:1.45}',
    '#db-submit-modal .ea-lock .ea-small{font-size:13px;margin:8px 0 0}',
    '.ea-btns{display:flex;gap:10px;flex-wrap:wrap}',
    '.ea-btn{border-radius:8px;padding:9px 15px;font:inherit;font-weight:600;font-size:14px;border:1px solid transparent;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:7px}',
    '.ea-orcid{background:#a6ce39;color:#1a2e05}',
    '.ea-req{background:#fff;color:#5b3a17;border-color:#976533}',
    '.ea-primary{background:#062f35;color:#fff}.ea-primary[disabled]{opacity:.6;cursor:default}',
    '.ea-ghost{background:#fff;color:#b23a48;border-color:#b23a48}',
    '.ea-modal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:flex-start;justify-content:center;z-index:100001;overflow-y:auto;padding:32px 16px}',
    '.ea-modal.is-visible{display:flex}',
    '.ea-dialog{width:100%;max-width:640px;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:24px 28px;color:#18181b;font-family:inherit}',
    '.ea-dialog h2{font-family:"Cormorant Garamond",Georgia,serif;font-size:30px;font-weight:600;margin:0 0 4px}',
    '.ea-dialog .ea-sub{font-size:14.5px;margin:0 0 12px}',
    '.ea-note{background:#fef7e6;border-left:4px solid #d97706;padding:10px 12px;border-radius:6px;font-size:14px;color:#18181b;margin-bottom:14px}',
    '.ea-dialog fieldset{border:1px solid #d4d4d8;border-radius:10px;padding:10px 14px 14px;margin:0 0 14px}',
    '.ea-dialog legend{font-weight:700;font-size:15px;padding:0 6px}',
    '.ea-dialog label{display:block;font-size:13px;font-weight:600;margin:8px 0 4px}',
    '.ea-dialog input[type=text],.ea-dialog select,.ea-dialog textarea{box-sizing:border-box;width:100%;border:1px solid #c4c4cc;border-radius:7px;padding:9px 10px;font:inherit;font-size:14px;color:#18181b;background:#fff}',
    '.ea-dialog small{display:block;font-size:12.5px;color:#18181b;margin-top:5px}',
    '.ea-dialog .ea-agree{display:flex;gap:9px;align-items:flex-start;font-weight:500;font-size:14px;margin:0}',
    '.ea-dialog .ea-agree input{margin-top:3px}',
    '.ea-req-star{color:#b23a48}',
    '.ea-act{display:flex;justify-content:flex-end;gap:10px}',
    '.ea-err{background:#fdecee;border-left:4px solid #b23a48;padding:9px 12px;border-radius:6px;font-size:14px;color:#7f1d1d;margin-bottom:12px}',
    '.ea-done{background:#e7f6ec;border-left:4px solid #1f8a4c;padding:12px 14px;border-radius:6px;font-size:14.5px;color:#14532d;margin-bottom:14px}',
    '.ea-steps{margin:0 0 12px;padding-left:20px;font-size:14.5px;line-height:1.6}',
    '.ea-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}'
  ].join('\n');
  document.head.appendChild(css);

  // ------------------------------------------------ notice in Update info
  function currentScholar() {
    var modal = document.getElementById('db-submit-modal');
    var sid = String((modal && modal.dataset.scholarId) || '').toUpperCase();
    var name = (document.getElementById('db-sf-scholar-name') || {}).value || '';
    var orcid = (document.getElementById('db-sf-orcid-url') || document.querySelector('#db-submit-form [name="orcid_url"]') || {}).value || '';
    return { sid: sid, name: name, hasOrcid: /\d{4}-\d{4}-\d{4}-\d{3}[\dX]/i.test(orcid) };
  }

  function renderNotice() {
    var form = document.getElementById('db-submit-form');
    if (!form) return;
    var s = currentScholar();
    var box = form.querySelector('.ea-lock');
    if (!box) {
      box = document.createElement('div');
      box.className = 'ea-lock';
      form.insertBefore(box, form.firstElementChild);
    }
    var sub = document.getElementById('db-submit-modal-sub');
    if (sub && s.name) sub.textContent = 'Suggesting a correction for ' + s.name + '. Only the public details shown on the card are pre-filled.';
    endpointInfo().catch(function () { return {}; }).then(function (info) {
      var orcidOn = !!(info && info.orcidClientId) && s.hasOrcid && s.sid;
      box.innerHTML = '<h3>Family and home-place details on file are private and are not shown here.</h3>' +
        '<p>Are you this scholar or a family member? Verify to see and correct the family and home-place details we hold.</p>' +
        '<div class="ea-btns">' +
        (orcidOn ? '<a class="ea-btn ea-orcid" href="' + UPDATE_PAGE + '?sid=' + encodeURIComponent(s.sid) + '&orcid=1">Sign in with ORCID</a>' : '') +
        '<button type="button" class="ea-btn ea-req" data-ea-open>Request edit access</button></div>' +
        '<p class="ea-small">' + (orcidOn ? 'ORCID sign-in works when the ORCID iD matches this profile. ' : '') +
        'Family members' + (orcidOn ? ', and scholars without ORCID,' : ' and scholars') + ' can request a private edit link. You can still suggest public corrections below without verifying.</p>';
      box.querySelector('[data-ea-open]').onclick = function () { openRequest(s); };
    });
  }

  function watchModal() {
    var modal = document.getElementById('db-submit-modal');
    if (!modal) return;
    var wasVisible = false;
    new MutationObserver(function () {
      var vis = modal.classList.contains('is-visible');
      if (vis && !wasVisible) setTimeout(renderNotice, 120);
      wasVisible = vis;
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
  }

  // ------------------------------------------------ request form
  var reqModal = null, current = null, startedAt = 0;
  function buildRequest() {
    reqModal = document.createElement('div');
    reqModal.className = 'ea-modal';
    reqModal.setAttribute('role', 'dialog');
    reqModal.setAttribute('aria-modal', 'true');
    document.body.appendChild(reqModal);
    reqModal.addEventListener('click', function (e) { if (e.target === reqModal) closeRequest(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && reqModal.classList.contains('is-visible')) { e.stopImmediatePropagation(); closeRequest(); } }, true);
  }
  function closeRequest() { reqModal.classList.remove('is-visible'); }

  function openRequest(s) {
    if (!reqModal) buildRequest();
    current = s; startedAt = Date.now();
    reqModal.innerHTML = '<div class="ea-dialog"><h2>Request edit access</h2>' +
      '<p class="ea-sub">For <strong>' + esc(s.name) + '</strong>. Use this if you are the scholar or a family member and cannot sign in with ORCID.</p>' +
      '<div class="ea-note"><strong>How it works:</strong> the Vave Lab team checks each request. If approved, we send you a private link that opens this scholar\u2019s full Update info form. The link works once and expires after 7 days.</div>' +
      '<form novalidate><div class="ea-hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>' +
      '<fieldset><legend>About you</legend>' +
        '<label for="ea-name">Your full name <span class="ea-req-star">*</span></label><input type="text" id="ea-name" maxlength="160">' +
        '<label for="ea-rel">Relationship to this scholar <span class="ea-req-star">*</span></label><select id="ea-rel"><option value="">Select one\u2026</option>' + RELS.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '</select>' +
        '<label for="ea-contact">How should we send your link? <span class="ea-req-star">*</span></label><input type="text" id="ea-contact" maxlength="200" placeholder="Email address or mobile number">' +
        '<small>Email address or mobile number. Used only to send the link and deleted once your request is closed. It is never added to the scholar database.</small>' +
      '</fieldset>' +
      '<fieldset><legend>Your request</legend>' +
        '<label for="ea-what">What would you like to update? <span class="ea-req-star">*</span></label><textarea id="ea-what" rows="3" maxlength="2000" placeholder="For example: add my maternal village, correct my current title, my father passed away in 2024"></textarea>' +
        '<label for="ea-confirm">Anything that helps us confirm who you are (optional)</label><input type="text" id="ea-confirm" maxlength="1000" placeholder="For example: link to a staff page, or a person at the Vave Lab who knows you">' +
      '</fieldset>' +
      '<fieldset><legend>Agreement</legend><label class="ea-agree"><input type="checkbox" id="ea-agree"> I confirm I am this scholar or a member of their family, and I have their permission (or the family\u2019s permission if the scholar has passed away) to update this profile.</label></fieldset>' +
      '<div class="ea-msg"></div>' +
      '<div class="ea-act"><button type="button" class="ea-btn ea-ghost" data-ea-cancel>Cancel</button><button type="submit" class="ea-btn ea-primary" data-ea-send>Send request</button></div>' +
      '</form></div>';
    reqModal.querySelector('[data-ea-cancel]').onclick = closeRequest;
    reqModal.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); sendRequest(); });
    reqModal.classList.add('is-visible');
    setTimeout(function () { var n = document.getElementById('ea-name'); if (n) n.focus(); }, 50);
  }

  function err(text) { reqModal.querySelector('.ea-msg').innerHTML = '<div class="ea-err">' + esc(text) + '</div>'; }

  function sendRequest() {
    var v = function (id) { return String((document.getElementById(id) || {}).value || '').trim(); };
    var name = v('ea-name'), rel = v('ea-rel'), contact = v('ea-contact'), what = v('ea-what');
    if (!name || !rel || !contact || !what) return err('Please fill in your name, relationship, how to send your link, and what you would like to update.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact) && !/^\+?[\d\s().-]{7,20}$/.test(contact)) return err('Please give a valid email address or mobile number (include the country code, for example +679).');
    if (!document.getElementById('ea-agree').checked) return err('Please tick the agreement box.');
    if (!current || !current.sid) return err('This scholar could not be identified. Please close this window and open the scholar card again.');
    var btn = reqModal.querySelector('[data-ea-send]'); btn.disabled = true; btn.textContent = 'Sending\u2026';
    endpointInfo().then(function (info) {
      if (!/^https:\/\/script\.google\.com\//i.test(String(info.endpoint || ''))) throw new Error('The request service is not configured.');
      return fetch(info.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
        body: JSON.stringify({ action: 'submitEditAccessRequest', scholarId: current.sid, requesterName: name, relationship: rel,
          contact: contact, whatToUpdate: what, helpsConfirm: v('ea-confirm'), agreement: true,
          website: reqModal.querySelector('[name=website]').value, formStartedAt: startedAt }) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.status !== 'ok') {
        var why = { 'already-waiting': 'There are already requests waiting for this scholar. The team will be in touch.', 'daily-limit': 'Too many requests today. Please try again tomorrow.', 'too-fast': 'Please take a moment to check your request, then send it again.' }[j && j.reason];
        throw new Error(why || 'Your request could not be sent. Please try again in a minute.');
      }
      reqModal.querySelector('.ea-dialog').innerHTML = '<h2>Request received</h2>' +
        '<div class="ea-done"><strong>Thank you.</strong> Your request to update the profile of <strong>' + esc(current.name) + '</strong> has been sent to the Vave Lab team.</div>' +
        '<p style="font-weight:700;margin:0 0 6px">What happens next</p><ol class="ea-steps">' +
        '<li>The team checks your request, usually within a few days.</li>' +
        '<li>If approved, you receive a private link by email or text message.</li>' +
        '<li>Open the link within 7 days to see and update the full profile.</li>' +
        '<li>Your changes are reviewed before they appear on the dashboard.</li></ol>' +
        '<p style="font-size:13.5px;margin:0 0 14px">Your contact details are deleted once your request is closed.</p>' +
        '<div class="ea-act"><button type="button" class="ea-btn ea-primary" data-ea-close>Close</button></div>';
      reqModal.querySelector('[data-ea-close]').onclick = closeRequest;
    }).catch(function (e) { btn.disabled = false; btn.textContent = 'Send request'; err(e.message); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchModal); else watchModal();
})();
