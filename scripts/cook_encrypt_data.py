#!/usr/bin/env python3
"""Sister clone of scripts/encrypt_data.py for the Cook Islands Scholar Database.

Encrypt the plaintext JSON data files with the Cook Islands-specific passcode
(distinct from the iTaukei system's). Never touches data/itaukei-* targets.

The database page's client-side JS decrypts them via WebCrypto after a
successful lock-screen entry. Format used by both sides:

  file bytes = magic (4)  ||  salt (16)  ||  iv (12)  ||  ciphertext+tag

  magic         = b"IVAV" (marks a Vave-Lab encrypted blob, version 1)
  salt          = per-file random bytes fed to PBKDF2-SHA256 (200k iters)
                  to derive the 256-bit AES key from the passcode. Each
                  .enc file is fully self-describing: readers derive the
                  key from (passcode, salt-from-this-file). There is NO
                  shared-salt invariant across files — writers (this
                  script, the admin browser, workflows) can encrypt any
                  single file independently with a fresh salt and every
                  other file stays decryptable.
  iv            = per-file random 96-bit nonce for AES-GCM
  ciphertext+tag= AES-GCM(key, iv, plaintext) — includes the 16-byte tag

Passcode comes from the VAVELAB_COOK_PASSCODE env variable (distinct
from the iTaukei system's VAVELAB_PASSCODE). Never commit it.

CLI:
  python scripts/cook_encrypt_data.py              # encrypt every known
                                                    #   target whose
                                                    #   plaintext exists
  python scripts/cook_encrypt_data.py cook-scholar-profiles.json  # encrypt only
                                                        #   the listed
                                                        #   files
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

MAGIC = b"IVAV"
ITERATIONS = 200_000

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"

# Every file the database JS fetches. Anything not on this list stays
# plaintext (public map geometry is fine to leave open).
TARGETS = [
    "cook-zotero-snapshot.json",
    "cook-world-universities.json",
    "cook-districts.json",
    "cook-scholar-profiles.json",
    "cook-last-sync.json",
    "cook-graduate-studies.json",
    "cook-scholar-insights.json",
    "cook-workplace-coords.json",
    "cook-districts.geojson",
    "cook-uni-country-overrides.json",
    "cook-auto-resolved.json",
    "cook-body-composition.json",
    # ==== Master-file V2 preview snapshots ====
    "cook-master-scholars.json",
    "cook-master-publications.json",
    "cook-master-authorship.json",
    "cook-master-researcher-authorship.json",
    "cook-master-grad-degrees.json",
    "cook-master-mobility.json",
    "cook-master-geography.json",
    "cook-master-positions.json",
    "cook-master-news.json",
    "cook-master-geography-coordinates.json",
    "cook-master-aggregates.json",
    "cook-master-worldpoints.json",
    "cook-body-composition-master.json",
    "cook-last-master-sync.json",
]


def derive_key(passcode: str, salt: bytes) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=ITERATIONS,
    )
    return kdf.derive(passcode.encode("utf-8"))


def encrypt_one(name: str, passcode: str) -> bool:
    """Encrypt a single plaintext file with its own fresh random salt.

    Returns True if the file was encrypted, False if the plaintext was
    missing (caller decides whether that's a warning or an error).
    """
    src = DATA_DIR / name
    if not src.exists():
        return False
    salt = os.urandom(16)
    key = derive_key(passcode, salt)
    iv = os.urandom(12)
    aes = AESGCM(key)
    plaintext = src.read_bytes()
    body = aes.encrypt(iv, plaintext, associated_data=None)
    blob = MAGIC + salt + iv + body
    dst = DATA_DIR / (name + ".enc")
    dst.write_bytes(blob)
    print(
        f"  encrypted {name} \u2192 {name}.enc "
        f"({len(plaintext):>7,} B \u2192 {len(blob):>7,} B, "
        f"salt={salt.hex()[:8]}\u2026)"
    )
    return True


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "names",
        nargs="*",
        help=(
            "File names under data/ to encrypt (e.g. scholar-profiles.json). "
            "If omitted, encrypts every known target whose plaintext exists."
        ),
    )
    args = ap.parse_args()

    passcode = os.environ.get("VAVELAB_COOK_PASSCODE")
    if not passcode:
        print("ERROR: set VAVELAB_COOK_PASSCODE in the environment.", file=sys.stderr)
        return 1

    if args.names:
        names = args.names
        # Validate the caller isn't sneaking in an unknown target.
        unknown = [n for n in names if n not in TARGETS]
        if unknown:
            print(
                f"ERROR: unknown target(s): {', '.join(unknown)}\n"
                f"Known: {', '.join(TARGETS)}",
                file=sys.stderr,
            )
            return 2
    else:
        names = TARGETS

    missing: list[str] = []
    for name in names:
        if not encrypt_one(name, passcode):
            missing.append(name)

    if missing:
        print(
            "\nWARNING: skipped (plaintext not found): " + ", ".join(missing),
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
