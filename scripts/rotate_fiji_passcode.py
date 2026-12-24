#!/usr/bin/env python3
"""Rotate the Fiji (iTaukei) data passcode.

    python3 scripts/rotate_fiji_passcode.py          change to VAVELAB_PASSCODE
    python3 scripts/rotate_fiji_passcode.py --keep   only refresh the sealed copy

Run by .github/workflows/change-country-passcode.yml (country: fiji).
VAVELAB_PASSCODE is the new passcode. The one it replaces comes from
.github/fiji-passcode.sealed, a copy sealed with the random secret
FIJI_PASSCODE_KEEPER_KEY, so nobody has to look it up or retype it.
VAVELAB_PASSCODE_OLD, when set, is used instead.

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
SEALED = ROOT / ".github" / "fiji-passcode.sealed"
SEALED_AAD = b"vavelab-fiji-passcode-keeper-v1"
PROBE = ROOT / "data" / "itaukei-master-aggregates.json.enc"


def keeper() -> AESGCM | None:
    raw = os.environ.get("FIJI_PASSCODE_KEEPER_KEY", "")
    return AESGCM(hashlib.sha256(raw.encode()).digest()) if len(raw) >= 40 else None


def read_kept() -> str:
    k = keeper()
    if not k or not SEALED.exists():
        return ""
    raw = base64.b64decode(SEALED.read_text())
    try:
        return k.decrypt(raw[:12], raw[12:], SEALED_AAD).decode("utf-8")
    except Exception:
        return ""


def keep(pw: str) -> None:
    """Seal the passcode that opens the data now, ready for the next change."""
    if opens(PROBE.read_bytes(), pw) is None:
        sys.exit("This passcode does not open the Fiji data, so it was not kept")
    if read_kept() == pw:
        print("sealed copy: unchanged")
        return
    k = keeper()
    if not k:
        sys.exit("FIJI_PASSCODE_KEEPER_KEY secret is missing")
    iv = os.urandom(12)
    SEALED.write_text(base64.b64encode(iv + k.encrypt(iv, pw.encode("utf-8"), SEALED_AAD)).decode() + "\n")
    print("sealed copy: updated")


def fiji_files() -> list[Path]:
    """Encrypted files the Fiji dashboard and Admin read."""
    names = set()
    for js in ("demo-gate.js", "db-gate.js"):
        names |= set(re.findall(r"'(data/[^']+\.enc)'", (ROOT / "js" / js).read_text()))
    return [ROOT / n for n in sorted(names) if (ROOT / n).exists()]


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
    new = os.environ.get("VAVELAB_PASSCODE", "")
    if sys.argv[1:] == ["--keep"]:
        keep(new)
        return 0
    if len(new) < 12:
        sys.exit("VAVELAB_PASSCODE is missing or shorter than 12 characters. Nothing was changed.")
    # The unlock box trims spaces, so a passcode saved with one could never be typed.
    if new != new.strip() or not new.isascii() or not new.isprintable():
        sys.exit("VAVELAB_PASSCODE starts or ends with a space or line break, or has an accented or "
                 "special letter. Save it again with plain letters, numbers and symbols. Nothing was changed.")
    old = os.environ.get("VAVELAB_PASSCODE_OLD", "") or read_kept()
    if old == new:
        sys.exit("VAVELAB_PASSCODE still holds the current passcode. Save a new one first. Nothing was changed.")
    if opens(PROBE.read_bytes(), old) is None and opens(PROBE.read_bytes(), new) is None:
        sys.exit("The current passcode is not available, so the data cannot be unlocked. Nothing was changed.")
    before = [f for f in fiji_files() if opens(f.read_bytes(), old) or opens(f.read_bytes(), new)]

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

    missed = [f.name for f in before if opens(f.read_bytes(), new) is None]
    if missed:
        sys.exit("These files do not open with the new passcode: " + ", ".join(missed))
    if read_kept() or keeper():
        keep(new)
    print(f"checked {len(before)} dashboard file(s): all open with the new passcode")
    print(f"rotated {rotated} file(s); {already} already on the new passcode")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
