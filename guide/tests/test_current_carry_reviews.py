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


    def test_folder_constants_count_only_through_the_files_built_from_them(self):
        text = "const farming='code/modules/farming/',jobs='code/modules/roguetown/roguejobs/';\nsource(farming+'chaff.dm',3);source(jobs+'tailor/tanning.dm',32);source('code/game/objects/items.dm',1)"
        self.assertEqual(CARRY['cited'](text), ['code/game/objects/items.dm', 'code/modules/farming/chaff.dm', 'code/modules/roguetown/roguejobs/tailor/tanning.dm'])

if __name__ == '__main__':
    unittest.main()
