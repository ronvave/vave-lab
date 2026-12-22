/* "Masters by course work" tick box for Graduate Degrees rows in the six
 * country Admin panels.
 *
 * Each Admin renderGradDegreesRows() adds AdminCoursework.html(r, stage) to
 * every row block and calls AdminCoursework.wire(container) after rendering.
 * The tick box drives a hidden .me-row-input for the Master's "Study Mode"
 * column, so the normal Preview -> Confirm write-back picks it up like any
 * other Graduate Degrees field. Ticked = "Coursework"; unticked clears a
 * coursework value. While ticked, the thesis title box is greyed out.
 * The dashboards already read Study Mode (Degrees tab and B2 map popup).
 */
(function () {
  'use strict';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isMasters(stage) { return /master/i.test(String(stage || '')); }
  function isCw(v) { return /^\s*coursework/i.test(String(v || '')); }

  function html(r, stage) {
    if (!r || !isMasters(stage)) return '';
    var sm = r.fields && r.fields['Study Mode'] != null ? String(r.fields['Study Mode']) : '';
    var on = isCw(sm);
    return '<div class="form-group acw-group" data-acw-row="' + r.rowNumber + '">' +
      '<label>Study mode</label>' +
      '<label class="acw-box"><input type="checkbox" class="acw-check"' + (on ? ' checked' : '') + '>' +
      '<span>Masters by course work</span></label>' +
      '<input type="hidden" class="me-row-input" data-ws="Graduate Degrees" data-field="Study Mode" data-row="' +
      r.rowNumber + '" data-loaded="' + esc(sm) + '" value="' + esc(sm) + '">' +
      '</div>';
  }

  function thesisInput(block) {
    var all = block.querySelectorAll('.me-row-input[data-field]');
    for (var i = 0; i < all.length; i++) {
      var f = all[i].getAttribute('data-field') || '';
      if (/thesis/i.test(f) && /title/i.test(f)) return all[i];
    }
    return null;
  }

  function apply(group) {
    var box = group.querySelector('.acw-check');
    var hid = group.querySelector('input[data-field="Study Mode"]');
    var block = group.closest('.row-block') || group.parentNode;
    var t = block && thesisInput(block);
    var loaded = hid.getAttribute('data-loaded') || '';
    if (box.checked) hid.value = isCw(loaded) ? loaded : 'Coursework';
    else hid.value = isCw(loaded) ? '' : loaded;
    if (t) {
      t.disabled = box.checked;
      t.classList.toggle('acw-greyed', box.checked);
      t.title = box.checked ? 'Not needed: this Master\u2019s is by course work' : '';
      if (!t.hasAttribute('data-acw-ph')) t.setAttribute('data-acw-ph', t.placeholder || '');
      t.placeholder = box.checked ? 'Not needed for Masters by course work' : t.getAttribute('data-acw-ph');
    }
  }

  function wire(container) {
    if (!container) return;
    container.querySelectorAll('.acw-group').forEach(function (group) {
      // Sit the tick box right after the thesis title box.
      var block = group.closest('.row-block');
      var t = block && thesisInput(block);
      var tg = t && t.closest('.form-group');
      if (tg && tg.parentNode && tg.nextSibling !== group) tg.parentNode.insertBefore(group, tg.nextSibling);
      var box = group.querySelector('.acw-check');
      box.addEventListener('change', function () { apply(group); });
      apply(group);
    });
  }

  var css = document.createElement('style');
  css.textContent =
    '.acw-box{display:flex;align-items:center;gap:8px;min-height:38px;padding:6px 10px;border:1px solid #d9cfc0;border-radius:6px;background:#fff;cursor:pointer;margin:0}' +
    '.acw-box,.acw-box span{font-size:.95rem !important;color:#111 !important;text-transform:none !important;letter-spacing:0 !important;font-weight:500 !important}' +
    '.acw-box input{width:16px;height:16px;margin:0;accent-color:#7a4a24;cursor:pointer}' +
    '.acw-greyed{background:#ececec !important;color:#888 !important;cursor:not-allowed}';
  document.head.appendChild(css);

  window.AdminCoursework = { html: html, wire: wire };
})();
