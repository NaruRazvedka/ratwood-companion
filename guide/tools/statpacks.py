# SPDX-License-Identifier: AGPL-3.0-or-later
"""Read the character-creation statpacks (modular_azurepeak/statpacks) into sources/current-statpacks.json."""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STATS = {'STRENGTH': 'STR', 'PERCEPTION': 'PER', 'INTELLIGENCE': 'INT', 'CONSTITUTION': 'CON', 'WILLPOWER': 'WIL', 'SPEED': 'SPD', 'FORTUNE': 'LCK'}
GROUPS = {'physical': 'Physical', 'agile': 'Agile', 'mental': 'Mental', 'wildcard': 'Wildcard'}


def parse(text, group, file):
    packs, current = [], None
    for number, line in enumerate(text.splitlines(), 1):
        if re.match(r'^/datum/statpack/\w+/\w+\s*$', line):
            current = {'type': line.strip(), 'group': GROUPS[group], 'name': '', 'desc': '', 'stats': {}, 'source': file, 'line': number}
            packs.append(current)
        elif current and (m := re.match(r'^\t(name|desc)\s*=\s*"(.*)"\s*$', line)):
            current[m[1]] = m[2].replace('\\n', ' ').strip()
        elif current and line.startswith('\tstat_array'):
            for stat, low, high, value in re.findall(r'STAT_(\w+)\s*=\s*(?:list\((-?\d+),\s*(-?\d+)\)|(-?\d+))', line):
                current['stats'][STATS[stat]] = [int(low), int(high)] if low else int(value)
    return packs


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--checkout', type=Path, default=ROOT.parent / '.cache/ratwood-map')
    args = parser.parse_args()
    revision = json.loads((ROOT / 'sources/ratwood-current/manifest.json').read_text())['revision']
    packs = []
    for group in GROUPS:
        file = f'modular_azurepeak/statpacks/{group}.dm'
        packs += parse((args.checkout / file).read_text(encoding='utf-8-sig'), group, file)
    by_name = {p['name']: p for p in packs}
    assert by_name['Trained']['stats'] == {'STR': 1, 'CON': 1, 'WIL': 1, 'PER': -1, 'INT': -1}, by_name.get('Trained')
    assert by_name['Fated']['stats']['LCK'] == [-2, 2] and by_name['Austere']['stats'] == {}
    (ROOT / 'sources/current-statpacks.json').write_text(json.dumps({'revision': revision, 'statpacks': packs}, indent=1) + '\n')
    print(f'{len(packs)} statpacks')


if __name__ == '__main__':
    main()
