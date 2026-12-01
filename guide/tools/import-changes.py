# SPDX-License-Identifier: AGPL-3.0-or-later
"""The last few months of the game's changelog, plus changes not yet archived, for the Recent changes page."""
import json
import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
LOGS = ROOT / 'sources' / 'ratwood-current' / 'html' / 'changelogs'
MONTHS = 3
KINDS = {'rscadd': 'Added', 'rscdel': 'Removed', 'bugfix': 'Fixed', 'balance': 'Balance', 'tweak': 'Changed', 'qol': 'Quality of life',
         'code_imp': 'Code', 'refactor': 'Code', 'config': 'Code', 'admin': 'Admin', 'server': 'Server', 'map': 'Map',
         'imageadd': 'Art', 'imagedel': 'Art', 'soundadd': 'Sound', 'sounddel': 'Sound', 'spellcheck': 'Text fix', 'expansion': 'Added'}
SKIP = {'Code', 'Admin', 'Server'}  # not something a player notices
# Lines written for developers (code names, markup, file paths) tell a player nothing.
CODE = re.compile(r'<[a-z/]|\b[a-z]+_[a-z_]+\b|:cl:|\b[A-Z]{2,}_[A-Z0-9_]+\b|/obj/|/datum/|\w+_\w+ *=|-{2,}>|\[eg')
# Adult changes are left off this page; the adult toggle does not cover text inside a page.
ADULT = re.compile(r'lactat|impregn|lewd|\bsex|breast|nude|nudity|chastity|genital|arous|\berp\b|penis|vagina|dildo|orgasm|horny|testic|pintle|pervers|nsfw|\bcum|fertil|kink|erotic|\bbreed|womb|semen|milk(?:ing)? (?:yourself|players)|oviposit|fabled lover|rough lover|succubus|nymphoman|cumdrunk|nude sleeper', re.I)


def entries(author, changes):
    for change in changes or []:
        for kind, text in (change.items() if isinstance(change, dict) else []):
            label = KINDS.get(kind, 'Changed')
            text = ' '.join(str(text).split())
            if label not in SKIP and text and not ADULT.search(text) and not CODE.search(text):
                yield {'kind': label, 'text': text, 'author': author}


def main():
    days = {}
    for file in sorted((LOGS / 'archive').glob('*.yml'))[-MONTHS:]:
        for day, authors in (yaml.safe_load(file.read_text(encoding='utf-8')) or {}).items():
            for author, changes in (authors or {}).items():
                days.setdefault(str(day), []).extend(entries(author, changes))
    pending = []
    for file in sorted(LOGS.glob('AutoChangeLog-*.yml')):
        data = yaml.safe_load(file.read_text(encoding='utf-8')) or {}
        pending.extend(entries(data.get('author', ''), data.get('changes')))
    out = ROOT / 'sources' / 'current-changes.json'
    rows = {'pending': pending, 'days': [{'date': d, 'changes': c} for d, c in sorted(days.items(), reverse=True) if c]}
    out.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'days': len(rows['days']), 'changes': sum(len(d['changes']) for d in rows['days']), 'pending': len(pending)}))


if __name__ == '__main__':
    main()
