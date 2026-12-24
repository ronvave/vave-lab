"""Practice-run check: the re-locked Fiji dashboard opens only with the new passcode.

PRACTICE_PASSCODE is the throwaway passcode, OLD_PASSCODE the one it replaced.
Prints results only (the job log is public).
"""
import functools, http.server, os, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "country_kit"))
from v2_crypto import opens, remint_link  # noqa: E402
import base64, json, time  # noqa: E402

NEW, OLD = os.environ["PRACTICE_PASSCODE"], os.environ["OLD_PASSCODE"]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_port}/itaukei-research-database-master.html"
failed = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)
    if not ok:
        failed.append(name)


def locked(page):
    return page.locator(".demo-gate-shell").count() > 0


def loaded(page):
    try:
        page.wait_for_function("!document.querySelector('.demo-gate-shell') && /\\d{3}/.test(document.body.innerText)"
                               " && document.querySelectorAll('.db-scholar-card__banner').length > 5",
                               timeout=60000)
        return True
    except Exception:
        return False


def type_passcode(browser, pw):
    page = browser.new_context().new_page()
    page.on("dialog", lambda d: d.accept(pw))
    page.goto(URL, wait_until="domcontentloaded")
    page.wait_for_selector(".demo-gate-shell", timeout=30000)
    page.keyboard.press("Control+Alt+d")
    page.wait_for_timeout(5000)
    return page


with sync_playwright() as p:
    b = p.chromium.launch()
    page = type_passcode(b, OLD)
    check("replaced passcode is refused", locked(page))
    page = type_passcode(b, NEW)
    check("new passcode opens the dashboard and its cards", loaded(page))
    page.reload(wait_until="domcontentloaded")
    check("new passcode is remembered after a refresh", loaded(page))
    now = int(time.time() * 1000)
    seg = base64.urlsafe_b64encode(json.dumps({"iss": now, "exp": now + 600000, "jti": "practice"}).encode()).decode().rstrip("=")
    page = b.new_context().new_page()
    page.goto(remint_link(URL + "#demo=" + seg, NEW), wait_until="domcontentloaded")
    check("viewer link opens the dashboard", loaded(page))
    b.close()

tokens = opens((ROOT / "data/share-public/0.json.enc").read_bytes(), NEW)
check("scholar profile-link list opens with the new passcode", bool(tokens and json.loads(tokens).get("m")))
sys.exit(1 if failed else 0)
