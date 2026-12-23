# SPDX-License-Identifier: AGPL-3.0-or-later
"""After a source refresh, move hand-reviewed modules to the new Ratwood revision when nothing they rely on changed.

Every module moves to the new revision, so an update is never held back. A module whose game files changed
(files the native mechanics run extracts count as unchanged when every extracted block is byte-identical) is also
listed in guide/sources/review-queue.json with the files to recheck; its pages show a "may be out of date" line
until someone rechecks them and deletes the entry. When a natively tested block changed, the engine checks are run again;
if they cannot run or do not pass, the old results stay labelled with their own revision and the guide stops citing them.
Prints a Markdown summary for the update.
"""
import contextlib
import hashlib
import json
import re
import runpy
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / 'tools/native-mechanics'
CITED = re.compile(r"(?:code|modular\w*|_maps|strings|icons)/[\w./-]+")
# the scenario tools re-implement game handlers without citing files; these are the files those handlers mirror
SCENARIO = ['code/modules/farming/', 'code/datums/brewing_recipes/', 'code/modules/roguetown/roguecrafting/alchemy/',
            'code/modules/roguetown/roguejobs/blacksmith/smelter.dm', 'code/datums/armor.dm',
            'code/__DEFINES/roguetown/armor_defines.dm', 'code/__DEFINES/combat.dm',
            'code/modules/mob/living/living_defense.dm', 'code/game/objects/items.dm']
MODULES = {  # file -> files it depends on (None: the paths it cites)
    'guide/tools/guides-content.cjs': None,
    'guide/tools/handler-content.cjs': None,
    'guide/tools/characters-content.cjs': ['code/datums/character_flaw/', 'modular_azurepeak/quirks/', 'modular_azurepeak/virtues/',
                                           'modular_azurepeak/_quirk.dm', 'modular_azurepeak/_virtue.dm', 'code/__DEFINES/traits.dm',
                                           'code/modules/client/preferences.dm', 'code/modules/jobs/jobs.dm'],
    'guide/tools/special-items-content.cjs': ['modular/Neu_Food/code/raw/raw_fish.dm', 'code/game/objects/effects/gods/unassuming_fluff.dm',
                                              'modular_azurepeak/code/game/objects/items/ritualcircles.dm', 'code/modules/antagonists/roguetown/villain/dreamwalker.dm',
                                              'modular_azurepeak/code/game/objects/weapons/axes.dm', 'code/modules/clothing/rogueclothes/mask.dm',
                                              'code/datums/components/armour_filtering.dm', 'code/game/objects/items/rogueitems/fishing_cage.dm',
                                              'code/modules/mob/living/carbon/life.dm'],
    'guide/tools/scenario-data.cjs': SCENARIO,  # re-extracted each build; feeds potion combinations and handler routes
}


ROUTES = 'guide/tools/import-preparation-routes.py'
QUEUE = ROOT / 'guide/sources/review-queue.json'
FOLDER = re.compile(r"(\w+)\s*=\s*'((?:code|modular\w*)/[\w./-]+/)'")


def cited(text):
    """Game files a module cites. A folder held in a constant counts only through the files built from it."""
    folders = dict(FOLDER.findall(text))
    paths = set(CITED.findall(text)) - set(folders.values())
    for name, folder in folders.items():
        paths |= {folder + f for f in re.findall(rf"\b{name}\s*\+\s*'([^']+)'", text)}
    return sorted(paths)


def touched(deps, changed):
    return sorted({c for c in changed for d in deps if c == d or c.startswith(d.rstrip('/') + '/')})


def native_blocks_same(prepare, manifest):
    """Paths whose extracted blocks are all identical at the new snapshot, or None if extraction fails."""
    source = (NATIVE / 'prepare.py').read_text().replace(prepare['REVISION'], NEW)
    try:
        scope = {'__file__': str(NATIVE / 'prepare.py'), '__name__': '__carry__'}
        exec(compile(source, 'prepare.py', 'exec'), scope)
        _, records = scope['extract']()
    except (AssertionError, ValueError, KeyError, FileNotFoundError):
        return None
    old = {}
    for row in manifest['sourceBlocks']:
        old.setdefault(row['path'], []).append(row['normalizedBlockSha256'])
    new = {}
    for row in records:
        new.setdefault(row['path'], []).append(row['normalizedBlockSha256'])
    return {p for p in old if old[p] == new.get(p)}


def carry_native(prepare):
    script, pinned = NATIVE / 'prepare.py', prepare['REVISION']
    script.write_text(script.read_text().replace(pinned, NEW))
    before = {p: p.read_bytes() for p in (NATIVE / 'generated').glob('*.dm')}
    runpy.run_path(str(script), run_name='__main__')
    for p, old in before.items():  # same blocks: keep the committed bytes rather than churn line endings
        if p.exists() and p.read_bytes().replace(b'\r\n', b'\n') == old.replace(b'\r\n', b'\n'):
            p.write_bytes(old)
    digest = hashlib.sha256((NATIVE / 'manifest.json').read_bytes()).hexdigest()
    blocks = json.loads((NATIVE / 'manifest.json').read_text())['sourceBlocks']
    for path, indent in [(NATIVE / 'results.json', 4), (ROOT / 'guide/sources/current-native-mechanics.json', 2)]:
        if not path.exists():
            continue
        data = json.loads(path.read_text(encoding='utf-8-sig'))
        run = data.get('runRevision', data['revision'])
        data.update(revision=NEW, manifestSha256=digest, runRevision=run,
                    carriedForward=f'Engine run recorded at {run}; every executed source block is byte-identical at {NEW}, so the results were carried forward without a rerun.')
        if 'sourceBlocks' in data:
            data['sourceBlocks'] = blocks
        path.write_text(json.dumps(data, indent=indent) + '\n')
    readme = NATIVE / 'README.md'
    readme.write_text(readme.read_text().replace(pinned, NEW))


def native(prepare, manifest, same, queue):
    """Carry the native results forward, or run the engine again. Returns (summary line, rerun failed)."""
    paths = {r['path'] for r in manifest['sourceBlocks']}
    if same is not None and paths <= same:
        carry_native(prepare)
        queue['modules'].pop('tools/native-mechanics', None)
        return '- native mechanics results (tested blocks byte-identical)', False
    try:
        with contextlib.redirect_stdout(sys.stderr):
            data = runpy.run_path(str(NATIVE / 'run.py'))['main']()
    except Exception as error:  # no engine, a compile error or a failed check: publish without the evidence
        entry = queue['modules'].setdefault('tools/native-mechanics', {'reviewedAt': prepare['REVISION'], 'files': []})
        entry['files'] = sorted(set(entry['files']) | paths - (same or set()))
        reason = (str(error).splitlines() or [type(error).__name__])[0]
        return f'- native mechanics: a tested code block changed and the rerun failed ({reason}).', True
    queue['modules'].pop('tools/native-mechanics', None)
    return f"- native mechanics: a tested code block changed; rerun passed {data['passed']}/{data['total']}", False


def main():
    global OLD, NEW
    upstream = json.loads((ROOT / 'guide/sources/public-upstream-changes.json').read_text())
    OLD, NEW = upstream['from'], upstream['to']
    changed = {c['path'] for c in upstream['changes']}
    prepare = runpy.run_path(str(NATIVE / 'prepare.py'))
    manifest = json.loads((NATIVE / 'manifest.json').read_text())
    same = native_blocks_same(prepare, manifest)
    effective = changed - (same or set())
    queue = json.loads(QUEUE.read_text()) if QUEUE.exists() else {'modules': {}}
    lines, queued = [], []
    for name, deps in MODULES.items():
        path = ROOT / name
        text = path.read_text()
        pinned = (re.search(r"'([0-9a-f]{40})'", text) or [None, NEW])[1]
        files = deps if deps is not None else cited(text)
        # behind by more than one update: what changed in between is unknown, so everything it cites is rechecked
        hits = touched(files, effective) if pinned in (OLD, NEW) else files
        path.write_text(text.replace(pinned, NEW))
        if hits:
            entry = queue['modules'].setdefault(name, {'reviewedAt': pinned if pinned != NEW else OLD, 'files': []})
            entry['files'] = sorted(set(entry['files']) | set(hits))
            queued.append(f'- `{name}`: ' + ', '.join(f'`{h}`' for h in hits[:8]) + (' …' if len(hits) > 8 else ''))
        else:
            lines.append(f'- `{name}`')
    line, failed = native(prepare, manifest, same, queue)
    (queued if failed else lines).append(line)
    # hand-written recipes compare themselves with their reviewed copy on every import, so their entry is rebuilt each time
    routes = json.loads((ROOT / 'guide/sources/ratwood2-preparation-routes.json').read_text())
    stale = sorted({r['recheck'] for r in routes if r.get('recheck')})
    if stale:
        queue['modules'][ROUTES] = {'reviewedAt': queue['modules'].get(ROUTES, {}).get('reviewedAt', OLD), 'files': stale}
        queued.append(f'- `{ROUTES}`: ' + ', '.join(f'`{f}`' for f in stale))
    else:
        queue['modules'].pop(ROUTES, None)
    if queue['modules'] or QUEUE.exists():
        QUEUE.write_text(json.dumps(queue, indent=1) + '\n')
    out = [f'Hand-reviewed content moved to `{NEW[:10]}`. Unchanged game files:', *(lines or ['- none'])]
    if queued:
        out += ['', 'Published, but game files they rely on changed (their pages say they may be out of date until rechecked):', *queued]
    print('\n'.join(out))


if __name__ == '__main__':
    main()
