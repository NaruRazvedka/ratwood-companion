import pathlib
import runpy
import unittest

TOOLS = pathlib.Path(__file__).resolve().parents[1] / 'tools'
equipped_skills = runpy.run_path(str(TOOLS / 'import-current-content.py'))['equipped_skills']


class RoleSkills(unittest.TestCase):
    def test_reads_what_every_player_gets_and_skips_conditions(self):
        body = ('\tif(!H) return\n\tif(H.mind)\n'
                '\t\tH.adjust_skillrank(/datum/skill/labor/farming, 3, TRUE)\n'
                '\t\tif(H.age == AGE_OLD)\n\t\t\tH.adjust_skillrank(/datum/skill/labor/farming, 1, TRUE)\n'
                '\t\tH.change_stat("strength", 2)\n\t\tH.change_stat(STATKEY_SPD, -1)\n')
        self.assertEqual(equipped_skills(body), ({'/datum/skill/labor/farming': 3}, {'Strength': 2, 'Speed': -1}))


if __name__ == '__main__':
    unittest.main()
