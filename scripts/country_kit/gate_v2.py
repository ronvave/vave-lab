#!/usr/bin/env python3
"""Convert a Tonga-style country gate (js/<key>-demo-gate.js) to v2.

v2 removes the baked data passcode, the baked collaborator password and the
demo signing key. The passcode then reaches a browser only:
  - on Ron's devices, typed once (Ctrl+Alt+D / Alt+Shift+A / padlock) and kept
    in localStorage;
  - from a #demo= link, which carries the passcode under its own one-off key;
  - from the collaborator password, which unwraps COLLAB_WRAP (kept for the tab);
  - from a scholar profile link, whose private token unwraps its entry in
    data/<prefix>-share-lookup.json;
  - in same-page panels (iframes), from the parent page that is already open.

Also points js/<prefix>-scholar-portal.js at the encrypted token map.
Every replacement must match exactly once, otherwise the conversion stops.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from v2_crypto import COUNTRIES, ROOT  # noqa: E402


def _sub(text, pattern, repl, label, flags=re.S):
    new, n = re.subn(pattern, lambda m: repl(m) if callable(repl) else repl, text, flags=flags)
    if n != 1:
        raise SystemExit(f'gate_v2: "{label}" matched {n} times (expected 1)')
    return new


HEADER = '''/**
 * Demo-mode gate for the {name} Scholar Database (dashboard), v2.
 *
 * ── No passcode in this file (v2, December 2026) ──
 * The data passcode is NOT stored in this file or anywhere in the public
 * site. It reaches a browser only in these ways:
 *   - Ron's devices: typed once (Ctrl+Alt+D / Alt+Shift+A or the padlock)
 *     and kept in this browser's localStorage under PASS_KEY.
 *   - Demo links: each #demo= link carries its own random 256-bit key plus
 *     the passcode encrypted under that key, so only link holders can
 *     unlock. Expiry and the revocations list are checked as before.
 *   - Collaborator password: unwraps COLLAB_WRAP (the passcode encrypted
 *     under that password); kept for the current tab only.
 *   - Scholar profile links (?{param}=<token>): data/{prefix}-share-lookup.json
 *     holds the passcode encrypted under a key derived from that scholar's
 *     private 40-hex token. The ID -> token map itself is encrypted.
 *   - Panels in same-page frames read it from the already-unlocked parent.
 * To change the passcode use the "Change country passcode" workflow.
 *
 * ── Token format (v2) ──
 * Hash fragment `#demo=<payload_b64u>.<wrapped_b64u>.<key_b64u>` where:
 *   payload = JSON {{ v: 2, iss: <ms>, exp: <ms>, jti: <8-hex random> }}
 *   wrapped = iv(12) || AES-256-GCM(key, passcode, aad = payload bytes)
 * v1 links (signed with the old baked key) no longer open.
 *
 * ── Revocations ──
 * {revoke} is a plaintext JSON `{{ jtis: [...] }}`. Ron's End-demo button
 * commits an updated file via the same GitHub PAT flow admin.js uses.
 */
'''

CONSTS = '''  // v2: the data passcode is never shipped in this file (see header).
  var PASS_KEY = 'vavelab_{key}_pass_v2';              // Ron's devices (localStorage)
  var COLLAB_PASS_KEY = 'vavelab_{key}_collab_pass_v2'; // collaborator tab (sessionStorage)
  var PROBE_ENC = '{probe}';                // small file used to test a typed passcode
  var SHARE_LOOKUP = 'data/{prefix}-share-lookup.json';
  var SHARE_ID_PREFIX = 'vavelab-share-id|';
  var SHARE_WRAP_PREFIX = 'vavelab-{key}-share-v2|';
  // Collaborator access: data passcode encrypted under the collaborator
  // password (base64 salt16|iv12|ct). Set by the Change country passcode workflow.
  var COLLAB_WRAP = '{wrap}';
  var COLLAB_AAD = 'vavelab-{key}-collab-v2';
'''

TOKENS = '''  // ── Passcode helpers (v2) ────────────────────────────────────────────
  function readStoredPass() {
    try { return localStorage.getItem(PASS_KEY) || ''; } catch (e) { return ''; }
  }
  function storePass(p) {
    try { localStorage.setItem(PASS_KEY, p); } catch (e) {}
  }
  function clearStoredPass() {
    try { localStorage.removeItem(PASS_KEY); } catch (e) {}
  }
  function readCollabPass() {
    try { return sessionStorage.getItem(COLLAB_PASS_KEY) || ''; } catch (e) { return ''; }
  }
  function clearCollabPass() {
    try { sessionStorage.removeItem(COLLAB_PASS_KEY); } catch (e) {}
  }
  // Download the check file, retrying so a brief connection problem or a
  // site update in progress is never mistaken for a wrong passcode.
  async function fetchProbe() {
    var waits = [0, 700, 1500, 3000];
    for (var i = 0; i < waits.length; i++) {
      if (waits[i]) await new Promise(function (r) { setTimeout(r, waits[i]); });
      try {
        var res = await fetch(bust(PROBE_ENC), { cache: 'no-store' });
        if (res.ok) return parseBlob(await res.arrayBuffer());
      } catch (e) {}
    }
    return null;
  }
  // 'yes' = opens the data, 'no' = really the wrong passcode,
  // 'unknown' = the check file could not be downloaded.
  async function checkPasscode(passcode) {
    if (!passcode) return 'no';
    var parts = await fetchProbe();
    if (!parts) return 'unknown';
    try {
      var key = await deriveAesKey(passcode, parts.salt);
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: parts.iv }, key, parts.ct);
      keyBySaltHex[bytesToHex(parts.salt)] = key;
      return 'yes';
    } catch (e) {
      return 'no';
    }
  }
  // Passcodes are plain characters only, so undo what copy-paste and smart
  // punctuation add: invisible characters, curly quotes and long dashes.
  function cleanTyped(text) {
    return String(text)
      .replace(/[\\u200B-\\u200F\\u2060\\uFEFF\\u00AD]/g, '')
      .replace(/[\\u2018\\u2019]/g, "'")
      .replace(/[\\u201C\\u201D]/g, '"')
      .replace(/[\\u2013\\u2014]/g, '-')
      .replace(/\\u2026/g, '...')
      .replace(/\\u00A0/g, ' ')
      .trim();
  }
  async function importAesRaw(bytes) {
    return crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }
  async function unwrapCollaborator(password) {
    if (!COLLAB_WRAP || !password) return '';
    try {
      var raw = b64ToBytes(COLLAB_WRAP);
      var key = await deriveAesKey(password, raw.slice(0, 16));
      var plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: raw.slice(16, 28), additionalData: new TextEncoder().encode(COLLAB_AAD) },
        key, raw.slice(28));
      return new TextDecoder().decode(plain);
    } catch (e) {
      return '';
    }
  }
  async function sha256Bytes(text) {
    return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  }
  // Scholar profile link -> { sid, passcode } via the public lookup file.
  async function lookupShare(token, idPattern) {
    var res = await fetch(bust(SHARE_LOOKUP), { cache: 'no-store' });
    if (!res.ok) throw new Error('Scholar links are not yet available.');
    var doc = await res.json();
    var entry = doc && doc.h && doc.h[bytesToHex(await sha256Bytes(SHARE_ID_PREFIX + token))];
    if (!entry || !idPattern.test(String(entry[0]))) return null;
    var sid = String(entry[0]);
    var wrapped = b64uDecode(String(entry[1]));
    var key = await importAesRaw(await sha256Bytes(SHARE_WRAP_PREFIX + token));
    var plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: wrapped.slice(0, 12), additionalData: new TextEncoder().encode(sid) },
      key, wrapped.slice(12));
    return { sid: sid, passcode: new TextDecoder().decode(plain) };
  }

  // ── Demo tokens (v2: self-contained key + wrapped passcode) ──────────
  async function mintToken(ttlMs) {
    if (!cachedPasscode) throw new Error('Unlock this device with the passcode first.');
    var now = Date.now();
    var payload = { v: 2, iss: now, exp: now + (ttlMs || DEMO_TTL_MS), jti: randomHex(8) };
    var payloadBytes = new TextEncoder().encode(JSON.stringify(payload));
    var rawKey = crypto.getRandomValues(new Uint8Array(32));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    var key = await importAesRaw(rawKey);
    var ct = new Uint8Array(await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv, additionalData: payloadBytes },
      key, new TextEncoder().encode(cachedPasscode)));
    var wrapped = new Uint8Array(12 + ct.length);
    wrapped.set(iv, 0); wrapped.set(ct, 12);
    return {
      payload: payload,
      raw: b64uEncode(payloadBytes) + '.' + b64uEncode(wrapped) + '.' + b64uEncode(rawKey)
    };
  }
  async function parseAndVerifyToken(rawStr) {
    if (!rawStr || typeof rawStr !== 'string') return null;
    var parts = rawStr.split('.');
    if (parts.length !== 3) return null;
    try {
      var payloadBytes = b64uDecode(parts[0]);
      var wrapped = b64uDecode(parts[1]);
      var rawKey = b64uDecode(parts[2]);
      if (rawKey.length !== 32 || wrapped.length < 12 + 16) return null;
      var key = await importAesRaw(rawKey);
      var plain = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: wrapped.slice(0, 12), additionalData: payloadBytes },
        key, wrapped.slice(12));
      var payload = JSON.parse(new TextDecoder().decode(payloadBytes));
      if (!payload || payload.v !== 2) return null;
      if (typeof payload.exp !== 'number') return null;
      return { payload: payload, raw: rawStr, passcode: new TextDecoder().decode(plain) };
    } catch (e) {
      return null;
    }
  }

'''

EMBED = '''    if (!embedded) return false;
    var p = '';
    try {
      var pg = window.parent && window.parent !== window && window.parent.demoGate;
      if (pg && typeof pg.framePasscode === 'function') p = pg.framePasscode() || '';
    } catch (e) {}
    if (!p) p = readCollabPass() || (isDevMarked() ? readStoredPass() : '');
    if (!p) return false;
    cachedPasscode = p;
    return true;
  }'''

COLLAB_SUBMIT = '''    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      var button = form.querySelector('button[type="submit"]');
      if (button) button.disabled = true;
      if (error) error.textContent = COLLAB_WRAP ? '' : 'Collaborator access is not set up yet.';
      var pass = (await unwrapCollaborator(input.value)) || (await unwrapCollaborator(cleanTyped(input.value)));
      if (button) button.disabled = false;
      if (!pass) {
        if (error && COLLAB_WRAP) error.textContent = 'Incorrect password. Please try again.';
        input.select();
        return;
      }
      try { sessionStorage.setItem(COLLAB_PASS_KEY, pass); } catch (e) {}
      location.reload();
    });'''

ADMIN_PROMPT = '''  async function promptAdminUnlock() {
    var entered = window.prompt('Admin passcode:');
    if (entered === null) return;
    entered = cleanTyped(entered);
    var result = await checkPasscode(entered);
    if (result === 'unknown') {
      showToast('Could not check the passcode because the site did not respond. Your passcode may be fine. Try again in a minute.', true);
      return;
    }
    if (result !== 'yes') {
      showToast('Wrong passcode.', true);
      return;
    }
    storePass(entered);'''

DEV_BOOT = '''    // Dev mode wins over everything (needs the passcode typed on this device).
    var storedPass = isDevMarked() ? readStoredPass() : '';
    // Forget the saved passcode only when it is really wrong, never because
    // the site could not be reached.
    if (storedPass) {
      var storedCheck = await checkPasscode(storedPass);
      if (storedCheck === 'unknown') {
        renderPublicShell('The site did not respond, so the dashboard could not be opened. Your passcode is still saved on this device. Refresh the page in a minute.');
        return;
      }
      if (storedCheck === 'no') {
        clearStoredPass();
        storedPass = '';
      }
    }
    if (isDevMarked() && storedPass) {
      mode = 'dev';
      cachedPasscode = storedPass;'''

COLLAB_BOOT = '''    // Collaborator password access lasts for the current browser tab.
    var collabPass = readCollabPass();
    if (collabPass) {
      var collabCheck = await checkPasscode(collabPass);
      if (collabCheck === 'unknown') {
        renderPublicShell('The site did not respond, so the dashboard could not be opened. You are still signed in on this tab. Refresh the page in a minute.');
        return;
      }
      if (collabCheck === 'no') {
        clearCollabPass();
        collabPass = '';
      }
    }
    if (collabPass) {
      mode = 'collaborator';
      cachedPasscode = collabPass;'''

DEV_MSG = ("The passcode has changed. Press Ctrl+Alt+D (or Alt+Shift+A), or triple-click "
           "the padlock, and enter the new passcode to unlock this device.")


def convert(key: str, text: str, probe: str, wrap: str) -> str:
    prefix = COUNTRIES[key][0]
    name = re.search(r'Demo-mode gate for (?:the )?(.+?) Scholar Database', text).group(1)
    param = re.search(r"get\('([a-zA-Z]+Profile)'\)", text).group(1)
    revoke = re.search(r"var REVOKE_PATH = '([^']+)'", text).group(1)

    text = _sub(text, r'\A/\*\*.*?\*/\n', HEADER.format(name=name, param=param, prefix=prefix, revoke=revoke), 'header')
    text = _sub(text, r"  // Passcode baked in so the gate.*?var DEMO_SIGN_KEY_B64 = '[^']*';\n",
                CONSTS.format(key=key, probe=probe, prefix=prefix, wrap=wrap), 'baked constants')
    text = _sub(text, r"  var derivedSignKey = null;\n", '', 'derivedSignKey')
    text = _sub(text, r"  var COLLAB_FLAG_KEY = [^\n]*\n", '', 'collab flag key')
    text = _sub(text, r"    if \(!embedded\) return false;\n    cachedPasscode = BAKED_PASSCODE;\n    return true;\n  }",
                EMBED, 'embedded read')
    text = _sub(text, r"  // ── Token signing / verifying ─+\n.*?(?=  // ── Revocations list)", TOKENS, 'token block')
    text = _sub(text, r"  function collaboratorSessionUnlocked\(\) \{.*?\n  \}\n\n", '', 'collab session fn')
    text = _sub(text, r"    form\.addEventListener\('submit', function \(event\) \{.*?location\.reload\(\);\n    \}\);",
                COLLAB_SUBMIT, 'collab submit')
    text = _sub(text, r"  function promptAdminUnlock\(\) \{\n    var entered = window\.prompt\('Admin passcode:'\);\n"
                r"    if \(entered === null\) return;\n    if \(entered !== BAKED_PASSCODE\) \{\n"
                r"      showToast\('Wrong passcode\.', true\);\n      return;\n    \}", ADMIN_PROMPT, 'admin prompt')
    text = _sub(text, r"  function unmarkDev\(\) \{\n    try \{ localStorage\.removeItem\(DEV_FLAG_KEY\); \} catch \(e\) \{\}\n  \}",
                "  function unmarkDev() {\n    try { localStorage.removeItem(DEV_FLAG_KEY); } catch (e) {}\n    clearStoredPass();\n  }",
                'unmarkDev')
    # Profile links.
    text = _sub(text,
                r"        const response = await fetch\('data/[a-z-]+-share-tokens\.json', \{cache:'no-cache'\}\);\n"
                r".*?const sid = Object\.keys\(doc\.m \|\| \{\}\)\.find\(id => doc\.m\[id\] === profileToken && (/\^[A-Z]{2,4}-S[^/]*\$/)\.test\(id\)\);\n"
                r"(.*?)\n        cachedPasscode = BAKED_PASSCODE;",
                lambda m: ("        const found = await lookupShare(profileToken, " + m.group(1) + ");\n"
                           "        const sid = found && found.sid;\n" + m.group(2) + "\n"
                           "        cachedPasscode = found.passcode;"),
                'profile lookup')
    text = _sub(text, r"    // Dev mode wins over everything\.\n    if \(isDevMarked\(\)\) \{\n      mode = 'dev';\n      cachedPasscode = BAKED_PASSCODE;",
                DEV_BOOT, 'dev boot')
    text = _sub(text, r"    // Collaborator password access lasts for the current browser tab\.\n    if \(collaboratorSessionUnlocked\(\)\) \{\n"
                r"      mode = 'collaborator';\n      cachedPasscode = BAKED_PASSCODE;", COLLAB_BOOT, 'collab boot')
    text = _sub(text, r"    if \(!rawToken\) \{\n      renderPublicShell\(\);\n      return;\n    \}",
                "    if (!rawToken) {\n      renderPublicShell(isDevMarked() ? '" + DEV_MSG + "' : '');\n      return;\n    }",
                'public shell message')
    text = _sub(text, r"    // Valid demo — unlock and render controls\.\n",
                "    // A link made before the last passcode change no longer opens.\n"
                "    var linkCheck = await checkPasscode(verified.passcode);\n"
                "    if (linkCheck === 'unknown') {\n"
                "      renderPublicShell('The site did not respond, so the dashboard could not be opened. Refresh the page in a minute.');\n      return;\n    }\n"
                "    if (linkCheck !== 'yes') {\n"
                "      renderPublicShell('This demo link has ended.');\n      return;\n    }\n\n"
                "    // Valid demo — unlock and render controls.\n", 'demo passcode check')
    text = _sub(text, r"    activeToken = verified;\n    cachedPasscode = BAKED_PASSCODE;",
                "    activeToken = verified;\n    cachedPasscode = verified.passcode;", 'demo boot')
    text = _sub(text, r"    isUnlocked: function \(\) \{ return !!cachedPasscode; \},",
                "    isUnlocked: function () { return !!cachedPasscode; },\n"
                "    // Same-origin panel frames only (cross-origin frames cannot reach this).\n"
                "    framePasscode: function () { return cachedPasscode; },", 'api')
    text = _sub(text, r"  var ENC_FILES = \{\n",
                f"  var ENC_FILES = {{\n    // Scholar ID -> private profile token map (encrypted since v2).\n"
                f"    'data/{prefix}-share-tokens.json': 'data/{prefix}-share-tokens.json.enc',\n", 'enc map')
    for bad in ('BAKED_PASSCODE', 'COLLABORATOR_PASSCODE', 'DEMO_SIGN_KEY', 'COLLAB_FLAG_KEY', 'collaboratorSessionUnlocked',
                'getSignKey', 'Arachnid'):
        if bad in text:
            raise SystemExit(f'gate_v2: "{bad}" still present after conversion')
    return text


def set_wrap(text: str, wrap: str) -> str:
    return _sub(text, r"(  var COLLAB_WRAP = ')[^']*(';)", lambda m: m.group(1) + wrap + m.group(2), 'collab wrap')


def convert_portal(key: str) -> bool:
    prefix = COUNTRIES[key][0]
    p = ROOT / 'js' / f'{prefix}-scholar-portal.js'
    text = p.read_text()
    if "dbGate.fetchJson('data/" + prefix + "-share-tokens.json')" in text:
        return False
    new = _sub(text, r"fetch\('data/" + prefix + r"-share-tokens\.json',\{cache:'no-cache'\}\)\.then\(r=>\{if\(!r\.ok\)throw new Error\('([^']*)'\);return r\.json\(\);\}\)",
               lambda m: ("Promise.resolve().then(()=>{if(!window.dbGate||!window.dbGate.fetchJson)throw new Error('" + m.group(1) +
                          "');return window.dbGate.fetchJson('data/" + prefix + "-share-tokens.json').catch(()=>{throw new Error('" + m.group(1) + "');});})"),
               'portal token map')
    p.write_text(new)
    return True


def pick_probe(key: str) -> str:
    prefix = COUNTRIES[key][0]
    for cand in (f'data/{prefix}-last-sync.json.enc', f'data/{prefix}-last-master-sync.json.enc'):
        if (ROOT / cand).exists():
            return cand
    files = sorted((ROOT / 'data').glob(f'{prefix}-*.enc'), key=lambda f: f.stat().st_size)
    return 'data/' + files[0].name
