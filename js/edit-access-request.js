/*
 * Update info and Share on the Fiji country dashboard (approved 2026-12-14).
 *
 * Visitors
 *   Update info opens only a short "Request edit access" form. The scholar
 *   gives their institutional (work or university) email as proof that it is
 *   them. A personal email (Gmail, Yahoo, Hotmail ...) is accepted only with an
 *   explanation or proof. If the Vave Lab approves, a private single-use link
 *   is emailed to them; it opens the full Update info form on
 *   fiji-scholar-update.html. No profile fields are shown on the dashboard.
 *
 * Owner (this browser holds the Fiji Admin write-back secret, set in Admin)
 *   Update info opens the full form straight away in a new tab, through a
 *   short-lived private link created by the Apps Script.
 *   Share: a quick click copies a full edit link (works once, 7 days) to send
 *   to a scholar the owner knows; holding for 2 seconds copies the normal
 *   view-only profile link. Visitors always get the view-only link.
 *
 * The Admin secret is checked by the Apps Script, so copying this file or
 * setting a browser flag cannot unlock anything.
 *
 * Configure with data attributes on the script tag:
 *   data-update-page="fiji-scholar-update.html"
 *   data-endpoint-file="data/public-submit-endpoint.json"
 */
(function () {
  'use strict';
  var me = document.currentScript;
  var ENDPOINT_FILE = (me && me.dataset.endpointFile) || 'data/public-submit-endpoint.json';
  var LS_ENDPOINT = 'vavelab_writeback_endpoint', LS_SECRET = 'vavelab_writeback_secret';
  var FREE = ['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.nz', 'yahoo.com.au', 'ymail.com', 'rocketmail.com',
    'hotmail.com', 'hotmail.co.nz', 'hotmail.co.uk', 'outlook.com', 'live.com', 'live.com.au', 'msn.com', 'icloud.com', 'me.com', 'mac.com',
    'aol.com', 'protonmail.com', 'proton.me', 'gmx.com', 'gmx.net', 'mail.com', 'zoho.com', 'yandex.com', 'qq.com', '163.com', 'connect.com.fj', 'xtra.co.nz'];
  var endpointPromise = null, endpointCache = null;

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function endpointInfo() {
    if (!endpointPromise) endpointPromise = fetch(ENDPOINT_FILE, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { endpointCache = j; return j; });
    return endpointPromise;
  }
  endpointInfo().catch(function () {});
  function isPersonal(email) { var d = String(email || '').toLowerCase().split('@')[1] || ''; return FREE.indexOf(d) >= 0; }

  // ------------------------------------------------ owner
  function ls(k) { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }
  function isOwner() {
    var secret = ls(LS_SECRET), ep = ls(LS_ENDPOINT);
    if (!secret || !/^https:\/\/script\.google\.com\//i.test(ep)) return false;
    // Must be the Fiji endpoint, not another country's.
    return !endpointCache || !endpointCache.endpoint || endpointCache.endpoint === ep;
  }
  function createLink(sid, purpose) {
    return fetch(ls(LS_ENDPOINT), { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
      body: JSON.stringify({ action: 'createOwnerEditLink', scholarId: sid, purpose: purpose, secret: ls(LS_SECRET), clientTs: Date.now() }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || j.status !== 'ok' || !j.link) throw new Error(j && j.status === 'unauthorized' ? 'the Admin key saved in this browser was not accepted' : ((j && (j.reason || j.status)) || 'no link returned'));
        return j.link;
      });
  }
  window.VaveLabEditAccess = { isOwner: isOwner, createLink: createLink };

  var css = document.createElement('style');
  css.id = 'edit-access-style';
  css.textContent = [
    '.ea-btn{border-radius:8px;padding:9px 15px;font:inherit;font-weight:600;font-size:14px;border:1px solid transparent;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:7px}',
    '.ea-primary{background:#062f35;color:#fff}.ea-primary[disabled]{opacity:.6;cursor:default}',
    '.ea-ghost{background:#fff;color:#b23a48;border-color:#b23a48}',
    '.ea-modal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:none;align-items:flex-start;justify-content:center;z-index:100001;overflow-y:auto;padding:32px 16px}',
    '.ea-modal.is-visible{display:flex}',
    '.ea-dialog{width:100%;max-width:640px;background:#fff;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:24px 28px;color:#18181b;font-family:inherit}',
    '.ea-dialog h2{font-family:"Cormorant Garamond",Georgia,serif;font-size:30px;font-weight:600;margin:0 0 4px;color:#18181b}',
    '.ea-dialog .ea-sub{font-size:14.5px;margin:0 0 12px}',
    '.ea-note{background:#fef7e6;border-left:4px solid #d97706;padding:10px 12px;border-radius:6px;font-size:14px;color:#18181b;margin-bottom:14px;line-height:1.45}',
    '.ea-dialog fieldset{border:1px solid #d4d4d8;border-radius:10px;padding:10px 14px 14px;margin:0 0 12px}',
    '.ea-dialog legend{font-weight:700;font-size:15px;padding:0 6px}',
    '.ea-dialog label{display:block;font-size:13px;font-weight:600;margin:8px 0 4px}',
    '.ea-dialog input[type=text],.ea-dialog input[type=email],.ea-dialog textarea{box-sizing:border-box;width:100%;border:1px solid #c4c4cc;border-radius:7px;padding:9px 10px;font:inherit;font-size:14px;color:#18181b;background:#fff}',
    '.ea-dialog small{display:block;font-size:12.5px;color:#18181b;margin-top:5px;line-height:1.4}',
    '.ea-dialog .ea-agree{display:flex;gap:9px;align-items:flex-start;font-weight:500;font-size:14px;margin:12px 0 0}',
    '.ea-dialog .ea-agree input{margin-top:3px}',
    '.ea-personal{background:#fff7ed;border:1px solid #fdba74;border-radius:8px;padding:10px 12px;margin-top:10px}',
    '.ea-personal p{margin:0 0 4px;font-size:13.5px;color:#18181b;line-height:1.45}',
    '.ea-family{font-size:13.5px;color:#18181b;margin:2px 0 14px}',
    '.ea-req-star{color:#b23a48}',
    '.ea-act{display:flex;justify-content:flex-end;gap:10px}',
    '.ea-err{background:#fdecee;border-left:4px solid #b23a48;padding:9px 12px;border-radius:6px;font-size:14px;color:#7f1d1d;margin-bottom:12px}',
    '.ea-done{background:#e7f6ec;border-left:4px solid #1f8a4c;padding:12px 14px;border-radius:6px;font-size:14.5px;color:#14532d;margin-bottom:14px}',
    '.ea-steps{margin:0 0 12px;padding-left:20px;font-size:14.5px;line-height:1.6}',
    '.ea-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}',
    // Share: hold ring (owner only) and a short confirmation toast.
    '@property --ea-p{syntax:"<angle>";inherits:false;initial-value:0deg}',
    '@keyframes eaHold{to{--ea-p:360deg}}',
    '.db-scholar-card__share{position:relative;overflow:visible!important}',
    '.db-scholar-card__share.is-holding::after{content:"";position:absolute;inset:-5px;border-radius:11px;padding:3px;background:conic-gradient(#f6c445 var(--ea-p),rgba(246,196,69,.18) 0);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:eaHold 2s linear forwards;pointer-events:none}',
    '.ea-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#062f35;color:#fff;font-size:14px;line-height:1.4;padding:11px 16px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25);z-index:100002;max-width:560px;opacity:0;transition:opacity .2s}',
    '.ea-toast.is-on{opacity:1}',
    '.ea-toast b{color:#a7f3d0}'
  ].join('\n');
  document.head.appendChild(css);

  var toastEl = null, toastTimer = null;
  function toast(html) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'ea-toast'; toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.innerHTML = html; toastEl.classList.add('is-on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 4200);
  }
  window.VaveLabEditAccess.toast = toast;

  // ------------------------------------------------ Update info
  function currentScholar() {
    var modal = document.getElementById('db-submit-modal');
    var sid = String((modal && modal.dataset.scholarId) || '').toUpperCase();
    var name = (document.getElementById('db-sf-scholar-name') || {}).value || '';
    if (!/^ITK-S\d+$/.test(sid)) { var slug = String((document.getElementById('db-sf-scholar-slug') || {}).value || '').toUpperCase(); sid = /^ITK-S\d+$/.test(slug) ? slug : ''; }
    if (modal) delete modal.dataset.scholarId;   // never reuse an earlier scholar's ID
    return { sid: sid, name: name };
  }
  function closeOriginal(modal) { modal.classList.remove('is-visible'); document.body.style.overflow = ''; }

  function ownerOpen(s) {
    // Open the tab inside the click so pop-up blockers allow it.
    var w = window.open('', '_blank');
    if (w) { try { w.document.write('<p style="font:16px system-ui;padding:24px">Opening the full Update info form for ' + esc(s.name) + '\u2026</p>'); } catch (_) {} }
    createLink(s.sid, 'owner').then(function (link) {
      if (w && !w.closed) w.location.href = link; else location.href = link;
    }).catch(function (e) {
      if (w && !w.closed) w.close();
      alert('The full Update info form could not be opened: ' + e.message + '. Showing the public request form instead.');
      openRequest(s);
    });
  }

  function watchModal() {
    var modal = document.getElementById('db-submit-modal');
    if (!modal) return;
    // The original form is never shown on this dashboard.
    var hide = document.createElement('style');
    hide.textContent = '#db-submit-modal{display:none!important}';
    document.head.appendChild(hide);
    new MutationObserver(function () {
      if (!modal.classList.contains('is-visible')) return;
      closeOriginal(modal);
      // Read-only profile links (Share held for 2 seconds) never open an edit form.
      if (document.body.classList.contains('scholar-view-only')) return;
      var s = currentScholar();
      if (!s.sid) { alert('This scholar could not be identified. Please refresh the page and try again.'); return; }
      if (isOwner()) ownerOpen(s); else openRequest(s);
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
  function closeRequest() { reqModal.classList.remove('is-visible'); document.body.style.overflow = ''; }

  function openRequest(s) {
    if (!reqModal) buildRequest();
    current = s; startedAt = Date.now();
    reqModal.innerHTML = '<div class="ea-dialog"><h2>Update info for this scholar</h2>' +
      '<p class="ea-sub">For <strong>' + esc(s.name) + '</strong>.</p>' +
      '<div class="ea-note"><strong>Please read:</strong> only the scholar can update this profile. Request access with your institutional (work or university) email. If approved, a private link is sent to that email. It opens your full profile, including private family details, for you to update. Changes are reviewed by the Country collaboration team before the profile is updated.</div>' +
      '<form novalidate><div class="ea-hp" aria-hidden="true"><input type="text" name="website" tabindex="-1" autocomplete="off"></div>' +
      '<fieldset><legend>Request edit access</legend>' +
        '<label for="ea-name">Your full name <span class="ea-req-star">*</span></label><input type="text" id="ea-name" maxlength="160" placeholder="e.g. Joeli Veitayaki">' +
        '<label for="ea-contact">Your institutional email <span class="ea-req-star">*</span></label><input type="email" id="ea-contact" maxlength="200" placeholder="name@university.ac.fj">' +
        '<small>Your work or university email, as proof that it is you. It is used only to send your link, and deleted once your request is closed.</small>' +
        '<div class="ea-personal" id="ea-personal" hidden><p><strong>This looks like a personal email.</strong> An institutional email is the preferred proof that you are this scholar. If you do not have one, or cannot use it, please explain why, or give proof that this is you, such as a link to a staff page or CV that lists this email.</p>' +
          '<label for="ea-why">Why are you using a personal email? <span class="ea-req-star">*</span></label><textarea id="ea-why" rows="3" maxlength="1000" placeholder="For example: I have retired and no longer have a university email. My CV at ... lists this address."></textarea></div>' +
        '<label for="ea-what">What would you like to update? <span class="ea-req-star">*</span></label><textarea id="ea-what" rows="3" maxlength="2000" placeholder="For example: my current title, my maternal village, a missing degree"></textarea>' +
        '<label class="ea-agree"><input type="checkbox" id="ea-agree"> I confirm I am this scholar.</label>' +
      '</fieldset>' +
      '<p class="ea-family">Family member of a scholar who has passed away? Please email the Vave Lab team instead.</p>' +
      '<div class="ea-msg"></div>' +
      '<div class="ea-act"><button type="button" class="ea-btn ea-ghost" data-ea-cancel>Cancel</button><button type="submit" class="ea-btn ea-primary" data-ea-send>Send request</button></div>' +
      '</form></div>';
    reqModal.querySelector('[data-ea-cancel]').onclick = closeRequest;
    var contact = document.getElementById('ea-contact'), box = document.getElementById('ea-personal');
    var check = function () { box.hidden = !isPersonal(contact.value.trim()); };
    contact.addEventListener('input', check); contact.addEventListener('blur', check);
    reqModal.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); sendRequest(); });
    reqModal.classList.add('is-visible');
    document.body.style.overflow = 'hidden';
    setTimeout(function () { var n = document.getElementById('ea-name'); if (n) n.focus(); }, 50);
  }

  function err(text) { reqModal.querySelector('.ea-msg').innerHTML = '<div class="ea-err">' + esc(text) + '</div>'; }

  function sendRequest() {
    var v = function (id) { return String((document.getElementById(id) || {}).value || '').trim(); };
    var name = v('ea-name'), contact = v('ea-contact'), what = v('ea-what'), why = v('ea-why');
    if (!name || !contact || !what) return err('Please fill in your name, your institutional email, and what you would like to update.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) return err('Please give a valid email address, for example name@university.ac.fj.');
    var personal = isPersonal(contact);
    if (personal && why.length < 15) { document.getElementById('ea-personal').hidden = false; return err('You have used a personal email. Please explain why, or give proof that this is you, in the orange box.'); }
    if (!document.getElementById('ea-agree').checked) return err('Please tick \u201cI confirm I am this scholar\u201d.');
    if (!current || !current.sid) return err('This scholar could not be identified. Please close this window and open the scholar card again.');
    var btn = reqModal.querySelector('[data-ea-send]'); btn.disabled = true; btn.textContent = 'Sending\u2026';
    endpointInfo().then(function (info) {
      if (!/^https:\/\/jifqtyorvvoyotqvlphh\.supabase\.co\/functions\/v1\/fiji-forms$/.test(String(info.endpoint || ''))) throw new Error('The request service is not configured.');
      return fetch(info.endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow',
        body: JSON.stringify({ action: 'submitEditAccessRequest', scholarId: current.sid, requesterName: name, relationship: 'I am this scholar',
          contact: contact, whatToUpdate: what, helpsConfirm: personal ? why : '', agreement: true,
          website: reqModal.querySelector('[name=website]').value, formStartedAt: startedAt }) });
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.status !== 'ok') {
        var why2 = { 'already-waiting': 'There are already requests waiting for this scholar. The team will be in touch.', 'daily-limit': 'Too many requests today. Please try again tomorrow.',
          'too-fast': 'Please take a moment to check your request, then send it again.', 'personal-email-needs-reason': 'You have used a personal email. Please explain why, or give proof that this is you.' }[j && j.reason];
        throw new Error(why2 || 'Your request could not be sent. Please try again in a minute.');
      }
      reqModal.querySelector('.ea-dialog').innerHTML = '<h2>Request received</h2>' +
        '<div class="ea-done"><strong>Thank you.</strong> Your request to update the profile of <strong>' + esc(current.name) + '</strong> has been sent to the Vave Lab team.</div>' +
        '<p style="font-weight:700;margin:0 0 6px">What happens next</p><ol class="ea-steps">' +
        '<li>The team checks your request, usually within a few days.</li>' +
        '<li>If approved, a private link is emailed to ' + esc(contact) + '.</li>' +
        '<li>Open the link within 7 days to see and update your full profile.</li>' +
        '<li>Your changes are reviewed before they appear on the dashboard.</li></ol>' +
        '<p style="font-size:13.5px;margin:0 0 14px">Your email address is deleted once your request is closed.</p>' +
        '<div class="ea-act"><button type="button" class="ea-btn ea-primary" data-ea-close>Close</button></div>';
      reqModal.querySelector('[data-ea-close]').onclick = closeRequest;
    }).catch(function (e) { btn.disabled = false; btn.textContent = 'Send request'; err(e.message); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchModal); else watchModal();
})();
