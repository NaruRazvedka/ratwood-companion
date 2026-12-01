# SPDX-License-Identifier: AGPL-3.0-or-later
"""What items do while worn: stat changes and traits added in their equipped() procs.

Only the plain calls are read (change_stat with a number, ADD_TRAIT with a trait name); conditional
or computed effects are left out rather than shown as always applying."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
STATS = {'STR': 'Strength', 'PER': 'Perception', 'INT': 'Intelligence', 'CON': 'Constitution', 'WIL': 'Willpower', 'END': 'Endurance', 'SPD': 'Speed', 'LCK': 'Fortune', 'LUC': 'Fortune'}


def main():
    rows = {}
    for file in sorted([*BASE.joinpath('code').rglob('*.dm'), *[f for d in BASE.glob('modular*') for f in d.rglob('*.dm')]]):
        rel = file.relative_to(BASE).as_posix()
        lines = file.read_text(encoding='utf-8', errors='ignore').splitlines()
        for i, line in enumerate(lines):
            head = re.match(r'^(/obj/item[\w/]*)/equipped\(', line)
            if not head:
                continue
            stats, traits = {}, []
            for body in lines[i + 1:]:
                if body and not body[0].isspace():
                    break
                if body.startswith('\t\t\t\t'):  # deep inside nested conditions: not a plain wear effect
                    continue
                for stat, amount in re.findall(r'change_stat\(\s*STATKEY_(\w+)\s*,\s*(-?\d+)\s*\)', body):
                    stats[STATS.get(stat, stat.title())] = stats.get(STATS.get(stat, stat.title()), 0) + int(amount)
                traits += re.findall(r'ADD_TRAIT\(\s*\w+\s*,\s*(TRAIT_\w+)', body)
            if stats or traits:
                rows[head.group(1)] = {'stats': stats, 'traits': sorted(set(traits)), 'source': f'{rel}#L{i + 1}'}
    out = ROOT / 'sources' / 'current-worn-effects.json'
    out.write_text(json.dumps(dict(sorted(rows.items())), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'items': len(rows)}))


if __name__ == '__main__':
    main()
