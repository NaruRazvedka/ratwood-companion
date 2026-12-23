"""A game update must not blank hand-reviewed recipes whose own code did not change."""
import runpy
import unittest
from pathlib import Path

TOOL = runpy.run_path(str(Path(__file__).resolve().parents[1] / 'tools/import-preparation-routes.py'))
OLD = """/obj/pie/attackby(obj/item/I)
\tif(istype(I, /obj/apple))
\t\tnew /obj/pie/apple(loc)
\tif(istype(I, /obj/crab))
\t\tnew /obj/pie/crab(loc)

/obj/cake/attackby(obj/item/I)
\tnew /obj/cake/plain(loc)
"""


class RecheckTests(unittest.TestCase):
    def test_comments_and_other_foods_do_not_count_and_links_follow_the_code(self):
        new = '// a new note\n\n' + OLD.replace('/obj/crab))', '/obj/crab))  // crabby').replace('cake/plain', 'cake/fancy')
        self.assertEqual(TOOL['recheck'](OLD, new, 4), (False, 6))
        self.assertEqual(TOOL['recheck'](OLD, new, 8), (True, 9))

    def test_changed_or_missing_code_is_reported(self):
        self.assertEqual(TOOL['recheck'](OLD, OLD.replace('new /obj/pie/crab(loc)', 'qdel(I)'), 2), (True, 2))
        self.assertEqual(TOOL['recheck'](OLD, '/obj/cake\n', 2), (True, None))
        self.assertTrue(TOOL['recheck'](OLD, OLD + '/obj/pie/proc/burn()\n\treturn\n', 2)[0])

    def test_a_parent_type_branch_shadows_a_later_one_unless_it_excludes_it(self):
        berry, poison = 'if(istype(I, /obj/berry))', 'if(istype(I, /obj/berry/poison))'
        spared = 'if(istype(I, /obj/berry) && !istype(I, /obj/berry/poison))'
        shadowed = TOOL['shadowed']
        self.assertTrue(shadowed([berry, poison], '/obj/berry/poison', [poison]))
        self.assertFalse(shadowed([spared, poison], '/obj/berry/poison', [poison]))
        self.assertFalse(shadowed([poison, berry], '/obj/berry/poison', [poison]))


if __name__ == '__main__':
    unittest.main()
