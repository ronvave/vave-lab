#!/usr/bin/env python3
"""Move a country dashboard onto the passcodes saved in its GitHub secrets.

    python3 scripts/country_kit/rotate_country_passcode.py tongan

Run by .github/workflows/change-country-passcode.yml. Secrets read (STEM is
the upper-case country key, e.g. TONGAN, SAMOA, SOLOMON, ASM):
  VAVELAB_<STEM>_PASSCODE               new data passcode (required, 12+ chars)
  VAVELAB_<STEM>_COLLABORATOR_PASSCODE  collaborator password (optional,
                                        12+ chars, must differ). Without it
                                        the collaborator sign-in is switched off.
  VAVELAB_<STEM>_PASSCODE_OLD           only needed for a later change, once
                                        the dashboard is already on v2.

Steps (safe to re-run; finished steps are skipped):
1. Every encrypted file the dashboard reads is re-encrypted with the new
   passcode (files that already open with it are left alone).
2. The gate is converted to v2: no passcode, collaborator password or signing
   key in public code (scripts/country_kit/gate_v2.py).
3. The scholar profile-link map becomes encrypted, and a hashed lookup lets
   each private profile link unlock on its own (v2_crypto.write_share_files).
4. The Admin data-passcode verifier (js/<key>-db-gate.js) is updated.

Prints only step results. No passcode or plaintext is printed or saved.
"""
from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gate_v2  # noqa: E402
from v2_crypto import COUNTRIES, ROOT, gate_is_v2, opens, seal, collab_wrap, collab_unwrap, write_share_files, retired_codes, share_id  # noqa: E402


def main() -> int:
    key = sys.argv[1]
    if key not in COUNTRIES:
        sys.exit(f'unknown country key {key!r}')
    prefix, stem, _ = COUNTRIES[key]
    new = os.environ.get(f'VAVELAB_{stem}_PASSCODE', '')
    if len(new) < 12:
        sys.exit(f'VAVELAB_{stem}_PASSCODE secret is missing or shorter than 12 characters')
    collab = (os.environ.get(f'VAVELAB_{stem}_COLLABORATOR_PASSCODE', '')
              or os.environ.get(f'VAVELAB_{stem}_COLLAB_PASSCODE', ''))
    if collab and len(collab) < 12:
        sys.exit(f'VAVELAB_{stem}_COLLABORATOR_PASSCODE is shorter than 12 characters')
    if collab and collab == new:
        sys.exit('The collaborator password must differ from the data passcode')

    demo = gate_v2.ROOT / 'js' / f'{key}-demo-gate.js'
    dbgate = ROOT / 'js' / f'{key}-db-gate.js'
    dtext, gtext = demo.read_text(), dbgate.read_text()
    v2 = gate_is_v2(key)
    if v2:
        old = os.environ.get(f'VAVELAB_{stem}_PASSCODE_OLD', '')
    else:
        m = re.search(r"var BAKED_PASSCODE = atob\('([^']*)'\)", dtext)
        if not m:
            sys.exit('BAKED_PASSCODE not found')
        old = base64.b64decode(m.group(1)).decode('utf-8')
    if old == new:
        sys.exit(f'VAVELAB_{stem}_PASSCODE still holds the old passcode; save a new one first')

    # 1. Data files: everything either gate maps, plus every <prefix>-*.enc.
    names = set(re.findall(r"'(data/[^']+\.enc)'", dtext + gtext))
    owned = {f'data/{p.name}' for p in (ROOT / 'data').glob(f'{prefix}-*.enc')}
    redone = skipped = 0
    for rel in sorted(names | owned):
        f = ROOT / rel
        if not f.exists():
            continue
        blob = f.read_bytes()
        if opens(blob, new) is not None:
            continue
        plain = opens(blob, old)
        if plain is None:
            if rel in owned:
                sys.exit(f'{f.name} opens with neither the old nor the new passcode')
            skipped += 1          # shared file locked with another dashboard's passcode
            continue
        f.write_bytes(seal(plain, new))
        redone += 1
    print(f'data files re-encrypted: {redone}' + (f' (shared files not ours: {skipped})' if skipped else ''))

    # 2. Profile-link files.
    country = None
    pub = ROOT / 'data' / f'{prefix}-share-tokens.json'
    encm = ROOT / 'data' / f'{prefix}-share-tokens.json.enc'
    mapping = None
    if pub.exists():
        doc = json.loads(pub.read_text())
        # These codes were public, so they are never wrapped with the new passcode.
        # Replace them in the database, then refresh the country to publish links.
        mapping, country = {}, doc.get('country')
        print('::notice::Old public profile codes removed. Replace the codes, then run this country\'s refresh.')
    elif encm.exists():
        plain = opens(encm.read_bytes(), new)
        if plain is not None:
            doc = json.loads(plain)
            mapping, country = doc.get('m') or {}, doc.get('country')
            retired = retired_codes(key)
            mapping = {s: t for s, t in mapping.items() if share_id(t) not in retired}
    if mapping is not None:
        changed = write_share_files(key, country or key, mapping, new)
        print(f'scholar profile links: {len(mapping)} ' + ('updated' if changed else 'unchanged'))
    else:
        print('scholar profile links: none published yet')

    # 3. Gate.
    existing = ''
    m = re.search(r"var COLLAB_WRAP = '([^']*)'", dtext)
    if m:
        existing = m.group(1)
    if collab:
        wrap = collab_wrap(new, collab, key, existing)
    else:
        wrap = ''
        print('::warning::No collaborator password secret, so collaborator sign-in is switched off for this dashboard.')
    if v2:
        d2 = gate_v2.set_wrap(dtext, wrap)
    else:
        d2 = gate_v2.convert(key, dtext, gate_v2.pick_probe(key), wrap)
    if d2 != dtext:
        demo.write_text(d2)
    gate_v2.convert_portal(key)
    print('dashboard gate: v2' + (' (collaborator sign-in on)' if wrap else ''))

    # 4. Admin data-passcode verifier.
    v = hashlib.pbkdf2_hmac('sha256', new.encode('utf-8'), b'vavelab-db-verifier-v1', 200_000).hex()
    g2 = re.sub(r"(VERIFIER_HASH_HEX\s*=\s*')[0-9a-f]+(')", lambda x: x.group(1) + v + x.group(2), gtext)
    if g2 == gtext and v not in gtext:
        sys.exit('VERIFIER_HASH_HEX not found in ' + dbgate.name)
    if g2 != gtext:
        dbgate.write_text(g2)
    print('Admin verifier: updated' if g2 != gtext else 'Admin verifier: unchanged')
    return 0


if __name__ == '__main__':
    sys.exit(main())
