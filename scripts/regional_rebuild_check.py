#!/usr/bin/env python3
"""Compare a freshly rebuilt regional bundle with the live one (CI safety check).

  REGIONAL_PASSCODE=... python3 scripts/regional_rebuild_check.py OLD.enc NEW.enc

Both files are IVAV bundles encrypted with REGIONAL_PASSCODE. Prints a
counts-only table per country (no names or other values) and a per-section
same/changed list, and also writes them to $GITHUB_STEP_SUMMARY when set.

Result (last line, and `result=` in $GITHUB_OUTPUT):
  blocked   - a Master was not read, a section disappeared, or a country total
              fell by more than --max-drop (default 10%). Keep the live bundle.
  unchanged - identical apart from the build time stamp and Master modified times.
  changed   - safe to publish.
Never treats a country that failed to load as zero.
"""
import argparse, json, os, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from encrypt_data import MAGIC, derive_key  # noqa: E402
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

FIELDS = ('scholars', 'masters', 'phd', 'pubsIndexed', 'pubsIndigenous')
IGNORE = {'generated'}


def load(p, pw):
    b = Path(p).read_bytes()
    assert b[:len(MAGIC)] == MAGIC, f'{p}: unexpected file format'
    b = b[len(MAGIC):]
    return json.loads(AESGCM(derive_key(pw, b[:16])).decrypt(b[16:28], b[28:], None))


def strip(k, v):
    """A Master's 'last modified' time alone is not a data change (user decision 2026-10-28)."""
    if k == 'sources' and isinstance(v, list):
        return [{x: y for x, y in s.items() if x != 'modified'} for s in v]
    if k == 'directory' and isinstance(v, dict) and 'gz' in v:
        # compare the decoded directory, not gzip bytes (zlib builds differ)
        import base64, gzip
        return dict(v, gz=json.loads(gzip.decompress(base64.b64decode(v['gz']))))
    return v


def detail(o, n, path='', out=None, depth=0):
    """Counts-only description of where two structures differ (no values)."""
    out = [] if out is None else out
    if o == n or len(out) >= 25:
        return out
    if isinstance(o, dict) and isinstance(n, dict):
        for k in sorted(set(o) | set(n), key=str):
            if k not in o or k not in n:
                out.append(f'{path}.{k}: only in {"new" if k in n else "live"}' if depth < 2 else f'{path}: keys differ')
                if depth >= 2:
                    break
            elif depth < 3:
                detail(o[k], n[k], f'{path}.{k}', out, depth + 1)
            elif o[k] != n[k]:
                out.append(f'{path}.{k}: differs')
    elif isinstance(o, list) and isinstance(n, list):
        diff = sum(1 for a, b in zip(o, n) if a != b)
        fields = set()
        for a, b in zip(o, n):
            if a != b and isinstance(a, dict) and isinstance(b, dict):
                fields |= {f for f in set(a) | set(b) if a.get(f) != b.get(f)}
        same_set = sorted(map(json.dumps, o)) == sorted(map(json.dumps, n)) if len(o) == len(n) else False
        out.append(f'{path}: {len(o)} → {len(n)} items, {diff} differ by position'
                   + (' (same items, different order)' if same_set else '')
                   + (f'; fields differing: {sorted(fields)}' if fields else ''))
    else:
        out.append(f'{path}: differs ({type(o).__name__} → {type(n).__name__})')
    return out


def size(v):
    return len(v) if isinstance(v, (list, dict)) else ''


def removal_kind(field):
    """Which removed records can lower this total."""
    if field.startswith('pubs'):
        return 'publications'
    return 'degrees' if field in ('masters', 'phd', 'profDoc') else 'scholars'


def removed(folder):
    """{country code: {scholars, publications, degrees, authorship}} moved or deleted
    in the Admins during the past week, as reported by each country's export."""
    from build_regional_scholars import SUPABASE
    out = {}
    for name, code in SUPABASE.items():
        path = Path(folder or '') / name / 'source.json'
        if folder and path.exists():
            out[code] = json.loads(path.read_text()).get('removed') or {}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('old')
    ap.add_argument('new')
    ap.add_argument('--max-drop', type=float, default=0.10)
    ap.add_argument('--supabase-dir', help='folder of <country>/source.json, for scholars moved or deleted on purpose')
    a = ap.parse_args()
    pw = os.environ.get('REGIONAL_PASSCODE') or sys.exit('Set REGIONAL_PASSCODE')
    old, new = load(a.old, pw), load(a.new, pw)
    problems, lines = [], []
    gone = removed(a.supabase_dir)

    src = {s['code']: s for s in new.get('sources', [])}
    oldsrc = {s['code']: s for s in old.get('sources', [])}
    for code, s in oldsrc.items():
        if s.get('status', '').startswith('Connected') and not src.get(code, {}).get('status', '').startswith('Connected'):
            problems.append(f'{code}: Master was not read')

    oc = {c['code']: c for c in old.get('countries', [])}
    nc = {c['code']: c for c in new.get('countries', [])}
    lines.append('| Country | ' + ' | '.join(f'{f} (live → new)' for f in FIELDS) + ' |')
    lines.append('|---' * (len(FIELDS) + 1) + '|')
    for code in sorted(set(oc) | set(nc)):
        o, n = oc.get(code, {}), nc.get(code)
        if n is None:
            problems.append(f'{code}: missing from the new build')
        cells = []
        for f in FIELDS:
            ov, nv = o.get(f), (n or {}).get(f)
            base = ov
            if f == 'phd' and (n or {}).get('phdExcludesProf') and not o.get('phdExcludesProf'):
                # The live bundle still counts practice degrees as PhDs;
                # compare PhDs with PhDs so only real losses block.
                base = (ov or 0) - (o.get('profDoc') or 0)
            mark = '' if ov == nv else ' *'
            cells.append(f'{ov} → {nv}{mark}')
            known = gone.get(code, {}).get(removal_kind(f), 0) if isinstance(base, (int, float)) else 0
            if isinstance(base, (int, float)) and base > 0 and isinstance(nv, (int, float)) and nv < (base - known) * (1 - a.max_drop):
                problems.append(f'{code}: {f} fell from {base} to {nv}')
        lines.append(f'| {code} | ' + ' | '.join(cells) + ' |')

    lines += ['', '| Section | Live size | New size | Same? |', '|---|---|---|---|']
    changed, notes = False, []
    for k in sorted((set(old) | set(new)) - IGNORE):
        if k not in new:
            problems.append(f'section {k} missing from the new build')
        so, sn = strip(k, old.get(k)), strip(k, new.get(k))
        same = so == sn
        changed |= not same
        lines.append(f'| {k} | {size(old.get(k))} | {size(new.get(k))} | {"yes" if same else "CHANGED"} |')
        if not same:
            notes.extend(detail(so, sn, k))

    result = 'blocked' if problems else ('changed' if changed else 'unchanged')
    out = '\n'.join(lines + ['', 'Where sections differ (counts and field names only):'] + [f'- {x}' for x in notes]
                    + [''] + [f'- {p}' for p in problems] + ['', f'Result: **{result}**'])
    print(out)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as fh:
            fh.write('## Regional rebuild check\n\n' + out + '\n')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a') as fh:
            fh.write(f'result={result}\n')
    print(result)


if __name__ == '__main__':
    main()
