#!/usr/bin/env python3
"""Keep direct-profile share tokens aligned with the authoritative scholar roster."""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import secrets
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

MAGIC = b"IVAV"
SHARE_WRAP_PREFIX = "vavelab-fiji-share-v2|"


ID_RE = re.compile(r"^ITK-S\d{4}$")
HEX40_RE = re.compile(r"^[0-9a-f]{40}$")


def load_json(path: Path, default: dict) -> dict:
    if not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, value: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Preserve the established compact, Scholar-ID insertion order so adding
    # one scholar changes only that scholar's two shard files.
    path.write_text(json.dumps(value, separators=(",", ":")), encoding="utf-8")


def _pass() -> str:
    pw = os.environ.get("VAVELAB_PASSCODE", "")
    if len(pw) < 12:
        raise SystemExit("VAVELAB_PASSCODE is required to read and write the encrypted share-token map")
    return pw


def _key(pw: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt,
                      iterations=200_000).derive(pw.encode("utf-8"))


def load_private_map(path: Path, pw: str) -> dict:
    """Read data/share-public/<n>.json.enc; fall back to legacy plaintext once."""
    enc = path.with_name(path.name + ".enc")
    if enc.exists():
        blob = enc.read_bytes()
        assert blob[:4] == MAGIC, f"{enc} is not an IVAV blob"
        plain = AESGCM(_key(pw, blob[4:20])).decrypt(blob[20:32], blob[32:], None)
        return json.loads(plain.decode("utf-8"))
    return load_json(path, {"m": {}})


def write_private_map(path: Path, value: dict, pw: str) -> None:
    """Write the encrypted token map only when its content changes (no SHA churn)."""
    enc = path.with_name(path.name + ".enc")
    plain = json.dumps(value, separators=(",", ":")).encode("utf-8")
    if enc.exists():
        blob = enc.read_bytes()
        try:
            if AESGCM(_key(pw, blob[4:20])).decrypt(blob[20:32], blob[32:], None) == plain:
                if path.exists():
                    path.unlink()
                return
        except Exception:
            pass
    salt, iv = os.urandom(16), os.urandom(12)
    enc.parent.mkdir(parents=True, exist_ok=True)
    enc.write_bytes(MAGIC + salt + iv + AESGCM(_key(pw, salt)).encrypt(iv, plain, None))
    if path.exists():
        path.unlink()


def wrap_for_token(token: str, sid: str, pw: str) -> str:
    """Passcode encrypted under a key only the token holder can derive.

    Deterministic (IV derived from the token), so unchanged tokens and an
    unchanged passcode produce byte-identical shard files on every refresh.
    """
    key = hashlib.sha256((SHARE_WRAP_PREFIX + token).encode("ascii")).digest()
    iv = hashlib.sha256(("vavelab-fiji-share-iv|" + token).encode("ascii")).digest()[:12]
    ct = AESGCM(key).encrypt(iv, pw.encode("utf-8"), sid.encode("ascii"))
    return base64.urlsafe_b64encode(iv + ct).rstrip(b"=").decode("ascii")


def retired_codes() -> set:
    """Hashes of Fiji profile codes that were once readable in public files."""
    path = Path(__file__).resolve().parent / "country_kit" / "retired_share_codes.json"
    return set(load_json(path, {}).get("fiji") or [])


def is_retired(token: str, retired: set) -> bool:
    return hashlib.sha256(("vavelab-share-id|" + token).encode("utf-8")).hexdigest() in retired


def scholar_ids(path: Path) -> set[str]:
    doc = load_json(path, {})
    # The Master-file transformer writes this snapshot as a JSON list.  Keep
    # support for the older {"scholars": [...]} envelope, but never call
    # .get() on a list: that would abort every refresh before deployment.
    if isinstance(doc, list):
        rows = doc
    elif isinstance(doc, dict):
        rows = doc.get("scholars", [])
    else:
        rows = []
    ids = {
        str(row.get("Scholar ID", "")).strip().upper()
        for row in rows
        if isinstance(row, dict)
    }
    invalid = sorted(sid for sid in ids if sid and not ID_RE.fullmatch(sid))
    if invalid:
        raise SystemExit("Invalid Scholar ID(s): " + ", ".join(invalid))
    return {sid for sid in ids if ID_RE.fullmatch(sid)}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scholars", type=Path, default=Path("data/itaukei-master-scholars.json"))
    parser.add_argument("--add-id", action="append", default=[])
    parser.add_argument("--no-prune", action="store_true")
    parser.add_argument("--data-dir", type=Path, default=Path("data"))
    parser.add_argument("--codes", type=Path, help="Share codes saved in the database; new scholars use these")
    args = parser.parse_args()
    if args.codes and not args.codes.exists():
        raise SystemExit("The database share codes are missing")
    codes = {sid: str(code).lower() for sid, code in load_json(args.codes, {}).items()} if args.codes else {}

    roster = set()
    if args.scholars.exists():
        roster = scholar_ids(args.scholars)
    roster.update(str(sid).strip().upper() for sid in args.add_id)
    if not roster or any(not ID_RE.fullmatch(sid) for sid in roster):
        raise SystemExit("A valid authoritative scholar roster is required")

    public_dir = args.data_dir / "share-public"
    index_dir = args.data_dir / "share-index"
    pw = _pass()
    public_docs = []
    tokens: dict[str, str] = {}
    for shard in range(5):
        doc = load_private_map(public_dir / f"{shard}.json", pw)
        public_docs.append(doc)
        tokens.update(doc.get("m", {}))

    if not args.no_prune:
        tokens = {sid: token for sid, token in tokens.items() if sid in roster}
    # A code that was once public is never published again: wrapping the
    # passcode with it would give the passcode away. The database's new code
    # replaces it; during a passcode change (no --codes) the link waits for the
    # next refresh.
    retired = retired_codes()
    dropped = {sid for sid, token in tokens.items() if is_retired(str(token).lower(), retired)}
    tokens = {sid: token for sid, token in tokens.items() if sid not in dropped}
    if args.codes and any(is_retired(code, retired) for code in codes.values()):
        raise SystemExit("Stopped: a profile link code that was once public is still in use; replace the codes first.")
    new_ids = []
    for sid in sorted(roster):
        if retired and not args.codes and sid not in tokens:
            continue
        token = str(tokens.get(sid, "")).lower()
        if not HEX40_RE.fullmatch(token):
            # The update forms check the database's code, so publish that one.
            code = codes.get(sid, "")
            if HEX40_RE.fullmatch(code) and code not in tokens.values():
                tokens[sid] = code
            else:
                tokens[sid] = secrets.token_hex(20)
            new_ids.append(sid)
    # Published codes are never replaced here, so links already sent keep
    # working. The log is public: name the scholars only, never the codes.
    if args.codes:
        differ = sorted(sid for sid, token in tokens.items() if codes.get(sid) != token)
        if differ:
            print("::warning::Share code differs from the database for: " + ", ".join(differ))
        else:
            print("All published share codes match the database.")

    hex_digits = "0123456789abcdef"
    private_docs = {
        shard: load_json(index_dir / f"{shard}.json", {"v": 1, "m": {}})
        for shard in hex_digits
    }

    # Preserve every existing shard and insertion order. New Scholar IDs are
    # appended to the final public shard; their reverse hash goes to its
    # natural hexadecimal shard.
    for doc in public_docs:
        doc["m"] = {
            sid: token for sid, token in doc.get("m", {}).items()
            if sid in tokens and sid not in dropped
        }
    for sid in new_ids:
        public_docs[-1]["m"][sid] = tokens[sid]

    for doc in private_docs.values():
        doc["m"] = {
            cap_hash: sid for cap_hash, sid in doc.get("m", {}).items()
            if sid in tokens and sid not in dropped
        }
    indexed_ids = {sid for doc in private_docs.values() for sid in doc["m"].values()}
    for sid, token in tokens.items():
        if sid in indexed_ids:
            continue
        cap_hash = hashlib.sha256(token.encode("ascii")).hexdigest()[:32]
        private_docs[cap_hash[0]]["m"][cap_hash] = sid

    # v2: each index entry also carries the data passcode wrapped under a key
    # derived from that scholar's private token, so a profile link unlocks
    # without any passcode living in the public site code.
    for doc in private_docs.values():
        doc["v"] = 2
        doc["w"] = {}
    for sid, token in tokens.items():
        cap_hash = hashlib.sha256(token.encode("ascii")).hexdigest()[:32]
        private_docs[cap_hash[0]]["w"][cap_hash] = wrap_for_token(token, sid, pw)

    for shard, doc in enumerate(public_docs):
        write_private_map(public_dir / f"{shard}.json", doc, pw)
    for shard, doc in private_docs.items():
        write_json(index_dir / f"{shard}.json", doc)

    print(f"Share tokens synchronized for {len(tokens)} scholars.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
