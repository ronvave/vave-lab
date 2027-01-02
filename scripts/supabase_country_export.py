#!/usr/bin/env python3
"""Rebuild one country's worksheets from Supabase (read-only).

Used by that country's refresh and by the Regional rebuild while the repository
variable <COUNTRY>_SOURCE is "supabase". The rows come from the <country>-admin
function, which gives them only to this repository's own GitHub runs on main
(GitHub's signed identity), so no password is stored here. Logs show counts only.

  supabase_country_export.py COUNTRY OUT_DIR    fetch; write rows.json and source.json
  ... --dump DIR                                also write the refresh's input files
  ... --previous DIR                            stop if records fell by more than 10%,
                                                not counting scholars moved or deleted in the Admin
  ... --share-links                             publish the scholar profile links
  ... --from-file FILE                          use a saved reply (local tests)
"""
import argparse
import importlib
import json
import os
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

from university_locations import locate

HERE = Path(__file__).resolve().parent
COUNTRIES = {"tonga": "Tonga", "solomon": "Solomon Islands", "vanuatu": "Vanuatu", "samoa": "Samoa", "hawaii": "Hawaiʻi",
             "fsm": "Federated States of Micronesia", "asm": "American Samoa", "png": "Papua New Guinea", "nz": "New Zealand",
             "nro": "Naoero", "tuv": "Tuvalu", "kir": "Kiribati", "mhl": "Marshall Islands", "plw": "Palau"}
FILES = {"tonga": "tongan"}  # the word used in file names, where it differs
KIT = ("samoa", "hawaii", "fsm", "asm", "png", "nz", "nro", "tuv", "kir", "mhl", "plw")  # read through country_kit/governance_dump.py
MAY_BE_EMPTY = {"nz": ("Publications", "Authorship")}
PREVIOUS = {"scholars": "scholars", "publications": "publications", "authorship": "authorship", "degrees": "grad-degrees"}


def fetch(c):
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + f"&audience={c}-admin-export"
    ask = urllib.request.Request(url, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    token = json.load(urllib.request.urlopen(ask, timeout=30))["value"]
    ask = urllib.request.Request(f"https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/{c}-admin", data=b'{"action":"export"}', method="POST",
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(ask, timeout=100))
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Stopped: Supabase refused the request ({e.code}).")


def leave_out_hidden(data):
    """Drop scholars whose Review Status starts with "Hidden", and everything that is only theirs.

    Their records stay in Supabase and in the Admin. Done here, before anything is read,
    so no card, list, map, news story, profile link or total on any page includes them.
    A publication stays when a scholar who is shown also wrote it, or when none was linked.
    """
    def table(tab):
        sheet = data["tabs"].get(tab)
        return (sheet["head"][-1], sheet["rows"]) if sheet else ([], {})

    def cell(head, row, name):
        i = head.index(name) if name in head else -1
        return str(row[i] or "").strip() if 0 <= i < len(row) else ""

    def ids(text):
        return [x for x in re.split(r"[\s,;|]+", text) if x]

    head, people = table("Scholars")
    hidden = {cell(head, r, "Scholar ID"): cell(head, r, "Updated At") for r in people.values()
              if cell(head, r, "Review Status").lower().startswith("hidden")}
    if not hidden:
        return
    before = dict(data["counts"])
    lost, kept = set(), {}
    ahead, links = table("Authorship")
    key = "Publication ID / BibTeX Key"
    for r in links.values():
        pid, sid = cell(ahead, r, key), cell(ahead, r, "Scholar ID")
        lost.add(pid) if sid in hidden else kept.setdefault(pid, set()).add(sid)
    phead, pubs = table("Publications")
    multi = [h for h in phead if re.search(r"Scholar IDs?$", h)]
    for r in pubs.values():
        pid, named = cell(phead, r, key), {x for h in multi for x in ids(cell(phead, r, h))}
        if named & set(hidden):
            lost.add(pid)
        if named - set(hidden):
            kept.setdefault(pid, set()).update(named - set(hidden))
    gone = {p for p in lost if p and p not in kept}
    for tab in data["tabs"]:
        head, rows = table(tab)
        who = [h for h in head if re.match(r"Scholar IDs?\b", h)]
        for n, r in list(rows.items()):
            named = [x for h in who for x in ids(cell(head, r, h))]
            if (named and not set(named) - set(hidden)) or cell(head, r, key) in gone:
                del rows[n]
                continue
            for h in who + (multi if tab == "Publications" else []):
                if set(ids(cell(head, r, h))) & set(hidden):
                    r[head.index(h)] = ", ".join(x for x in ids(cell(head, r, h)) if x not in hidden)
            if tab == "Publications" and cell(head, r, key) in lost:
                for h in head:
                    if re.fullmatch(r"Linked .*Scholar Count", h):
                        r[head.index(h)] = str(len(kept[cell(head, r, key)]))
    for what, tab in (("scholars", "Scholars"), ("degrees", "Graduate Degrees"), ("publications", "Publications"), ("authorship", "Authorship")):
        data["counts"][what] = len(table(tab)[1])
    # Like a scholar moved out in the Admin, a hidden one is an expected loss for a week.
    week = (datetime.now(timezone.utc) - timedelta(days=7)).strftime("%Y-%m-%d")
    if max(hidden.values()) >= week:
        removed = data["removed"] = dict(data.get("removed") or {})
        for what in PREVIOUS:
            removed[what] = int(removed.get(what) or 0) + before[what] - data["counts"][what]
    print(f"Left out as hidden: {len(hidden)} scholars, {len(gone)} publications that are only theirs.")


def worksheets(c, data):
    """{worksheet: rows}, each row at its own row number, as the Sheet gave them."""
    out, first = {}, {}
    for tab, sheet in data["tabs"].items():
        rows, top = {int(k): v for k, v in sheet["rows"].items()}, len(sheet["head"])
        if top not in (1, 4) or min(rows, default=top + 1) <= top:
            raise SystemExit("Stopped: a worksheet came back in an unexpected shape.")
        out[tab], first[tab] = [list(r) for r in sheet["head"]] + [rows.get(i, []) for i in range(top + 1, max(rows, default=top) + 1)], top
    for tab in ("Scholars", "Graduate Degrees", "Publications", "Authorship", "Positions"):
        if len(out.get(tab, ())) <= first.get(tab, 0) and tab not in MAY_BE_EMPTY.get(c, ()):
            raise SystemExit(f"Stopped: the {tab} worksheet came back empty.")
    if c == "tonga":
        tonga_lists(data, out)
    if c == "asm":  # the record says Male and Female; its dashboard counts Tāne and Fafine
        named = {"Male": "Tāne", "Female": "Fafine"}
        col = out["Scholars"][first["Scholars"] - 1].index("Gender")
        for r in out["Scholars"][first["Scholars"]:]:
            if len(r) > col:
                r[col] = named.get(r[col], r[col])
    return out, first


def tonga_lists(data, out):
    """The mobility map's two lists, worked out from the current degrees instead of a saved copy."""
    def named(tab):
        head = out[tab][3]
        return [dict(zip(head, r + [""] * (len(head) - len(r)))) for r in out[tab][4:]]

    places = {r[0]: r for r in data["coordinates"]}
    degrees = {d["Degree ID"]: d for d in named("Graduate Degrees")}
    people = {p["Scholar ID"]: p for p in named("Scholars") + named("Part-Tongan")}
    if not places or not data["pathway"]:
        raise SystemExit("Stopped: Tonga's mobility lists came back empty.")
    look = out["Lookups"]
    at = look[3].index("University")
    look[4:] = [[""] * at + [str(v or "") for v in r] for r in data["coordinates"]]
    head, rows = out["M>PhD mobility"][3], []
    for m in data["pathway"]:
        person = people.get(m["scholar_id"], {})
        row = {"Scholar ID": m["scholar_id"], "scholar_id": m["scholar_id"], "scholar": m["scholar_name"],
               "last": person.get("Family Name", ""), "first": person.get("Given Names", "")}
        for k, side in (("m", "masters"), ("p", "phd")):
            d, uni = degrees.get(m[side + "_degree_id"], {}), m[side + "_university"] or ""
            place = places.get(uni) or ["", "", *reversed(locate(uni, m[side + "_country"]) or ("", ""))]
            year = re.search(r"(?:19|20)\d\d", d.get("Year / Status", "") or d.get("Finish / Completion Year", ""))
            row |= {f"{k}_uni": uni, f"{k}_in": m[side + "_field"] or "", f"{k}_country": m[side + "_country"] or "", f"{k}_city": d.get("City", ""),
                    f"{k}_lon": place[2], f"{k}_lat": place[3], f"{k}_year": year[0] if year else ""}
        rows.append([str(row.get(h) or "") for h in head])
    out["M>PhD mobility"][4:] = rows


def check_totals(c, data, folder):
    # Scholars moved or deleted on purpose in the Admin this past week are an expected loss.
    gone = data.get("removed") or {}
    for what, name in PREVIOUS.items():
        path = Path(folder) / f"{FILES.get(c, c)}-master-{name}.json"
        if not path.exists():
            continue
        saved = json.loads(path.read_text())
        lists = [saved] if isinstance(saved, list) else [v for v in saved.values() if isinstance(v, list)]
        before, now = max(map(len, lists), default=0), data["counts"][what]
        print(f"{what}: {before} on the dashboard, {now} in Supabase" + (f", {gone[what]} removed on purpose" if gone.get(what) else ""))
        if now < (before - gone.get(what, 0)) * 0.9:
            raise SystemExit(f"Stopped: {what} fell by more than 10%; the published data was kept.")


def share_links(c, rows, top):
    sys.path.insert(0, str(HERE / "country_kit"))
    from v2_crypto import publish_share_map

    missing, mapping = importlib.import_module(f"{FILES.get(c, c)}_sync_share_tokens").prepare(rows, create_missing=False)
    if len(mapping) != sum(1 for r in rows[top:] if r and r[0]):
        raise SystemExit("Stopped: a scholar has no profile link code.")
    publish_share_map(FILES.get(c, c), COUNTRIES[c], mapping)
    print(f"Profile links published for {len(mapping)} scholars.")


def write_inputs(c, rows, folder, data):
    folder.mkdir(parents=True, exist_ok=True)
    if c in KIT:
        sys.path.insert(0, str(HERE / "country_kit"))
        import governance_dump

        def no_sheet(master, tab):
            if tab.startswith("Part-"):  # not every country has this worksheet
                return None
            raise SystemExit(f"Stopped: the {tab} worksheet is missing from the Supabase reply.")

        governance_dump.fetch = no_sheet
        governance_dump.build(c, folder, cache=rows)
    elif c == "vanuatu":
        (folder / "source.json").write_text(json.dumps(rows, ensure_ascii=False))
        (folder / "enrichment.json").write_text(json.dumps(data["enrichment"], ensure_ascii=False))
    else:
        for tab, r in rows.items():
            name = tab.replace(" ", "_").replace("/", "_").replace(">", "gt")
            (folder / f"{name}.json").write_text(json.dumps({"rows": r}, ensure_ascii=False))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("country", choices=COUNTRIES)
    ap.add_argument("out")
    ap.add_argument("--dump")
    ap.add_argument("--previous")
    ap.add_argument("--share-links", action="store_true")
    ap.add_argument("--from-file")
    a = ap.parse_args()
    c = a.country
    data = json.loads(Path(a.from_file).read_text()) if a.from_file else fetch(c)
    leave_out_hidden(data)
    rows, top = worksheets(c, data)
    if a.previous:
        check_totals(c, data, a.previous)
    from supabase_cook_export import put_pictures

    put_pictures(rows["News"], data.get("files") or {})
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "rows.json").write_text(json.dumps(rows, ensure_ascii=False))
    (out / "source.json").write_text(json.dumps({"name": data["name"], "modifiedTime": data["modifiedTime"], "removed": data.get("removed") or {}}))
    if a.dump:
        write_inputs(c, rows, Path(a.dump), data)
    if a.share_links:
        share_links(c, rows["Scholars"], top["Scholars"])
    print("Read from Supabase:", ", ".join(f"{v} {k}" for k, v in sorted(data["counts"].items())), "| last changed", data["modifiedTime"])


if __name__ == "__main__":
    main()
