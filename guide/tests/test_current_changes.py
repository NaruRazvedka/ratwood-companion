# SPDX-License-Identifier: AGPL-3.0-or-later
import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('changes', Path(__file__).resolve().parents[1] / 'tools' / 'import-changes.py')
changes = importlib.util.module_from_spec(spec)
spec.loader.exec_module(changes)


class ChangesTest(unittest.TestCase):
    def test_player_changes_kept_and_code_or_adult_changes_dropped(self):
        rows = list(changes.entries('dev', [{'rscadd': 'Added a  scythe'}, {'code_imp': 'Refactor'}, {'rscadd': 'Added Oviposition'}, {'bugfix': 'Fixed boots'}]))
        self.assertEqual(rows, [{'kind': 'Added', 'text': 'Added a scythe', 'author': 'dev'}, {'kind': 'Fixed', 'text': 'Fixed boots', 'author': 'dev'}])


if __name__ == '__main__':
    unittest.main()
