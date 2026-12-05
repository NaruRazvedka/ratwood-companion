# SPDX-License-Identifier: AGPL-3.0-or-later
"""Build the interactive map's data from a Ratwood-2.0 checkout.

Reads the compiled code (roguetown.dme), the station maps (.dmm) and the sprite sheets (.dmi), and writes
map/data/: atlas pages holding every sprite the maps use, one compressed file per level with the tiles,
zones, lights and sky, and an index. The game works some appearances out while it runs; this copies the
parts that matter for a still picture: wall and floor-edge joining, random floor facings and variants,
lights (range, power, colour, falloff) and which tiles see the sky.

    python tools/map/build-map.py --fetch            # latest upstream main, kept in .cache/ratwood-map
    python tools/map/build-map.py --checkout path/to/Ratwood-2.0 [--prune]

The atlas keeps each sprite where it was last time and adds new ones at the end, so a small map change
only touches the last atlas page. --prune repacks from scratch."""
import argparse
import gzip
import hashlib
import json
import math
import re
import runpy
import struct
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'map' / 'data'
HELP = runpy.run_path(str(ROOT / 'guide/tools/import-preparation-routes.py'))
MAPS = {'rockhill': 'Rockhill', 'dun_world': 'Dun World'}
START = {'rockhill': 3, 'dun_world': 2}  # where most of each town's streets are
PAGE = 4096
PAGE_H = 1024  # short pages: a full page never changes again, so daily updates only rewrite the last one
# artwork not cleared for redistribution (same rule as guide/tools/refresh-current-sprites.py), and adult content
RESTRICTED = ('licensed-infraredbaron', 'modular_deserttown/icons/clothing/', 'sexcon')
UPSTREAM = 'https://github.com/Rotwood-Vale/Ratwood-2.0.git'
CACHE = ROOT / '.cache' / 'ratwood-map'
# only what the build reads: compiled code, the two maps, sprite sheets
SPARSE = ['/roguetown.dme', '/code/', '/modular*/', '/icons/', '/strings/', '/_maps/*.dm', '/_maps/templates/*.dm'] + [f'/_maps/map_files/{n}/' for n in ('rockhill', 'dun_world')]
DIR_INDEX = {2: 0, 1: 1, 4: 2, 8: 3, 6: 4, 10: 5, 5: 6, 9: 7}
FOUR_DIR = {6: 4, 5: 4, 10: 8, 9: 8}  # a 4-direction sheet shows diagonals as east or west
CARDINALS = [1, 2, 4, 8]
STEP = {1: (0, 1), 2: (0, -1), 4: (1, 0), 8: (-1, 0), 5: (1, 1), 9: (-1, 1), 6: (1, -1), 10: (-1, -1)}
# things that are not drawn: editor markers, spawners and helpers that delete themselves on load,
# and painting spots, which the game fills with a random player painting from its archive each round
HIDDEN = re.compile(r'^/obj/effect/(landmark|spawner|mapping_helpers|baseturf_helper|turf_decal/weather)|^/obj/effect/step_trigger|^/obj/structure/fluff/traveltile/?$|^/obj/item/canvas/random_painting')
VOID = re.compile(r'^/turf/(closed/basic|template_noop|open/space)')  # filler never shown in the game
ROCK = re.compile(r'^/turf/closed/(mineral|wall/mineral/rogue/bedrock)')


# ---------- code ----------

def load_code(checkout):
    dme = (checkout / 'roguetown.dme').read_text(encoding='utf-8', errors='replace')
    files = [p.replace('\\', '/') for p in re.findall(r'^#include "([^"]+\.dm)"', dme, re.M) if 'sexcon' not in p.lower()]
    definitions, defines, procs = {}, {'TRUE': '1', 'FALSE': '0', 'null': 'null', 'AREA_LAYER': '1', 'TURF_LAYER': '2', 'OBJ_LAYER': '3', 'MOB_LAYER': '4', 'FLY_LAYER': '5',
                                       'NORTH': '1', 'SOUTH': '2', 'EAST': '4', 'WEST': '8', 'NORTHEAST': '5', 'NORTHWEST': '9', 'SOUTHEAST': '6', 'SOUTHWEST': '10'}, {}
    for rel in files:
        path = checkout / rel
        if not path.exists():
            continue
        text = path.read_text(encoding='utf-8', errors='replace')
        for name, value in re.findall(r'^#define\s+(\w+)\s+(.+?)\s*(?://.*)?$', text, re.M):
            defines[name] = value
        for key, row in HELP['parse_definitions'](text, rel).items():
            if key in definitions:
                definitions[key]['own'].update(row['own'])
            else:
                definitions[key] = row
        # proc bodies the map needs: Initialize (random facing or variant), update_icon (state picked at load) and cardinal_smooth (edge style)
        lines = text.splitlines()
        for i, line in enumerate(lines):
            m = re.match(r'^(/[\w/]+?)/(?:proc/)?(Initialize|update_icon|cardinal_smooth|PopulateContents)\(', line)
            if not m:
                continue
            body = []
            for nxt in lines[i + 1:]:
                if nxt and not nxt[0].isspace():
                    break
                body.append(nxt)
            procs[(m[1], m[2])] = '\n'.join(body)
    return HELP['resolve_all'](definitions), definitions, defines, procs


class Values:
    def __init__(self, defines):
        self.defines = defines

    def number(self, value, depth=0):
        text = str(value).split('//')[0].strip()
        if depth < 8 and text in self.defines:
            return self.number(self.defines[text], depth + 1)
        text = re.sub(r'\b[A-Z_][A-Z0-9_]*\b', lambda m: str(self.number(m[0], depth + 1)) if depth < 8 and m[0] in self.defines else m[0], text)
        if not re.fullmatch(r'[\d.\s*+/()\-<>|&~]+', text or 'x'):
            return None
        try:
            return float(eval(text, {'__builtins__': {}}))  # digits and arithmetic only
        except Exception:
            return None

    def string(self, value, depth=0):
        text = str(value).split('//')[0].strip() if value is not None else ''
        if depth < 8 and text in self.defines:
            return self.string(self.defines[text], depth + 1)
        m = re.fullmatch(r'"(.*)"', text) or re.fullmatch(r"'(.*)'", text)
        return m[1] if m else None

    def color(self, value):
        text = self.string(value)
        if text and re.fullmatch(r'#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?', text):
            return text[1:7].lower() + (text[7:9].lower() if len(text) > 7 else 'ff')
        m = re.fullmatch(r'rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)', str(value or '').strip())
        return ''.join(f'{int(x):02x}' for x in m.groups()) + 'ff' if m else None

    def paths(self, value):
        return re.findall(r'(/[\w/]+)', str(value or '')) if str(value or '').strip() not in ('', 'null') else []


def parse_dmm(path):
    text = path.read_text(encoding='utf-8', errors='replace')
    keys = {}
    for key, body in re.findall(r'^"(\w+)" = \((.*?)\)\n', text, re.M | re.S):
        atoms = []
        for part in split_top(body):
            m = re.match(r'^\s*(/[\w/]+)\s*(?:\{(.*)\})?\s*$', part, re.S)
            if m:
                atoms.append((m[1], parse_overrides(m[2] or '')))
        keys[key] = atoms
    grid = {}
    for x, y, z, col in re.findall(r'^\((\d+),(\d+),(\d+)\) = \{"\n(.*?)\n"\}', text, re.M | re.S):
        rows = col.split('\n')
        height = len(rows)
        for i, key in enumerate(rows):
            grid[(int(x), height - i + int(y) - 1, int(z))] = key  # rows run north to south
    return keys, grid


def split_top(text, sep=','):
    out, depth, quote, cur = [], 0, None, ''
    for ch in text:
        if quote:
            cur += ch
            if ch == quote:
                quote = None
            continue
        if ch in '"\'':
            quote = ch
        elif ch in '({[':
            depth += 1
        elif ch in ')}]':
            depth -= 1
        elif ch == sep and depth == 0:
            out.append(cur)
            cur = ''
            continue
        cur += ch
    if cur.strip():
        out.append(cur)
    return out


def parse_overrides(text):
    out = {}
    for part in split_top(text, ';'):
        if '=' in part:
            k, v = part.split('=', 1)
            out[k.strip()] = v.strip()
    return out


# ---------- sprites ----------

class Sheets:
    def __init__(self, checkout):
        self.checkout, self.cache = checkout, {}

    def sheet(self, icon):
        if icon not in self.cache:
            self.cache[icon] = None
            path = self.checkout / icon
            if path.exists() and path.suffix == '.dmi':
                try:
                    im = Image.open(path)
                    desc = im.info.get('Description', '')
                    im = im.convert('RGBA')
                    w = int(re.search(r'width = (\d+)', desc)[1]); h = int(re.search(r'height = (\d+)', desc)[1])
                    states, index = {}, 0
                    for m in re.finditer(r'state = "(.*?)"\n((?:\t.*\n?)*)', desc):
                        dirs = int(re.search(r'dirs = (\d+)', m[2])[1]); frames = int(re.search(r'frames = (\d+)', m[2])[1])
                        if 'movement = 1' not in m[2]:
                            delay = re.search(r'delay = ([\d.,]+)', m[2])
                            delays = [float(v) for v in delay[1].split(',')][:frames] if delay else []
                            states.setdefault(m[1], (index, dirs, frames, delays + [1.0] * (frames - len(delays))))
                        index += dirs * frames
                    self.cache[icon] = (im, w, h, states)
                except Exception:
                    pass
        return self.cache[icon]

    def has(self, icon, state):
        s = self.sheet(icon)
        return bool(s) and state in s[3]

    def frame(self, icon, state, direction, k=0):
        """Frame k of a state facing a direction; frame 0 is None when it is empty."""
        if any(r in icon.lower() for r in RESTRICTED):
            return None
        s = self.sheet(icon)
        if not s:
            return None
        im, w, h, states = s
        if state not in states:
            return None
        start, dirs = states[state][:2]
        d = 0 if dirs == 1 else DIR_INDEX.get(FOUR_DIR.get(direction, direction) if dirs == 4 else direction, 0)
        if d >= dirs:
            d = 0
        n = start + k * dirs + d  # a dmi stores each frame's directions together
        cols = im.width // w
        crop = im.crop((n % cols * w, n // cols * h, n % cols * w + w, n // cols * h + h))
        return crop if k or crop.getchannel('A').getbbox() else None

    def timing(self, icon, state):
        """Frame delays in tenths of a second, or [] for a still state."""
        s = self.sheet(icon)
        st = s and s[3].get(state)
        return st[3] if st and st[2] > 1 else []


class Atlas:
    """Shelf-packed pages; earlier placements are kept so updates only append."""
    def __init__(self, previous):
        self.entries = {e['key']: e for e in previous.get('sprites', [])}
        self.order = [e['key'] for e in previous.get('sprites', [])]
        self.position = {k: i for i, k in enumerate(self.order)}
        self.state = previous.get('packer', {'page': 0, 'x': 0, 'y': 0, 'shelf': 0})
        self.used, self.images = set(), {}

    def add(self, key, image):
        if key in self.images:
            return self.position[key]
        self.used.add(key)
        self.images[key] = image
        e = self.entries.get(key)
        if not (e and e['w'] == image.width and e['h'] == image.height):
            s = self.state
            if s['x'] + image.width > PAGE:
                s['x'], s['y'], s['shelf'] = 0, s['y'] + s['shelf'], 0
            if s['y'] + image.height > PAGE_H:
                s['page'], s['x'], s['y'], s['shelf'] = s['page'] + 1, 0, 0, 0
            self.entries[key] = {'key': key, 'page': s['page'], 'x': s['x'], 'y': s['y'], 'w': image.width, 'h': image.height}
            s['x'] += image.width
            s['shelf'] = max(s['shelf'], image.height)
            if key not in self.position:
                self.position[key] = len(self.order)
                self.order.append(key)
        return self.position[key]

    def write(self):
        pages = {}
        for key in self.order:
            e = self.entries[key]
            if key not in self.images:
                continue  # kept for a stable layout; not drawn by the current maps
            page = pages.setdefault(e['page'], Image.new('RGBA', (PAGE, PAGE_H)))
            page.paste(self.images[key], (e['x'], e['y']))
        names = []
        for n in sorted(pages):
            used = max(self.entries[k]['y'] + self.entries[k]['h'] for k in self.order if self.entries[k]['page'] == n)
            img = pages[n].crop((0, 0, PAGE, used))
            name = f'atlas-{n}.png'
            img.save(OUT / name, optimize=True)
            names.append({'file': name, 'width': PAGE, 'height': used})
        return names


# ---------- a map ----------

def build_map(name, checkout, resolved, values, procs, sheets, atlas):
    keys, grid = parse_dmm(checkout / f'_maps/map_files/{name}/{name}.dmm')
    width = max(x for x, _, _ in grid); height = max(y for _, y, _ in grid); depth = max(z for _, _, z in grid)

    def var(atom, key):
        path, over = atom
        return over.get(key, resolved.get(path, {}).get(key))

    def ancestors(path):
        while path:
            yield path
            path = path.rsplit('/', 1)[0] if path.count('/') > 1 else ''

    def nearest_proc(path, proc):
        for p in ancestors(path):
            if (p, proc) in procs:
                return procs[(p, proc)]
        return ''

    def istype(path, base):
        return path == base or path.startswith(base + '/')

    tiles = {}
    for (x, y, z), key in grid.items():
        atoms = keys.get(key, [])
        area = next((a for a in atoms if a[0].startswith('/area')), ('/area', {}))
        turf = next((a for a in atoms if a[0].startswith('/turf')), ('/turf', {}))
        objs = [a for a in atoms if a[0].startswith(('/obj', '/mob'))]
        tiles[(x, y, z)] = (area, turf, objs)

    def neighbour_matches(atom, is_turf, x, y, z, d):
        dx, dy = STEP[d]
        t = tiles.get((x + dx, y + dy, z))
        if not t:
            return 'border'
        with_types = values.paths(var(atom, 'canSmoothWith'))
        smooth = int(values.number(var(atom, 'smooth')) or 0)
        _, nturf, nobjs = t
        anchored = [o for o in nobjs if (values.number(var(o, 'anchored')) or 0) or o[0].startswith('/obj/structure') or o[0].startswith('/obj/machinery')]
        if not with_types:
            return nturf[0] == atom[0] if is_turf else any(o[0] == atom[0] for o in anchored)
        for base in with_types:
            if smooth & 2:  # SMOOTH_MORE: subtypes count
                if istype(nturf[0], base) or any(istype(o[0], base) for o in anchored):
                    return True
            elif nturf[0] == base or any(o[0] == base for o in anchored):
                return True
        return False

    def adjacencies(atom, is_turf, x, y, z):
        smooth = int(values.number(var(atom, 'smooth')) or 0)
        adj = 0
        for d in CARDINALS:
            m = neighbour_matches(atom, is_turf, x, y, z, d)
            if m is True or (m == 'border' and smooth & 8):
                adj |= 1 << d
        if (values.number(var(atom, 'smooth_diag')) if var(atom, 'smooth_diag') is not None else 1):
            for d, need in ((9, (1, 8)), (5, (1, 4)), (10, (2, 8)), (6, (2, 4))):
                if adj & (1 << need[0]) and adj & (1 << need[1]):
                    m = neighbour_matches(atom, is_turf, x, y, z, d)
                    if m is True or (m == 'border' and smooth & 8):
                        adj |= 1 << d
        return adj

    def seeded(x, y, z, salt, n):
        return int(hashlib.md5(f'{name}{x},{y},{z}{salt}'.encode()).hexdigest()[:8], 16) % n

    def light_of(atom):
        """(range, power, colour) an atom shines with once the round has started."""
        path = atom[0]
        if istype(path, '/obj/machinery/light'):
            # lamps switch on in Initialize (seton) unless burnt out or broken, then set_light(brightness, ..., bulb_power, colour)
            if values.number(var(atom, 'status')) or 0:
                return 0, 0, None
            power = values.number(var(atom, 'bulb_power'))
            return (values.number(var(atom, 'brightness')) or 0, 1 if power is None else power,
                    values.color(var(atom, 'color')) or values.color(var(atom, 'bulb_colour')) or 'ffffffff')
        if istype(path, '/obj/item/flashlight') and not (values.number(var(atom, 'on')) or 0):
            return 0, 0, None  # an unlit torch or lantern lying about
        power = values.number(var(atom, 'light_power'))
        return (values.number(var(atom, 'light_outer_range')) or values.number(var(atom, 'light_range')) or 0,
                1 if power is None else power, values.color(var(atom, 'light_color')) or 'ffffffff')

    def settle(atom, x, y, z):
        """Atoms that delete themselves on load ("random herb", "random gem") are never seen: draw one of the
        types they create instead, or nothing."""
        if atom[0].startswith('/obj/effect/turf_decal'):
            return atom  # stamps itself onto the floor before it goes
        for depth in range(3):
            init = nearest_proc(atom[0], 'Initialize')
            if not re.search(r'^\t(?:return|\. =) INITIALIZE_HINT_QDEL\b', init, re.M):  # unconditional only
                return atom
            choices = [p for p in dict.fromkeys(re.findall(r'(/(?:obj|mob)/[\w/]+)', init)) if p != atom[0] and p in resolved]
            if not choices:
                return None
            atom = (choices[seeded(x, y, z, f'pick{depth}', len(choices))], {})
        return atom

    def branch_state(atom, body):
        """The icon_state an update_icon() body sets, following only if(var)/if(!var)/else on the atom's own vars."""
        active, last_if, state = {}, {}, None
        for line in body.splitlines():
            text = line.lstrip('\t')
            depth = len(line) - len(text)
            if not text.strip():
                continue
            for d in [d for d in active if d > depth]:
                del active[d]
            m = re.match(r'if\(\s*(!?)\s*(\w+)\s*\)\s*$', text)
            if m:
                v = values.number(var(atom, m[2]))
                last_if[depth] = active[depth + 1] = None if v is None else bool(v) != bool(m[1])
            elif re.match(r'else\s*$', text):
                c = last_if.get(depth)
                active[depth + 1] = None if c is None else not c
            elif re.match(r'(?:if|else|for|while|switch)\b', text):
                last_if[depth] = active[depth + 1] = None  # a condition we cannot judge: ignore what it sets
            else:
                m = re.match(r'icon_state = "([^"]*)"\s*$', text)
                if m and all(active.get(d) is True for d in range(2, depth + 1)):
                    names = [values.string(var(atom, n)) for n in re.findall(r'\[(\w+)\]', m[1])]
                    if None not in names:
                        state = re.sub(r'\[\w+\]', lambda _: names.pop(0), m[1])
        return state

    def runtime_state(atom, init):
        """The icon_state Initialize leaves: mappers see marker states (arrows, "W" for water) the game swaps out."""
        found = None
        for m in re.finditer(r'^\ticon_state = (?:"([^"\[]*)"|(\w+))\s*$', init, re.M):
            found = m[1] if m[1] is not None else values.string(var(atom, m[2]))
        if found is None and re.search(r'^\t(?:\. = )?update_icon\(\)', init, re.M):
            found = branch_state(atom, nearest_proc(atom[0], 'update_icon'))
        return found

    def appearance(atom, x, y, z, is_turf):
        """[(icon, state, dir, dx, dy, layer, plane, color)] for one atom, with joining overlays."""
        path = atom[0]
        icon = values.string(var(atom, 'smooth_icon')) or values.string(var(atom, 'icon'))
        state = values.string(var(atom, 'icon_state')) or ''
        direction = int(values.number(var(atom, 'dir')) or 2)
        init = nearest_proc(path, 'Initialize')
        if 'dir' not in atom[1] and re.search(r'\bdir = pick\(GLOB\.cardinals\)', init):
            direction = CARDINALS[seeded(x, y, z, 'dir', 4)]
        m = 'icon_state' not in atom[1] and re.search(r'\bicon_state = "([^"\[]*)\[rand\((\d+),\s*(\d+)\)\]([^"]*)"', init)
        if m:
            lo, hi = int(m[2]), int(m[3])
            state = f'{m[1]}{lo + seeded(x, y, z, "state", hi - lo + 1)}{m[4]}'
        if not icon:
            return []
        late = runtime_state(atom, init)
        if late and sheets.has(icon, late):  # an empty frame is real: an open curtain seen from behind
            state = late
        dx = int((values.number(var(atom, 'pixel_x')) or 0) + (values.number(var(atom, 'pixel_w')) or 0))
        dy = int((values.number(var(atom, 'pixel_y')) or 0) + (values.number(var(atom, 'pixel_z')) or 0))
        layer = values.number(var(atom, 'layer')) or (2 if is_turf else 3)
        plane = values.number(var(atom, 'plane')) or 0
        color = values.color(var(atom, 'color')) or 'ffffffff'
        alpha = values.number(var(atom, 'alpha'))
        if alpha is not None:
            color = color[:6] + f'{int(max(0, min(255, alpha))):02x}'
        out = [(icon, state, direction, dx, dy, layer, plane, color)]
        if is_turf and istype(path, '/turf/open/water'):
            # the water itself is two tinted overlays the turf makes in Initialize
            level, tint, over = int(values.number(var(atom, 'water_level')) or 1), values.color(var(atom, 'water_color')) or '6a9295ff', ('/obj/effect/overlay/water', {})
            # rivers swap in flowing overlays that face the way the current runs
            river = istype(path, '/turf/open/water/river')
            for part in ('bottom', 'top'):
                state_ = ('riverbot' if part == 'bottom' else 'rivertop') if river else f'{part}{level}'
                out.append(('icons/turf/newwater.dmi', state_, direction if river else 2, 0, 0, values.number(var(over, 'layer')) or 4, values.number(var(over, 'plane')) or 0, tint))
        smooth = int(values.number(var(atom, 'smooth')) or 0)
        if smooth & 3:
            adj = adjacencies(atom, is_turf, x, y, z)
            if 'roguesmooth' in nearest_proc(path, 'cardinal_smooth'):
                for d, suffix in ((1, 'n'), (2, 's'), (8, 'w'), (4, 'e')):
                    if adj & (1 << d):
                        dxx, dyy = STEP[d]
                        n = tiles.get((x + dxx, y + dyy, z))
                        lay = values.string(var(atom, 'neighborlay_override')) or (values.string(var(n[1], 'neighborlay')) if n else None)
                        if lay:
                            out.append((icon, f'{lay}-{suffix}', 2, dx, dy, layer + 0.001, plane, color))
            else:
                def corner(n, a, b, diag, nb, ab):
                    if adj & (1 << a) and adj & (1 << b):
                        return f'{n}-f' if adj & (1 << diag) else f'{n}-{ab}'
                    return f'{n}-{nb[0]}' if adj & (1 << a) else f'{n}-{nb[1]}' if adj & (1 << b) else f'{n}-i'
                for st in (corner(1, 1, 8, 9, 'nw', 'nw'), corner(2, 1, 4, 5, 'ne', 'ne'), corner(3, 2, 8, 10, 'sw', 'sw'), corner(4, 2, 4, 6, 'se', 'se')):
                    out.append((icon, st, 2, dx, dy, layer + 0.001, plane, color))
        return out

    levels = []
    area_ids, area_rows = {}, []
    for z in range(1, depth + 1):
        flags = bytearray(width * height)
        area_grid = [0] * (width * height)
        stack_ids, stacks = {(): 0}, [()]
        cell = [0] * (width * height)
        lights = []
        rock = {}
        for y in range(1, height + 1):
            for x in range(1, width + 1):
                t = tiles.get((x, y, z))
                rock[(x, y)] = bool(t and (VOID.match(t[1][0]) or ROCK.match(t[1][0]) and not t[2]))
        for y in range(1, height + 1):
            for x in range(1, width + 1):
                t = tiles.get((x, y, z))
                if not t:
                    continue
                i = (y - 1) * width + (x - 1)
                area, turf, objs = t
                objs = [o for o in (settle(o, x, y, z) for o in objs) if o]
                if area[0] not in area_ids:
                    a = resolved.get(area[0], {})
                    area_ids[area[0]] = len(area_rows) + 1
                    area_rows.append({'type': area[0], 'name': values.string(a.get('name')) or area[0].rsplit('/', 1)[-1],
                                      'outdoors': bool(values.number(a.get('outdoors')) or 0)})
                area_grid[i] = area_ids[area[0]]
                # solid rock with only rock around is never seen: left blank
                if VOID.match(turf[0]) or rock[(x, y)] and all(rock.get((x + dx, y + dy), True) for dx, dy in STEP.values()):
                    flags[i] |= 8
                    continue
                opaque = bool(values.number(var(turf, 'opacity')) or 0) or any(values.number(var(o, 'opacity')) for o in objs)
                flags[i] |= 1 if opaque else 0
                if istype(turf[0], '/turf/open/transparent/openspace'):
                    flags[i] |= 4
                instances = []
                for k, atom in enumerate([turf] + objs):
                    is_turf = k == 0
                    lr, lp, lc = light_of(atom)
                    if lr >= 1 and lp > 0:
                        lights.append((x, y, lr, values.number(var(atom, 'light_inner_range')) or 0, lp,
                                       lc, values.number(var(atom, 'light_falloff_curve')) or 3))
                    if not is_turf and (HIDDEN.match(atom[0]) or '/helpers/' in (values.string(var(atom, 'icon')) or '') or (values.number(var(atom, 'invisibility')) or 0) > 0):
                        continue
                    for icon, state, direction, dx, dy, layer, plane, color in appearance(atom, x, y, z, is_turf):
                        image = sheets.frame(icon, state, direction)
                        if image is None:
                            continue
                        key = f'{icon}|{state}|{DIR_INDEX.get(direction, 0) if image else 0}|{image.width}x{image.height}'
                        sprite = atlas.add(key, image)
                        delays = sheets.timing(icon, state)
                        if delays and f'{key}|1' not in atlas.images:
                            # the other frames go in the atlas too; the viewer cycles them on a shared clock
                            frames = [sprite] + [atlas.add(f'{key}|{k}', sheets.frame(icon, state, direction, k)) for k in range(1, len(delays))]
                            atlas.entries[key].update(frames=frames, delays=delays)
                        instances.append((sprite, dx, dy, int(color, 16), round(plane * 100 + layer, 4), 0 if is_turf else 2 if atom[0].startswith('/mob') else 1))
                key = tuple(instances)
                if key not in stack_ids:
                    stack_ids[key] = len(stacks)
                    stacks.append(key)
                cell[i] = stack_ids[key]
        levels.append({'flags': flags, 'areas': area_grid, 'cells': cell, 'stacks': stacks, 'lights': lights})
    # sky: open turfs whose column up to the top is open space, in an outdoor area at the top
    for z in range(depth, 0, -1):
        lv = levels[z - 1]
        for y in range(1, height + 1):
            for x in range(1, width + 1):
                i = (y - 1) * width + (x - 1)
                t = tiles.get((x, y, z))
                if not t or t[1][0].startswith('/turf/closed'):
                    continue
                if z == depth:
                    sky = area_rows[lv['areas'][i] - 1]['outdoors'] if lv['areas'][i] else False
                else:
                    above = levels[z]
                    sky = bool(above['flags'][i] & 4) and bool(above['flags'][i] & 2)
                if sky:
                    lv['flags'][i] |= 2
    def links():
        """Passages that move you to another part of the map (travel tiles, often laid on stairs), one per group
        of touching tiles, with where they lead: the tiles whose aportalid matches their aportalgoesto. Plain
        stairs and ladders only go straight up or down, so they are left out."""
        found = {p: o for p, (_, _, objs) in tiles.items() for o in objs if istype(o[0], '/obj/structure/fluff/traveltile')}
        def portal(o, key):
            v = values.string(var(o, key))
            return None if v in (None, '', 'REPLACETHIS') else v
        seen, out = set(), []
        for start in sorted(found):
            if start in seen:
                continue
            goes = portal(found[start], 'aportalgoesto')
            members, todo = [], [start]
            seen.add(start)
            while todo:
                p = todo.pop(); members.append(p)
                for dx, dy in STEP.values():
                    q = (p[0] + dx, p[1] + dy, p[2])
                    if q in found and q not in seen and portal(found[q], 'aportalgoesto') == goes:
                        seen.add(q); todo.append(q)
            cx = sum(m[0] for m in members) / len(members); cy = sum(m[1] for m in members) / len(members)
            at = min(members, key=lambda m: (m[0] - cx) ** 2 + (m[1] - cy) ** 2)
            entry = {'x': at[0], 'y': at[1], 'z': at[2]}
            own = set(members)
            dest = next((p for p, o in sorted(found.items()) if goes and p not in own and portal(o, 'aportalid') == goes), None)
            if dest:
                entry['to'] = list(dest)
            else:
                entry['offMap'] = True  # leads to an area kept apart from the main maps
            name = values.string(var(found[start], 'name')) or ''
            if name and name not in ('travel', 'portal'):
                entry['name'] = name
            out.append(entry)
        return out

    def climbs():
        """Stairs and ladders whose other end lies in a different zone (the town's stairs up into the woods, say),
        one per group of touching ones, marked at both ends. Stairs inside one zone or between parts of a building
        (basement, indoors, roofs) are left out."""
        INSIDE = re.compile(r'indoors|roofs?\b|rooftops|basement|\bcell\b', re.I)
        def zone(p):
            return area_rows[area_ids[tiles[p][0][0]] - 1]['name']
        def stair_dir(o):
            return int(values.number(var(o, 'dir')) or 2)
        ends = {}
        for p, (_, _, objs) in tiles.items():
            for o in objs:
                q = None
                if istype(o[0], '/obj/structure/stairs') and stair_dir(o) in STEP:
                    # the game moves you onto the matching stair one step ahead on the level above
                    d = stair_dir(o); dx, dy = STEP[d]; t = (p[0] + dx, p[1] + dy, p[2] + 1)
                    if t in tiles and any(istype(s[0], '/obj/structure/stairs') and stair_dir(s) == d for s in tiles[t][2]):
                        q = t
                elif istype(o[0], '/obj/structure/ladder'):
                    t = (p[0], p[1], p[2] + 1)
                    if t in tiles and any(istype(s[0], '/obj/structure/ladder') for s in tiles[t][2]):
                        q = t
                if q and zone(p) != zone(q) and not INSIDE.search(zone(p)) and not INSIDE.search(zone(q)):
                    ends[p] = (q, 'ladder' if 'ladder' in o[0] else 'stairs')
        seen, out = set(), []
        for start in sorted(ends):
            if start in seen:
                continue
            key = lambda p: (zone(p), zone(ends[p][0]), ends[p][1])
            members, todo = [], [start]
            seen.add(start)
            while todo:
                p = todo.pop(); members.append(p)
                for dx, dy in STEP.values():
                    n = (p[0] + dx, p[1] + dy, p[2])
                    if n in ends and n not in seen and key(n) == key(start):
                        seen.add(n); todo.append(n)
            at = sorted(members)[len(members) // 2]
            q, kind = ends[at]
            out.append({'x': at[0], 'y': at[1], 'z': at[2], 'to': list(q), 'name': kind})
            out.append({'x': q[0], 'y': q[1], 'z': q[2], 'to': list(at), 'name': kind})
        return out

    def finds():
        """Where each item can turn up: placed by the mapper (kind 0), rolled by a loot spawner (kind 1, with the
        rough chance it is this item) or put inside a container when the round starts (kind 2)."""
        PAIR = re.compile(r'(/(?:obj|mob)/[\w/]+)\s*(?:=\s*([\d.]+))?')
        def pool(atom, depth=0):
            raw = var(atom, 'loot')
            pairs = []
            if raw:
                count = values.number(var(atom, 'lootcount')) or 1
                prob = (values.number(var(atom, 'probby')) or 100) / 100
                found = [(p, float(w or 1)) for p, w in PAIR.findall(raw) if p in resolved]
                total = sum(w for _, w in found) or 1
                pairs = [(p, min(1, w / total * count) * prob) for p, w in found]
            elif re.search(r'^\t(?:return|\. =) INITIALIZE_HINT_QDEL\b', nearest_proc(atom[0], 'Initialize'), re.M):
                # "random gem" and the like: one of the types its Initialize names, each equally likely
                found = [p for p in dict.fromkeys(re.findall(r'(/(?:obj|mob)/[\w/]+)', nearest_proc(atom[0], 'Initialize'))) if p != atom[0] and p in resolved]
                pairs = [(p, 1 / len(found)) for p in found]
            out = []
            for p, share in pairs:
                if istype(p, '/obj/item') or istype(p, '/mob/living'):
                    out.append((p, share))
                elif depth < 2:
                    out += [(q, share * t) for q, t in pool((p, {}), depth + 1)]
            return out
        hits = {}
        def add(item, x, y, z, kind, share, source=None):
            k = (item, x, y, z, kind)
            if share >= hits.get(k, (0,))[0]:
                hits[k] = (share, source)  # source: the spawner or container it comes from
        for (x, y, z), (_, _, objs) in tiles.items():
            for o in objs:
                rolled = pool(o)
                if rolled:
                    for item, share in rolled:
                        add(item, x, y, z, 1, share, o[0])
                elif istype(o[0], '/obj/item') or istype(o[0], '/mob/living'):
                    add(o[0], x, y, z, 0, 1)
                for item in re.findall(r'\bnew (/obj/item[\w/]*)', nearest_proc(o[0], 'PopulateContents')):
                    if item in resolved:
                        add(item, x, y, z, 2, 1, o[0])
        return hits

    def doors():
        """Doors the mapper named (Guest Room, Heir's Room...) and houses a player can claim, which the game names only once
        someone claims them: [x, y, z, label], shown when the pointer is over that door. The door type says who may claim it."""
        out = []
        for (x, y, z), (_, _, objs) in sorted(tiles.items()):
            for o in objs:
                if not (istype(o[0], '/obj/structure/mineral_door') or istype(o[0], '/obj/structure/floordoor')):
                    continue
                label = values.string(o[1].get('name')) if 'name' in o[1] else None
                if not label and values.number(var(o, 'grant_resident_key')):
                    in_town = any('/town' in tiles[q][0][0] for dx in range(-3, 4) for dy in range(-3, 4) if (q := (x + dx, y + dy, z)) in tiles)
                    kind = o[0].split('/obj/structure/mineral_door/wood/', 1)[-1].split('/')
                    label = ('Claimable house (' + kind[1] + ')' if kind[0] == 'towner' and kind[1:2] not in ([], ['generic'])
                             else 'Claimable house (mercenary)' if kind[0] == 'mercenary'
                             else 'Claimable hideout (wretch)' if kind[0] == 'wretched'
                             else 'Claimable room (bathhouse)' if kind[0] == 'bath'
                             else 'Claimable house' if in_town else 'Claimable homestead')
                if label and label != values.string(resolved.get(o[0], {}).get('name')):
                    out.append([x, y, z, label[0].upper() + label[1:]])
        return out

    return {'width': width, 'height': height, 'levels': levels, 'areas': area_rows, 'links': links() + climbs(), 'finds': finds(), 'doors': doors()}


def pack_level(lv):
    """Little-endian sections, 4-byte aligned: cells u32, areas u16, flags u8, stacks, instances, lights."""
    parts, meta = [], {}

    def add(name, fmt, data):
        raw = struct.pack('<' + fmt * len(data), *data) if data else b''
        offset = sum(len(p) for p in parts)
        parts.append(raw + b'\0' * (-len(raw) % 4))
        meta[name] = [offset, len(data)]
    add('cells', 'I', lv['cells'])
    add('areas', 'H', lv['areas'])
    add('flags', 'B', list(lv['flags']))
    starts, sprite, dx, dy, color, order, kind = [0], [], [], [], [], [], []
    for stack in lv['stacks']:
        for s, x, y, c, o, k in stack:
            sprite.append(s); dx.append(x); dy.append(y); color.append(c); order.append(o); kind.append(k)
        starts.append(len(sprite))
    add('stackStart', 'I', starts)
    add('sprite', 'I', sprite)
    add('dx', 'h', dx)
    add('dy', 'h', dy)
    add('color', 'I', color)
    add('order', 'f', order)
    add('kind', 'B', kind)  # 0 floor or wall, 1 object, 2 creature
    lights = lv['lights']
    add('lightXY', 'H', [v for l in lights for v in l[:2]])
    add('lightRange', 'f', [v for l in lights for v in (l[2], l[3], l[4], l[6])])
    add('lightColor', 'I', [int(l[5], 16) for l in lights])
    return gzip.compress(b''.join(parts), 9, mtime=0), meta


def fetch(ref):
    """Sparse, blob-less clone of upstream at ref; later runs only fetch the new commit."""
    git = lambda *a: subprocess.run(['git', '-C', str(CACHE), *a], check=True)
    if not (CACHE / '.git').exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'clone', '--filter=blob:none', '--no-checkout', '--depth=1', UPSTREAM, str(CACHE)], check=True)
    git('sparse-checkout', 'set', '--no-cone', *SPARSE)  # every run, so older caches pick up new folders
    git('fetch', '--depth=1', '--filter=blob:none', 'origin', ref)
    git('checkout', '--force', '--detach', 'FETCH_HEAD')
    return CACHE


def main():
    parser = argparse.ArgumentParser()
    where = parser.add_mutually_exclusive_group(required=True)
    where.add_argument('--checkout', type=Path)
    where.add_argument('--fetch', nargs='?', const='main', metavar='REF', help='build from upstream (default: main)')
    parser.add_argument('--prune', action='store_true')
    args = parser.parse_args()
    if args.fetch and not re.fullmatch(r'[\w./-]+', args.fetch):
        raise SystemExit('Invalid upstream ref.')
    checkout = fetch(args.fetch) if args.fetch else args.checkout
    revision = subprocess.run(['git', '-C', str(checkout), 'rev-parse', 'HEAD'], capture_output=True, text=True, check=True).stdout.strip()
    OUT.mkdir(parents=True, exist_ok=True)
    index_path = OUT / 'index.json'
    script = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()[:16]  # a changed builder rebuilds the same revision
    if not args.prune and index_path.exists() and json.loads(index_path.read_text()).get('revision') == revision and json.loads(index_path.read_text()).get('builder') == script:
        print(f'The map already matches {revision[:10]}.')
        return
    previous = {} if args.prune or not index_path.exists() else json.loads(index_path.read_text())
    resolved, definitions, defines, procs = load_code(checkout)
    values, sheets, atlas = Values(defines), Sheets(checkout), Atlas(previous)
    index = {'revision': revision, 'builder': script, 'maps': {}}
    built_maps = {}
    for name, title in MAPS.items():
        built = built_maps[name] = build_map(name, checkout, resolved, values, procs, sheets, atlas)
        levels = []
        for z, lv in enumerate(built['levels'], 1):
            data, meta = pack_level(lv)
            file = f'{name}-{z}.bin'
            (OUT / file).write_bytes(data)
            levels.append({'file': file, 'sections': meta, 'bytes': len(data)})
            print(f'{title} level {z}: {len(lv["stacks"])} stacks, {len(lv["lights"])} lights, {len(data) // 1024} KB')
        # the layer the map opens on: the town's main walking layer; for a new map, the one with the most open sky
        ground = START.get(name) or max(range(len(built['levels'])), key=lambda z: sum(1 for f in built['levels'][z]['flags'] if f & 2 and not f & 4)) + 1
        index['maps'][name] = {'title': title, 'ground': ground, 'width': built['width'], 'height': built['height'], 'levels': levels, 'areas': built['areas'], 'links': built['links'], 'doors': built['doors']}
    # item search: loaded by the viewer only when someone searches for an item
    names, ids, finds, froms, source_names = [], {}, {}, {}, ['']
    def item_id(path):
        if path not in ids:
            name = re.sub(r'\\(?:improper|proper) ?', '', values.string(var_of(path, 'name')) or path.rsplit('/', 1)[-1])
            if name == 'Unknown':  # human NPCs get their name at runtime; the type says what they are
                name = next(p for p in reversed(path.split('/')) if p != 'ambush').replace('_', ' ')
            elif name == 'saddled':  # a modifier; name the animal it saddles
                name = 'saddled ' + (values.string(var_of(path.rsplit('/tame/', 1)[0], 'name')) or 'animal')
            ids[path] = len(names); names.append([name, path, 1] if adult(path) else [name, path])
        return ids[path]
    var_of = lambda path, key: resolved.get(path, {}).get(key)
    def adult(path):
        """Hidden on the map unless the guide's adult toggle is on: the guide's rule (defined in a lewd folder)
        or artwork not cleared for redistribution."""
        source = next((definitions[p]['source'] for p in [path] + [path.rsplit('/', k)[0] for k in range(1, path.count('/'))] if p in definitions), '')
        return bool(re.search(r'/lewd/|/lewd\.dm', source)) or any(r in (values.string(var_of(path, 'icon')) or '').lower() for r in RESTRICTED)
    for name, built in built_maps.items():
        flat, src = finds[name], froms[name] = [], []
        for (item, x, y, z, kind), (share, source) in sorted(built['finds'].items()):
            flat += [item_id(item), x, y, z, kind, max(1, round(share * 100))]
            label = source and re.sub(r'\\(?:improper|proper) ?', '', values.string(var_of(source, 'name')) or '')
            if label and label not in source_names:
                source_names.append(label)
            src.append(source_names.index(label) if label else 0)
    # creatures of different species sharing one name ("knight") would merge in search, so those get the species
    species = lambda p: (re.search(r'/species/(\w+)', p) or [None, None])[1]
    kin = {}
    for name, path, *_ in names:
        if path.startswith('/mob/'):
            kin.setdefault(name, set()).add(species(path))
    for row in names:
        if row[1].startswith('/mob/') and len(kin[row[0]]) > 1 and species(row[1]):
            row[0] += f' ({species(row[1]).replace("_", " ")})'
    (OUT / 'items.json').write_text(json.dumps({'items': names, 'maps': finds, 'from': froms, 'sources': source_names}, separators=(',', ':')) + '\n')
    print(f'{len(names)} items in {sum(len(f) // 6 for f in finds.values())} spots')
    index['atlas'] = atlas.write()
    index['sprites'] = [{**atlas.entries[k]} for k in atlas.order]
    index['packer'] = atlas.state
    index_path.write_text(json.dumps(index, separators=(',', ':')) + '\n')
    print(f'{len(atlas.used)} sprites in {len(index["atlas"])} atlas pages')


if __name__ == '__main__':
    main()
