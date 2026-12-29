#!/usr/bin/env python3
"""Write a salted PBKDF2 verifier for an Admin password chosen by Ron.

    ADMIN_PASSWORD=... python3 scripts/set_admin_verifier.py country
    SAMOA_ADMIN_PASSWORD=... python3 scripts/set_admin_verifier.py samoa

The password comes only from the environment (a GitHub repository secret)
and is never printed or written anywhere. Only the ADMIN_VERIFIER block
(random salt, iteration count, PBKDF2-SHA256 result) in each Admin page's
JavaScript is replaced. Prints "changed" or "unchanged".
"""
import hashlib, os, re, secrets, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GROUPS = {
    'country': ('ADMIN_PASSWORD', ['admin', 'admin-master'] + [f'admin-{c}-master' for c in
                'tongan hawaii cook fsm plw png nz asm solomon nro tuv kir mhl'.split()]),
    'samoa': ('SAMOA_ADMIN_PASSWORD', ['admin-samoa-master']),
}
ITERATIONS = 600_000
BLOCK = re.compile(r"var ADMIN_VERIFIER = \{\s*salt: '([0-9a-f]{32})',\s*iterations: (\d+),\s*hash: '([0-9a-f]{64})'\s*\};")


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in GROUPS:
        sys.exit('usage: set_admin_verifier.py country|samoa')
    env, pages = GROUPS[sys.argv[1]]
    pw = os.environ.get(env, '')
    if len(pw) < 12:
        sys.exit(f'{env} secret is missing or shorter than 12 characters')
    changed = False
    salt = secrets.token_bytes(16)
    new_hash = hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), salt, ITERATIONS, 32).hex()
    for page in pages:
        f = ROOT / 'js' / f'{page}.js'
        s = f.read_text(encoding='utf-8')
        m = BLOCK.search(s)
        if not m:
            sys.exit(f'ADMIN_VERIFIER not found in js/{page}.js')
        old_salt, old_it, old_hash = bytes.fromhex(m.group(1)), int(m.group(2)), m.group(3)
        # Same password already in place: leave the file byte-identical.
        if hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), old_salt, old_it, 32).hex() == old_hash:
            continue
        block = (f"var ADMIN_VERIFIER = {{\n    salt: '{salt.hex()}',\n    iterations: {ITERATIONS},\n"
                 f"    hash: '{new_hash}'\n  }};")
        f.write_text(s[:m.start()] + block + s[m.end():], encoding='utf-8')
        changed = True
    print('changed' if changed else 'unchanged')


if __name__ == '__main__':
    main()
