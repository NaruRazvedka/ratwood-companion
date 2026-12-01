# SPDX-License-Identifier: AGPL-3.0-or-later
"""Items that random loot spawners can produce, from the pinned snapshot. Nested spawners are followed."""
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
spec = importlib.util.spec_from_file_location('trade', Path(__file__).with_name('import-trade.py'))
trade = importlib.util.module_from_spec(spec)
spec.loader.exec_module(trade)


def main():
    spawners = {}
    for root in [BASE / 'code', *BASE.glob('modular*')]:
        for path, rel, line, fields in trade.blocks(root, '/obj/effect/spawner/lootdrop'):
            loot = {k.rstrip('/'): int(v or 1) for k, v in re.findall(r'(/obj/[\w/]+)\s*(?:=\s*(\d+))?', fields.get('loot', ''))}
            if loot:
                spawners[path] = {'loot': loot, 'source': f'{rel}#L{line}'}

    def items(path, seen=()):
        out = {}
        for kind, weight in spawners.get(path, {}).get('loot', {}).items():
            if kind.startswith('/obj/effect/spawner/'):
                if kind not in seen:
                    out.update({k: v for k, v in items(kind, seen + (path,)).items() if k not in out})
            else:
                out.setdefault(kind, path)
        return out
    found = {}
    for path in spawners:
        for kind in items(path):
            found.setdefault(kind, []).append(path)
    out = ROOT / 'sources' / 'current-loot.json'
    out.write_text(json.dumps({'spawners': spawners, 'items': dict(sorted(found.items()))}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'spawners': len(spawners), 'items': len(found)}))


if __name__ == '__main__':
    main()
