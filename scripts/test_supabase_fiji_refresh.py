#!/usr/bin/env python3
"""Trial run of the Fiji refresh from Supabase. Publishes nothing.

Builds the dashboard data three times in a temporary folder: from Supabase
(corrected values), from Supabase (as in the Sheet), and from the live Sheet.
This repository's logs are public, so only counts are printed. The refresh
scripts' own output is withheld because it can contain scholar names.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPTS))
import supabase_fiji_export as export  # noqa: E402

SHEET_TABS = [*export.TABS, export.MOBILITY, "Lookups!L4:P500", "Dashboard"]
# These hold the time of the run, so they always differ.
TIME_KEYS = {"startedAt", "finishedAt", "generatedAt", "generated_at", "lastUpdated", "updatedAt"}
lines = []


def say(text=""):
    print(text, flush=True)
    lines.append(text)


def file_name(tab):
    return tab.replace("/", "_").replace(">", "gt").replace(" ", "_") + ".json"


def tidy(rows):
    rows = [[str(c) for c in r] for r in rows]
    for r in rows:
        while r and r[-1] in ("", "FALSE"):
            r.pop()
    while rows and not rows[-1]:
        rows.pop()
    return rows


def read_sheet(folder):
    from master_file_transformer import fetch_sheet_production

    folder.mkdir(parents=True)
    for tab in SHEET_TABS:
        (folder / file_name(tab)).write_text(json.dumps({"rows": fetch_sheet_production(tab)}, ensure_ascii=False))


def build(inputs, work):
    """Run the real refresh and its totals check; return whether each passed."""
    data = work / "data"
    data.mkdir(parents=True)
    shutil.copy(SCRIPTS.parent / "data" / "world-universities.json", data)
    steps = (
        ["master_file_transformer.py", "--mode=local", f"--dump-dir={inputs}", f"--out-dir={data}"],
        ["master_file_reconcile.py", "--mode=local", f"--dump-dir={inputs}", f"--snapshot-dir={data}", "--tolerance=50", "--strict"],
    )
    for name, *options in steps:
        if subprocess.run([sys.executable, str(SCRIPTS / name), *options], capture_output=True).returncode:
            return name
    return None


def differences(a, b):
    if type(a) is not type(b):
        return 1
    if isinstance(a, dict):
        return sum(differences(a.get(k), b.get(k)) for k in a.keys() | b.keys() if k not in TIME_KEYS)
    if isinstance(a, list):
        return abs(len(a) - len(b)) + sum(differences(x, y) for x, y in zip(a, b))
    return int(a != b)


def compare_builds(left, right):
    names = {p.name for p in left.glob("*.json")} | {p.name for p in right.glob("*.json")}
    result = {}
    for name in sorted(names):
        if not (left / name).exists() or not (right / name).exists():
            result[name] = 1
        else:
            result[name] = differences(json.loads((left / name).read_text()), json.loads((right / name).read_text()))
    return result


def main():
    failed = False
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        export.main(tmp / "in")
        read_sheet(tmp / "in" / "sheet")
        say("## Fiji refresh from Supabase: trial run")
        say()
        say("Nothing was published. The dashboard still reads the Google Sheet.")
        say()
        for folder, label in (("corrected", "Supabase, corrected values"), ("as-sheet", "Supabase, as in the Sheet"), ("sheet", "Live Google Sheet")):
            problem = build(tmp / "in" / folder, tmp / "out" / folder)
            say(f"- {label}: " + (f"FAILED in {problem}" if problem else "built, totals check passed"))
            failed = failed or bool(problem)
        if not failed:
            say()
            say("| Worksheet | Rows in Supabase | Rows in Sheet | Rows that differ |")
            say("|---|---|---|---|")
            waiting = 0
            for tab in SHEET_TABS:
                ours, theirs = (tidy(json.loads((tmp / "in" / f / file_name(tab)).read_text())["rows"]) for f in ("as-sheet", "sheet"))
                if tab.startswith("Lookups"):
                    # The refresh keeps one position per university, so a repeated university counts once.
                    ours, theirs = (list({r[0]: r[:4] for r in rows if r}.values()) for rows in (ours, theirs))
                # Match rows by content, so one inserted or blank row counts once.
                ours, theirs = (Counter(tuple(r) for r in rows if r) for rows in (ours, theirs))
                changed = max((ours - theirs).total(), (theirs - ours).total())
                waiting += changed
                say(f"| {tab.replace('>', ' to ')} | {ours.total()} | {theirs.total()} | {changed} |")
            say()
            out = tmp / "out"
            faithful = sum(compare_builds(out / "as-sheet" / "data", out / "sheet" / "data").values())
            for limit in (0, 5, 10):
                check = subprocess.run([sys.executable, str(SCRIPTS / "master_file_reconcile.py"), "--mode=local", f"--dump-dir={tmp / 'in' / 'corrected'}",
                                        f"--snapshot-dir={out / 'corrected' / 'data'}", f"--tolerance={limit}", "--strict"], capture_output=True, text=True)
                off = re.findall(r"^  (\S.*): expected=(\d+) computed=(\d+)", check.stdout, re.M)
                say(f"- Totals counted in Supabase against the built dashboard, allowing {limit}: {len(off)} differ" + ("" if limit or not off else " (" + "; ".join(f"{k} {a}/{b}" for k, a, b in off) + ")"))
            corrected = compare_builds(out / "corrected" / "data", out / "sheet" / "data")
            say(f"- Dashboard values that differ, Supabase as in the Sheet against the live Sheet: {faithful}")
            say(f"- Dashboard values that differ because of the approved corrections (plus any newer Sheet edits): {sum(corrected.values())}")
            say(f"- Sheet rows not yet matched in Supabase: {waiting}")
            if waiting:
                say("  These are normally Sheet edits made since Supabase was last updated.")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        Path(summary).write_text("\n".join(lines) + "\n")
    return int(failed)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except export.psycopg.OperationalError as error:
        # Connection problems only mention the server and login name.
        print(f"Could not connect to or read from Supabase: {str(error).splitlines()[0]}")
        sys.exit(1)
    except Exception as error:  # details could contain scholar data, so name the type only
        print(f"The trial run stopped ({type(error).__name__}).")
        sys.exit(1)
