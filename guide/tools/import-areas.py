# SPDX-License-Identifier: AGPL-3.0-or-later
"""General map areas and the effects the game applies on entering them, from code/game/area.

Only area names and region groupings are kept: no coordinates, routes or room layouts."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
AREAS = BASE / 'code' / 'game' / 'area'
FLAGS = ['town_area', 'tavern_area', 'warden_area', 'cell_area', 'holy_area', 'necra_area', 'viewing_area', 'hoardmaster_protected']
# Build, admin and roof zones are not places a player would look for.
INTERNAL = re.compile(r'unbuildable|roof|admin|\btest|byos|event area|start area|woods safe|^outdoors roguetown$|^(?:roguetown|indoors|outdoors|under|caves?|area)$', re.I)


def main():
    own = {}
    for file in sorted(AREAS.rglob('*.dm')):
        rel = file.relative_to(BASE).as_posix()
        current = None
        for number, line in enumerate(file.read_text(encoding='utf-8', errors='ignore').splitlines(), 1):
            if line.startswith('/') and not line.startswith('//'):
                head = line.split('//')[0].strip()
                current = head if re.fullmatch(r'/area(?:/\w+)+', head) else None
                if current:
                    own.setdefault(current, {'source': f'{rel}#L{number}', 'file': file.relative_to(AREAS).as_posix()})
                continue
            match = current and re.match(r'^\t(\w+)\s*=\s*(.+?)\s*(?://.*)?$', line)
            if match:
                key, value = match.groups()
                if key == 'name' and value.startswith('"'):
                    own[current]['name'] = value.strip('"')
                elif key in FLAGS:
                    own[current][key] = value == 'TRUE'
    rows, seen = [], set()
    for path in sorted(own):
        merged = {}
        parts = path.split('/')
        for i in range(2, len(parts) + 1):
            merged.update(own.get('/'.join(parts[:i]), {}))
        name = own[path].get('name')  # an inherited name is the parent's place, not a new one
        if not name or INTERNAL.search(name) or name.lower() in seen:
            continue
        seen.add(name.lower())
        rows.append({'type': path, 'name': name, 'file': own[path]['file'], 'effects': [f for f in FLAGS if merged.get(f)], 'outdoors': path.startswith('/area/rogue/outdoors'), 'source': own[path]['source']})
    out = ROOT / 'sources' / 'current-areas.json'
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'areas': len(rows), 'withEffects': sum(bool(r['effects']) for r in rows)}))


if __name__ == '__main__':
    main()
