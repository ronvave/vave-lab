/* Public forms tab: the dashboard's public forms, saving to the main records. */
(function () {
  'use strict';
  var PEOPLE = 'iTaukei', PLACE = 'Fiji', EXAMPLE = 'Dr Joeli Veitayaki', SUBMIT = 'https://script.google.com/fiji-admin', geoToken = '', F = null, who = null;
  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function buildForm() {
    var d = document.createElement('dialog');
    d.className = 'nw-dlg';
    d.setAttribute('aria-labelledby', 'nw-dlg-h');
    d.innerHTML =
      '<form method="dialog" class="nw-form" novalidate>' +
      '<h2 id="nw-dlg-h">Share a story</h2>' +
      '<p class="nw-form__intro">Send us a link to a news story, new thesis, new publication or event, including thesis defenses. It should feature ' + esc(PEOPLE) + ' scholars, or for theses and publications, be by ' + esc(PEOPLE) + ' scholars or about ' + esc(PLACE) + '. A collaborator checks each link before it appears in this panel.</p>' +
      '<label><span>What is it?</span><select name="type"><option value="News">News story</option><option value="Thesis">New thesis</option><option value="Publication">New publication</option><option value="Event">Event (including webinars and thesis defenses)</option></select></label>' +
      '<label><span data-link-label>Link to the story or announcement <span class="nw-req">(required)</span></span><input name="articleUrl" type="url" maxlength="700" placeholder="https://"></label>' +
      '<label><span>Scholar(s) or author(s)</span><input name="scholars" type="text" maxlength="300" placeholder="For example, ' + EXAMPLE + '"></label>' +
      (window.VLEvent ? window.VLEvent.formHtml() : '') +
      '<div class="nw-form__row"><label><span>Your name <span class="nw-req">(required)</span></span><input name="submitterName" type="text" required maxlength="160" autocomplete="name"></label>' +
      '<label><span>Your email <span class="nw-req">(required)</span></span><input name="submitterEmail" type="email" required maxlength="240" autocomplete="email"></label></div>' +
      '<label><span>Anything we should know?</span><textarea name="note" rows="3" maxlength="800" placeholder="Optional"></textarea></label>' +
      '<label class="nw-hp" aria-hidden="true">Website<input name="website" type="text" tabindex="-1" autocomplete="off"></label>' +
      '<p class="nw-form__small">Your email is only used if we need to ask about the link. It is never shown on the dashboard.</p>' +
      '<p class="nw-form__msg" role="status"></p>' +
      '<div class="nw-form__acts"><button type="button" class="nw__a" data-nw-cancel>Cancel</button><button type="submit" class="nw__a nw__a--p">Send link</button></div>' +
      '</form>';
    document.body.appendChild(d);
    var form = d.querySelector('form'), msg = d.querySelector('.nw-form__msg'), send = form.querySelector('[type=submit]');
    d._syncEv = window.VLEvent ? window.VLEvent.wire(form) : function () {};
    d.querySelector('[data-nw-cancel]').addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (send.dataset.done) { d.close(); return; }
      msg.className = 'nw-form__msg';
      var url = form.articleUrl.value.trim(), isEv = form.type.value === 'Event' && window.VLEvent;
      if ((!isEv || url) && !/^https?:\/\/\S+\.\S+/i.test(url)) { msg.textContent = 'Please paste the full web link, starting with https://'; msg.classList.add('is-err'); form.articleUrl.focus(); return; }
      var evErr = isEv && window.VLEvent.validate(form);
      if (evErr) { msg.textContent = evErr[1]; msg.classList.add('is-err'); var fe = form.querySelector('[name="' + evErr[0] + '"]'); if (fe) fe.focus(); return; }
      if (!form.submitterName.value.trim()) { msg.textContent = 'Please add your name.'; msg.classList.add('is-err'); form.submitterName.focus(); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.submitterEmail.value.trim())) { msg.textContent = 'Please add a valid email.'; msg.classList.add('is-err'); form.submitterEmail.focus(); return; }
      send.disabled = true; msg.textContent = 'Sending…';
      var body = {
        action: 'submitNewsStory', articleUrl: url, type: form.type.value, scholars: form.scholars.value.trim(),
        submitterName: form.submitterName.value.trim(), submitterEmail: form.submitterEmail.value.trim(),
        note: form.note.value.trim(), website: form.website.value, elapsedMs: Date.now() - (F.opened || Date.now())
      };
      (isEv ? window.VLEvent.collect(form) : Promise.resolve(null))
        .then(function (ex) {
          if (ex) { body.event = ex.event; body.flyer = ex.flyer; body.qrImage = ex.qrImage; }
          return fetch(SUBMIT, { method: 'POST', credentials: 'omit', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
        })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (!r || r.status !== 'ok') throw new Error((r && r.reason) || 'not-sent');
          msg.textContent = r.duplicate ? 'Thank you. We already have this link, so there is nothing more to do.' : isEv ? 'Thank you. Your event has been sent for review.' : 'Thank you. Your link has been sent for review.';
          msg.classList.add('is-ok');
          ['articleUrl', 'scholars', 'note'].forEach(function (n) { form[n].value = ''; });
          if (isEv) { form.querySelectorAll('.ev-form input:not([type=radio]):not([type=checkbox]), .ev-form textarea').forEach(function (e) { e.value = ''; }); window.VLEvent.reset(form); }
          send.textContent = 'Close'; send.dataset.done = '1';
        })
        .catch(function (err) {
          var m = String(err && err.message || '');
          msg.textContent = /required|valid|blocked|tomorrow/i.test(m) ? m : 'The link could not be sent just now. Please try again later.';
          msg.classList.add('is-err');
        })
        .then(function () { send.disabled = false; });
    });
    return d;
  }
  function openForm() {
    if (!F) F = { dlg: buildForm() };
    var form = F.dlg.querySelector('form'), send = form.querySelector('[type=submit]');
    delete send.dataset.done; send.textContent = 'Send link';
    var msg = F.dlg.querySelector('.nw-form__msg'); msg.textContent = ''; msg.className = 'nw-form__msg';
    if (F.dlg._syncEv) F.dlg._syncEv();
    F.opened = Date.now();
    if (typeof F.dlg.showModal === 'function') F.dlg.showModal(); else F.dlg.setAttribute('open', '');
    (form.type.value === 'Event' ? form.querySelector('[name=evTitle]') || form.articleUrl : form.articleUrl).focus();
  }

      var FIJI_PROVINCES=['Ba','Bua','Cakaudrove','Kadavu','Lau','Lomaiviti','Macuata','Nadroga/Navosa','Naitasiri','Namosi','Ra','Rewa','Serua','Tailevu'];
      var PACIFIC_COUNTRIES=['American Samoa','Cook Islands','Federated States of Micronesia','French Polynesia','Guam','Kiribati','Marshall Islands','Nauru','New Caledonia','New Zealand','Niue','Northern Mariana Islands','Palau','Papua New Guinea','Pitcairn Islands','Samoa','Solomon Islands','Tokelau','Tonga','Tuvalu','Vanuatu','Wallis and Futuna'];

      function buildGeoEditor(d,state,item,dirty) {
        var wrap=d.createElement('div');wrap.className='scholar-geo-editor';wrap.innerHTML='<div class="scholar-geo-editor__label">Where was this study/research undertaken?</div>';var row=d.createElement('div');row.className='scholar-geo-editor__row';wrap.appendChild(row);var existing=new Set();try{var ps=state.provincesByItem&&state.provincesByItem.get(item.key);if(ps)ps.forEach(function(p){existing.add(p);});}catch(_){}
        if(item._masterFijiNational)existing.add('Fiji — general/national study');var provinceMenu=buildCheckMenu(d,'Fiji province(s)',[{value:'Fiji — general/national study',label:'Fiji — general/national study',general:true}].concat(FIJI_PROVINCES.map(function(p){return{value:p,label:p};})),existing,function(){markDirty();});provinceMenu.details.dataset.kind='province';row.appendChild(provinceMenu.details);
        if(item._masterFijiNational)existing.add('Fiji — general/national study');var savedCountries=item._masterCountries||[];
        var countryMenu=buildCheckMenu(d,'Pacific Island country',PACIFIC_COUNTRIES.map(function(c){return{value:c,label:c};}),new Set(savedCountries.filter(function(c){return PACIFIC_COUNTRIES.indexOf(c)>=0;})),function(){markDirty();});countryMenu.details.dataset.kind='country';row.appendChild(countryMenu.details);
        var otherCountries=buildM49CountryEditor(d,function(){markDirty();},savedCountries.filter(function(c){return c!=='Fiji'&&PACIFIC_COUNTRIES.indexOf(c)<0;}));row.appendChild(otherCountries.root);
        var status=d.createElement('div');status.className='scholar-geo-editor__status';status.textContent=existing.size?'Existing province tag(s) are pre-selected. Change them only if needed.':'No province tag is currently shown for this publication.';wrap.appendChild(status);
        function markDirty(){if(!item._masterPublicationId){status.textContent='This record is not yet linked to a Master publication, so its geography cannot be submitted.';return;}var provinces=provinceMenu.values();var countries=countryMenu.values();var other=otherCountries.values();if(other===null){status.textContent='Please choose only countries or areas from the UN M49 list.';return;}dirty.set(item.key,{item_key:item._masterPublicationId,title:item.title||'',year:item.year||'',existing_provinces:Array.from(existing),provinces:provinces,pacific_countries:countries,other_countries:other});status.textContent='Geographic suggestion changed — it will be included when you submit below.';updateDirtyCounter(d,dirty.size);}return wrap;
      }

      var M49_COUNTRY_CACHE=null;
      function loadM49Countries() {
        if(M49_COUNTRY_CACHE)return M49_COUNTRY_CACHE;
        M49_COUNTRY_CACHE=fetch('data/tonga-country-list.json',{cache:'no-store',credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error('UN M49 country list unavailable');return r.json();}).then(function(j){return Array.isArray(j&&j.countries)?j.countries.map(function(x){return String(x&&x.name||'').trim();}).filter(Boolean):[];});
        return M49_COUNTRY_CACHE;
      }

      function buildM49CountryEditor(d,onChange,initialCountries) {
        var root=d.createElement('div');root.className='scholar-geo-other';
        root.innerHTML='<div class="scholar-geo-other__title">Other countries or areas</div><p class="scholar-geo-other__help">Choose one country or area per field from the UN M49 list, which includes territories.</p><label class="scholar-geo-other__count-label">How many countries or areas would you like to add?</label>';
        var count=d.createElement('input');count.type='number';count.min='0';count.max='20';count.step='1';count.value=String((initialCountries||[]).length);count.setAttribute('value',count.value);count.className='scholar-geo-other__count';root.appendChild(count);
        var fields=d.createElement('div');fields.className='scholar-geo-other__fields';root.appendChild(fields);
        var error=d.createElement('div');error.className='scholar-geo-other__error';error.textContent='Please choose a country or area from the UN M49 list.';root.appendChild(error);
        var names=[];var canon=new Map();var saved=new Map();(initialCountries||[]).forEach(function(c){c=String(c||'').trim();if(c)saved.set(c.toLowerCase(),c);});var listId='m49-'+Math.random().toString(36).slice(2);
        var dl=d.createElement('datalist');dl.id=listId;root.appendChild(dl);
        loadM49Countries().then(function(arr){names=arr;arr.forEach(function(n){canon.set(n.toLowerCase(),n);var o=d.createElement('option');o.value=n;dl.appendChild(o);});}).catch(function(e){console.error(e);error.textContent='The UN M49 country list could not be loaded. Please reload the page.';root.classList.add('has-error');});
        function render(){
          var n=Math.max(0,Math.min(20,parseInt(count.value,10)||0));count.value=String(n);count.setAttribute('value',String(n));root.classList.toggle('has-country-fields',n>0);
          var old=Array.prototype.slice.call(fields.querySelectorAll('input')).map(function(x){return x.value;});
          fields.innerHTML='';
          for(var i=0;i<n;i++){var lab=d.createElement('label');lab.className='scholar-geo-other__field-label';lab.textContent='Country or area '+(i+1);var inp=d.createElement('input');inp.type='text';inp.className='scholar-geo-other__country';inp.setAttribute('list',listId);inp.setAttribute('autocomplete','off');inp.value=old[i]||'';lab.appendChild(inp);fields.appendChild(lab);inp.addEventListener('change',validateAndChange);inp.addEventListener('blur',validateAndChange);}
          root.classList.remove('has-error');onChange();
        }
        function values(){
          var vals=Array.prototype.slice.call(fields.querySelectorAll('input')).map(function(x){return String(x.value||'').trim();}).filter(Boolean);
          if(!vals.length){root.classList.remove('has-error');return [];}
          if(!names.length&&vals.some(function(v){return !saved.has(v.toLowerCase());})){root.classList.add('has-error');return null;}
          var out=[];for(var i=0;i<vals.length;i++){var canonical=canon.get(vals[i].toLowerCase())||saved.get(vals[i].toLowerCase());if(!canonical){root.classList.add('has-error');return null;}if(out.indexOf(canonical)<0)out.push(canonical);}
          root.classList.remove('has-error');return out;
        }
        function validateAndChange(){var v=values();if(v!==null)onChange();}
        if(initialCountries&&initialCountries.length){root.classList.add('has-country-fields');initialCountries.forEach(function(country,i){var lab=d.createElement('label');lab.className='scholar-geo-other__field-label';lab.textContent='Country or area '+(i+1);var inp=d.createElement('input');inp.type='text';inp.className='scholar-geo-other__country';inp.setAttribute('list',listId);inp.value=country;lab.appendChild(inp);fields.appendChild(lab);inp.addEventListener('change',validateAndChange);inp.addEventListener('blur',validateAndChange);});}
        count.addEventListener('change',render);count.addEventListener('input',function(){if(String(count.value).length)render();});
        return{root:root,values:values};
      }

      function buildCheckMenu(d,label,options,selected,onChange) {
        var details=d.createElement('details');details.className='scholar-geo-menu';var summary=d.createElement('summary');summary.innerHTML='<span>'+label+'</span><span class="scholar-geo-menu__count"></span><span aria-hidden="true">\u25be</span>';details.appendChild(summary);var panel=d.createElement('div');panel.className='scholar-geo-options';details.appendChild(panel);
        options.forEach(function(opt){var lab=d.createElement('label');lab.className='scholar-geo-option'+(opt.general?' scholar-geo-option--general':'');var cb=d.createElement('input');cb.type='checkbox';cb.value=opt.value;cb.checked=selected&&selected.has(opt.value);var span=d.createElement('span');span.textContent=opt.label;lab.appendChild(cb);lab.appendChild(span);panel.appendChild(lab);cb.addEventListener('change',function(){syncCount();onChange();});});
        function values(){return Array.prototype.slice.call(panel.querySelectorAll('input:checked')).map(function(c){return c.value;});}
        function syncCount(){var n=values().length;details.classList.toggle('has-selection',n>0);summary.querySelector('.scholar-geo-menu__count').textContent=n;}
        details.addEventListener('toggle',function(){
          panel.removeAttribute('style');
          if(details.open){
            Array.prototype.slice.call(d.querySelectorAll('details.scholar-geo-menu[open]')).forEach(function(other){if(other!==details)other.open=false;});
          }
          panel.removeAttribute('style');
        });
        syncCount();
        return{details:details,values:values};
      }

      function updateDirtyCounter(d,n){var el=d.querySelector('[data-geo-dirty-count]');if(el)el.textContent=n+' publication'+(n===1?'':'s')+' changed';}

      function buildGeoSubmit(d,scholarId,scholarName,dirty) {
        var box=d.createElement('div');box.className='scholar-geo-submit';box.innerHTML='<strong>Submit publication geography for review</strong><div class="scholar-geo-submit__grid"><div><label>Your name *</label><input type="text" data-geo-submit-name required></div><div><label>Your email *</label><input type="email" data-geo-submit-email required></div><div><label>Relationship to this scholar *</label><select data-geo-submit-rel><option value="self">This is my own profile</option><option value="family">Family / relative</option><option value="colleague">Colleague / collaborator</option><option value="student">Student / mentee</option><option value="supervisor">Supervisor / advisor</option><option value="community">Community member</option><option value="other">Other</option></select></div></div><div class="scholar-geo-submit__actions"><button type="button" data-geo-submit-button>Submit geography for review</button><span class="scholar-geo-submit__state" data-geo-dirty-count>0 publications changed</span><span class="scholar-geo-submit__state" data-geo-submit-state></span></div>';
        var btn=box.querySelector('[data-geo-submit-button]');btn.addEventListener('click',async function(){var name=box.querySelector('[data-geo-submit-name]').value.trim();var email=box.querySelector('[data-geo-submit-email]').value.trim();var rel=box.querySelector('[data-geo-submit-rel]').value;var stateEl=box.querySelector('[data-geo-submit-state]');stateEl.className='scholar-geo-submit__state';if(!name||!email){stateEl.textContent='Please enter your name and email.';stateEl.classList.add('is-error');return;}if(!dirty.size){stateEl.textContent='No publication geography has been changed yet.';stateEl.classList.add('is-error');return;}btn.disabled=true;stateEl.textContent='Submitting…';var payload=Array.from(dirty.values());try{var cfgRes=await fetch('data/public-submit-endpoint.json?ts='+Date.now(),{cache:'no-store'});if(!cfgRes.ok)throw new Error('Submission service is not configured yet');var cfg=await cfgRes.json();var submitEndpoint=String(cfg&&cfg.endpoint||'').trim();if(!/^https:\/\/script\.google\.com\//i.test(submitEndpoint))throw new Error('Submission service is not configured yet');var r=await fetch(submitEndpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8','Accept':'application/json'},body:JSON.stringify({action:'submitPublicationGeography',shareToken:geoToken,scholarId:scholarId,scholarName:scholarName,profileUrl:'Fiji Admin',submitterName:name,submitterEmail:email,submitterRelationship:rel,changes:payload})});var j=await r.json();if(!r.ok||!j||j.status!=='ok')throw new Error((j&&(j.error||j.reason||j.status))||'Submission failed');dirty.clear();updateDirtyCounter(d,0);stateEl.textContent='Sent to the review queue. Thank you.';stateEl.classList.add('is-ok');}catch(e){console.error(e);stateEl.textContent=e.message==='valid-name-and-email-required'?'Please enter your name and a valid email.':'Could not submit right now ('+e.message+').';stateEl.classList.add('is-error');}finally{btn.disabled=false;}});return box;
      }

  // ---- choose a scholar by name ----
  function fold(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bb\u02bc']/g, '').toLowerCase(); }
  function find(q) {
    var k = fold(q).split(/[^a-z0-9]+/).filter(Boolean); if (!k.length) return [];
    return window.VaveLabAdminRoster().filter(function (s) { var w = fold(s.name + ' ' + s.aliases + ' ' + s.id).split(/[^a-z0-9]+/); return k.every(function (t) { return w.some(function (x) { return x.indexOf(t) === 0; }); }); }).sort(function (a, b) { return a.name.localeCompare(b.name); }).slice(0, 12);
  }
  function pick(s) {
    who = s; $('#pf2-q').value = ''; $('#pf2-hits').hidden = true;
    $('#pf2-who').innerHTML = 'Chosen: <strong>' + esc(s.name) + '</strong> (' + esc(s.id) + ')' + (s.inst ? ' · ' + esc(s.inst) : '');
    document.querySelectorAll('[data-needs-scholar]').forEach(function (b) { b.disabled = false; });
    $('#pf2-link').hidden = true; $('#pf2-geo').textContent = ''; FijiUpdatePage.clear();
  }
  function say(id, text, bad) { var n = $(id); n.textContent = text; n.classList.toggle('is-bad', !!bad); }
  async function ownerLink(purpose) {
    var r = await FT.call({ action: 'createOwnerEditLink', scholarId: who.id, purpose: purpose });
    if (r.status !== 'ok') throw new Error(r.reason || r.status); return r;
  }
  function openLink(token) {
    document.querySelector('[data-tab="public-forms"]').click(); $('#pf2-link').hidden = true; say('#pf2-msg', '');
    FijiUpdatePage.open(token); $('#pf2-full').scrollIntoView({ block: 'start' });
  }
  window.FijiForms = { openLink: openLink, find: find };
  async function geoOpen() {
    var out = $('#pf2-geo'), s = who; out.textContent = 'Loading…';
    var r = await FT.call({ action: 'publicFormScholar', scholarId: s.id }); if (who !== s) return;
    if (r.status !== 'ok') { out.textContent = 'Could not load: ' + (r.reason || r.status); return; }
    geoToken = r.shareToken; out.textContent = '';
    if (!r.publications.length) { out.textContent = 'No publications are linked to this scholar yet.'; return; }
    var dirty = new Map(), st = { provincesByItem: new Map() }, list = document.createElement('ol'); list.className = 'pf2-pubs';
    r.publications.forEach(function (p) {
      var item = { key: p.id, _masterPublicationId: p.id, title: p.title, year: p.year, _masterFijiNational: p.national, _masterCountries: p.countries };
      st.provincesByItem.set(p.id, p.provinces);
      var li = document.createElement('li'), box = document.createElement('div'), bar = document.createElement('div'), where = p.provinces.concat(p.national ? ['Fiji — general/national study'] : [], p.countries);
      box.innerHTML = '<div class="pf2-type">' + esc(p.type || 'Publication') + '</div><p class="pf2-title">' + (/^https?:/i.test(p.url || '') ? '<a href="' + esc(p.url) + '" target="_blank" rel="noopener">' + esc(p.title) + '</a>' : esc(p.title)) + '</p><p class="pf2-meta">' + esc([p.year, p.journal].filter(Boolean).join(' · ')) + '</p>' +
        (where.length ? '<p class="pf2-where">Saved locations: ' + esc(where.join('; ')) + '</p>' : '<p class="pf2-where">No location saved yet.</p>');
      bar.className = 'scholar-geo-toolbar'; bar.appendChild(buildGeoEditor(document, st, item, dirty).querySelector('.scholar-geo-editor__row'));
      li.appendChild(box); li.appendChild(bar); list.appendChild(li);
    });
    out.appendChild(list); out.appendChild(buildGeoSubmit(document, s.id, r.scholarName, dirty));
  }
  document.addEventListener('DOMContentLoaded', function () {
    var q = $('#pf2-q'), hits = $('#pf2-hits'), found = [];
    q.addEventListener('input', function () {
      found = find(q.value); hits.textContent = ''; hits.hidden = !q.value.trim();
      if (!found.length) { var none = document.createElement('p'); none.textContent = 'No scholar matches that name.'; hits.appendChild(none); }
      found.forEach(function (s) { var b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<strong>' + esc(s.name) + '</strong> ' + esc(s.id) + (s.inst ? ' · ' + esc(s.inst) : ''); b.onclick = function () { pick(s); }; hits.appendChild(b); });
    });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter' && found.length) { e.preventDefault(); pick(found[0]); } if (e.key === 'Escape') hits.hidden = true; });
    $('#pf2-request').onclick = function () { var m = $('#db-submit-modal'); m.dataset.scholarId = who.id; $('#db-sf-scholar-name').value = who.name; m.classList.add('is-visible'); };
    function link(purpose) { return async function () {
      say('#pf2-msg', 'Creating the link…');
      try { var r = await ownerLink(purpose); say('#pf2-msg', ''); if (purpose === 'owner') return openLink(r.token); $('#pf2-linktext').textContent = r.link; $('#pf2-link').hidden = false; $('#pf2-link').dataset.token = r.token; } catch (e) { say('#pf2-msg', 'The link could not be created: ' + e.message, true); }
    }; }
    $('#pf2-owner').onclick = link('owner'); $('#pf2-share').onclick = link('share');
    $('#pf2-copy').onclick = function () { navigator.clipboard.writeText($('#pf2-linktext').textContent).then(function () { say('#pf2-msg', 'Link copied.'); }, function () { say('#pf2-msg', 'Select the link above and copy it.', true); }); };
    $('#pf2-openlink').onclick = function () { openLink($('#pf2-link').dataset.token); };
    $('#pf2-paste-go').onclick = function () { var m = $('#pf2-paste').value.match(/[a-f0-9]{64}/i); if (!m) return say('#pf2-msg', 'Paste the whole private link first.', true); $('#pf2-paste').value = ''; openLink(m[0].toLowerCase()); };
    $('#pf2-geo-go').onclick = function () { geoOpen().catch(function (e) { $('#pf2-geo').textContent = 'Could not load: ' + e.message; }); };
    $('#pf2-story').onclick = openForm;
  });
})();
