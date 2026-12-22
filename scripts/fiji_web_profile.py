#!/usr/bin/env python3
"""Rebuild Fiji's two web-profile files from the rows exported from Supabase.

data/scholar-enrichment.json (photo, sector, links) and
data/scholar-insights-master.json (keywords, summaries) used to be written by
the Admin page itself. When FIJI_SOURCE is "supabase" the Admin saves to the
database, so the refresh builds them. Photos uploaded in the Admin become
img/scholars/<Scholar ID>.jpg. Prints counts only: the run log is public.
"""
import argparse
import base64
import json
import re
import sys
from pathlib import Path

ENRICHMENT, INSIGHTS = "scholar-enrichment.json", "scholar-insights-master.json"
FIELDS = (("photo", "photo"), ("sector", "sector"), ("institution_url", "institutionUrl"), ("department_url", "departmentUrl"))


def build(rows):
    enrichment, insights, photos = {}, {}, {}
    for r in rows:
        sid, saved = r["scholar_id"], r["other_saved"] or {}
        if not re.fullmatch(r"[A-Z]{3}-S\d{4,}", sid):
            raise SystemExit("Stopped: a scholar ID is not in the expected form.")
        entry = dict(saved.get("enrichment") or {})
        entry.update({name: r[column] for column, name in FIELDS if r[column]})
        if r["photo_data"]:
            m = re.fullmatch(r"data:image/jpeg;base64,([A-Za-z0-9+/=\s]+)", r["photo_data"])
            picture = base64.b64decode(m.group(1)) if m else b""
            if picture[:2] != b"\xff\xd8":
                raise SystemExit("Stopped: an uploaded photo is not a JPEG picture.")
            photos[sid] = picture
            entry["photo"] = f"img/scholars/{sid}.jpg"
        if r["edited_at"]:
            entry["updatedAt"] = max(entry.get("updatedAt", ""), r["edited_at"])
        if entry:
            enrichment[sid] = entry
        if r["insights"]:
            entry = {**(saved.get("insights") or {}), **json.loads(r["insights"])}
            if r["insights_edited_at"]:
                entry["updatedAt"] = max(entry.get("updatedAt", ""), r["insights_edited_at"])
            insights[sid] = entry
    return {ENRICHMENT: enrichment, INSIGHTS: insights}, photos


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--export", required=True, help="web_profile.json from supabase_fiji_export.py")
    ap.add_argument("--prev-dir", required=True, help="the published files, unlocked")
    ap.add_argument("--data-dir", default="data")
    ap.add_argument("--photo-dir", default="img/scholars")
    a = ap.parse_args()
    built, photos = build(json.loads(Path(a.export).read_text()))
    for name, scholars in built.items():
        raw = (Path(a.prev_dir) / name).read_bytes()
        published = json.loads(raw)
        old = published.get("scholars") or {}
        differ = [s for s in old.keys() | scholars.keys() if old.get(s) != scholars.get(s)]
        fields = {}
        for s in differ:
            before, after = old.get(s) or {}, scholars.get(s) or {}
            for k in before.keys() | after.keys():
                if before.get(k) != after.get(k):
                    fields[k] = fields.get(k, 0) + 1
        print(f"{name}: {len(old)} scholars published, {len(scholars)} from Supabase, {len(differ)} different"
              + "".join(f"; {k} {n}" for k, n in sorted(fields.items())))
        if len(scholars) < 0.9 * len(old):
            sys.exit("Stopped, the published version is kept: too many web profiles are missing.")
        # Unchanged content keeps the published bytes, so nothing is locked again for no reason.
        if differ:
            dates = [e["updatedAt"] for e in scholars.values() if e.get("updatedAt")]
            published.update(scholars=dict(sorted(scholars.items())), updatedAt=max(dates, default=published.get("updatedAt")))
            raw = json.dumps(published, ensure_ascii=False, indent=2).encode()
        (Path(a.data_dir) / name).write_bytes(raw)
    written = 0
    for sid, picture in photos.items():
        target = Path(a.photo_dir) / f"{sid}.jpg"
        if not target.exists() or target.read_bytes() != picture:
            target.write_bytes(picture)
            written += 1
    print(f"Uploaded photos: {len(photos)} saved in the Admin, {written} new or changed")


if __name__ == "__main__":
    main()
