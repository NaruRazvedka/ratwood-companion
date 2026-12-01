# SPDX-License-Identifier: AGPL-3.0-or-later
"""Surgeries, their steps and the items that count as each surgical tool, from the pinned snapshot."""
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
spec = importlib.util.spec_from_file_location('trade', Path(__file__).with_name('import-trade.py'))
trade = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trade)
creatures = trade.creatures
LEVELS = {'SKILL_LEVEL_NONE': 'None', 'SKILL_LEVEL_NOVICE': 'Novice', 'SKILL_LEVEL_APPRENTICE': 'Apprentice', 'SKILL_LEVEL_JOURNEYMAN': 'Journeyman',
          'SKILL_LEVEL_EXPERT': 'Expert', 'SKILL_LEVEL_MASTER': 'Master', 'SKILL_LEVEL_LEGENDARY': 'Legendary'}


def merged(own, path, root):
    out = {}
    parts = path.split('/')
    for i in range(len(root.split('/')), len(parts) + 1):  # parent first, so children override
        out.update(own.get('/'.join(parts[:i]), {}))
    return out


def main():
    define = creatures.defines()
    surgery_dir = BASE / 'code/modules/surgery'
    surgeries, steps = {}, {}
    for path, rel, line, fields in trade.blocks(surgery_dir, '/datum/surgery'):
        target = steps if path.startswith('/datum/surgery_step') else surgeries
        target.setdefault(path, {}).update({**fields, '_source': f'{rel}#L{line}'})
    tools = {}
    for path, rel, line, fields in trade.blocks(BASE / 'code', '/obj/item'):
        tool = (fields.get('tool_behaviour') or '').strip()
        if tool.startswith('TOOL_'):
            tools.setdefault(tool, []).append(path)
    # the cautery iron only becomes a cautery while heated, which the static tool scan cannot see
    tools.setdefault('TOOL_CAUTERY', []).append('/obj/item/rogueweapon/surgery/cautery')
    out_steps = {}
    for path in steps:
        f = merged(steps, path, '/datum/surgery_step')
        implements = {k.rstrip('/'): int(v) for k, v in re.findall(r'(TOOL_\w+|/obj/[\w/]+)\s*=\s*(\d+)', f.get('implements', ''))}
        time = creatures.number(f.get('time', '1 SECONDS').split('//')[0], define)
        out_steps[path] = {'name': (trade.text(f.get('name')) or path.split('/')[-1].replace('_', ' ')).capitalize() if not trade.text(f.get('name')) else trade.text(f.get('name')), 'time': time, 'implements': implements,
                           'acceptHand': f.get('accept_hand', '').strip() == 'TRUE', 'skillMin': LEVELS.get(f.get('skill_min', 'SKILL_LEVEL_NOVICE').strip()),
                           'skillMedian': LEVELS.get(f.get('skill_median', 'SKILL_LEVEL_JOURNEYMAN').strip()), 'lyingRequired': f.get('lying_required', '').strip() == 'TRUE',
                           'ignoreClothes': f.get('ignore_clothes', '').strip() == 'TRUE', 'source': steps[path]['_source']}
    out = []
    for path in surgeries:
        f = merged(surgeries, path, '/datum/surgery')
        order = re.findall(r'/datum/surgery_step[\w/]*', f.get('steps', ''))
        if not order or path == '/datum/surgery':
            continue
        # unnamed surgeries are named after the step that makes them different from the usual open-and-close steps
        common = {'incise', 'clamp', 'retract', 'saw', 'cauterize'}
        key = next((st for st in order if st.split('/')[-1] not in common), order[-1])
        inherited = trade.text(f.get('name'))
        name = (inherited if inherited and inherited != 'surgery' else '') or out_steps.get(key, {}).get('name') or path.split('/')[-1].replace('_', ' ')
        name = name[0].upper() + name[1:]
        out.append({'type': path, 'name': name, 'desc': trade.text(f.get('desc')) or '', 'steps': order,
                    'locations': [z.replace('BODY_ZONE_PRECISE_', '').replace('BODY_ZONE_', '').replace('_', ' ').lower() for z in re.findall(r'BODY_ZONE_\w+', f.get('possible_locs', ''))],
                    'source': surgeries[path]['_source']})
    data = {'surgeries': sorted(out, key=lambda s: s['name']), 'steps': out_steps, 'tools': tools}
    (ROOT / 'sources' / 'current-surgery.json').write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'surgeries': len(out), 'steps': len(out_steps), 'tools': {k: len(v) for k, v in tools.items()}}))


if __name__ == '__main__':
    main()
