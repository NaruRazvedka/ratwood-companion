# SPDX-License-Identifier: AGPL-3.0-or-later
"""What potions, drinks, worn items and spells actually do, read from their procs in the pinned snapshot.

For each type, the plain calls in a few procs are collected: status effects applied, traits added,
damage healed or dealt, energy and stamina changes, and stat changes. Calls are recorded with the
proc they sit in (on_mob_life = while it is in you, overdose_process = on overdose, equipped = while
worn, cast = when cast). Whether a call sits under a condition is kept, so the guide can say so."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
PROCS = {'on_mob_life', 'overdose_process', 'overdose_start', 'equipped', 'cast', 'on_mob_metabolize', 'reaction_mob', 'on_cast', 'invoke', 'on_life', 'on_apply','on_mob_add','on_hit'}
DAMAGE = {'adjustToxLoss': 'poison', 'adjustBruteLoss': 'bruises and cuts', 'adjustFireLoss': 'burns', 'adjustOxyLoss': 'suffocation',
          'adjustCloneLoss': 'cell damage', 'adjustStaminaLoss': 'stamina'}


def main():
    effects = {}
    files = [*BASE.joinpath('code').rglob('*.dm'), *[f for d in BASE.glob('modular*') for f in d.rglob('*.dm')]]
    defines = {}
    for file in files:
        for name, value in re.findall(r'^#define\s+(\w+)\s+([^\n]+)', file.read_text(encoding='utf-8', errors='ignore'), re.M):
            defines.setdefault(name, value.split('//')[0].strip())
    for file in files:
        rel = file.relative_to(BASE).as_posix()
        lines = file.read_text(encoding='utf-8', errors='ignore').splitlines()
        i = 0
        while i < len(lines):
            head = re.match(r'^(/[\w/]+)/(\w+)\(', lines[i])
            if not head or head.group(2) not in PROCS:
                i += 1
                continue
            path, proc, start = head.group(1), head.group(2), i
            row = {'status': [], 'traits': [], 'damage': [], 'energy': [], 'stamina': [], 'stats': [], 'source': f'{rel}#L{i + 1}'}
            i += 1
            while i < len(lines) and (not lines[i] or lines[i][0].isspace() or lines[i].startswith('//')):
                line = lines[i].split('//')[0]
                cond = bool(re.match(r'^\t\t', line))  # nested under an if or loop
                for st, passed in re.findall(r'apply_status_effect\(\s*(/datum/status_effect/[\w/]+)\s*(?:,\s*((?:\([^()]*\)|[^,()])+))?', line):
                    entry = {'type': st.rstrip('/'), 'cond': cond}
                    if passed.strip():
                        entry['duration'] = defines.get(passed.strip(), passed.strip())  # a call can override the effect's own duration
                    row['status'].append(entry)
                for tr in re.findall(r'ADD_TRAIT\(\s*\w+\s*,\s*(TRAIT_\w+)', line):
                    row['traits'].append({'trait': tr, 'cond': cond})
                for fn, amount in re.findall(r'\b(' + '|'.join(DAMAGE) + r')\(\s*(-?[\d.]+)', line):
                    row['damage'].append({'kind': DAMAGE[fn], 'amount': float(amount), 'cond': cond})
                for amount in re.findall(r'\benergy_add\(\s*(-?[\d.]+)', line):
                    row['energy'].append({'amount': float(amount), 'cond': cond})
                for amount in re.findall(r'\bstamina_add\(\s*(-?[\d.]+)', line):
                    row['stamina'].append({'amount': float(amount), 'cond': cond})
                for stat, amount in re.findall(r'change_stat\(\s*STATKEY_(\w+)\s*,\s*(-?\d+)', line):
                    row['stats'].append({'stat': stat, 'amount': int(amount), 'cond': cond})
                i += 1
            if any(row[k] for k in ('status', 'traits', 'damage', 'energy', 'stamina', 'stats')):
                effects.setdefault(path, {})[proc] = row
    # bottles and other containers point at the reagent they are filled with
    filled = {}
    for file in files:
        text = file.read_text(encoding='utf-8', errors='ignore')
        for path, reagents in re.findall(r'^(/obj/item/reagent_containers[\w/]*)\n(?:\t[^\n]*\n)*?\tlist_reagents\s*=\s*list\(([^)]*)\)', text, re.M):
            kinds = re.findall(r'(/datum/reagent[\w/]*)', reagents)
            if kinds:
                filled[path] = kinds[0]
    # what each status effect does: stat changes and how long it lasts (children inherit from parents)
    own = {}
    for file in files:
        rel = file.relative_to(BASE).as_posix()
        cur = None
        for n, line in enumerate(file.read_text(encoding='utf-8', errors='ignore').splitlines(), 1):
            if line.startswith('/') and not line.startswith('//'):
                head = line.split('//')[0].strip()
                cur = head if re.fullmatch(r'/datum/status_effect(?:/\w+)+', head) else None
                if cur:
                    own.setdefault(cur, {'source': f'{rel}#L{n}'})
                continue
            m = cur and re.match(r'^\t(effectedstats|duration)\s*=\s*(.+?)\s*(?://.*)?$', line)
            if m:
                own[cur][m.group(1)] = m.group(2)
    statuses = {}
    for path in own:
        merged = {}
        parts = path.split('/')
        for i in range(3, len(parts) + 1):
            merged.update(own.get('/'.join(parts[:i]), {}))
        stats = {k: int(v) for k, v in re.findall(r'STATKEY_(\w+)\s*=\s*(-?\d+)', merged.get('effectedstats', ''))}
        statuses[path] = {'stats': stats, 'duration': (merged.get('duration') or '').strip(), 'source': own[path]['source']}
    out = ROOT / 'sources' / 'current-effects.json'
    out.write_text(json.dumps({'effects': dict(sorted(effects.items())), 'filled': dict(sorted(filled.items())), 'statuses': {k: v for k, v in sorted(statuses.items()) if v['stats'] or v['duration']}}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'types': len(effects), 'filledContainers': len(filled), 'reagents': sum(p.startswith('/datum/reagent') for p in effects),
                      'spells': sum('spell' in p for p in effects), 'items': sum(p.startswith('/obj/item') for p in effects)}))


if __name__ == '__main__':
    main()
