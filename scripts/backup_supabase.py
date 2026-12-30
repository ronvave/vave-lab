#!/usr/bin/env python3
"""Weekly private backup of one country's records in Supabase.

  backup_supabase.py COUNTRY WORK_FOLDER      COUNTRY is fiji or cook

1. Copies the database (read-only), from one fixed moment in time.
2. Restores the copy into an empty temporary database and compares every table
   with the live one. A copy that does not match is never saved.
3. Saves the copy to a private Google Drive folder, over the oldest of 12 files.

This repository and its logs are public: print counts and stage names only,
never database text, error details or file links.

Environment: PG* (the read-only login), RESTORE_URL (an empty throwaway
Postgres), PG_IMAGE (optional: run pg_dump/psql from this Docker image),
GOOGLE_SERVICE_ACCOUNT_JSON and BACKUP_FOLDER_ID. Without the last one the
copy is left in the work folder and nothing is uploaded.
"""
import csv
import json
import os
import subprocess
import sys
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import psycopg
from psycopg import sql

COUNTRIES = {
    "fiji": {
        "name": "Fiji",
        "schemas": ("fiji", "fiji_admin", "fiji_intake", "fiji_archive", "fiji_audit"),
        "core": ("fiji.scholar", "fiji.publication", "fiji.degree"),
        "no_csv": ("fiji_admin.submission_file",),  # uploaded files; kept in the .sql copy
        "left_out": (),
        "empty": "(empty slot",
    },
    "cook": {
        "name": "Cook Islands",
        "schemas": ("cook", "cook_app", "cook_intake", "cook_archive", "cook_audit"),
        "core": ("cook.scholar", "cook.publication", "cook.degree"),
        "no_csv": ("cook_app.file",),
        "left_out": ("cook_app.admin_key", "cook_app.setting"),  # sign-in keys never leave the database
        "empty": "(empty Cook Islands slot",
    },
}
for _key, _name in (("tonga", "Tonga"), ("solomon", "Solomon Islands"), ("vanuatu", "Vanuatu"), ("samoa", "Samoa"), ("hawaii", "Hawaiʻi"),
                    ("fsm", "Federated States of Micronesia"), ("asm", "American Samoa"), ("png", "Papua New Guinea"), ("nz", "New Zealand"),
                    ("naoero", "Naoero"), ("tuvalu", "Tuvalu"), ("kiribati", "Kiribati"), ("marshall", "Marshall Islands"), ("palau", "Palau")):
    COUNTRIES[_key] = {
        "name": _name,
        # Pacific connections and Recently deleted are shared by every country; they travel with Kiribati's copy.
        "schemas": (_key, f"{_key}_app", f"{_key}_intake", f"{_key}_archive", f"{_key}_audit") + (("scholar_links",) if _key == "kiribati" else ()),
        "core": (f"{_key}.scholar", f"{_key}.publication", f"{_key}.degree"),
        "no_csv": (f"{_key}_app.file",),
        "left_out": (f"{_key}_app.admin_key", f"{_key}_app.setting"),
        "empty": f"(empty {_name} slot",
    }
READER = "fiji_backup_reader"  # reads every country listed above
CONN = ("PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGSSLMODE", "PGSSLROOTCERT")

SETUP = """-- Run this first, in an empty database, then run the database file.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY[%s] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN EXECUTE format('CREATE ROLE %%I NOLOGIN', r); END IF;
  END LOOP; END $$;
"""

README = """{title} SCHOLAR DATABASE - WEEKLY BACKUP
Copied from Supabase on {when} (Hawaii time).

PRIVATE: holds scholar details, private edit codes and submitters' contact details.

What is inside
  tables/              one spreadsheet file per table; opens in Excel
  {sql:<20} the complete database, including uploaded files
  before_restoring.sql run this first when restoring
  counts.json          number of records in each table

To restore everything into an EMPTY Postgres database:
  psql "<connection address>" -v ON_ERROR_STOP=1 -f before_restoring.sql
  psql "<connection address>" -v ON_ERROR_STOP=1 -f {sql}
{after}Do not run these on the working database. The restored copy has no passwords or
access permissions; those must be set again before the Admin or dashboards use it.

To recover one record, look it up in tables/ and re-enter it in the {name} Admin.
"""

# Tables left out of a copy are made again, empty or with fresh keys.
AFTER = {"cook": """-- Run this last. The sign-in tables are not in the backup; this makes them again.
CREATE TABLE cook_app.setting (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE cook_app.admin_key (only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one), salt text NOT NULL, hash text NOT NULL, confirmed_at timestamptz NOT NULL DEFAULT now());
INSERT INTO cook_app.setting(key,value) VALUES ('SIGNING_KEY', md5(gen_random_uuid()::text)||md5(gen_random_uuid()::text)),('WRITE_ENABLED','true'),('COOK_PUBLIC_SUBMISSIONS_ENABLED','true');
ALTER TABLE cook_app.setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE cook_app.admin_key ENABLE ROW LEVEL SECURITY;
CREATE POLICY cook_service_all ON cook_app.setting TO cook_service USING (true) WITH CHECK (true);
CREATE POLICY cook_service_all ON cook_app.admin_key TO cook_service USING (true) WITH CHECK (true);
"""}
SETTING = {"naoero": "NRO", "tuvalu": "TUV", "kiribati": "KIR", "marshall": "MHL", "palau": "PLW"}  # the Admin's own short name
for _key in COUNTRIES:
    if _key not in ("fiji", "cook"):
        AFTER[_key] = AFTER["cook"].replace("cook_", f"{_key}_").replace("COOK_", f"{SETTING.get(_key, _key.upper())}_")


def stop(message):
    print(f"::error::{message}")
    sys.exit(1)


def pg(tool, args, env, work):
    """Run a Postgres tool, keeping its output (which can hold data) out of the log."""
    image = os.environ.get("PG_IMAGE")
    if image:
        command = ["docker", "run", "--rm", "--network", "host", "--user", f"{os.getuid()}:{os.getgid()}", "-v", f"{work}:{work}"]
        cert = env.get("PGSSLROOTCERT")
        if cert:
            command += ["-v", f"{cert}:{cert}:ro"]
        for name in CONN:
            if env.get(name):
                command += ["-e", name]
        command += [image, tool]
    else:
        command = [tool]
    return subprocess.run(command + args, env=env, capture_output=True).returncode == 0


def tables(cur, c):
    cur.execute("SELECT schemaname, tablename FROM pg_tables WHERE schemaname = ANY(%s) ORDER BY 1, 2", (list(c["schemas"]),))
    return [t for t in cur.fetchall() if ".".join(t) not in c["left_out"]]


def fingerprint(cur, c):
    """{table: (rows, checksum)}, independent of row order."""
    cur.execute("SELECT set_config('TimeZone', 'UTC', true), set_config('extra_float_digits', '3', true)")
    result = {}
    for schema, table in tables(cur, c):
        cur.execute(sql.SQL(
            "SELECT count(*), md5(coalesce(string_agg(h, '' ORDER BY h COLLATE \"C\"), '')) FROM (SELECT md5(t::text) h FROM {} t) x"
        ).format(sql.Identifier(schema, table)))
        result[f"{schema}.{table}"] = cur.fetchone()
    return result


def dump(work, c, sql_name):
    env = dict(os.environ)
    if env.get("PGSSLROOTCERT"):
        env["PGSSLROOTCERT"] = str(Path(env["PGSSLROOTCERT"]).resolve())
    with psycopg.connect("", autocommit=True) as conn, conn.cursor() as cur:
        cur.execute("SET statement_timeout = 0")
        cur.execute(sql.SQL("SET ROLE {}").format(sql.Identifier(READER)))
        cur.execute("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")
        cur.execute("SELECT pg_export_snapshot()")
        snapshot = cur.fetchone()[0]
        cur.execute("SELECT DISTINCT r::regrole::text FROM pg_policy, unnest(polroles) r WHERE r <> 0 AND polrelid IN "
                    "(SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE nspname = ANY(%s)) ORDER BY 1", (list(c["schemas"]),))
        roles = [row[0] for row in cur.fetchall()]
        live = fingerprint(cur, c)
        args = ["--no-owner", "--no-privileges", f"--role={READER}", f"--snapshot={snapshot}", f"--file={work / sql_name}"]
        if not pg("pg_dump", args + [f"--schema={s}" for s in c["schemas"]] + [f"--exclude-table={t}" for t in c["left_out"]], env, work):
            stop("The database could not be copied. No backup was saved.")
        cur.execute("ROLLBACK")
    (work / "before_restoring.sql").write_text(SETUP % ", ".join(f"'{r}'" for r in roles))
    return live


def restore(work, live, c, files):
    url = os.environ["RESTORE_URL"]
    env = {k: v for k, v in os.environ.items() if k not in CONN}
    for name in files:
        if not pg("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", str(work / name)], env, work):
            stop(f"The copy did not restore ({name}). No backup was saved.")
    folder = work / "tables"
    folder.mkdir()
    # an explicit address, so the PG* settings above cannot point this at the live database
    with psycopg.connect(url, sslmode="disable", sslrootcert="") as conn, conn.cursor() as cur:
        copy = fingerprint(cur, c)
        different = [t for t in sorted(set(live) | set(copy)) if live.get(t) != copy.get(t)]
        if different:
            stop(f"The restored copy differs from the live database in {len(different)} tables. No backup was saved.")
        for schema, table in tables(cur, c):
            if f"{schema}.{table}" in c["no_csv"]:
                continue
            cur.execute(sql.SQL("SELECT * FROM {}").format(sql.Identifier(schema, table)))
            with open(folder / f"{schema}.{table}.csv", "w", newline="", encoding="utf-8-sig") as handle:
                writer = csv.writer(handle)
                writer.writerow([c.name for c in cur.description])
                writer.writerows([json.dumps(v, ensure_ascii=False, default=str) if isinstance(v, (dict, list)) else v for v in row] for row in cur)


def package(work, live, now, c, files):
    local = now.astimezone(timezone(timedelta(hours=-10)))
    (work / "README.txt").write_text(README.format(
        when=local.strftime("%B %d, %Y at %I:%M %p"), name=c["name"], title=c["name"].upper(), sql=files[1],
        after="".join(f'  psql "<connection address>" -v ON_ERROR_STOP=1 -f {f}\n' for f in files[2:])))
    (work / "counts.json").write_text(json.dumps({t: n for t, (n, _) in live.items()}, indent=1))
    target = work / f"{c['name']} backup {local:%Y-%m-%d}.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in [work / n for n in ("README.txt", "counts.json", *files)] + sorted((work / "tables").iterdir()):
            archive.write(path, path.relative_to(work))
    return target


def upload(target, live, now, c):
    """Save over the oldest file. The files belong to the Drive owner, because a
    service account has no storage of its own. Returns the previous counts."""
    import hashlib
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = service_account.Credentials.from_service_account_info(
        json.loads(os.environ["GOOGLE_SERVICE_ACCOUNT_JSON"]), scopes=["https://www.googleapis.com/auth/drive"])
    files = build("drive", "v3", credentials=creds, cache_discovery=False).files()
    folder = os.environ["BACKUP_FOLDER_ID"]
    found = files.list(q=f"'{folder}' in parents and trashed = false and mimeType = 'application/zip'",
                       fields="files(id,name,properties)", pageSize=1000).execute()["files"]
    slots = [f for f in found if f["name"].startswith((c["empty"], f"{c['name']} backup "))]
    if len(slots) < 2:
        stop("The backup folder has too few files to rotate. No backup was saved.")
    saved = lambda f: (f.get("properties") or {}).get("savedAt", "")
    newest = max(slots, key=saved)
    oldest = min((f for f in slots if f is not newest or not saved(f)), key=lambda f: (saved(f), f["name"]))
    properties = {"savedAt": now.isoformat(timespec="seconds"), **{t: str(live[t][0]) for t in c["core"]}}
    result = files.update(fileId=oldest["id"], body={"name": target.name, "properties": properties},
                          media_body=MediaFileUpload(str(target), mimetype="application/zip", resumable=True),
                          fields="md5Checksum").execute(num_retries=2)
    if result["md5Checksum"] != hashlib.md5(target.read_bytes()).hexdigest():
        stop("The saved file does not match the copy that was sent.")
    return newest.get("properties") or {}


def main():
    key = sys.argv[1]
    c = COUNTRIES[key]
    work = Path(sys.argv[2]).resolve()
    work.mkdir(parents=True)
    now = datetime.now(timezone.utc)
    files = ["before_restoring.sql", f"{key}_database.sql"]
    live = dump(work, c, files[1])
    if key in AFTER:
        files.append("after_restoring.sql")
        (work / files[2]).write_text(AFTER[key])
    restore(work, live, c, files)
    target = package(work, live, now, c, files)
    print(f"{c['name']} copy checked: {len(live)} tables and {sum(n for n, _ in live.values()):,} rows restored exactly; {target.stat().st_size / 1e6:.1f} MB.")
    if not os.environ.get("BACKUP_FOLDER_ID"):
        print("No backup folder set: nothing was uploaded.")
        return
    before = upload(target, live, now, c)
    print("Saved to the private folder.")
    fallen = [t for t in c["core"] if int(before.get(t, 0)) * 0.95 > live[t][0]]
    if fallen:
        stop(f"The backup was saved, but record counts fell by more than 5% since the last one: {', '.join(fallen)}. Please check the Admin.")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:  # details could hold private data
        reason = ""
        if type(error).__name__ == "HttpError":  # Google's status and reason code only
            codes = [d.get("reason", "") for d in error.error_details if isinstance(d, dict)] if isinstance(error.error_details, list) else []
            reason = f", Google status {error.status_code} {' '.join(c for c in codes if c.isidentifier())}"
        stop(f"The backup stopped unexpectedly ({type(error).__name__}{reason}).")
