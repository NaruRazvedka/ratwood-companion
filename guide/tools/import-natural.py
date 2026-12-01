# SPDX-License-Identifier: AGPL-3.0-or-later
"""Where raw materials come from in the world: what trees, bushes, rocks and ore veins drop.

Reads debris, static_debris and mineralType from flora, tree, bush, rock and mineral types in the
pinned snapshot, following inheritance. Furniture and other built things are left out."""
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
spec = importlib.util.spec_from_file_location('trade', Path(__file__).with_name('import-trade.py'))
trade = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trade)
NATURAL = re.compile(r'flora|tree|bush|shrub|stump|rock|boulder|mineral|bramble|grass|reed|mushroom')
SKIP = re.compile(r'statue|sign|fake|dead_?tree_decor|spawner')


def main():
    own = {}
    for root in [BASE / 'code', *BASE.glob('modular*')]:
        for path, rel, line, fields in trade.blocks(root, '/'):
            if not (path.startswith('/obj/structure') or path.startswith('/turf/closed/mineral')) or not NATURAL.search(path) or SKIP.search(path):
                continue
            row = own.setdefault(path, {'source': f'{rel}#L{line}'})
            for key in ('name', 'debris', 'static_debris', 'mineralType'):
                if key in fields:
                    row[key] = fields[key]
    found = {}
    for path in own:
        merged = {}
        parts = path.split('/')
        for i in range(2, len(parts) + 1):
            merged.update(own.get('/'.join(parts[:i]), {}))
        name = trade.text(merged.get('name'))
        tail = parts[-1].replace('_', ' ')
        if path.startswith('/turf/closed/mineral/rogue/') and tail not in ('rogue', 'bedrock'):
            name = f'{tail} vein'  # every vein is just called "rock" in game; the type says which one
        if not name:
            continue
        mined = path.startswith('/turf/')
        drops = re.findall(r'(/obj/[\w/]+)', ' '.join(merged.get(k, '') for k in ('debris', 'static_debris', 'mineralType')))
        for item in dict.fromkeys(d.rstrip('/') for d in drops):
            found.setdefault(item, {})[name] = {'how': 'Mined from' if mined else 'Gathered from', 'source': own[path]['source']}
    # mining any rock wall drops stone (gets_drilled in minerals.dm), not through a drop list
    found.setdefault('/obj/item/natural/stone', {})['any rock wall'] = {'how': 'Mined from', 'source': 'code/game/turfs/closed/minerals.dm#L162'}
    out = ROOT / 'sources' / 'current-natural.json'
    rows = {item: [{'from': n, **v} for n, v in sorted(src.items())] for item, src in sorted(found.items())}
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'items': len(rows)}))
    for k in ['/obj/item/grown/log/tree', '/obj/item/grown/log/tree/small', '/obj/item/grown/log/tree/stick', '/obj/item/natural/stone', '/obj/item/natural/fibers', '/obj/item/rogueore/iron', '/obj/item/rogueore/coal']:
        print(k, [r['from'] for r in rows.get(k, [])][:8])


if __name__ == '__main__':
    main()
