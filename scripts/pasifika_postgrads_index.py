#!/usr/bin/env python3
"""Private name index for fijian-postgraduates.html (Help us find Our Pasifika Postgraduates).

Reads the Master dumps written by build_regional_scholars.py and sends the
Supabase function `pasifika-postgrads-sync` one compact row per scholar: name
variants, universities and years (used only for matching, never returned to the
page) and the list of fields still missing. The page itself holds no scholar data.
Logs show counts only.

  python3 scripts/pasifika_postgrads_index.py DUMP_DIR --check        # counts only
  python3 scripts/pasifika_postgrads_index.py DUMP_DIR --send         # GitHub Actions (OIDC)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import unicodedata
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_regional_scholars as b  # noqa: E402
from regional_directory import display_name, ok, split_lead_title  # noqa: E402

URL = 'https://jifqtyorvvoyotqvlphh.supabase.co/functions/v1/pasifika-postgrads-sync'
AUDIENCE = 'pasifika-postgrads-sync'
norm, fold, first = b.norm, b.fold, b.first

# (paternal columns, maternal columns). Order must match ORIGINS in js/pasifika-postgraduates.js.
def _pm(*cols):
    return [c.replace('*', 'Paternal') for c in cols], [c.replace('*', 'Maternal') for c in cols]


ORIGINS = {
    'FJI': _pm('Province *', 'District *', 'Village *'),
    'TON': _pm('* Island Division', 'District *', 'Village/Town * (Kolo)'),
    'SLB': _pm('* Province/City Area', '* Specific Island', '* Village/Community'),
    'WSM': _pm('Specific Island (*)', 'Traditional Itūmālō (*)', 'Village (*)'),
    'VUT': _pm('* Province', '* Island', '* Village / Community'),
    'TUV': _pm('* Island / Atoll', '* Village / Community'),
    'KIR': _pm('* Island / Atoll', '* Village / Community'),
    'PLW': _pm('* State', '* Hamlet', '* Village / Community'),
    'COK': _pm('* Island', '* Village / Tapere'),
    'MHL': _pm('* Atoll / Island', '* Village / Community'),
    'FSM': tuple([f'Community Affiliation {n} — {x}' for x in ('State', 'Island / Atoll', 'Village')] for n in (1, 2)),
    'ASM': _pm('* District', '* County', '* Village'),
    'PNG': _pm('Province *', 'District *', 'Village *'),
    'NRO': _pm('District *', 'Village *'),
    'NZL': _pm('Iwi *', 'Rohe *', 'Marae *'),
    'HAW': _pm('Island *', 'Moku *', 'Ahupuaʻa *'),
}
# Countries read through the public-release gate arrive with the shared column names.
_D, _T, _V = '* Island Division', 'District *', 'Village/Town * (Kolo)'
GATED = {'ASM': _pm(_D, _T, _V), 'PNG': _pm(_T, '', _V), 'NZL': _pm(_T, '', _V), 'HAW': _pm(_D, _T, _V)}
ALIAS_COLS = ('Name Variants / Aliases', 'Aliases', 'Aliases (semicolon-separated)')


def key(s):
    """Lower-case letters and spaces; apostrophes and ʻokina removed, other punctuation is a break."""
    s = unicodedata.normalize('NFKD', norm(s)).lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub("['’‘`´ʻʼʽ′\"“”]", '', s).replace('ß', 'ss').replace('ø', 'o').replace('đ', 'd').replace('ŋ', 'n')
    return re.sub(r'[^a-z]+', ' ', s).strip()


def person_names(code, r):
    """[[surname, given names], ...] normalised."""
    out = []

    def add(sur, giv):
        sur, giv = key(sur), key(split_lead_title(norm(giv))[1])
        if sur and giv and [sur, giv] not in out:
            out.append([sur, giv])

    def whole(n):
        n = re.sub(r'\([^)]*\)', ' ', split_lead_title(norm(n))[1]).strip()
        if ',' in n:
            sur, giv = n.split(',', 1)
            add(sur, giv)
        else:
            w = n.split()
            if len(w) > 1:
                add(w[-1], ' '.join(w[:-1]))
    given = norm(r.get('Given Names'))
    nick = re.findall(r'\(([^)]+)\)', given + ' ' + display_name(code, r))
    given = re.sub(r'\([^)]*\)', ' ', given)
    for sur in (r.get('Family Name'), r.get('Preferred Family Name')):
        if norm(sur):
            add(re.sub(r'\([^)]*\)', ' ', norm(sur)), given)
            for n in re.findall(r'\(([^)]+)\)', norm(sur)):
                add(re.sub(r'(?i)^(née|nee|formerly)\s+', '', n), given)
            for n in nick:
                if len(n.split()) == 1:
                    add(norm(sur), n)
    whole(display_name(code, r))
    for c in ALIAS_COLS:
        for n in re.split(r'[;|\n]', norm(r.get(c))):
            if ok(n):
                whole(n)
    return out[:20]


def pubs_with_link(dump):
    ids, titles = set(), set()
    for k in ('Publication ID', 'Publication ID / BibTeX Key'):
        for p in b.table(dump, 'Publications', k):
            if not ok(first(p, 'URL', 'Primary URL', 'DOI', 'DOI / Primary URL', 'Open Access URL')):
                continue
            ids.add(norm(p.get(k)))
            titles.add(fold(p.get('Title')))
    return ids, titles - {''}


def index_country(code, name, dump):
    roster, _ = b.roster(code, dump)
    counted = {norm(r['Scholar ID']) for r in roster}
    ids, titles = pubs_with_link(dump)
    degs = defaultdict(list)
    for d in b.table(dump, 'Graduate Degrees', 'Degree ID'):
        if fold(d.get('Verification Status')) != 'excluded' and b.level(d):
            degs[norm(d.get('Scholar ID'))].append(d)
    rows, seen = [], set()
    scholars = b.table(dump, 'Scholars', 'Scholar ID')
    origins = (GATED if code in b.GATED else ORIGINS)[code]
    # The gate blanks whole columns it may not release, so an all-blank column there is not reported as missing.
    known = {c for side in origins for c in side if c and (code not in b.GATED or any(ok(r.get(c)) for r in scholars))}
    lost = {c for c in known if scholars and c not in scholars[0]}
    if lost:
        raise SystemExit(f'{code}: Master columns not found: {sorted(lost)}')
    for r in scholars:
        sid = norm(r.get('Scholar ID'))
        if not re.match(r'^[A-Z]{2,3}-S-?\d+$', sid) or sid in seen:
            continue
        names = person_names(code, r)
        if not names:
            continue
        seen.add(sid)
        gaps = []
        for side, cols in zip('pm', origins):
            gaps += [f'{side}{i}' for i, c in enumerate(cols) if c in known and not ok(r.get(c))]
        unis, years = set(), set()
        ds = degs.get(sid, [])
        if not ds:
            gaps.append('degree')
        for d in ds:
            lv = b.level(d)
            unis.add(key(b.destination(d)[2]))
            y = b.year_of(first(d, 'Finish / Completion Year', 'Completion Year', 'Graduation Year', 'End Year', 'Year / Status'))
            if y:
                years.add(y)
            t = {'M': 'm', 'P': 'd'}.get(lv)
            if not t:
                continue
            mode = fold(d.get('Study Mode'))
            title = ok(first(d, 'Thesis / Research Title', 'Thesis Title', 'Thesis / Dissertation Title'))
            # A recorded thesis title means "By thesis", as on the scholar card (js/country-degrees.js).
            if t == 'm' and not mode and not title:
                gaps.append('m_mode')
            if not b.completed(d):
                continue
            if not ok(b.destination(d)[2]):
                gaps.append(t + '_uni')
            if not y:
                gaps.append(t + '_year')
            if t == 'm' and mode.startswith('coursework'):
                # No thesis to link to, so official evidence of completion is asked for instead.
                if not any(ok(v) for c, v in d.items() if re.search(r'evidence url|evidence link|source url', str(c), re.I)):
                    gaps.append('m_proof')
                continue
            link = ok(first(d, 'Thesis / Repository URL', 'Thesis URL / Handle', 'Repository URL', 'DOI/Handle'))
            if not title:
                gaps.append(t + '_title')
            if not (link or norm(d.get('Thesis Publication ID')) in ids or (title and fold(title) in titles)):
                gaps.append(t + '_link')
        if not b_deceased(r):
            if not ok(first(r, 'Current Institution')):
                gaps.append('work')
        if not any(ok(first(r, c)) for c in ('Current Profile URL', 'Profile URL', 'Researcher Profile URL', 'Personal/Official Profile URL', 'ORCID', 'ORCID / Researcher ID', 'Google Scholar URL', 'Google Scholar')):
            gaps.append('profile')
        rows.append(dict(id=sid, n=names, u=sorted(unis - {''}), y=sorted(years),
                         g=list(dict.fromkeys(gaps)), r=sid in counted))
    c = b.build_country(code, name, dump)
    out = dict(code=code, stat=[c['scholars'], c['masters'], c['phd']], people=rows)
    if code == 'FJI':
        out['split'] = fiji_split(roster, dump, out['stat'])
    return out


def fiji_split(roster, dump, stat):
    """[[scholars, master's, PhDs] for iTaukei, the same for Rotuman]. Rotuman: father's province is Rotuma."""
    group = {norm(r['Scholar ID']): int(norm(r.get('Province Paternal')) == 'Rotuma') for r in roster}
    n, seen = [[0, 0, 0], [0, 0, 0]], set()
    for g in group.values():
        n[g][0] += 1
    for d in b.table(dump, 'Graduate Degrees', 'Degree ID'):  # same rules as build_country
        did, sid = norm(d.get('Degree ID')), norm(d.get('Scholar ID'))
        if did in seen:
            continue
        seen.add(did)
        col = {'M': 1, 'P': 2}.get(b.level(d))
        if col and sid in group and b.completed(d) and fold(d.get('Verification Status')) != 'excluded':
            n[group[sid]][col] += 1
    if [x + y for x, y in zip(*n)] != stat:
        raise SystemExit(f'FJI: iTaukei and Rotuman counts {n} do not add up to {stat}')
    return n


def b_deceased(r):
    from regional_directory import deceased
    return deceased(r)


def send(payload):
    q = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&audience=' + AUDIENCE
    req = urllib.request.Request(q, headers={'Authorization': 'bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
    token = json.load(urllib.request.urlopen(req, timeout=30))['value']
    req = urllib.request.Request(URL, data=json.dumps(payload).encode(), method='POST',
                                 headers={'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'})
    try:
        print('Supabase:', urllib.request.urlopen(req, timeout=120).read().decode()[:600])
    except urllib.error.HTTPError as e:
        raise SystemExit(f'Supabase refused the update: {e.code} {e.read().decode()[:300]}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('dumps', type=Path)
    ap.add_argument('--fiji-dir', type=Path)
    ap.add_argument('--cook-dir', type=Path)
    ap.add_argument('--supabase-dir', type=Path)  # one sub-folder per country from supabase_country_export.py
    ap.add_argument('--cards', action='append', default=[], metavar='CODE=FILE')  # from pasifika_cards.py
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument('--check', action='store_true')
    g.add_argument('--send', action='store_true')
    a = ap.parse_args()
    if a.fiji_dir:
        b.use_supabase_fiji(a.dumps, a.fiji_dir)
    if a.cook_dir:
        b.use_supabase_cook(a.dumps, a.cook_dir)
    for word in b.SUPABASE if a.supabase_dir else ():
        if (a.supabase_dir / word / 'rows.json').exists():
            b.use_supabase_country(a.dumps, word, a.supabase_dir / word)
    drawn = {k: Path(v) for k, v in (x.split('=', 1) for x in a.cards)}
    out = []
    for code, name, *_ in b.COUNTRIES:
        fp = a.dumps / f'{code}.json'
        if not fp.exists():
            if a.send:
                raise SystemExit(f'{code}: Master not read; nothing sent')
            continue
        dump = json.loads(fp.read_text())
        b.scholar_names.sync_sheet(dump['data'].get('Scholars', []))
        c = index_country(code, name, dump)
        if code in drawn and drawn[code].exists():
            cards = json.loads(drawn[code].read_text())
            c['pubs'] = cards.pop('_tally', None)
            for p in c['people']:
                if p['r'] and p['id'] in cards:
                    p['c'] = cards[p['id']]
            print(code, 'cards attached', sum('c' in p for p in c['people']))
        out.append(c)
        gaps = Counter(x for p in c['people'] for x in p['g'])
        print(code, 'counted/masters/phd', c['stat'], 'searchable', len(c['people']),
              'no gaps', sum(not p['g'] for p in c['people']), *(['iTaukei/Rotuman', c['split'], 'publications', c.get('pubs')] if 'split' in c else []), dict(gaps) if a.check else '')
    if a.send:
        send(dict(countries=out))


if __name__ == '__main__':
    main()
