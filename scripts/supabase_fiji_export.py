#!/usr/bin/env python3
"""Rebuild the worksheets the Fiji refresh reads, from Supabase (read-only).

Used by the Fiji refresh and the Regional rebuild once the repository variable
FIJI_SOURCE is "supabase", and by test-supabase-fiji-refresh.yml. Nothing here
writes to the database or to the repository. Connection details come from the
standard PG* environment variables.

Two versions are written:
  corrected/  the database's own values (what a switch to Supabase would use)
  as-sheet/   the same rows with each original Sheet cell put back, which
              checks that the connection returns a faithful copy
source.json holds the date a Fiji record was last changed, for Regional's
"Latest update". web_profile.json holds the photos, links and research insights saved in the
Admin; scripts/fiji_web_profile.py turns it into the dashboard's files.
With --share-codes, share_codes.json holds each scholar's profile Share code,
so a new scholar's link uses the code the update forms check. It is private:
never print it.
"""
import base64
import io
import json
import re
import sys
from datetime import timezone
from pathlib import Path

import psycopg

HEADER_ROW = 4
# worksheet: (table, row filter, key column, view of calculated columns)
TABS = {
    "Scholars": ("fiji.scholar", "roster = 'core'", "scholar_id", "fiji.scholar_summary"),
    "Part-iTaukei": ("fiji.scholar", "roster = 'part_itaukei'", "scholar_id", "fiji.scholar_summary"),
    "Publications": ("fiji.publication", "true", "publication_id", "fiji.publication_authors"),
    "Authorship": ("fiji.authorship", "true", "authorship_id", None),
    "Researcher Authorship": ("fiji.researcher_authorship", "true", "researcher_authorship_id", None),
    "Graduate Degrees": ("fiji.degree", "true", "degree_id", "fiji.degree_summary"),
    "Research Geography": ("fiji.research_geography", "true", "geography_record_id", "fiji.research_geography_summary"),
    "Positions": ("fiji.position", "true", "position_id", None),
    "News": ("fiji.news", "true", "news_id", None),
    "Institutions": ("fiji.institution", "true", "institution", "fiji.institution_summary"),
}
MOBILITY = "M>PhD mobility"
# The calculated columns count only Master's and PhD records. These scholars
# show their saved diploma instead, for as long as nothing is calculated.
RECORDED_DIPLOMA = ("ITK-S0188",)
RECORDED_COLUMNS = {"highest_completed_degree": "highest_degree_recorded", "current_pg_status": "pg_status_recorded"}
# Saved by the Supabase Admin; the Sheet never had these for Fiji.
EVENT_COLUMNS = {"Event Details": "event_details", "Event Status": "event_status", "Recording URL": "recording_url", "Flyer URL": "flyer_url"}
FLYER_PDF_LIMIT = 2 * 1024 * 1024
# Must stay unreadable / unwritable for the refresh login.
PRIVATE_TABLES = ("fiji_intake.scholar_profile_submission", "fiji_intake.edit_access_request", "fiji_audit.change_log", "fiji_admin.submission_file")


def snake(header):
    text = re.sub(r"['’?]", "", header)
    return re.sub(r"[^A-Za-z0-9]+", "_", text).strip("_").lower()


def shown(value, true_style="Yes"):
    if value is None:
        return ""
    if value is True:
        return "Yes" if true_style == "Yes" else "TRUE"
    if value is False:
        return "No" if true_style == "Yes" else "FALSE"
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


def table(cur, query, params=None):
    cur.execute(query, params)
    names = [c.name for c in cur.description]
    return [dict(zip(names, row)) for row in cur]


def check_login_is_limited(cur):
    cur.execute("SELECT rolsuper OR rolbypassrls OR rolcreaterole FROM pg_roles WHERE rolname = current_user")
    if cur.fetchone()[0]:
        raise SystemExit("Stopped: this login has more than read-only access.")
    cur.execute(
        """SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
           WHERE n.nspname LIKE 'fiji%%' AND c.relkind IN ('r', 'v')
             AND has_table_privilege(c.oid, 'INSERT, UPDATE, DELETE, TRUNCATE')"""
    )
    if cur.fetchone()[0]:
        raise SystemExit("Stopped: this login can change data.")
    for name in PRIVATE_TABLES:
        schema = name.split(".")[0]
        cur.execute("SELECT has_schema_privilege(%s, 'USAGE')", (schema,))
        if cur.fetchone()[0]:
            raise SystemExit("Stopped: this login can open private submission or audit tables.")


def place_rows(records):
    """Keep old rows in their Sheet order; records added in Supabase go last."""
    rows = {}
    waiting = []
    for r in records:
        if r["sheet_row"] is None or r["sheet_row"] in rows:
            waiting.append(r)
        else:
            rows[r["sheet_row"]] = r
    following = max(rows, default=HEADER_ROW) + 1
    rows.update(enumerate(waiting, following))
    return rows


def current_totals(cur, stored):
    """The Dashboard worksheet with its checked totals counted in the database.

    These are counted separately from the refresh scripts, so the totals check
    still notices rows lost between the database and the dashboard files."""
    from master_file_config import HEADLINE_PUBLICATION_TYPES

    rows = [list(r) for r in stored]

    def one(query, params=None):
        return cur.execute(query, params).fetchone()

    def put(row, column, value):
        rows[row].extend([""] * (column + 1 - len(rows[row])))
        rows[row][column] = str(value)

    def label(text, start=0):
        for i in range(start, len(rows)):
            if rows[i] and rows[i][0].strip().casefold() == text.casefold():
                return i
        raise SystemExit("Stopped: a heading is missing from the stored totals sheet.")

    core = "fiji.scholar s WHERE s.roster = 'core'"
    scholars = one(f"SELECT count(*), count(*) FILTER (WHERE gender = 'Female'), count(*) FILTER (WHERE gender = 'Male') FROM {core}")
    for column, value in zip((0, 3, 5, 7), (*scholars, scholars[0] - scholars[1] - scholars[2])):
        put(4, column, value)
    # The dashboard leaves out degrees held by the part-iTaukei list.
    degrees = one("""SELECT count(*), count(*) FILTER (WHERE v.international_from_fiji)
                     FROM fiji.degree d JOIN fiji.degree_summary v USING (degree_id)
                     WHERE NOT EXISTS (SELECT 1 FROM fiji.scholar s WHERE s.scholar_id = d.scholar_id AND s.roster = 'part_itaukei')""")
    put(7, 0, degrees[0])
    put(7, 3, degrees[1])
    links = one(f"""SELECT count(*), count(DISTINCT a.scholar_id) FILTER (WHERE a.scholar_id IN (SELECT s.scholar_id FROM {core}))
                    FROM fiji.authorship a
                    WHERE NOT EXISTS (SELECT 1 FROM fiji.scholar s WHERE s.scholar_id = a.scholar_id AND s.roster = 'part_itaukei')""")
    totals = {"Publication records": one("SELECT count(*) FROM fiji.publication")[0],
              "Authorship bridge links": links[0], "Scholars with exact links": links[1],
              "Current position records": one("SELECT count(*) FROM fiji.position")[0]}
    headings = [h.strip() for h in rows[9]]
    rows[10] = []
    for heading, value in totals.items():
        put(10, headings.index(heading), value)

    held = {"master": "d.degree_stage ILIKE '%%master%%'", "phd": "(d.degree_stage ILIKE '%%phd%%' OR d.degree_stage ILIKE '%%doctor%%')"}
    done, now = "d.completion_status ILIKE 'completed%%'", "(d.completion_status ILIKE 'in progress%%' OR lower(d.completion_status) IN ('current', 'ongoing'))"
    has = "EXISTS (SELECT 1 FROM fiji.degree d WHERE d.scholar_id = s.scholar_id AND {} AND {})"
    completed_masters, completed_phd = has.format(held["master"], done), has.format(held["phd"], done)
    for text, rule in (("Completed Master's", completed_masters), ("Completed PhD", completed_phd),
                       ("PhD currently in progress", has.format(held["phd"], now)),
                       ("Both completed Master's + completed PhD", f"{completed_masters} AND {completed_phd}")):
        counts = one(f"SELECT count(*) FILTER (WHERE gender = 'Male'), count(*) FILTER (WHERE gender = 'Female'), count(*) FROM {core} AND {rule}".replace("%%", "%"))
        for column, value in enumerate(counts, 1):
            put(label(text), column, value)

    start = label("Publication type")
    by_type = {t: (a, i) for t, a, i in cur.execute(
        f"""SELECT p.publication_type, count(*), count(*) FILTER (WHERE
                EXISTS (SELECT 1 FROM fiji.authorship a JOIN fiji.scholar s USING (scholar_id) WHERE a.publication_id = p.publication_id AND s.roster = 'core')
                OR EXISTS (SELECT 1 FROM fiji.researcher_authorship r WHERE r.publication_id = p.publication_id AND r.researcher_id IS NOT NULL))
            FROM fiji.publication p GROUP BY 1""")}
    for t in HEADLINE_PUBLICATION_TYPES:
        for column, value in enumerate(by_type.get(t, (0, 0)), 1):
            put(label(t, start), column, value)
    total = label("Total", max(label(t, start) for t in HEADLINE_PUBLICATION_TYPES))
    for column in (1, 2):
        put(total, column, sum(by_type.get(t, (0, 0))[column - 1] for t in HEADLINE_PUBLICATION_TYPES))
    return rows


def picture_link(content, side):
    """A picture as text, made smaller so the news file stays quick to load."""
    from PIL import Image, ImageOps

    image = ImageOps.exif_transpose(Image.open(io.BytesIO(content))).convert("RGBA")
    page = Image.new("RGBA", image.size, "white")
    page.alpha_composite(image)
    page.thumbnail((side, side))
    out = io.BytesIO()
    page.convert("RGB").save(out, "JPEG", quality=82, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(out.getvalue()).decode()


def event_files(cur):
    """{news ID: {"flyer": text, "qr": text}} for approved events that are shown.

    They stay inside the locked news file; nothing is added to the public
    repository. A PDF flyer becomes a picture of page 1, followed by the PDF."""
    files, unreadable = {}, 0
    for news_id, kind, mime, content in cur.execute("SELECT news_id, kind, mime, content FROM fiji.dashboard_event_file ORDER BY 1, 2"):
        try:
            if mime == "application/pdf":
                import pymupdf

                with pymupdf.open(stream=content, filetype="pdf") as pdf:
                    text = picture_link(pdf[0].get_pixmap(dpi=150).tobytes("png"), 1400)
                if len(content) <= FLYER_PDF_LIMIT:
                    text += " data:application/pdf;base64," + base64.b64encode(content).decode()
            else:
                text = picture_link(content, 1400 if kind == "flyer" else 600)
        except Exception:  # one bad file must not hold up the whole refresh
            unreadable += 1
            continue
        files.setdefault(news_id, {})[kind] = text
    print(f"Event files: {sum(map(len, files.values()))} read, {unreadable} could not be opened.")
    return files


def add_event_columns(cur, tab_rows):
    """Put the Admin's event columns after the News worksheet's own columns."""
    files = event_files(cur)
    saved = {r["news_id"]: r for r in table(cur, f"SELECT news_id, {', '.join(EVENT_COLUMNS.values())} FROM fiji.news")}
    key = tab_rows[HEADER_ROW - 1].index("News ID")
    out = [list(r) for r in tab_rows]
    width = max(map(len, out))
    for number, row in enumerate(out, 1):
        row.extend([""] * (width - len(row)))
        if number == HEADER_ROW:
            row.extend(EVENT_COLUMNS)
        elif number > HEADER_ROW and row[key]:
            r, mine = saved[row[key]], files.get(row[key], {})
            details = dict(r["event_details"] or {})
            if "qr" in mine:
                details["qrImg"] = mine["qr"]
            flyer = r["flyer_url"] or ""
            row.extend([json.dumps(details, ensure_ascii=False) if details else "", shown(r["event_status"]), shown(r["recording_url"]),
                        mine.get("flyer", "") if flyer.startswith("admin-file:") else flyer])
    return out


def add_card_label(cur, tab_rows):
    """A scholar tagged Part iTaukei in Fiji Admin shows "Fijian Scholar" on the card.

    Only that wording goes to the dashboard. The tag itself (Review Status) stays
    private, and it changes no total. Everyone else keeps the usual label.

    A scholar tagged Part Rotuman shows "Rotuman Scholar" like every Rotuman, and is counted
    with them and so in the Fiji total (Ron, 1 Jan 2027). Only these rows carry that Card Label. Every dashboard total reads
    Province Paternal, so these rows carry Rotuma there. The database keeps no
    father's province for them, and the card shows the mother's side."""
    label = {i: "Rotuman Scholar" if re.search(r"part.?rotuman", status or "", re.I) else "Fijian Scholar"
             for i, status in cur.execute("SELECT scholar_id, review_status FROM fiji.scholar WHERE roster = 'core'") if re.search(r"part.?(itaukei|rotuman)", status or "", re.I)}
    key, father = (tab_rows[HEADER_ROW - 1].index(h) for h in ("Scholar ID", "Province Paternal"))
    out = [list(r) for r in tab_rows]
    width = max(map(len, out))
    for number, row in enumerate(out, 1):
        row.extend([""] * (width - len(row)))
        row.append("Card Label" if number == HEADER_ROW else label.get(row[key], "") if number > HEADER_ROW else "")
        if row[-1] == "Rotuman Scholar":
            row[father] = "Rotuma"
    return out


def web_profiles(cur):
    rows = table(cur, "SELECT * FROM fiji.dashboard_web_profile ORDER BY scholar_id")
    if not rows:
        raise SystemExit("Stopped: the web profiles came back empty.")
    for r in rows:
        for column in ("edited_at", "insights_edited_at"):
            if r[column]:
                r[column] = r[column].astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    return rows


def share_codes(cur):
    return dict(cur.execute("SELECT scholar_id, lower(scholar_share_token) FROM fiji.scholar WHERE roster = 'core' AND scholar_share_token IS NOT NULL ORDER BY 1").fetchall())


def build_tab(cur, tab):
    source, where, key, view = TABS[tab]
    columns = table(cur, "SELECT column_position, header, column_name, handling FROM fiji_archive.column_map WHERE tab = %s ORDER BY 1", (tab,))
    if not columns:
        raise SystemExit("Stopped: a worksheet's column list came back empty.")
    rows = place_rows(table(cur, f"SELECT * FROM {source} WHERE {where} ORDER BY sheet_row, {key}"))
    if not rows:
        raise SystemExit("Stopped: a table came back empty.")
    calculated = {r[key]: r for r in table(cur, f"SELECT * FROM {view}")} if view else {}
    if tab == "Scholars":
        for r in (calculated[i] for i in RECORDED_DIPLOMA if i in calculated):
            if not any(r[c] for c in RECORDED_COLUMNS):
                r.update({c: r[saved] for c, saved in RECORDED_COLUMNS.items()})
    names = dict(cur.execute("SELECT scholar_id, scholar_name FROM fiji.scholar").fetchall())
    provinces = {}
    if tab == "Publications":
        for publication, province in cur.execute("SELECT publication_id, province FROM fiji.publication_province"):
            provinces.setdefault(publication, set()).add(province)
    headings = dict(cur.execute("SELECT sheet_row, displayed FROM fiji_archive.sheet_row WHERE tab = %s AND sheet_row <= %s", (tab, HEADER_ROW)).fetchall())

    width = max(c["column_position"] for c in columns)
    out = [list(headings.get(i, [])) for i in range(1, HEADER_ROW + 1)]
    for number in range(HEADER_ROW + 1, max(rows) + 1):
        cells = [""] * width
        row = rows.get(number)
        for c in columns if row else ():
            header, column, handling = c["header"], c["column_name"], c["handling"]
            if column:
                value = shown(row[column], "TRUE" if handling.endswith("/TRUE") else "Yes")
            elif "province" in handling:
                if header.startswith("Fiji -"):
                    ticked = row["fiji_no_province_specified"]
                elif header == "Unsure":
                    ticked = row["geography_unsure"]
                else:
                    ticked = header in provinces.get(row[key], ())
                value = "Yes" if ticked else ""
            elif view:
                value = shown(calculated[row[key]].get(snake(header)))
            else:
                value = shown(names.get(row["scholar_id"]))
            cells[c["column_position"] - 1] = value
        out.append(cells)

    original = [list(r) for r in out]
    position = {c["header"]: c["column_position"] - 1 for c in columns}
    for number, header, value in cur.execute(
        "SELECT sheet_row, header, original_value FROM fiji_archive.cell_exception WHERE tab = %s AND resolved_at IS NULL", (tab,)
    ):
        while len(original) < number:
            original.append([""] * width)
        original[number - 1][position[header]] = value or ""
    return out, original


def stored_tab(cur, tab):
    rows = dict(cur.execute("SELECT sheet_row, displayed FROM fiji_archive.sheet_row WHERE tab = %s", (tab,)).fetchall())
    return [rows.get(i, []) for i in range(1, max(rows) + 1)]


def main(out_dir, with_codes=False):
    corrected, original = {}, {}
    with psycopg.connect("", connect_timeout=20) as con:
        con.read_only = True
        con.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        cur = con.cursor()
        check_login_is_limited(cur)
        for tab in TABS:
            corrected[tab], original[tab] = build_tab(cur, tab)
        corrected["News"] = add_event_columns(cur, corrected["News"])
        corrected["Scholars"] = add_card_label(cur, corrected["Scholars"])
        profiles = web_profiles(cur)
        codes = share_codes(cur) if with_codes else None
        last_change = cur.execute("SELECT changed_at FROM fiji.dashboard_last_change").fetchone()[0]
        if not last_change:
            raise SystemExit("Stopped: the date of the last change came back empty.")
        stored = stored_tab(cur, MOBILITY)
        headers = stored[HEADER_ROW - 1]
        pathway = table(cur, "SELECT * FROM fiji.masters_to_phd_mobility ORDER BY scholar_id")
        original[MOBILITY] = stored
        # Header names map straight to the view, except the Sheet's own ID columns.
        corrected[MOBILITY] = stored[:HEADER_ROW] + [
            [shown(r.get("scholar_id") if h == "Scholar ID" else r.get(snake(h))) for h in headers] for r in pathway
        ]
        coordinates = [
            [shown(v) for v in r]
            for r in cur.execute("SELECT university, country, longitude, latitude, coordinate_source FROM fiji.university_coordinate ORDER BY sheet_row").fetchall()
        ]
        dashboard = stored_tab(cur, "Dashboard")
        for version, totals in ((corrected, current_totals(cur, dashboard)), (original, dashboard)):
            version["Lookups!L4:P500"], version["Dashboard"] = coordinates, totals
    for folder, version in (("corrected", corrected), ("as-sheet", original)):
        target = Path(out_dir) / folder
        target.mkdir(parents=True, exist_ok=True)
        for tab, rows in version.items():
            name = tab.replace("/", "_").replace(">", "gt").replace(" ", "_")
            (target / f"{name}.json").write_text(json.dumps({"rows": rows}, ensure_ascii=False))
    (Path(out_dir) / "web_profile.json").write_text(json.dumps(profiles, ensure_ascii=False))
    if with_codes:
        (Path(out_dir) / "share_codes.json").write_text(json.dumps(codes))
    source = {"name": "Pacific Scholars Database (Supabase)", "modifiedTime": last_change.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")}
    (Path(out_dir) / "source.json").write_text(json.dumps(source))
    print(f"Read {len(TABS)} tables plus the pathway list, coordinates and Dashboard totals.")


if __name__ == "__main__":
    main(sys.argv[1], "--share-codes" in sys.argv[2:])
