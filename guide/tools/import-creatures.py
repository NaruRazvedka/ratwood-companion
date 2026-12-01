# SPDX-License-Identifier: AGPL-3.0-or-later
"""Read creature stats from the pinned snapshot's simple_animal definitions.

Values are inherited along the type path (a child keeps its parent's value unless it sets its own),
and named numeric defines such as WOLF_HEALTH are resolved. Anything that is not a plain number,
string or short list stays out rather than being guessed."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
ROOT_TYPE = '/mob/living/simple_animal'
NUMBERS = {'maxHealth', 'melee_damage_lower', 'melee_damage_upper', 'move_to_delay', 'aggro_vision_range', 'vision_range',
           'STASTR', 'STACON', 'STASPD', 'STAPER', 'STAEND', 'defprob', 'retreat_health', 'armor_penetration', 'obj_damage'}
STRINGS = {'name', 'desc'}
LISTS = {'faction'}
DROPS = {'butcher_results': 'drops', 'perfect_butcher_results': 'perfectDrops', 'botched_butcher_results': 'botchedDrops'}


def defines():
    """Numeric #defines across the snapshot, resolved through simple aliases and products like 10 * 5."""
    raw = {}
    for file in BASE.rglob('*.dm'):
        for name, value in re.findall(r'^#define\s+([A-Z][A-Z0-9_]*)\s+([^\n/]+)', file.read_text(encoding='utf-8', errors='ignore'), re.M):
            raw.setdefault(name, value.strip())
    resolved = {}

    def value(name, seen=()):
        if name in resolved:
            return resolved[name]
        text = raw.get(name)
        if text is None or name in seen:
            return None
        text = re.sub(r'\b[A-Z][A-Z0-9_]*\b', lambda m: str(value(m.group(0), seen + (name,))) if value(m.group(0), seen + (name,)) is not None else m.group(0), text)
        if re.fullmatch(r'[\d.\s()+\-*/]+', text):
            try:
                resolved[name] = round(eval(text, {'__builtins__': {}}), 2)  # only digits and arithmetic reach here
            except (SyntaxError, ZeroDivisionError):
                resolved[name] = None
        else:
            resolved[name] = None
        return resolved[name]
    return value


def number(text, define):
    text = text.strip()
    if re.fullmatch(r'-?\d+(?:\.\d+)?', text):
        return float(text) if '.' in text else int(text)
    if re.fullmatch(r'[A-Z][A-Z0-9_]*', text):
        return define(text)
    seconds = re.fullmatch(r'(\d+(?:\.\d+)?)\s*SECONDS', text)
    return float(seconds.group(1)) * 10 if seconds else None


def parse():
    define = defines()
    own = {}
    for file in sorted(BASE.rglob('*.dm')):
        rel = file.relative_to(BASE).as_posix()
        current = None
        lines = file.read_text(encoding='utf-8', errors='ignore').splitlines()
        for number_line, line in enumerate(lines, 1):
            if line.startswith('//'):
                continue
            if line.startswith('/'):
                head = line.split('//')[0].strip()
                current = head if re.fullmatch(re.escape(ROOT_TYPE) + r'(?:/\w+)*', head) else None
                if current and current not in own:
                    own[current] = {'_source': f'{rel}#L{number_line}'}
                continue
            if not current:
                continue
            match = re.match(r'^(?:\t| {4})(\w+)\s*=\s*(.+?)\s*(?://.*)?$', line)
            if not match:
                continue
            key, text = match.groups()
            if key in NUMBERS:
                value = number(text, define)
                if value is not None:
                    own[current][key] = value
            elif key in STRINGS:
                quoted = re.fullmatch(r'"((?:\\.|[^"\\])*)"', text)
                if quoted:
                    own[current][key] = re.sub(r'\\(improper|proper|the|a|an) ?', '', quoted.group(1)).replace('\\"', '"')
            elif key in DROPS and text.startswith('list('):
                body, extra = text, number_line
                while body.count('(') > body.count(')') and extra < len(lines):
                    body += lines[extra].split('//')[0]
                    extra += 1
                own[current][DROPS[key]] = {kind: int(count) for kind, count in re.findall(r'(/obj/[\w/]+)\s*=\s*(\d+)', body)}
            elif key in LISTS:
                items = re.fullmatch(r'list\((.*)\)', text)
                if items:
                    own[current][key] = re.findall(r'"([^"]+)"', items.group(1))
    rows = []
    for path, fields in own.items():
        merged = {}
        parts = path.split('/')
        for i in range(len(ROOT_TYPE.split('/')), len(parts) + 1):  # parent first, so children override
            merged.update({k: v for k, v in own.get('/'.join(parts[:i]), {}).items() if k != '_source'})
        merged['type'] = path
        merged['source'] = fields['_source']
        rows.append(merged)
    return rows


def main():
    rows = parse()
    out = ROOT / 'sources' / 'current-creatures.json'
    out.write_text(json.dumps(sorted(rows, key=lambda r: r['type']), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'creatures': len(rows), 'withHealth': sum('maxHealth' in r for r in rows)}))


if __name__ == '__main__':
    main()
