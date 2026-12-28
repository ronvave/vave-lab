#!/usr/bin/env python3
"""Copy new Fiji Find postgraduate searches from Supabase to Ron's private Google Sheet.

Only adds rows that have not been copied yet, so a row deleted in the Sheet stays
deleted. The Summary tab is formulas. This repository and its logs are public:
print counts only, never names, error details or links.

Environment: PG* (read-only login), GOOGLE_SERVICE_ACCOUNT_JSON, SEARCH_SHEET_ID.
"""
import json
import os
import re
import sys
import unicodedata
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

RESULT = {"found": "Found", "possible": "Possible match", "partial": "Only one name typed", "none": "Not in database"}
QUERY = """
select l.id, l.at, l.given_names, l.surname, l.refined, l.result, l.scholar_ids, l.from_country,
       array(select s.scholar_name from fiji.scholar s where s.scholar_id = any(l.scholar_ids) order by s.scholar_id)
from community.search_log l where l.id > %s and l.at < now() - interval '30 seconds' order by l.id limit 5000"""


COUNTRY = {"US": "United States", "GB": "United Kingdom", "FM": "Federated States of Micronesia", "KR": "South Korea", "TW": "Taiwan",
           "VN": "Vietnam", "RU": "Russia", "NR": "Naoero", "HK": "Hong Kong", "TR": "Türkiye"}


def country(code):
    """Country of the internet connection, by name."""
    import pycountry
    found = pycountry.countries.get(alpha_2=code) if code else None
    return COUNTRY.get(code) or (found.name if found else code or "Unknown")


def key(name):
    """Same name, however it was typed: ignores capitals, accents, glottal marks and spacing."""
    s = "".join(c for c in unicodedata.normalize("NFKD", name.lower()) if not unicodedata.combining(c))
    return re.sub(r"[^a-z]+", " ", re.sub(r"['’‘`´ʻʼʽ′\"“”]", "", s)).strip()


def label(given, surname, seen):
    tidy = lambda t: re.sub(r"(^|[\s-])(\w)", lambda m: m[1] + m[2].upper(), t.lower()) if t in (t.lower(), t.upper()) else t
    name = " ".join(f"{tidy(given)} {tidy(surname)}".split())
    return seen.setdefault(key(name), name)


def serial(at):
    local = at.astimezone(ZoneInfo("Pacific/Honolulu")).replace(tzinfo=None)
    return (local - datetime(1899, 12, 30)).total_seconds() / 86400


def cells(row):
    # stringValue is stored as plain text, so a typed "=..." can never become a formula
    return {"values": [{"userEnteredValue": {"numberValue" if isinstance(v, (int, float)) else "stringValue": v}} for v in row]}


def main():
    import psycopg
    from google.oauth2 import service_account
    from googleapiclient.discovery import build

    info = json.loads(os.environ["GOOGLE_SERVICE_ACCOUNT_JSON"])
    creds = service_account.Credentials.from_service_account_info(info, scopes=["https://www.googleapis.com/auth/spreadsheets"])
    api = build("sheets", "v4", credentials=creds, cache_discovery=False).spreadsheets()
    sheet = os.environ["SEARCH_SHEET_ID"]
    ids = {s["properties"]["title"]: s["properties"]["sheetId"] for s in api.get(spreadsheetId=sheet, fields="sheets.properties").execute()["sheets"]}
    last, names = (r.get("values", []) for r in api.values().batchGet(
        spreadsheetId=sheet, ranges=["'_sync'!B1", "Searches!I2:I"], valueRenderOption="UNFORMATTED_VALUE").execute()["valueRanges"])
    last = int(last[0][0])  # stops here if the marker is missing, rather than copying everything twice
    seen = {}
    for r in names:
        if r and r[0]:
            seen.setdefault(key(str(r[0])), str(r[0]))

    with psycopg.connect() as db:
        found = db.execute(QUERY, (last,)).fetchall()
    rows = [[i, serial(at), given, surname, RESULT.get(result, result), "; ".join(shown), "; ".join(sids),
             "Yes" if refined else "No", label(given, surname, seen), country(code)]
            for i, at, given, surname, refined, result, sids, code, shown in found]
    marker = [[rows[-1][0] if rows else last], [serial(datetime.now(timezone.utc))]]
    # one request, so the rows and the marker are saved together or not at all
    requests = [{"updateCells": {"start": {"sheetId": ids["_sync"], "rowIndex": 0, "columnIndex": 1},
                                 "rows": [cells(m) for m in marker], "fields": "userEnteredValue"}}]
    if rows:
        requests.insert(0, {"appendCells": {"sheetId": ids["Searches"], "rows": [cells(r) for r in rows], "fields": "userEnteredValue"}})
    # newest first; the Summary tab's "Latest result" formulas rely on this order
    requests.append({"sortRange": {"range": {"sheetId": ids["Searches"], "startRowIndex": 1},
                                   "sortSpecs": [{"dimensionIndex": 1, "sortOrder": "DESCENDING"}, {"dimensionIndex": 0, "sortOrder": "DESCENDING"}]}})
    api.batchUpdate(spreadsheetId=sheet, body={"requests": requests}).execute()
    print(f"{len(rows)} new rows copied")


if __name__ == "__main__":
    try:
        main()
    except Exception as error:  # details could hold names or addresses
        status = getattr(getattr(error, "resp", None), "status", "")
        print(f"::error::Copy failed: {type(error).__name__} {status}")
        sys.exit(1)
