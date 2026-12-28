#!/usr/bin/env python3
"""Fallback map locations for universities missing from a country's own list.

Panel B2 draws a circle only for a university that has a latitude and longitude.
A country's own list is always used first; this fills the gaps from two public
files. The recorded country must match, so two universities that share a name
are never mixed up.
"""
import json
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
SAME = {"united states of america": "united states", "usa": "united states", "uk": "united kingdom", "guam": "united states"}


def key(text):
    text = unicodedata.normalize("NFKD", re.sub(r"[ʻ‘’'`]", "", text or ""))
    text = "".join(c for c in text if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", text).strip()


@lru_cache(maxsize=1)
def _places():
    out = {}
    for name in ("university-coordinates.json", "regional-university-locations.json"):
        path = DATA / name
        if path.exists():
            for k, v in json.loads(path.read_text(encoding="utf-8"))["locations"].items():
                out.setdefault(key(v.get("name") or k), []).append((v["lat"], v["lng"], key(v.get("country"))))
    return out


def locate(name, country=""):
    """(lat, lng) or None."""
    want = key(country)
    want = SAME.get(want, want)
    for lat, lng, where in _places().get(key(name), ()):
        if not want or not where or SAME.get(where, where) == want:
            return lat, lng
    return None
