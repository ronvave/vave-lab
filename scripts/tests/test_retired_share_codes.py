"""A profile code that was once public must never be published again."""
import base64, hashlib, json, os, secrets, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
work = Path(tempfile.mkdtemp())
try:
    (work / 'scripts/country_kit').mkdir(parents=True)
    shutil.copy(ROOT / 'scripts/sync_scholar_share_tokens.py', work / 'scripts')
    data = work / 'data'; data.mkdir()
    ids = [f'ITK-S{i:04d}' for i in range(1, 8)]
    roster = data / 'roster.json'; roster.write_text(json.dumps([{'Scholar ID': i} for i in ids]))
    rid = lambda t: hashlib.sha256(('vavelab-share-id|' + t).encode()).hexdigest()

    def run(pw, codes=None):
        args = [sys.executable, str(work / 'scripts/sync_scholar_share_tokens.py'), '--data-dir', str(data), '--scholars', str(roster)]
        if codes:
            (work / 'c.json').write_text(json.dumps(codes)); args += ['--codes', str(work / 'c.json')]
        return subprocess.run(args, env={**os.environ, 'VAVELAB_PASSCODE': pw}, capture_output=True, text=True)

    def index():
        m, w = {}, {}
        for f in (data / 'share-index').glob('*.json'):
            d = json.loads(f.read_text()); m.update(d['m']); w.update(d['w'])
        assert set(m) == set(w); return m
    h = lambda t: hashlib.sha256(t.encode()).hexdigest()[:32]
    old = {i: secrets.token_hex(20) for i in ids}
    assert run('first-passcode-1', old).returncode == 0 and index() == {h(t): i for i, t in old.items()}
    # No retired list: a normal run changes nothing.
    assert run('first-passcode-1', old).returncode == 0 and len(index()) == 7
    (work / 'scripts/country_kit/retired_share_codes.json').write_text(json.dumps({'fiji': [rid(t) for t in old.values()]}))
    assert run('first-passcode-1', old).returncode != 0            # old codes still in the database
    assert run('first-passcode-1').returncode == 0 and index() == {}  # passcode change: links wait
    new = {i: secrets.token_hex(20) for i in ids}
    assert run('first-passcode-1', new).returncode == 0 and index() == {h(t): i for i, t in new.items()}
    before = {f: f.read_bytes() for f in data.rglob('*') if f.is_file()}
    assert run('first-passcode-1', new).returncode == 0 and all(f.read_bytes() == b for f, b in before.items())
    print('ok')
finally:
    shutil.rmtree(work)
