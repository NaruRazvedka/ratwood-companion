# SPDX-License-Identifier: AGPL-3.0-or-later
"""Draw potions, drinks, liquids and soups the way the game shows them in a container.

The game tints a container's "filling" layer with the liquid's colour (mix_color_from_reagents). This does the
same for one liquid at a time: a sold bottle with its own label art is used as it is (Valmora Blue, ales); other
potions and liquids go in the plain bottle; soups go in the wooden bowl; drinks without their own bottle go in a
cup that stands for their drink quality (wooden cup, metal cup, bottle, silver goblet, golden goblet). Writes
sources/current-liquid-sprites.json in the same shape as current-sprites.json.
"""
import argparse
import hashlib
import json
import re
import runpy
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
HELP = runpy.run_path(str(ROOT / 'tools/extract-sprites.py'))
OUT = ROOT / 'assets/sprites/liquids'
CATEGORIES = {'Potions', 'Drinks', 'Liquids', 'Soups & stews'}
QUALITY = {'0': 0, 'DRINK_NICE': 1, 'DRINK_GOOD': 2, 'DRINK_VERYGOOD': 3, 'DRINK_FANTASTIC': 4, 'FOOD_AMAZING': 4}
# drink quality 0-4 shown as a container: the guide's own marker, using the game's cups
CUPS = [('wooden', 'Wooden cup'), ('iron', 'Metal cup'), (None, 'Bottle'), ('silver', 'Silver goblet'), ('golden', 'Golden goblet')]
QUALITY_NAMES = ['Plain', 'Nice', 'Good', 'Very good', 'Fantastic']
STEWS = ('/datum/reagent/consumable/soup/stew/chicken', '/datum/reagent/consumable/soup/stew/meat',
         '/datum/reagent/consumable/soup/stew/fish', '/datum/reagent/consumable/soup/stew/rabbit')


def code_files(checkout):
    return [p for p in checkout.glob('**/*.dm') if 'sexcon' not in p.parts]  # never read the excluded adult module


def scan(checkout):
    """Per type: list_reagents of containers and drink quality, read straight from the code."""
    reagents_in, quality, brews = {}, {}, {}
    for path in code_files(checkout):
        current = None
        for line in path.read_text(encoding='utf-8-sig', errors='replace').splitlines():
            if line.startswith('/'):
                current = line.split('//', 1)[0].strip()
                continue
            if not current:
                continue
            m = re.match(r'^\tlist_reagents\s*=\s*list\((.*)\)', line)
            if m:
                reagents_in[current] = re.findall(r'(/datum/reagent[\w/]*)\s*=', m[1])
            m = re.match(r'^\treagent_to_brew\s*=\s*(/datum/reagent[\w/]*)', line)
            if m:
                brews[current] = m[1]
            m = re.match(r'^\tquality\s*=\s*(\w+)', line)
            if m and current.startswith('/datum/reagent'):
                quality[current] = m[1]
    return reagents_in, quality, brews


def inherited(table, path):
    while path:
        if path in table:
            return table[path]
        path = path.rsplit('/', 1)[0]
    return None


def frame(sheets, checkout, icon, state):
    if icon not in sheets:
        sheets[icon] = HELP['load_sheet'](checkout / icon)
    image, width, height, states = sheets[icon]
    if state not in states:
        return None
    columns = image.width // width
    offset = states[state]
    return image.crop((offset % columns * width, offset // columns * height, offset % columns * width + width, offset // columns * height + height))


def tint(layer, color):
    """BYOND colour: multiply each channel."""
    rgb = tuple(int(color[i:i + 2], 16) for i in (1, 3, 5))
    solid = Image.new('RGBA', layer.size, rgb + (255,))
    return ImageChops.multiply(layer, solid)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--checkout', type=Path, default=ROOT.parent / '.cache/ratwood-map')
    args = parser.parse_args()
    revision = json.loads((ROOT / 'sources/ratwood-current/manifest.json').read_text())['revision']
    files = [{'file': str(p.relative_to(args.checkout)), 'path': str(p.relative_to(args.checkout))} for p in code_files(args.checkout)]
    index = ROOT / 'sources/.liquid-index.json'
    index.write_text(json.dumps(files))
    try:
        reagents = {r['type']: r for r in HELP['definitions'](index, args.checkout, root_type='/datum/reagent')}
        objects = {r['type']: r for r in HELP['definitions'](index, args.checkout, root_type='/obj/item/reagent_containers')}
    finally:
        index.unlink()
    reagents_in, quality, brews = scan(args.checkout)
    # a sold bottle with label art of its own (alcohol.dmi), by the one liquid it holds
    labelled = {}
    for path, held in sorted(reagents_in.items()):
        obj = objects.get(path)
        if obj and len(held) == 1 and (obj.get('icon') or '').endswith('alcohol.dmi') and obj.get('icon_state'):
            labelled.setdefault(held[0], obj)
    sheets, records = {}, []
    OUT.mkdir(parents=True, exist_ok=True)
    keep = set()
    for topic in HELP['topics']():
        # the liquid itself: its own type, the reagent its text comes from, or what its brewing recipe makes
        found = [topic.get('sourceObjectType') or '', (topic.get('itemInfo') or {}).get('type') or '', brews.get((topic.get('itemProperties') or {}).get('type') or '', '')]
        kind = next((k for k in found if k in reagents), '')
        if topic.get('category') not in CATEGORIES or not kind:
            continue
        color = (reagents[kind].get('color') or '').strip()
        if re.fullmatch(r'[0-9A-Fa-f]{6}', color):  # a few liquids leave out the #
            color = '#' + color
        if not re.fullmatch(r'#[0-9A-Fa-f]{6}', color):
            continue
        how, layers = '', []
        bottle = labelled.get(kind)
        if bottle:
            layers = [frame(sheets, args.checkout, bottle['icon'], bottle['icon_state'])]
            how = f"Its own bottle: {bottle.get('name', 'bottle')}."
        elif topic['category'] == 'Soups & stews':
            fill = 'bowl_oatmeal' if kind.endswith('/oatmeal') else 'bowl_stew' if kind in STEWS else 'bowl_full'
            sheet = 'modular/Neu_Food/icons/cookware/bowl.dmi'
            layers = [frame(sheets, args.checkout, sheet, 'bowl'), tint(frame(sheets, args.checkout, sheet, fill), color)]
            how = 'A wooden bowl, filled with its colour.'
        else:
            level = QUALITY.get(str(inherited(quality, kind) or '0'), 0) if topic['category'] == 'Drinks' else 2
            cup, label = CUPS[level]
            if cup:
                sheet = 'modular/Neu_Food/icons/cookware/cup.dmi'
                layers = [frame(sheets, args.checkout, sheet, cup), tint(frame(sheets, args.checkout, sheet, cup + '_filling'), color)]
            else:  # the plain bottle draws its filling underneath, then a cork on top
                sheet = 'icons/roguetown/items/cooking.dmi'
                layers = [tint(frame(sheets, args.checkout, 'icons/obj/reagentfillings.dmi', 'clear_bottle1100'), color),
                          frame(sheets, args.checkout, sheet, 'clear_bottle1'), frame(sheets, args.checkout, sheet, 'clear_bottle1cork')]
            how = f'{label}: drink quality {QUALITY_NAMES[level].lower()}.' if topic['category'] == 'Drinks' else 'A plain bottle, filled with its colour.'
        layers = [layer for layer in layers if layer is not None]
        if not layers:
            continue
        image = Image.new('RGBA', layers[0].size, (0, 0, 0, 0))
        for layer in layers:
            image = Image.alpha_composite(image, layer)
        data = image.tobytes()
        name = hashlib.sha1(data + image.size[0].to_bytes(2, 'big')).hexdigest()[:20] + '.png'
        image.save(OUT / name, optimize=True)
        keep.add(name)
        records.append({'names': [topic['title']], 'topicIds': [topic['id']], 'type': kind,
                        'path': f'assets/sprites/liquids/{name}', 'revision': revision,
                        'source': f'https://github.com/Rotwood-Vale/Ratwood-2.0/blob/{revision}/{reagents[kind]["source"]}#L{reagents[kind]["line"]}',
                        'license': 'CC-BY-SA-3.0 unless otherwise indicated in upstream notices',
                        'note': how + ' Drawn from the game\'s container and filling sprites, tinted with the liquid\'s colour.'})
    for old in OUT.glob('*.png'):
        if old.name not in keep:
            old.unlink()
    records.sort(key=lambda r: r['type'])
    notes = {r['names'][0]: r['note'] for r in records}
    assert notes.get('Elixir of Health', '').startswith('A plain bottle'), 'potions go in the plain bottle'
    assert any(n.startswith('Its own bottle') for n in notes.values()), 'sold bottles keep their label art'
    assert any(n.startswith('Golden goblet') for n in notes.values()), 'the best drinks get the golden goblet'
    (ROOT / 'sources/current-liquid-sprites.json').write_text(json.dumps(records, indent=1) + '\n')
    print(f'{len(records)} liquid sprites')


if __name__ == '__main__':
    main()
