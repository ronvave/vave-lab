"""New Fiji scholars publish the database's Share code; published codes stay."""
import contextlib
import hashlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sync_scholar_share_tokens as sync

PW = "fictional-test-passcode"


class ShareCodes(unittest.TestCase):
    def run_sync(self, root, ids, codes=None):
        (root / "s.json").write_text(json.dumps([{"Scholar ID": i} for i in ids]))
        argv = ["x", f"--scholars={root / 's.json'}", f"--data-dir={root / 'data'}"]
        if codes is not None:
            (root / "c.json").write_text(json.dumps(codes))
            argv.append(f"--codes={root / 'c.json'}")
        out = io.StringIO()
        with mock.patch.object(sys, "argv", argv), mock.patch.dict(os.environ, {"VAVELAB_PASSCODE": PW}), contextlib.redirect_stdout(out):
            sync.main()
        tokens, index = {}, {}
        for n in range(5):
            tokens.update(sync.load_private_map(root / "data/share-public" / f"{n}.json", PW)["m"])
        for c in "0123456789abcdef":
            index.update(json.loads((root / "data/share-index" / f"{c}.json").read_text())["m"])
        self.assertEqual(index, {hashlib.sha256(t.encode()).hexdigest()[:32]: s for s, t in tokens.items()})
        return tokens, out.getvalue()

    def test_new_scholar_uses_database_code_and_old_links_stay(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            old, _ = self.run_sync(root, ["ITK-S0001"])
            codes = {"ITK-S0001": "a" * 40, "ITK-S0002": "b" * 40}
            new, log = self.run_sync(root, ["ITK-S0001", "ITK-S0002"], codes)
            self.assertEqual(new, {"ITK-S0001": old["ITK-S0001"], "ITK-S0002": "b" * 40})
            self.assertIn("differs from the database for: ITK-S0001\n", log)
            for code in (*codes.values(), *new.values()):
                self.assertNotIn(code, log)
            again, log = self.run_sync(root, ["ITK-S0001", "ITK-S0002"], new)
            self.assertEqual(again, new)
            self.assertNotIn("warning", log)

    def test_missing_or_repeated_code_is_replaced_and_reported(self):
        with tempfile.TemporaryDirectory() as d:
            new, log = self.run_sync(Path(d), ["ITK-S0001", "ITK-S0002", "ITK-S0003"], {"ITK-S0001": "c" * 40, "ITK-S0002": "c" * 40})
            self.assertEqual(new["ITK-S0001"], "c" * 40)
            self.assertEqual(len(set(new.values())), 3)
            self.assertIn("ITK-S0002, ITK-S0003", log)


if __name__ == "__main__":
    unittest.main()
