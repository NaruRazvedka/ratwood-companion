import runpy
import unittest
from pathlib import Path

CARRY = runpy.run_path(str(Path(__file__).resolve().parents[2] / 'tools/carry-reviews.py'))


class CarryReviewsTests(unittest.TestCase):
    def test_folders_match_their_files_but_not_lookalike_names(self):
        changed = {'code/modules/farming/produce.dm', 'code/modules/farmingtools.dm', 'code/datums/armor.dm'}
        self.assertEqual(CARRY['touched'](['code/modules/farming/', 'code/datums/armor.dm'], changed),
                         ['code/datums/armor.dm', 'code/modules/farming/produce.dm'])
        self.assertEqual(CARRY['touched'](['code/modules/farming'], {'code/modules/farmingtools.dm'}), [])


if __name__ == '__main__':
    unittest.main()
