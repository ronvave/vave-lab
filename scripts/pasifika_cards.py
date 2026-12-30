#!/usr/bin/env python3
"""Scholar cards for the search results on each country's Find postgraduate page.
Only the countries listed as CARDS in the Supabase function pasifika-postgrads are
shown to the public; the others are kept privately until their release is approved.

Opens this repository's own country dashboard in a headless browser, lets it draw every
scholar card, and saves a trimmed copy of each one, so the public search always shows
the same card as the dashboard. The research summary, news stories and position lists
are left out: only the headings and counts of those tabs are kept. Scholar IDs, share
codes and other data attributes are removed. Clan and family names are left out of the
origin lines (all origin lines for FSM, Hawaiʻi and New Zealand), because these copies
are meant for public pages. Logs show counts only.

  PASSCODE=... python3 scripts/pasifika_cards.py OUT.json [COUNTRY CODE]
"""
import functools
import http.server
import json
import os
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
# page, its script, scholar ID prefix, fewest cards and fewest degree tabs to accept, origin lines
COUNTRY = {
    'FJI': ('itaukei-research-database-master.html', 'itaukei-database-master.js', 'ITK-S', 300, 200, 'keep'),
    'TON': ('tongan-research-database-master.html', 'tongan-database-master.js', 'TNG-S', 220, 150, 'village'),
    'SLB': ('solomon-islands-research-database-master.html', 'solomon-database-master.js', 'SOL-S', 75, 55, 'village'),
    'WSM': ('samoa-research-database-master.html', 'samoa-database-master.js', 'WSM-S', 48, 40, 'village'),
    'VUT': ('vanuatu-research-database-master.html', 'vanuatu-database-master.js', 'VAN-S', 80, 60, 'village'),
    'COK': ('cook-research-database-master.html', 'cook-database-master.js', 'COK-S', 47, 40, 'village'),
    'FSM': ('fsm-research-database-master.html', 'fsm-database-master.js', 'FSM-S', 65, 45, 'none'),
    'ASM': ('asm-research-database-master.html', 'asm-database-master.js', 'ASM-S', 120, 90, 'village'),
    'PNG': ('png-research-database-master.html', 'png-database-master.js', 'PNG-S', 73, 55, 'village'),
    'NZL': ('nz-research-database-master.html', 'nz-database-master.js', 'NZ-S-', 105, 75, 'none'),
    'HAW': ('hawaii-research-database-master.html', 'hawaii-database-master.js', 'HAW-S', 80, 60, 'none'),
    'TUV': ('tuv-research-database-master.html', 'tuv-database-master.js', 'TUV-S', 24, 15, 'village'),
    'KIR': ('kir-research-database-master.html', 'kir-database-master.js', 'KIR-S', 35, 25, 'village'),
    'PLW': ('plw-research-database-master.html', 'plw-database-master.js', 'PLW-S', 80, 60, 'village'),
    'MHL': ('mhl-research-database-master.html', 'mhl-database-master.js', 'MHL-S', 36, 25, 'village'),
    'NRO': ('nro-research-database-master.html', 'nro-database-master.js', 'NRO-S', 28, 20, 'village'),
}
CARDS = '[data-db-leaders] .db-scholar-card'
TRIM = r"""([prefix, lines]) => {
  const out = {};
  for (const src of document.querySelectorAll('[data-db-leaders] .db-scholar-card')) {
    const sid = (src.dataset.scholarId || '').toUpperCase();
    if (!sid.startsWith(prefix) || !/^\d+$/.test(sid.slice(prefix.length))) continue;
    const c = src.cloneNode(true);
    c.classList.remove('is-active');
    c.querySelectorAll('.db-scholar-card__insight:not(.cdeg-panel), .db-scholar-card__matched, [class*="matched-on"], script, style').forEach(n => n.remove());
    // "P: Village vlg (Clan)" or "P: (Clan)": keep the village only
    if (lines === 'none') c.querySelectorAll('.db-scholar-card__paternal-line, .db-scholar-card__maternal-line').forEach(n => { if (n.nextSibling && n.nextSibling.nodeName === 'BR') n.nextSibling.remove(); n.remove(); });
    // FSM banners name the scholar's state, which is an origin too: use one plain banner
    if (prefix === 'FSM-S') {
      const lab = c.querySelector('.db-scholar-card__conf-label');
      if (lab) lab.textContent = 'FSM scholar';
      c.style.setProperty('--conf-from', '#0e7490'); c.style.setProperty('--conf-to', '#062f35');
      c.classList.add('db-scholar-card--neutral');
    }
    if (lines === 'village') c.querySelectorAll('.db-scholar-card__paternal-line, .db-scholar-card__maternal-line').forEach(n => {
      const m = n.textContent.match(/^([PM]: .+? vlg)(?: \(.*\))?$/);
      if (m) n.textContent = m[1]; else { if (n.nextSibling && n.nextSibling.nodeName === 'BR') n.nextSibling.remove(); n.remove(); }
    });
    const deg = c.querySelector('.cdeg-panel');
    if (deg) deg.hidden = false;
    c.querySelectorAll('.db-scholar-card__insight-btn').forEach(b => {
      const d = document.createElement('div'), isDeg = b.classList.contains('cdeg-btn');
      d.className = b.className; d.innerHTML = b.innerHTML;
      if (isDeg) d.classList.add('is-open');
      b.replaceWith(d);
    });
    const keep = /^(data-submit-info|data-cdeg-flag|data-card-share|data-tip)$/;
    c.querySelectorAll('button').forEach(b => {
      if (/^\s*Share\s*$/.test(b.textContent)) b.setAttribute('data-card-share', '');
      else if (!b.hasAttribute('data-submit-info') && !b.hasAttribute('data-cdeg-flag')) b.remove();
    });
    for (const n of [c, ...c.querySelectorAll('*')])
      for (const a of [...n.attributes])
        if (/^on/i.test(a.name) || a.name === 'id' || a.name === 'aria-controls' || a.name === 'aria-expanded' ||
            (a.name.startsWith('data-') && !keep.test(a.name)) || (a.name === 'href' && !/^https?:\/\//i.test(a.value)))
          n.removeAttribute(a.name);
    c.removeAttribute('title');
    out[sid] = c.outerHTML.replace(/\u200C/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/\s*\n\s*/g, ' ');
  }
  return out;
}"""

SPLIT = r"""() => {
  const st = window.__vavelabDbState;
  if (!st || !st.master || !st.master.scholars || !st.snapshot) return null;
  const rot = new Set(st.master.scholars.filter(s => (s['Province Paternal'] || '').trim() === 'Rotuma').map(s => s['Scholar ID']));
  const n = [0, 0, 0, 0]; // iTaukei works, iTaukei led, Rotuman works, Rotuman led
  for (const it of st.snapshot.items) {
    if (it._masterAuthorship !== 'lead' && it._masterAuthorship !== 'coauth') continue;
    const lead = it._itaukeiLeadScholarId, ids = [lead, ...(it._itaukeiCoauthorScholarIds || [])].filter(Boolean);
    if (ids.some(i => rot.has(i))) n[2]++;
    if (!ids.length || ids.some(i => !rot.has(i))) n[0]++;
    if (it._masterAuthorship === 'lead') n[rot.has(lead) ? 3 : 1]++;
  }
  return n;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    out, pw = Path(sys.argv[1]), os.environ['PASSCODE']
    code = sys.argv[2] if len(sys.argv) > 2 else 'FJI'
    page_file, script, prefix, few, few_deg, lines = COUNTRY[code]
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    js = (ROOT / 'js' / script).read_text()
    js, n = re.subn(r'(const SCHOLAR_PAGE_SIZE\s*=\s*)\d+', r'\g<1>5000', js)
    if n != 1:
        raise SystemExit('Scholar page size setting not found')
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        page = b.new_page(viewport={'width': 1440, 'height': 1000})
        page.on('dialog', lambda d: d.accept(pw))
        page.route(f'**/js/{script}*', lambda r: r.fulfill(body=js, content_type='text/javascript'))
        page.goto(f'http://127.0.0.1:{srv.server_port}/{page_file}', wait_until='domcontentloaded')
        page.wait_for_selector('.demo-gate-shell', timeout=30000)
        page.keyboard.press('Control+Alt+d')
        page.wait_for_function(f"document.querySelectorAll('{CARDS}').length > {few}", timeout=120000)
        last = None
        for _ in range(40):  # wait until the tabs, share buttons and degrees have all been added
            page.wait_for_timeout(1500)
            now = page.evaluate(f"[document.querySelectorAll('{CARDS}').length, document.querySelectorAll('.cdeg-panel').length, document.querySelectorAll('.cpos-btn').length, document.querySelectorAll('.cnews-btn').length, document.querySelectorAll('.db-scholar-card__insight-btn:not([data-sct])').length]")
            if now == last and now[1] > few_deg and not now[4]:
                break
            last = now
        cards = page.evaluate(TRIM, [prefix, lines])
        # the dashboard's own publication totals, so both pages always show the same numbers
        tally = page.evaluate("['it-works','it-led'].map(k => parseInt((document.querySelector('[data-kpi=\"' + k + '\"]') || {textContent: ''}).textContent.replace(/\\D/g, ''), 10) || 0)")
        # Fiji only: the same totals split into iTaukei and Rotuman (father's province is Rotuma).
        # A work with authors from both groups counts in both rows and once in the total.
        split = page.evaluate(SPLIT) if code == 'FJI' else None
        b.close()
    srv.shutdown()
    if len(cards) < few or sum('cdeg-panel' in c for c in cards.values()) < few_deg:
        raise SystemExit('Too few cards drawn; nothing saved')
    if tally[0] >= tally[1] > 0:
        if split:
            wi, li, wr, lr = split
            if max(wi, wr) <= tally[0] <= wi + wr and li + lr == tally[1]:
                tally += split
            else:
                print(code, 'iTaukei and Rotuman publications do not match the totals; left out', split)
        cards['_tally'] = tally
    print(code, 'publications, led', tally)
    out.write_text(json.dumps(cards, ensure_ascii=False))
    cards.pop('_tally', None)
    size = [len(c) for c in cards.values()]
    print('cards', len(cards), 'with degrees', sum('cdeg-panel' in c for c in cards.values()), 'with share', sum('data-card-share' in c for c in cards.values()),
          'average size', sum(size) // len(size), 'largest', max(size))


if __name__ == '__main__':
    main()
