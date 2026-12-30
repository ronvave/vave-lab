#!/usr/bin/env python3
"""Shared crypto for v2 country dashboards (no passcode in public code).

Everything here is deterministic where it is published, so unchanged data
never rewrites a file (see the scholar-snapshot idempotency rule):

- IVAV blobs: MAGIC | salt16 | iv12 | AES-256-GCM(PBKDF2(passcode, salt)).
  seal_if_changed() keeps the existing file when it already decrypts to the
  same bytes.
- Collaborator wrap: the data passcode encrypted under the collaborator
  password, base64 of salt16 | iv12 | ct, aad = "vavelab-<key>-collab-v2".
  A new wrap is only made when the existing one no longer opens to the
  current data passcode with the current collaborator password.
- Profile lookup (data/<prefix>-share-lookup.json): for each scholar token,
  sha256("vavelab-share-id|" + token) -> [scholar ID, wrapped passcode].
  The wrap key is sha256("vavelab-<key>-share-v2|" + token), aad = scholar ID,
  and the IV is derived from key and ID, so the file is stable.
- The scholar ID -> token map moves to data/<prefix>-share-tokens.json.enc
  (only unlocked dashboards read it, for the Share button).
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ROOT = Path(__file__).resolve().parents[2]
MAGIC = b"IVAV"
ITER = 200_000

# gate key -> (share/portal prefix, GitHub secret stem, dashboard page prefix)
COUNTRIES = {
    'asm': ('asm', 'ASM', 'asm'),
    'cook': ('cook', 'COOK', 'cook'),
    'fsm': ('fsm', 'FSM', 'fsm'),
    'hawaii': ('hawaii', 'HAWAII', 'hawaii'),
    'kir': ('kir', 'KIR', 'kir'),
    'mhl': ('mhl', 'MHL', 'mhl'),
    'nro': ('nro', 'NRO', 'nro'),
    'nz': ('nz', 'NZ', 'nz'),
    'plw': ('plw', 'PLW', 'plw'),
    'png': ('png', 'PNG', 'png'),
    'samoa': ('samoa', 'SAMOA', 'samoa'),
    'solomon': ('solomon', 'SOLOMON', 'solomon-islands'),
    'tongan': ('tongan', 'TONGAN', 'tongan'),
    'tuv': ('tuv', 'TUV', 'tuv'),
}


def derive_key(passcode: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt,
                      iterations=ITER).derive(passcode.encode("utf-8"))


def opens(blob: bytes, pw: str):
    if not pw or not blob.startswith(MAGIC):
        return None
    body = blob[len(MAGIC):]
    try:
        return AESGCM(derive_key(pw, body[:16])).decrypt(body[16:28], body[28:], None)
    except Exception:
        return None


def seal(plain: bytes, pw: str) -> bytes:
    salt, iv = os.urandom(16), os.urandom(12)
    return MAGIC + salt + iv + AESGCM(derive_key(pw, salt)).encrypt(iv, plain, None)


def seal_if_changed(path: Path, plain: bytes, pw: str) -> bool:
    if path.exists() and opens(path.read_bytes(), pw) == plain:
        return False
    path.write_bytes(seal(plain, pw))
    return True


def gate_path(key: str) -> Path:
    return ROOT / 'js' / f'{key}-demo-gate.js'


def gate_is_v2(key: str) -> bool:
    text = gate_path(key).read_text()
    return 'var PASS_KEY = ' in text and 'BAKED_PASSCODE = atob(' not in text


# ── Collaborator wrap ────────────────────────────────────────────────────
def collab_aad(key: str) -> bytes:
    return f'vavelab-{key}-collab-v2'.encode()


def collab_unwrap(wrap_b64: str, collab: str, key: str):
    try:
        raw = base64.b64decode(wrap_b64)
        k = derive_key(collab, raw[:16])
        return AESGCM(k).decrypt(raw[16:28], raw[28:], collab_aad(key)).decode()
    except Exception:
        return None


def collab_wrap(passcode: str, collab: str, key: str, existing: str = '') -> str:
    if existing and collab_unwrap(existing, collab, key) == passcode:
        return existing
    salt, iv = os.urandom(16), os.urandom(12)
    ct = AESGCM(derive_key(collab, salt)).encrypt(iv, passcode.encode(), collab_aad(key))
    return base64.b64encode(salt + iv + ct).decode()


# ── Profile links ────────────────────────────────────────────────────────
def share_id(token: str) -> str:
    return hashlib.sha256(('vavelab-share-id|' + token).encode()).hexdigest()


def retired_codes(key: str) -> set:
    """Hashes of profile codes that were once readable in public files."""
    f = Path(__file__).resolve().parent / 'retired_share_codes.json'
    return set(json.loads(f.read_text()).get(key) or [])


def share_wrap(passcode: str, token: str, sid: str, key: str) -> str:
    k = hashlib.sha256((f'vavelab-{key}-share-v2|' + token).encode()).digest()
    iv = hmac.new(k, ('iv|' + sid).encode(), hashlib.sha256).digest()[:12]
    ct = AESGCM(k).encrypt(iv, passcode.encode(), sid.encode())
    return base64.urlsafe_b64encode(iv + ct).rstrip(b'=').decode()


def write_share_files(key: str, country: str, mapping: dict, passcode: str) -> bool:
    """Publish the v2 profile-link files for one country. Returns True if any
    file changed. The public plaintext token map is removed."""
    prefix = COUNTRIES[key][0]
    data = ROOT / 'data'
    if not passcode:
        raise SystemExit(f'VAVELAB_{COUNTRIES[key][1]}_PASSCODE is missing; cannot publish scholar links')
    # A retired code is public, so wrapping the passcode with it would give the
    # passcode away for good (Git keeps every version of the lookup).
    if retired_codes(key) & {share_id(t) for t in mapping.values()}:
        raise SystemExit('Stopped: a profile link code that was once public is still in use; replace the codes first.')
    changed = False
    plain = json.dumps({'v': 1, 'country': country, 'm': mapping}, sort_keys=True,
                       separators=(',', ':')).encode()
    changed |= seal_if_changed(data / f'{prefix}-share-tokens.json.enc', plain, passcode)
    lookup = {'v': 2, 'country': country,
              'h': {share_id(t): [sid, share_wrap(passcode, t, sid, key)]
                    for sid, t in sorted(mapping.items())}}
    txt = json.dumps(lookup, sort_keys=True, separators=(',', ':')) + '\n'
    lp = data / f'{prefix}-share-lookup.json'
    if not lp.exists() or lp.read_text() != txt:
        lp.write_text(txt)
        changed = True
    pub = data / f'{prefix}-share-tokens.json'
    if pub.exists():
        pub.unlink()
        changed = True
    return changed


def publish_share_map(key: str, country: str, mapping: dict) -> None:
    """Called by scripts/<country>_sync_share_tokens.py after each refresh."""
    prefix, stem, _ = COUNTRIES[key]
    if gate_is_v2(key):
        write_share_files(key, country, mapping, os.environ.get(f'VAVELAB_{stem}_PASSCODE', ''))
    else:
        (ROOT / 'data' / f'{prefix}-share-tokens.json').write_text(
            json.dumps({'v': 1, 'country': country, 'm': mapping}, sort_keys=True,
                       separators=(',', ':')) + '\n')


# ── Demo links (v2) ──────────────────────────────────────────────────────
def b64u(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b'=').decode()


def b64u_dec(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + '=' * (-len(s) % 4))


def remint_link(url: str, passcode: str) -> str:
    """Turn a v1 or v2 #demo= link into a v2 link carrying `passcode`, keeping
    its issue time, expiry and ID (so revocations still apply). Deterministic:
    the same link and passcode always give the same result."""
    if '#demo=' not in url or not passcode:
        return url
    base, frag = url.split('#', 1)
    parts = frag.split('&')
    for i, kv in enumerate(parts):
        if not kv.startswith('demo='):
            continue
        tok = kv[5:].split('.')
        try:
            p = json.loads(b64u_dec(tok[0]))
        except Exception:
            return url
        payload = json.dumps({'v': 2, 'iss': p['iss'], 'exp': p['exp'], 'jti': p['jti']},
                             separators=(',', ':')).encode()
        k = hmac.new(passcode.encode(), b'vavelab-link-key|' + payload, hashlib.sha256).digest()
        iv = hmac.new(k, b'iv', hashlib.sha256).digest()[:12]
        wrapped = iv + AESGCM(k).encrypt(iv, passcode.encode(), payload)
        parts[i] = 'demo=' + '.'.join((b64u(payload), b64u(wrapped), b64u(k)))
        return base + '#' + '&'.join(parts)
    return url


# New dashboards that may not have a passcode secret yet.
AWAITING_PASSCODE = {'kir', 'mhl', 'nro', 'plw', 'tuv'}

PAGE_TO_KEY = {v[2]: k for k, v in COUNTRIES.items()}


def upgrade_link(url: str) -> str:
    """Used by scripts/regional_viewer_access.py. Re-mints a country link for
    any dashboard whose gate is v2, using that country's passcode secret."""
    m = re.search(r'/([a-z-]+)-research-database-master\.html', url or '')
    if not m:
        return url
    page = m.group(1)
    if page == 'itaukei':
        return remint_link(url, os.environ.get('VAVELAB_PASSCODE', ''))
    key = PAGE_TO_KEY.get(page)
    if not key or not gate_is_v2(key):
        return url
    pw = os.environ.get(f'VAVELAB_{COUNTRIES[key][1]}_PASSCODE', '')
    if not pw and key in AWAITING_PASSCODE:
        return url  # locked until Ron saves its first passcode
    if not pw:
        raise SystemExit(f'VAVELAB_{COUNTRIES[key][1]}_PASSCODE is needed to refresh its viewer link')
    return remint_link(url, pw)
