# SPDX-License-Identifier: AGPL-3.0-or-later
"""Where the game hands out items that no recipe, shop, creature or loot list covers: role choices, spells, rites,
containers, chests and the like. Read from the pinned snapshot as {item type: [{how, title, owner, source}]}.

Only lines that create an item count (new /obj, a slot or list assignment inside a family listed in FAMILIES).
Checks such as istype() and "what fits in this bag" lists are not sources and are skipped."""
import json
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'sources' / 'ratwood-current'
HELP = runpy.run_path(str(ROOT / 'tools/import-preparation-routes.py'))
GEAR = runpy.run_path(str(ROOT / 'tools/import-role-gear.py'))
ITEM = r'/obj/item(?:/\w+)+'
# owning type -> the words in front of the owner's name; the first match wins
FAMILIES = [
    (r'/datum/outfit/|/datum/advclass/|/datum/job/', 'Starting choice for'),
    (r'/datum/virtue/', 'Chosen with the virtue'),
    (r'/datum/loadout_item/', 'Character loadout'),
    (r'/datum/action/cooldown/spell/|/obj/effect/proc_holder/spell/', 'Made by the spell'),
    (r'/datum/inqports/', 'Inquisition supplies'),
    (r'/datum/ministry/', 'Granted to'),
    (r'/datum/quest/', 'Given with a contract'),
    (r'/datum/abyssal_ritual/', "Abyssor's dream pool rite"),
    (r'/obj/item/enchantingkit/', 'Made with'),
    (r'/obj/item/mold/', 'Cast in'),
    (r'/obj/structure/closet/|/obj/item/storage/|/obj/item/quiver/', 'Comes inside'),
    (r'/obj/structure/deadbody/', 'Found on'),
    (r'/obj/structure/fluff/walldeco/painting', 'Taken off the wall'),
    (r'/obj/structure/ritualcircle', 'Made by a rite at'),
    (r'/datum/druid_ritual/', 'Given by the druid rite'),
    (r'/obj/item/|/obj/structure/|/obj/machinery/|/turf/open/', 'Comes from'),
    (r'/mob/living/', 'Carried by'),
    (r'/datum/migrant_role/', 'Starting gear for the wave role'),
]
# on an ordinary object a plain assignment says what it turns into; any other field is not a source
FIELDS = {'smeltresult': 'Smelted from', 'salvage_result': 'Salvaged from', 'cooked_type': 'Baked from', 'fried_type': 'Fried from',
          'deep_fried_type': 'Deep-fried from', 'smoked_type': 'Smoked from', 'hoodtype': 'Attached to', 'trash': 'Left over from', 'casing': 'Comes from'}
PROCS = {'/proc/_rt_build_full_quest_set': ('Given for', 'Church quests')}
# a line naming an item for one of these reasons does not hand it out
NOT_A_SOURCE = re.compile(r'istype|typecacheof|ispath|locate\(|is_type_in|subtypesof|typesof|_holdable|can_hold|cant_hold|required|reqs|ingredient|\binputs?\b|offerings|fuel|bait|allowed|requires|needed|tool_type|repair|tools\b|valid_blade|\btype ==|!=|initial\(')
# machine parts of a gun and unnamed bases are not places
NOT_A_PLACE = re.compile(r'magazine|parent|null_ref|\bitem\b|debug|generic', re.I)


def blocks():
    """(owning type, header, relative path, [(line number, code)]) for every top-level block, comments removed."""
    for file in sorted(BASE.rglob('*.dm')):
        rel = file.relative_to(BASE).as_posix()
        if 'sexcon' in rel:
            continue
        head, start, rows = None, 0, []
        for number, line in enumerate(HELP['uncomment'](file.read_text(encoding='utf-8-sig', errors='ignore')).splitlines(), 1):
            if line[:1] in ('/', '#'):
                if head and rows:
                    yield re.sub(r'(?:/proc|/verb)?/\w+$', '', head.split('(')[0]) if '(' in head else head.rstrip('/'), head, rel, rows
                head, rows = line.strip(), []
            elif line.strip():
                rows.append((number, line))
        if head and rows:
            yield re.sub(r'(?:/proc|/verb)?/\w+$', '', head.split('(')[0]) if '(' in head else head.rstrip('/'), head, rel, rows


def statements(rows):
    """Join a multi-line list so its opening line says what the list is for."""
    opening, depth = '', 0
    for number, line in rows:
        if depth <= 0:
            opening, depth = line, 0
        yield number, line, opening
        depth += line.count('(') - line.count(')')


def main():
    definitions = {}
    found, wearers = {}, {}
    # items another list already explains need no second answer
    sources = ROOT / 'sources'
    known = {r['outputType'] for r in json.loads((sources / 'ratwood2-preparation-routes.json').read_text()) if r['evidence'] == 'source'}
    known |= set(json.loads((sources / 'current-loot.json').read_text())['items'])
    known |= {item for pack in json.loads((sources / 'current-trade.json').read_text())['packs'] if not pack['hidden'] for item in pack['contains']}
    known |= {item for role in json.loads((sources / 'current-role-gear.json').read_text()).values() for item in [*role['gear'].values(), *role['pack']]}
    for owner, head, rel, rows in blocks():
        how, place = PROCS.get(head.split('(')[0]) or (next((how for pattern, how in FAMILIES if re.match(pattern, owner + '/')), None), None)
        if not how:
            continue
        for number, line, opening in statements(rows):
            if NOT_A_SOURCE.search(line) or NOT_A_SOURCE.search(opening):
                continue
            kind = how
            field = re.match(r'\s+(\w+)\s*=', opening)
            if how == 'Comes from' and '(' not in head:
                kind = FIELDS.get(field[1]) if field else None
                if not kind and head.startswith('/obj/structure/') and field:
                    kind = how
            if not kind:
                continue
            wearer = not owner.startswith(('/datum/outfit/', '/datum/advclass/', '/datum/job/')) and re.search(r'/datum/outfit(?:/\w+)+', line)
            if wearer:
                wearers.setdefault(wearer[0], (how, owner))
            # "var/obj/item/lamp/L = new" makes a lamp; the last word is only the variable's name
            made = [m.rsplit('/', 1)[0] for m in re.findall(r'var(' + ITEM + r')\s*=\s*new\b(?!\s*/)', line)]
            for item in made + re.findall(r'(?<!var)' + ITEM, line):
                if owner != item and not owner.startswith(item + '/') and item not in known:
                    found.setdefault(item, {}).setdefault((kind, owner, place), f'{rel}#L{number}')
    for file in sorted(BASE.rglob('*.dm')):
        if 'sexcon' in file.parts:
            continue
        for key, value in HELP['parse_definitions'](file.read_text(encoding='utf-8-sig', errors='ignore'), '').items():
            definitions.setdefault(key, {'own': {}})['own'].update(value['own'])
    resolved = HELP['resolve_all'](definitions)
    def name(path):
        while path and path not in resolved:
            path = path.rsplit('/', 1)[0]
        raw = resolved.get(path, {}).get('name', '')
        quoted = re.fullmatch(r'"((?:\\.|[^"\\])*)"', raw)
        return re.sub(r'\\(?:improper|proper|the|an?) ?', '', quoted[1]).strip() if quoted and '[' not in raw else ''
    def name_from(path): # an unnamed humanoid is known by the last word of its type
        return path.rsplit('/', 1)[1].replace('_', ' ')
    owners = {}
    for role, outfit in GEAR['scan']()[1].items():
        owners.setdefault(outfit, []).append(role)
    result = {}
    for item, places in sorted(found.items()):
        if item not in definitions: # a variable name or an old path, not an item
            continue
        for (how, owner, place), source in places.items():
            row = {'how': how, 'owner': owner, 'title': place or name(owner), 'source': source}
            if NOT_A_PLACE.search(row['title']):
                continue
            if how == 'Starting choice for':
                # the outfit's own roles, else those whose outfit builds on it
                roles = [owner] if not owner.startswith('/datum/outfit/') else owners.get(owner) or [r for o, rs in owners.items() if o.startswith(owner + '/') for r in rs]
                if roles:
                    row['roles'] = sorted(roles)
                elif owner in wearers:
                    how, by = wearers[owner]
                    row.update(how='Worn by' if how == 'Carried by' else how, owner=by, title=name(by) or name_from(by if how == 'Carried by' else owner))
            if not row['title'] and not row.get('roles'):
                continue
            result.setdefault(item, []).append(row)
    out = ROOT / 'sources' / 'current-origins.json'
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(json.dumps({'items': len(result), 'rows': sum(map(len, result.values()))}))


if __name__ == '__main__':
    main()
