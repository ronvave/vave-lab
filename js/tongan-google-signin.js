/* Tonga Admin: Google sign-in for the collaborators Ron adds (tonga_app.reviewer.full_admin).
   The Google token stays in memory only and every request is checked again by the server.
   Hiding the owner-only parts here is for tidiness; the server refuses them anyway. */
(function (d, w) {
  'use strict';
  var CLIENT = '736953802264-krjcv9i8onhoesmg5fe6vhaie9lc7o4k.apps.googleusercontent.com';
  var $ = function (id) { return d.getElementById(id); }, box = $('google-signin'); if (!box) return;
  var nonce = Array.from(crypto.getRandomValues(new Uint8Array(32)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  var sub = '', busy = false, loaded = false, soon, late, bar = null;
  function say(t, node) { (node || (bar && bar.querySelector('p')) || $('google-message')).textContent = t; }
  function button(into) { w.google.accounts.id.renderButton(into, { theme: 'outline', size: 'large', text: 'signin_with', width: into === box ? 300 : 230 }); }
  // Google sign-ins last about an hour. This bar renews one without losing what is open.
  function renew(t) {
    if (!sub) return;
    if (!bar) {
      bar = d.createElement('div'); bar.id = 'google-renew'; bar.setAttribute('role', 'alert');
      bar.append(d.createElement('p'), d.createElement('div')); d.body.appendChild(bar); button(bar.lastChild);
    }
    bar.hidden = false; say(t || 'Your Google sign-in has ended. Sign in again to keep saving. Nothing you typed is lost.', bar.firstChild);
  }
  async function signedIn(result) {
    if (busy) return; busy = true;
    try {
      var p = JSON.parse(atob(result.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (p.nonce !== nonce) throw new Error('That sign-in did not match this page. Reload the page and try again.');
      if (sub && p.sub !== sub) throw new Error('Please use the same Google account. To change accounts, log out first.');
      if (!(p.exp * 1000 > Date.now())) throw new Error('Google sent an expired sign-in. Please try again.');
      say('Checking your access…');
      var res = await fetch(w.adminWriteback.getEndpoint(), { method: 'POST', cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(60000), body: JSON.stringify({ action: 'reviewCapabilities', idToken: result.credential }) });
      var caps = await res.json().catch(function () { return {}; });
      if (caps.status !== 'ok') throw new Error(caps.status === 'unauthorized' ? 'This Google account does not have access to the Tonga Admin. Check that you chose the right account, or ask Ron.' : 'The service did not answer. Please try again in a minute.');
      if (!caps.fullAdmin) throw new Error('This Google account can review submissions only. Use the link below.');
      sub = p.sub; w.adminWriteback.useGoogle(result.credential, p.exp * 1000, renew);
      clearTimeout(soon); clearTimeout(late);
      soon = setTimeout(function () { renew('Your Google sign-in ends in 2 minutes. Sign in again here to keep working. Nothing you typed is lost.'); }, Math.max(0, p.exp * 1000 - Date.now() - 120000));
      late = setTimeout(function () { renew(); }, Math.max(0, p.exp * 1000 - Date.now()));
      if (bar) bar.hidden = true;
      say('', $('google-message'));
      if (loaded) return; loaded = true;
      d.documentElement.dataset.admin = 'google';
      $('signed-in-as').textContent = 'Signed in as ' + (p.name || p.email); $('signed-in-as').title = p.email; $('signed-in-as').hidden = false;
      d.querySelector('header.topbar .subtitle').textContent = 'Tongan scholar records. Everything you save is recorded under your name.';
      $('modal-save').textContent = 'Save';
      w.TonganAdminStart();
    } catch (e) { say(e.message === 'Failed to fetch' ? 'Could not reach the service. Check your internet and try again.' : e.message); if (!sub) $('google-review').hidden = false; }
    finally { busy = false; }
  }
  $('logout').addEventListener('click', function () { try { w.google.accounts.id.disableAutoSelect(); } catch (e) {} });
  w.addEventListener('beforeunload', function (e) { if (loaded && $('edit-modal').classList.contains('is-visible')) e.preventDefault(); });
  var n = 0, t = setInterval(function () {
    if (w.google && w.google.accounts && w.google.accounts.id) {
      clearInterval(t); w.google.accounts.id.initialize({ client_id: CLIENT, callback: signedIn, nonce: nonce, auto_select: false }); button(box);
    } else if (++n > 60) { clearInterval(t); say('Google sign-in could not load. Check your internet and reload the page.'); }
  }, 250);
})(document, window);
