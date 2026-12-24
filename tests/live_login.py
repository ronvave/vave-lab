"""Log in to a LIVE country dashboard with the saved passcode, then hard refresh.

COUNTRY is fiji or tongan. Where a collaborator password is saved, it is tested too.

Prints PASS/FAIL only (the job log is public): no passcode, no page content.
"""
import os, sys, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "country_kit"))
from v2_crypto import opens  # noqa: E402

COUNTRY = os.environ.get("COUNTRY", "fiji")
PW = os.environ["PASSCODE"]
COLLAB = os.environ.get("COLLABORATOR", "")
PAGE, PROBE, FILES = {
    "fiji": ("itaukei", "data/last-master-sync.json.enc", ["data/itaukei-master-aggregates.json.enc", "data/itaukei-master-scholars.json.enc"]),
    "tongan": ("tongan", "data/tongan-last-sync.json.enc", ["data/tongan-master-aggregates.json.enc", "data/tongan-master-scholars.json.enc"]),
}[COUNTRY]
BASE = "https://ronvave.github.io/vave-lab/"
URL = BASE + PAGE + "-research-database-master.html"
failed = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name, flush=True)
    if not ok:
        failed.append(name)


def loaded(page):
    try:
        page.wait_for_function("!document.querySelector('.demo-gate-shell') && document.querySelectorAll('.db-scholar-card__banner').length > 5", timeout=60000)
        return True
    except Exception:
        return False


def unlock(page):
    page.wait_for_selector(".demo-gate-shell", timeout=30000)
    page.keyboard.press("Control+Alt+d")


for f in [PROBE] + FILES:
    blob = urllib.request.urlopen(f"{BASE}{f}?t={time.time()}").read()
    check(f"saved passcode opens live {f}", opens(blob, PW) is not None)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context()
    page = ctx.new_page()
    page.on("dialog", lambda d: d.accept(PW))
    page.goto(URL, wait_until="domcontentloaded")
    unlock(page)
    check("typed passcode opens the dashboard", loaded(page))
    page.reload(wait_until="domcontentloaded")
    check("still open after a refresh", loaded(page))
    cdp = ctx.new_cdp_session(page)
    for i in (1, 2, 3):
        cdp.send("Page.reload", {"ignoreCache": True})
        page.wait_for_timeout(1500)
        check(f"still open after hard refresh {i}", loaded(page))
    # Connection drops while the passcode is being checked.
    ctx.route("**/" + PROBE + "*", lambda r: r.abort())
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(15000)
    ctx.unroute("**/" + PROBE + "*")
    page.reload(wait_until="domcontentloaded")
    check("passcode is not forgotten after a connection problem", loaded(page))
    if COLLAB:
        ctx = b.new_context()
        page = ctx.new_page()
        page.goto(URL, wait_until="domcontentloaded")
        box = page.locator(".demo-gate-shell input")
        box.fill(COLLAB)
        box.press("Enter")
        page.wait_for_timeout(2500)
        check("collaborator password opens the dashboard", loaded(page))
        ctx.route("**/" + PROBE + "*", lambda r: r.abort())
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(15000)
        ctx.unroute("**/" + PROBE + "*")
        page.reload(wait_until="domcontentloaded")
        check("collaborator stays signed in after a connection problem", loaded(page))
    b.close()
sys.exit(1 if failed else 0)
