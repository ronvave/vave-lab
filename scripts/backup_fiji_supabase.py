#!/usr/bin/env python3
"""Weekly private backup of the Fiji records in Supabase.

1. Copies the database (read-only), from one fixed moment in time.
2. Restores the copy into an empty temporary database and compares every table
   with the live one. A copy that does not match is never saved.
3. Saves the copy to a private Google Drive folder, over the oldest of 12 files.

This repository and its logs are public: print counts and stage names only,
never database text, error details or file links.

Environment: PG* (the read-only login), RESTORE_URL (an empty throwaway
Postgres), PG_IMAGE (optional: run pg_dump/psql from this Docker image),
GOOGLE_SERVICE_ACCOUNT_JSON and FIJI_BACKUP_FOLDER_ID. Without the last one the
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

SCHEMAS = ("fiji", "fiji_admin", "fiji_intake", "fiji_archive", "fiji_audit")
READER = "fiji_backup_reader"
SLOTS = 12
CORE = ("fiji.scholar", "fiji.publication", "fiji.degree")
NO_CSV = ("fiji_admin.submission_file",)  # uploaded files; kept in the .sql copy
CONN = ("PGHOST", "PGPORT", "PGDATABASE", "PGUSER", "PGPASSWORD", "PGSSLMODE", "PGSSLROOTCERT")

SETUP = """-- Run this first, in an empty database, then run fiji_database.sql.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY[%s] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN EXECUTE format('CREATE ROLE %%I NOLOGIN', r); END IF;
  END LOOP; END $$;
"""

README = """FIJI SCHOLAR DATABASE - WEEKLY BACKUP
Copied from Supabase on {when} (Hawaii time).

PRIVATE: holds scholar details, private edit codes and submitters' contact details.

What is inside
  tables/              one spreadsheet file per table; opens in Excel
  fiji_database.sql    the complete database, including uploaded files
  before_restoring.sql run this first when restoring
  counts.json          number of records in each table

To restore everything into an EMPTY Postgres database:
  psql "<connection address>" -v ON_ERROR_STOP=1 -f before_restoring.sql
  psql "<connection address>" -v ON_ERROR_STOP=1 -f fiji_database.sql
Do not run these on the working database. The restored copy has no passwords or
access permissions; those must be set again before the Admin or dashboards use it.

To recover one record, look it up in tables/ and re-enter it in the Fiji Admin.
"""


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


def tables(cur):
    cur.execute("SELECT schemaname, tablename FROM pg_tables WHERE schemaname = ANY(%s) ORDER BY 1, 2", (list(SCHEMAS),))
    return cur.fetchall()


def fingerprint(cur):
    """{table: (rows, checksum)}, independent of row order."""
    cur.execute("SELECT set_config('TimeZone', 'UTC', true), set_config('extra_float_digits', '3', true)")
    result = {}
    for schema, table in tables(cur):
        cur.execute(sql.SQL(
            "SELECT count(*), md5(coalesce(string_agg(h, '' ORDER BY h COLLATE \"C\"), '')) FROM (SELECT md5(t::text) h FROM {} t) x"
        ).format(sql.Identifier(schema, table)))
        result[f"{schema}.{table}"] = cur.fetchone()
    return result


def dump(work):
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
                    "(SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE nspname = ANY(%s)) ORDER BY 1", (list(SCHEMAS),))
        roles = [row[0] for row in cur.fetchall()]
        live = fingerprint(cur)
        args = ["--no-owner", "--no-privileges", f"--role={READER}", f"--snapshot={snapshot}", f"--file={work / 'fiji_database.sql'}"]
        if not pg("pg_dump", args + [f"--schema={s}" for s in SCHEMAS], env, work):
            stop("The database could not be copied. No backup was saved.")
        cur.execute("ROLLBACK")
    (work / "before_restoring.sql").write_text(SETUP % ", ".join(f"'{r}'" for r in roles))
    return live


def restore(work, live):
    url = os.environ["RESTORE_URL"]
    env = {k: v for k, v in os.environ.items() if k not in CONN}
    for name in ("before_restoring.sql", "fiji_database.sql"):
        if not pg("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", str(work / name)], env, work):
            stop(f"The copy did not restore ({name}). No backup was saved.")
    folder = work / "tables"
    folder.mkdir()
    # an explicit address, so the PG* settings above cannot point this at the live database
    with psycopg.connect(url, sslmode="disable", sslrootcert="") as conn, conn.cursor() as cur:
        copy = fingerprint(cur)
        different = [t for t in sorted(set(live) | set(copy)) if live.get(t) != copy.get(t)]
        if different:
            stop(f"The restored copy differs from the live database in {len(different)} tables. No backup was saved.")
        for schema, table in tables(cur):
            if f"{schema}.{table}" in NO_CSV:
                continue
            cur.execute(sql.SQL("SELECT * FROM {}").format(sql.Identifier(schema, table)))
            with open(folder / f"{schema}.{table}.csv", "w", newline="", encoding="utf-8-sig") as handle:
                writer = csv.writer(handle)
                writer.writerow([c.name for c in cur.description])
                writer.writerows([json.dumps(v, ensure_ascii=False, default=str) if isinstance(v, (dict, list)) else v for v in row] for row in cur)


def package(work, live, now):
    local = now.astimezone(timezone(timedelta(hours=-10)))
    (work / "README.txt").write_text(README.format(when=local.strftime("%B %d, %Y at %I:%M %p")))
    (work / "counts.json").write_text(json.dumps({t: n for t, (n, _) in live.items()}, indent=1))
    target = work / f"Fiji backup {local:%Y-%m-%d}.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in [work / n for n in ("README.txt", "counts.json", "before_restoring.sql", "fiji_database.sql")] + sorted((work / "tables").iterdir()):
            archive.write(path, path.relative_to(work))
    return target


def upload(target, live, now):
    """Save over the oldest file. The files belong to the Drive owner, because a
    service account has no storage of its own. Returns the previous counts."""
    import hashlib
    from google.oauth2 import service_account
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = service_account.Credentials.from_service_account_info(
        json.loads(os.environ["GOOGLE_SERVICE_ACCOUNT_JSON"]), scopes=["https://www.googleapis.com/auth/drive"])
    files = build("drive", "v3", credentials=creds, cache_discovery=False).files()
    folder = os.environ["FIJI_BACKUP_FOLDER_ID"]
    found = files.list(q=f"'{folder}' in parents and trashed = false and mimeType = 'application/zip'",
                       fields="files(id,name,properties)", pageSize=100).execute()["files"]
    slots = [f for f in found if f["name"].startswith(("(empty slot", "Fiji backup "))]
    if len(slots) < 2:
        stop("The backup folder has too few files to rotate. No backup was saved.")
    saved = lambda f: (f.get("properties") or {}).get("savedAt", "")
    newest = max(slots, key=saved)
    oldest = min((f for f in slots if f is not newest or not saved(f)), key=lambda f: (saved(f), f["name"]))
    properties = {"savedAt": now.isoformat(timespec="seconds"), **{t: str(live[t][0]) for t in CORE}}
    result = files.update(fileId=oldest["id"], body={"name": target.name, "properties": properties},
                          media_body=MediaFileUpload(str(target), mimetype="application/zip", resumable=True),
                          fields="md5Checksum").execute(num_retries=2)
    if result["md5Checksum"] != hashlib.md5(target.read_bytes()).hexdigest():
        stop("The saved file does not match the copy that was sent.")
    return newest.get("properties") or {}


def main():
    work = Path(sys.argv[1]).resolve()
    work.mkdir(parents=True)
    now = datetime.now(timezone.utc)
    live = dump(work)
    restore(work, live)
    target = package(work, live, now)
    print(f"Copy checked: {len(live)} tables and {sum(n for n, _ in live.values()):,} rows restored exactly; {target.stat().st_size / 1e6:.1f} MB.")
    if not os.environ.get("FIJI_BACKUP_FOLDER_ID"):
        print("No backup folder set: nothing was uploaded.")
        return
    before = upload(target, live, now)
    print("Saved to the private folder.")
    fallen = [t for t in CORE if int(before.get(t, 0)) * 0.95 > live[t][0]]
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
