# SPDX-License-Identifier: AGPL-3.0-or-later
import importlib.util
import pathlib
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('item_uses', pathlib.Path(__file__).resolve().parents[1] / 'tools' / 'import-item-uses.py')
item_uses = importlib.util.module_from_spec(spec)
spec.loader.exec_module(item_uses)


class ItemUses(unittest.TestCase):
    def test_only_types_nothing_creates_are_listed(self):
        with tempfile.TemporaryDirectory() as tmp:
            d = pathlib.Path(tmp)
            (d / '_maps').mkdir()
            (d / 'roguetown.dme').write_text('#include "a.dm"\n')
            (d / 'a.dm').write_text('/obj/item/cloak/cmo\n\tname = "x"\n/obj/item/seed\n/obj/item/tie/red\n/proc/x()\n'
                                    '\tvar/obj/item/seed/S = new(src)\n\tnew /obj/item/hat/fancy/blue(src)\n'
                                    '\tpick(subtypesof(/obj/item/mask/cig/rollie))\n\tif(istype(src, typesof(/obj/item/tie)))\n')
            (d / '_maps' / 'm.dmm').write_text('"a" = (/obj/item/lamp,/turf/open)\n')
            types = ['/obj/item/cloak/cmo', '/obj/item/seed', '/obj/item/tie/red', '/obj/item/hat/fancy',
                     '/obj/item/mask/cig/rollie/apple', '/obj/item/lamp']
            # a typed var, a used subtype, a narrow family pick and a map placement all count; a broad type test does not
            self.assertEqual(item_uses.unspawned(d, types), (['/obj/item/cloak/cmo', '/obj/item/tie/red'], ['/obj/item/hat/fancy']))


if __name__ == '__main__':
    unittest.main()
