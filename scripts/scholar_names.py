"""Keep a scholar's displayed name in step with Family Name and Given Names.

The Admin panel edits the Family Name and Given Names columns, but the
dashboards display the separate Scholar Name / Display Name column. When an
Admin edit changes the family name (for example after marriage) or the given
names, the displayed name would otherwise keep the old wording.

At refresh time, a displayed name is rebuilt only when it no longer contains
the Family Name, or when it shares nothing with the Given Names. Names that
already contain both (with titles, matai names, nicknames or short forms)
are left exactly as they are.
"""
import re
import unicodedata

_STRIP = re.compile(r"[\u2018\u2019\u02bb\u02bc'`\-\.\(\)]")


def _fold(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode()
    return _STRIP.sub('', s).lower()


def _tokens(s):
    return [t for t in (_fold(x) for x in str(s or '').replace(',', ' ').split()) if len(t) > 1]


def family_stale(name, family):
    return bool(name and family) and _fold(family).replace(' ', '') not in _fold(name).replace(' ', '')


def given_stale(name, given, family=''):
    gt = _tokens(given)
    if not (name and gt):
        return False
    fam = set(_tokens(family))
    if set(gt) <= fam:  # given and family share the same word, e.g. "Iati Iati"
        return False
    nt = [t for t in _tokens(name) if t not in fam]
    gfold = ' '.join(gt)
    # Shared token either way (covers nicknames like "Lisa" for "Lisaclaire").
    return not any(t in nt for t in gt) and not any(t in gfold for t in nt if len(t) > 2)


def rebuild(name, family, given):
    """Return the displayed name to publish (unchanged when it still matches)."""
    name, family, given = (str(x or '').strip() for x in (name, family, given))
    if not name or not family:
        return name
    fs, gs = family_stale(name, family), given_stale(name, given, family)
    if not (fs or gs):
        return name
    if ',' in name:  # "Family, Given" style (Fiji)
        before, after = (p.strip() for p in name.split(',', 1))
        return f"{family}, {given if gs or not after else after}"
    if gs or not given:
        return f"{given} {family}".strip()
    # Family changed: keep any titles before the given names, e.g. matai names.
    first = given.split()[0]
    i = name.find(first)
    prefix = name[:i].strip() if i > 0 else ''
    return ' '.join(x for x in (prefix, given, family) if x)


def sync(rows, name_field='Scholar Name'):
    """Update rows in place; return the list of (Scholar ID, old, new) changes."""
    changed = []
    for r in rows:
        old = r.get(name_field)
        new = rebuild(old, r.get('Family Name'), r.get('Given Names'))
        if old and new != str(old).strip():
            r[name_field] = new
            changed.append((r.get('Scholar ID'), old, new))
    for sid, old, new in changed:
        print(f"scholar name: {sid} '{old}' -> '{new}' (matches Family/Given Names)")
    return changed


def sync_sheet(values):
    """Same as sync(), on raw sheet rows (header row found by 'Scholar ID')."""
    for i, h in enumerate(values[:10]):
        if h and str(h[0]).strip() == 'Scholar ID':
            break
    else:
        return []
    col = {k: j for j, k in enumerate(h)}
    changed = []
    for nf in ('Scholar Name', 'Display Name'):
        if nf not in col or 'Family Name' not in col:
            continue
        for r in values[i + 1:]:
            get = lambda k: r[col[k]] if k in col and col[k] < len(r) else ''
            old = get(nf)
            new = rebuild(old, get('Family Name'), get('Given Names'))
            if old and new != str(old).strip():
                r[col[nf]] = new
                changed.append((get('Scholar ID'), old, new))
                print(f"scholar name: {get('Scholar ID')} '{old}' -> '{new}' (matches Family/Given Names)")
    return changed
