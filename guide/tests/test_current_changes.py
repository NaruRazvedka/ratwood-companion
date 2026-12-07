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

    def test_merged_pull_requests_use_their_title(self):
        merge = lambda body: list(changes.merge_entry('Merge pull request #1 from dev/branch', body))
        self.assertEqual(merge('[FIX] [BALANCE]  Steel Nodachi gets rending cleave.\n\nmore'), [{'kind': 'Merged', 'text': 'Steel Nodachi gets rending cleave.', 'author': 'dev'}])
        self.assertEqual(merge('Speed up silk unit tests') + merge('Add genital sprite toggles') + merge(''), [])
        self.assertEqual(list(changes.merge_entry('Merge branch main', 'Title')), [])


if __name__ == '__main__':
    unittest.main()
