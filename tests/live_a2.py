"""Check the Panel A2 tally rows on LIVE country dashboards.

Logs in with the saved passcode, waits for the numbers, then recounts them here
from the same records. Prints PASS/FAIL only (the job log is public). When
A2_PUBKEY is set, a picture of Panel A2 is saved encrypted to that key.
"""
import os, re, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "https://ronvave.github.io/vave-lab/"
# country: (page, data prefix, passcode secret)
C = {
    "fiji": ("itaukei", "itaukei", "VAVELAB_PASSCODE"),
    "asm": ("asm", "asm", "VAVELAB_ASM_PASSCODE"),
    "cook": ("cook", "cook", "VAVELAB_COOK_PASSCODE"),
    "fsm": ("fsm", "fsm", "VAVELAB_FSM_PASSCODE"),
    "hawaii": ("hawaii", "hawaii", "VAVELAB_HAWAII_PASSCODE"),
    "nz": ("nz", "nz", "VAVELAB_NZ_PASSCODE"),
    "palau": ("plw", "plw", "VAVELAB_PLW_PASSCODE"),
    "png": ("png", "png", "VAVELAB_PNG_PASSCODE"),
    "samoa": ("samoa", "samoa", "VAVELAB_SAMOA_PASSCODE"),
    "solomon": ("solomon-islands", "solomon", "VAVELAB_SOLOMON_PASSCODE"),
    "tongan": ("tongan", "tongan", "VAVELAB_TONGAN_PASSCODE"),
    "vanuatu": ("vanuatu", "vanuatu", "VAVELAB_VANUATU_PASSCODE"),
}
ROLES = "asstlec lec senlec asst assoc prof head assocdean dean pvc vc chancellor".split()
# names that share one country code
SAME = {"Aotearoa New Zealand": "New Zealand", "United States of America": "United States", "USA": "United States", "Hawaii": "United States", "Hawaiʻi": "United States", "Micronesia": "Federated States of Micronesia", "FSM": "Federated States of Micronesia"}
failed = []


def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name, flush=True)
    if not ok:
        failed.append(name)


def seal(data, out):
    from cryptography.fernet import Fernet
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding
    pub = serialization.load_pem_public_key(os.environ["A2_PUBKEY"].replace("|", "\n").encode())
    k = Fernet.generate_key()
    ek = pub.encrypt(k, padding.OAEP(padding.MGF1(hashes.SHA256()), hashes.SHA256(), None))
    Path(out).write_bytes(ek + Fernet(k).encrypt(data))


def one(b, c):
    page_name, data, secret = C[c]
    pw = os.environ.get(secret, "")
    if not pw:
        print(f"SKIP {c}: no saved passcode", flush=True)
        return
    page = b.new_page(viewport={"width": 1440, "height": 1000})
    page.on("dialog", lambda d: d.accept(pw))
    page.goto(BASE + page_name + "-research-database-master.html?t=" + str(int(time.time())), wait_until="domcontentloaded")
    page.wait_for_selector(".demo-gate-shell", timeout=30000)
    page.keyboard.press("Control+Alt+d")
    try:
        page.wait_for_function("window.__masterHydrated && document.querySelectorAll('[data-a2t]').length >= 28 && ![...document.querySelectorAll('[data-a2t]')].some(e => e.textContent.trim() === '\u2014')", timeout=60000)
        ok = True
    except Exception:
        ok = False
    page.wait_for_timeout(2500)
    r = page.evaluate("""async (d) => { const g = window.dbGate || window.demoGate;
      const t = {}; document.querySelectorAll('[data-a2t]').forEach(e => t[e.dataset.a2t] = Number(e.textContent.replace(/,/g, '')));
      const b1 = k => { const e = document.querySelector('[data-b2-kpi="' + k + '"]'); return e ? Number(e.textContent.replace(/,/g, '')) : null; };
      const s = await g.fetchJson('data/' + d + '-master-scholars.json').catch(() => null);
      const p = await g.fetchJson('data/' + d + '-master-positions.json').catch(() => null);
      const k = document.querySelector('[data-a2t="degrees"], [data-kpi="it-theses"]');
      const cc = {}; document.querySelectorAll('[data-a2t-cc]').forEach(e => { const w = e.closest('.db-kpi').getBoundingClientRect();
        const q = [...e.querySelectorAll('.a2t-pill')];
        cc[e.dataset.a2tCc] = { t: q.map(x => x.textContent), h: q.map(x => x.title).join(', '), ok: q.every(x => { const r = x.getBoundingClientRect(); return r.left >= w.left && r.right <= w.right && r.bottom <= w.bottom && x.scrollWidth <= x.clientWidth + 1; }) }; });
      const tops = [...document.querySelectorAll('.a2t--pos')].every(r => new Set([...r.querySelectorAll('.a2t-cur b')].map(e => Math.round(e.getBoundingClientRect().top))).size === 1);
      return { t, cc, tops, k: k ? Number(k.textContent.replace(/,/g, '')) : null, m: b1('masters'), p: b1('phd'), s: s && s.map(x => [x['Scholar ID'], x['Medical Doctor']]), rows: p && p.rows.map(x => [x.sid, x.roles || [], !!x.cur, !!x.hide, String(x.country || '').trim(), parseInt(x.start || x.end, 10) || 0]) }; }""", data)
    t = r["t"]
    if not ok and r["rows"] == []:
        print(f"NOTE {c}: no positions recorded yet, so ranks show dashes", flush=True)
        r["rows"] = None
    else:
        check(f"{c}: every A2 number filled in", ok)
    if r["s"] is not None:
        check(f"{c}: scholars", t.get("scholars") == len({x[0] for x in r["s"] if x[0]}))
        yes = lambda v: str(v).strip().lower() in ("true", "yes", "y", "1", "x")
        check(f"{c}: medical doctors", t.get("md") == len({x[0] for x in r["s"] if x[0] and yes(x[1])}))
    else:
        check(f"{c}: scholar records readable", False)
    check(f"{c}: degrees match Panel B1", r["m"] is not None and t.get("masters") == r["m"] and t.get("phd") == r["p"])
    check(f"{c}: degree card = Master's + PhDs", r["k"] is not None and r["k"] == t.get("masters", 0) + t.get("phd", 0))
    check(f"{c}: Current numbers level across each row", r["tops"])
    if r["rows"] is not None:
        bad = [k for k in ROLES
               if t.get(k) != len({s for s, ro, _, h, *_x in r["rows"] if k in ro and not h})
               or t.get(k + ":cur") != len({s for s, ro, cu, h, *_x in r["rows"] if k in ro and cu and not h})]
        check(f"{c}: 12 ranks and roles, ever and current", not bad)
        wrong = []
        for k in ROLES:
            last = {}
            for s, ro, cu, h, co, y in r["rows"]:
                if k in ro and cu and not h and (s not in last or y > last[s][1]):
                    last[s] = (re.sub(r"(?i)^guam\s*/\s*united states$", "Guam", co), y)
            want = {}
            for co, _y in last.values():
                co = SAME.get(co, co) or "Country not recorded"
                want[co] = want.get(co, 0) + 1
            got = {}
            for co, n in re.findall(r"(?:^|, )(.+?): (\d+)", r["cc"].get(k, {}).get("h", "")):
                co = SAME.get(co, co)
                got[co] = got.get(co, 0) + int(n)
            if got != want:
                wrong.append(k)
        check(f"{c}: country pills match the records and add up to Current", not wrong)
        check(f"{c}: country pills fit inside their cards", len(r["cc"]) == 12 and all(v["ok"] for v in r["cc"].values()))
    elif ok:
        check(f"{c}: position records readable", False)
    if os.environ.get("A2_PUBKEY"):
        page.add_style_tag(content="header.site-header,.site-header,.nav,.demo-gate-controls{visibility:hidden!important}")
        Path("a2out").mkdir(exist_ok=True)
        page.set_viewport_size({"width": 1440, "height": 1900})
        page.wait_for_timeout(500)
        seal(page.locator(".db-section--itaukei").first.screenshot(), f"a2out/{c}.bin")
        seal(page.locator(".db-section--overview").first.screenshot(), f"a2out/{c}-a1.bin")
    page.close()


want = os.environ.get("COUNTRY", "all")
with sync_playwright() as p:
    b = p.chromium.launch()
    for c in (list(C) if want == "all" else [want]):
        try:
            one(b, c)
        except Exception as e:
            check(f"{c}: page opened ({type(e).__name__})", False)
    b.close()
sys.exit(1 if failed else 0)
