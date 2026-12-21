#!/usr/bin/env python3
"""Rotate the Fiji (iTaukei) data passcode.

    VAVELAB_PASSCODE_OLD=... VAVELAB_PASSCODE=... python3 scripts/rotate_fiji_passcode.py

1. Every Fiji encrypted file under data/ that opens with the OLD passcode is
   re-encrypted with the NEW one (IVAV .enc blobs and base64 .enc.b64
   bundles). Files that already open with the new passcode are left alone,
   so a re-run is safe. Other countries' files are never touched, even when
   they happen to share the old passcode (data/vanuatu-*).
2. The legacy plaintext Scholar-ID -> token map (data/share-public/*.json)
   is encrypted, and data/share-index/*.json gains the wrapped passcode
   ("w") for each profile token (see scripts/sync_scholar_share_tokens.py).
3. VERIFIER_HASH_HEX in js/db-gate.js (Admin unlock) is updated.

No passcode or plaintext is printed or written to disk.
"""
from __future__ import annotations

import base64
import hashlib
import os
import re
import subprocess
import sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ROOT = Path(__file__).resolve().parents[1]
MAGIC = b"IVAV"
SKIP_PREFIXES = ("vanuatu-",)


def key(pw: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt,
                      iterations=200_000).derive(pw.encode("utf-8"))


def opens(blob: bytes, pw: str):
    if blob[:4] != MAGIC:
        return None
    try:
        return AESGCM(key(pw, blob[4:20])).decrypt(blob[20:32], blob[32:], None)
    except Exception:
        return None


def seal(plain: bytes, pw: str) -> bytes:
    salt, iv = os.urandom(16), os.urandom(12)
    return MAGIC + salt + iv + AESGCM(key(pw, salt)).encrypt(iv, plain, None)


def main() -> int:
    old = os.environ.get("VAVELAB_PASSCODE_OLD", "")
    new = os.environ.get("VAVELAB_PASSCODE", "")
    if len(new) < 12:
        sys.exit("VAVELAB_PASSCODE (new) is missing or shorter than 12 characters")
    if not old or old == new:
        sys.exit("VAVELAB_PASSCODE_OLD must be set and differ from the new passcode")

    rotated = already = 0
    for f in sorted((ROOT / "data").rglob("*")):
        if not f.is_file() or f.name.startswith(SKIP_PREFIXES):
            continue
        if f.name.endswith(".enc"):
            blob, b64 = f.read_bytes(), False
        elif f.name.endswith(".enc.b64"):
            try:
                blob, b64 = base64.b64decode(f.read_bytes()), True
            except Exception:
                continue
        else:
            continue
        if opens(blob, new) is not None:
            already += 1
            continue
        plain = opens(blob, old)
        if plain is None:
            continue  # another country's file
        out = seal(plain, new)
        f.write_bytes(base64.b64encode(out) + (b"\n" if f.read_bytes().endswith(b"\n") else b"") if b64 else out)
        rotated += 1

    # Encrypt the Scholar-ID -> token map and add wrapped passcodes to the index.
    roster = ROOT / "data" / "itaukei-master-scholars.json"
    args = [sys.executable, str(ROOT / "scripts" / "sync_scholar_share_tokens.py"),
            "--data-dir", str(ROOT / "data"), "--no-prune"]
    if roster.exists():
        args += ["--scholars", str(roster)]
    else:
        ids = set()
        for shard in sorted((ROOT / "data" / "share-index").glob("*.json")):
            ids.update(re.findall(r'"(ITK-S\d{4})"', shard.read_text()))
        for sid in sorted(ids):
            args += ["--add-id", sid]
        args += ["--scholars", str(ROOT / "data" / "__none__.json")]
    subprocess.run(args, check=True, env={**os.environ, "VAVELAB_PASSCODE": new})

    gate = ROOT / "js" / "db-gate.js"
    text = gate.read_text()
    verifier = hashlib.pbkdf2_hmac("sha256", new.encode("utf-8"),
                                   b"vavelab-db-verifier-v1", 200_000, 32).hex()
    text2 = re.sub(r"(var VERIFIER_HASH_HEX =\s*')[0-9a-f]{64}(')",
                   lambda m: m.group(1) + verifier + m.group(2), text, count=1)
    if text2 == text and verifier not in text:
        sys.exit("VERIFIER_HASH_HEX not found in js/db-gate.js")
    gate.write_text(text2)

    print(f"rotated {rotated} file(s); {already} already on the new passcode")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
