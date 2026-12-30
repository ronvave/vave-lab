#!/usr/bin/env python3
"""Rebuild the Cook Islands worksheets from Supabase (read-only).

Used by the Cook Islands refresh and the Regional rebuild while the repository
variable COOK_SOURCE is "supabase". The rows come from the cook-admin function,
which gives them only to this repository's own GitHub runs on main (GitHub's
signed identity), so no password is stored here. Logs show counts only.

  supabase_cook_export.py OUT_DIR               fetch; write rows.json and source.json
  supabase_cook_export.py OUT_DIR --dump DIR    also write the refresh's input files
  ... --previous DIR                            stop if records fell by more than 10%
  ... --share-links                             publish the scholar profile links
  ... --from-file FILE                          use a saved reply (local tests)
"""
import argparse
import base64
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

URL = "https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/cook-admin"
AUDIENCE = "cook-admin-export"
HERE = Path(__file__).resolve().parent
HEADER_ROW = 4
NEEDED = ("Scholars", "Graduate Degrees", "Publications", "Authorship", "Positions", "Institutions", "News")
PREVIOUS = {"scholars": "cook-master-scholars.json", "publications": "cook-master-publications.json",
            "authorship": "cook-master-authorship.json", "degrees": "cook-master-grad-degrees.json"}


def fetch():
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=" + AUDIENCE
    ask = urllib.request.Request(url, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
    ask = urllib.request.Request(URL, data=b'{"action":"export"}', method="POST",
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(ask, timeout=90))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Stopped: Supabase refused the request ({e.code}).")


def worksheets(data):
    """{worksheet: rows}, each row at its own row number, as the Sheet gave them."""
    out = {}
    for tab, sheet in data["tabs"].items():
        rows = {int(k): v for k, v in sheet["rows"].items()}
        if len(sheet["head"]) != HEADER_ROW or min(rows, default=HEADER_ROW + 1) <= HEADER_ROW:
            raise SystemExit("Stopped: a worksheet came back in an unexpected shape.")
        out[tab] = [list(r) for r in sheet["head"]] + [rows.get(i, []) for i in range(HEADER_ROW + 1, max(rows, default=HEADER_ROW) + 1)]
    for tab in NEEDED:
        if len(out.get(tab, ())) <= HEADER_ROW:
            raise SystemExit("Stopped: a worksheet came back empty.")
    return out


def check_totals(data, folder):
    # Scholars moved or deleted on purpose in the Admin this past week are an expected loss.
    gone = data.get("removed") or {}
    for what, name in PREVIOUS.items():
        path = Path(folder) / name
        if not path.exists():
            continue
        saved = json.loads(path.read_text())
        lists = [saved] if isinstance(saved, list) else [v for v in saved.values() if isinstance(v, list)]
        before, now = max(map(len, lists), default=0), data["counts"][what]
        print(f"{what}: {before} on the dashboard, {now} in Supabase")
        if now < (before - gone.get(what, 0)) * 0.9:
            raise SystemExit(f"Stopped: {what} fell by more than 10%; the published data was kept.")


def put_pictures(rows, files):
    """Approved event flyers and QR codes go inside the locked news file."""
    from supabase_fiji_export import FLYER_PDF_LIMIT, picture_link

    def text(ref, side):
        found = files.get(ref.removeprefix("admin-file:"))
        if not found:
            return ""
        content = base64.b64decode(found["data"])
        try:
            if found["mime"] != "application/pdf":
                return picture_link(content, side)
            import pymupdf

            with pymupdf.open(stream=content, filetype="pdf") as pdf:
                out = picture_link(pdf[0].get_pixmap(dpi=150).tobytes("png"), side)
            if len(content) <= FLYER_PDF_LIMIT:
                out += " data:application/pdf;base64," + base64.b64encode(content).decode()
            return out
        except Exception:  # one bad file must not hold up the whole refresh
            print("An event file could not be opened; it was left out.")
            return ""

    head = rows[HEADER_ROW - 1]
    flyer, details = (head.index(h) if h in head else None for h in ("Flyer URL", "Event Details"))
    for row in rows[HEADER_ROW:]:
        if flyer is not None and len(row) > flyer and row[flyer].startswith("admin-file:"):
            row[flyer] = text(row[flyer], 1400)
        if details is not None and len(row) > details and "admin-file:" in row[details]:
            event = json.loads(row[details])
            for k, v in list(event.items()):
                if isinstance(v, str) and v.startswith("admin-file:"):
                    event[k] = text(v, 600)
            row[details] = json.dumps(event, ensure_ascii=False)


def share_links(rows):
    sys.path.insert(0, str(HERE / "country_kit"))
    from cook_sync_share_tokens import prepare
    from v2_crypto import publish_share_map

    missing, mapping = prepare(rows, create_missing=False)
    if len(mapping) != sum(1 for r in rows[HEADER_ROW:] if r and r[0]):
        raise SystemExit("Stopped: a scholar has no profile link code.")
    publish_share_map("cook", "Cook Islands", mapping)
    print(f"Profile links published for {len(mapping)} scholars.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--dump")
    ap.add_argument("--previous")
    ap.add_argument("--share-links", action="store_true")
    ap.add_argument("--from-file")
    a = ap.parse_args()
    data = json.loads(Path(a.from_file).read_text()) if a.from_file else fetch()
    rows = worksheets(data)
    if a.previous:
        check_totals(data, a.previous)
    put_pictures(rows["News"], data.get("files") or {})
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "rows.json").write_text(json.dumps(rows, ensure_ascii=False))
    (out / "source.json").write_text(json.dumps({"name": data["name"], "modifiedTime": data["modifiedTime"]}))
    if a.dump:
        sys.path.insert(0, str(HERE / "country_kit"))
        import governance_dump

        def no_sheet(master, tab):
            raise SystemExit("Stopped: a worksheet is missing from the Supabase reply.")

        governance_dump.fetch = no_sheet
        governance_dump.build("cook", Path(a.dump), cache=rows)
    if a.share_links:
        share_links(rows["Scholars"])
    print("Read from Supabase:", ", ".join(f"{v} {k}" for k, v in sorted(data["counts"].items())), "| last changed", data["modifiedTime"])


if __name__ == "__main__":
    main()
