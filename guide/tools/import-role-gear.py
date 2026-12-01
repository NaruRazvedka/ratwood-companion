# SPDX-License-Identifier: AGPL-3.0-or-later
"""Fixed starting gear for each role, from the outfit pre_equip procs in the pinned snapshot.

Only assignments at the top level of pre_equip are read. Gear inside if/else branches depends on
body type, faith or a menu choice, so it is left out instead of being shown as guaranteed."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
SLOTS = {'head', 'mask', 'neck', 'cloak', 'armor', 'shirt', 'pants', 'belt', 'beltl', 'beltr', 'shoes', 'gloves', 'wrists',
         'backl', 'backr', 'ring', 'id', 'l_hand', 'r_hand', 'mouth', 'suit', 'uniform', 'glasses', 'ears'}


def scan():
    outfits, owners = {}, {}
    for file in sorted(BASE.rglob('*.dm')):
        rel = file.relative_to(BASE).as_posix()
        lines = file.read_text(encoding='utf-8', errors='ignore').splitlines()
        block, kind, i = None, None, 0
        while i < len(lines):
            line = lines[i]
            if line.startswith('/') and not line.startswith('//'):
                head = line.split('//')[0].strip()
                match = re.fullmatch(r'(/datum/outfit/[\w/]+)/pre_equip\(.*\)', head)
                if match:
                    block, kind = match.group(1), 'equip'
                    outfits[block] = {'gear': {}, 'pack': {}, 'varies': set(), 'source': f'{rel}#L{i + 1}'}
                elif re.fullmatch(r'/datum/(?:job|advclass)/[\w/]+', head):
                    block, kind = head, 'role'
                else:
                    block, kind = None, None
            elif block and kind == 'role':
                match = re.match(r'^\toutfit\s*=\s*(/datum/outfit/[\w/]+)', line)
                if match:
                    owners[block] = match.group(1)
            elif block and kind == 'equip' and re.match(r'^\tif\s*\(\s*H\.age\s*==\s*AGE_(MIDDLEAGED|OLD)\s*\)', line):
                # skill bonuses for older characters sit in their own one-level if block
                age = 'middle' if 'MIDDLE' in line else 'old'
                j = i + 1
                while j < len(lines) and (lines[j].startswith('\t\t') or not lines[j].strip()):
                    bonus = re.search(r'adjust_skillrank(_up_to)?\(\s*/datum/skill/\w+/(\w+)\s*,\s*(\w+)', lines[j])
                    if bonus:
                        outfits[block].setdefault('age', {}).setdefault(age, []).append({'skill': bonus.group(2), 'raiseTo' if bonus.group(1) else 'add': bonus.group(3)})
                    j += 1
            elif block and kind == 'equip':
                nested = re.match(r'^\t\t+(\w+)\s*=', line)
                if nested and nested.group(1) in SLOTS | {'backpack_contents'}:
                    outfits[block]['varies'].add(nested.group(1))
                match = re.match(r'^\t(\w+)\s*=\s*(.+?)\s*(?://.*)?$', line)  # exactly one tab: not inside a branch
                if match and match.group(1) in SLOTS and match.group(2).startswith('/obj/'):
                    outfits[block]['gear'][match.group(1)] = match.group(2).split()[0].rstrip('/')
                elif match and match.group(1) == 'backpack_contents':
                    text = match.group(2)
                    while text.count('(') > text.count(')') and i + 1 < len(lines):
                        i += 1
                        text += lines[i].split('//')[0]
                    for entry in re.split(r',', text[text.find('(') + 1:text.rfind(')')]):
                        item = re.match(r'\s*(/obj/[\w/]+)\s*(?:=\s*(\d+))?', entry)
                        if item:
                            outfits[block]['pack'][item.group(1).rstrip('/')] = int(item.group(2) or 1)
            i += 1
    return outfits, owners


def resolve(outfits, path):
    """Parent pre_equip runs first through ..(), so walk from the root outfit down."""
    gear, pack, varies, source, age = {}, {}, set(), None, {}
    parts = path.split('/')
    for i in range(4, len(parts) + 1):
        own = outfits.get('/'.join(parts[:i]))
        if own:
            gear.update(own['gear'])
            pack.update(own['pack'])
            varies |= own['varies']
            source = own['source']
            age.update(own.get('age', {}))
    return {k: v for k, v in gear.items() if k not in varies}, pack, sorted(varies), source, age


def main():
    outfits, owners = scan()
    rows = {}
    for role, outfit in owners.items():
        gear, pack, varies, source, age = resolve(outfits, outfit)
        if gear or pack or age:
            rows[role] = {'outfit': outfit, 'gear': gear, 'pack': pack, 'varies': varies, 'source': source, 'age': age}
    out = ROOT / 'sources' / 'current-role-gear.json'
    out.write_text(json.dumps(dict(sorted(rows.items())), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'roles': len(owners), 'withGear': len(rows)}))


if __name__ == '__main__':
    main()
