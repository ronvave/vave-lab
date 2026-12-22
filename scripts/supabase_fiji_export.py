#!/usr/bin/env python3
"""Rebuild the worksheets the Fiji refresh reads, from Supabase (read-only).

Used by .github/workflows/test-supabase-fiji-refresh.yml. Nothing here writes
to the database or to the repository. Connection details come from the
standard PG* environment variables.

Two versions are written:
  corrected/  the database's own values (what a switch to Supabase would use)
  as-sheet/   the same rows with each original Sheet cell put back, which
              checks that the connection returns a faithful copy
"""
import json
import re
import sys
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
}
MOBILITY = "M>PhD mobility"
# Must stay unreadable / unwritable for the refresh login.
PRIVATE_TABLES = ("fiji_intake.scholar_profile_submission", "fiji_intake.edit_access_request", "fiji_audit.change_log")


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


def build_tab(cur, tab):
    source, where, key, view = TABS[tab]
    columns = table(cur, "SELECT column_position, header, column_name, handling FROM fiji_archive.column_map WHERE tab = %s ORDER BY 1", (tab,))
    if not columns:
        raise SystemExit("Stopped: a worksheet's column list came back empty.")
    rows = {r["sheet_row"]: r for r in table(cur, f"SELECT * FROM {source} WHERE {where}")}
    if not rows:
        raise SystemExit("Stopped: a table came back empty.")
    calculated = {r[key]: r for r in table(cur, f"SELECT * FROM {view}")} if view else {}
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


def main(out_dir):
    corrected, original = {}, {}
    with psycopg.connect("", connect_timeout=20) as con:
        con.read_only = True
        con.isolation_level = psycopg.IsolationLevel.REPEATABLE_READ
        cur = con.cursor()
        check_login_is_limited(cur)
        for tab in TABS:
            corrected[tab], original[tab] = build_tab(cur, tab)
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
        for version in (corrected, original):
            version["Lookups!L4:P500"], version["Dashboard"] = coordinates, dashboard
    for folder, version in (("corrected", corrected), ("as-sheet", original)):
        target = Path(out_dir) / folder
        target.mkdir(parents=True, exist_ok=True)
        for tab, rows in version.items():
            name = tab.replace("/", "_").replace(">", "gt").replace(" ", "_")
            (target / f"{name}.json").write_text(json.dumps({"rows": rows}, ensure_ascii=False))
    print(f"Read {len(TABS)} tables plus the pathway list, coordinates and Dashboard totals.")


if __name__ == "__main__":
    main(sys.argv[1])
