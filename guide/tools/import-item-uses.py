# SPDX-License-Identifier: AGPL-3.0-or-later
"""Items the game never creates: types nothing in the compiled code or any map refers to.

Ratwood keeps many leftovers from the codebase it grew from (station cloaks, ties, test props).
The guide's catalogue of item pages skips these. A type counts as used when any compiled file other
than its own definition names it or one of its subtypes (spawns, recipes, loadouts, loot lists,
vendors), when a map places it, or when a narrow family it belongs to is picked from (typesof/subtypesof of a parent at least
three steps below /obj/item, such as rolled zigs or pumpkin lanterns). Broad checks such as
typesof(/obj/item/clothing) are type tests, not spawns, so they do not count.

Needs a full working tree at the pinned revision, maps included:
    python guide/tools/import-item-uses.py --checkout path/to/Ratwood-2.0"""
import argparse
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'sources' / 'current-unspawned-items.json'
TOKEN = re.compile(r'/obj/item(?:/\w+)+')
FAMILY = re.compile(r'\b(?:typesof|subtypesof|typecacheof)\(\s*(/obj/item(?:/\w+)*)')


def unspawned(checkout, types):
    dme = (checkout / 'roguetown.dme').read_text(encoding='utf-8', errors='replace')
    files = [checkout / p.replace('\\', '/') for p in re.findall(r'#include "([^"]+\.dm)"', dme) if 'sexcon' not in p.lower()]
    maps = list((checkout / '_maps').rglob('*.dmm'))
    used, families, named = set(), set(), set()
    for file in files + maps:
        if not file.exists():
            continue
        is_map = file.suffix == '.dmm'
        for line in file.read_text(encoding='utf-8', errors='replace').splitlines():
            for m in TOKEN.finditer(line):
                if m.start() == 0 and not is_map:
                    continue  # the type's own definition, proc or override at the top level
                # every prefix counts: a used subtype keeps its family page, and "var/obj/item/x/S" names x
                named.add(m.group(0))
                named.add(m.group(0).rsplit('/', 1)[0] if line[max(0, m.start() - 3):m.start()] == 'var' else m.group(0))
                parts = m.group(0).split('/')
                used.update('/'.join(parts[:i]) for i in range(4, len(parts) + 1))
            for m in FAMILY.finditer(line):
                if m.group(1).count('/') >= 5:  # /obj/item/a/b/c or deeper
                    families.add(m.group(1))
    left = [t for t in types if not any(t.startswith(f + '/') for f in families)]
    # unnamed: not handed out as itself, though versions of it may be
    return sorted(t for t in left if t not in used), sorted(t for t in left if t in used and t not in named)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--checkout', required=True, type=Path)
    args = parser.parse_args()
    revision = json.loads((ROOT / 'sources' / 'ratwood-current' / 'manifest.json').read_text())['revision']
    head = subprocess.run(['git', '-C', str(args.checkout), 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    if head != revision:
        raise SystemExit(f'Checkout is at {head}; check out the pinned revision {revision} first.')
    text = json.loads((ROOT / 'sources' / 'ratwood2-item-text.json').read_text(encoding='utf-8'))
    types = sorted({r['type'] for r in text if r['type'].startswith('/obj/item/')})
    found, unnamed = unspawned(args.checkout, types)
    OUT.write_text(json.dumps({'revision': revision, 'types': found, 'unnamed': unnamed}, indent=1) + '\n', encoding='utf-8')
    print(f'{len(found)} of {len(types)} item types are never created; {len(unnamed)} only exist as a base for others')


if __name__ == '__main__':
    main()
