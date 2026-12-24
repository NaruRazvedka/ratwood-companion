# SPDX-License-Identifier: AGPL-3.0-or-later
"""Merchant packs and stockpile goods from the pinned snapshot, for "Where to get it" and the price list.

Pack cost is the source value; the game rolls each pack within 10% of it when the round starts."""
import importlib.util
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
spec = importlib.util.spec_from_file_location('creatures', Path(__file__).with_name('import-creatures.py'))
creatures = importlib.util.module_from_spec(spec)
spec.loader.exec_module(creatures)
# The folder under packsrogue names the machine that sells the pack.
SELLERS = {'merchant': 'Merchant', 'blackmarket': 'Black market', 'bandit': 'Bandit hideout', 'bathmatron': 'Bathhouse'}


def blocks(root, prefix):
    """Yield (type, file, line, {key: raw value}) for each type block under prefix, joining multi-line lists."""
    for file in sorted(root.rglob('*.dm')):
        rel = file.relative_to(BASE).as_posix()
        lines = file.read_text(encoding='utf-8', errors='ignore').splitlines()
        current, fields, start, i = None, {}, 0, 0
        while i < len(lines):
            line = lines[i]
            if line.startswith('/') and not line.startswith('//'):
                if current:
                    yield current, rel, start, fields
                head = line.split('//')[0].strip()
                current = head if head.startswith(prefix) and '(' not in head else None
                fields, start = {}, i + 1
            elif current:
                match = re.match(r'^\t(\w+)\s*=\s*(.+?)\s*(?://.*)?$', line)
                if match:
                    key, text = match.groups()
                    while text.count('(') > text.count(')') and i + 1 < len(lines):
                        i += 1
                        text += lines[i].split('//')[0]
                    fields[key] = text
            i += 1
        if current:
            yield current, rel, start, fields


def text(value):
    quoted = re.fullmatch(r'"((?:\\.|[^"\\])*)"', (value or '').strip())
    return re.sub(r'\\(improper|proper) ?', '', quoted.group(1)) if quoted else None


def main():
    define = creatures.defines()
    own = {path: (rel, line, fields) for path, rel, line, fields in blocks(BASE / 'code/modules/cargo/packsrogue', '/datum/supply_pack')}
    packs = []
    for path, (rel, line, fields) in own.items():
        if 'contains' not in fields or 'cost' not in fields:
            continue
        merged = {}
        parts = path.split('/')
        for i in range(3, len(parts) + 1):  # parents first, so the pack's own values win
            merged.update(own.get('/'.join(parts[:i]), (None, None, {}))[2])
        cost = creatures.number(merged['cost'], define)
        contains = {}
        for kind in [k.rstrip('/') for k in re.findall(r'(/obj/[\w/]+)', merged['contains'])]:
            contains[kind] = contains.get(kind, 0) + 1
        for kind, count in re.findall(r'(/obj/[\w/]+)\s*=\s*(\d+)', merged['contains']):
            contains[kind] = int(count)
        if cost is None or not contains:
            continue
        packs.append({'type': path, 'name': text(merged.get('name')) or parts[-1], 'group': text(merged.get('group')) or '',
                      'seller': SELLERS.get(rel.split('/')[4], rel.split('/')[4]), 'cost': cost, 'contains': contains,
                      'hidden': merged.get('hidden') == 'TRUE',
                      # left out of the public machine, but still on the seller's own one
                      **({'private': True} if merged.get('not_in_public') == 'TRUE' else {}), 'source': f'{rel}#L{line}'})
    goods = {}
    for path, rel, line, fields in blocks(BASE / 'code/modules/roguetown/roguestock/trade_goods', '/datum/trade_good/'):
        if 'item_type' in fields and 'base_price' in fields:
            goods[fields.get('id', '').strip()] = {'item': fields['item_type'].strip(), 'basePrice': creatures.number(fields['base_price'], define)}
    stock = []
    for path, rel, line, fields in blocks(BASE / 'code/modules/roguetown/roguestock', '/datum/roguestock/'):
        item = (fields.get('item_type') or '').strip()
        if not item.startswith('/obj/item') or not path.startswith('/datum/roguestock/stockpile/'):
            continue
        good = goods.get((fields.get('trade_good_id') or '').strip(), {})
        stock.append({'type': path, 'name': text(fields.get('name')) or '', 'item': item, 'category': text(fields.get('category')) or '',
                      'basePrice': good.get('basePrice'), 'source': f'{rel}#L{line}'})
    out = ROOT / 'sources' / 'current-trade.json'
    out.write_text(json.dumps({'packs': sorted(packs, key=lambda p: p['type']), 'stockpile': sorted(stock, key=lambda s: s['type'])}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'packs': len(packs), 'stockpile': len(stock), 'priced': sum(s['basePrice'] is not None for s in stock)}))


if __name__ == '__main__':
    main()
