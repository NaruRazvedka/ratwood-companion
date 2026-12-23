# SPDX-License-Identifier: AGPL-3.0-or-later
"""Run the native checks on Linux at the guide's current revision and record the results. Needs 32-bit libstdc++ and libcurl.

Nothing is kept unless every check passes: on any failure the previous records are put back and an exception is raised.
"""
import datetime
import hashlib
import json
import os
import re
import runpy
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PUBLIC = ROOT / 'guide/sources/current-native-mechanics.json'
VERSION = '516.1688'
SHA256 = '16278f318cdeb4b77c57868dd7135032fde717ea6226269d22b2a1a50968e7f9'
SOURCES = [f'https://www.byond.com/download/build/516/{VERSION}_byond_linux.zip',
           f'https://spacestation13.github.io/byond-builds/516/{VERSION}_byond_linux.zip']  # byond.com refuses GitHub's runners
FILES = [HERE / n for n in ['prepare.py', 'checks.dm', 'manifest.json', 'results.json', 'README.md', 'generated/upstream.dm', 'generated/types.dm']] + [PUBLIC]


def engine():
    """The pinned BYOND build, downloaded once into .cache and checked before anything in it runs."""
    folder = ROOT / '.cache/byond' / VERSION
    archive = folder / 'byond.zip'
    if not archive.exists():
        folder.mkdir(parents=True, exist_ok=True)
        for url in SOURCES:
            try:
                archive.write_bytes(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'curl/8'}), timeout=60).read())
                break
            except OSError as error:
                print(f'{url}: {error}', file=sys.stderr)
        else:
            raise RuntimeError('The BYOND engine could not be downloaded.')
    if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
        archive.unlink()
        raise RuntimeError('The BYOND download does not match its pinned hash.')
    with zipfile.ZipFile(archive) as z:
        z.extractall(folder)
    for name in ['DreamMaker', 'DreamDaemon']:
        (folder / 'byond/bin' / name).chmod(0o755)
    return folder / 'byond/bin'


def record(revision):
    old = runpy.run_path(str(HERE / 'prepare.py'))['REVISION']
    for name in ['prepare.py', 'README.md']:
        (HERE / name).write_text((HERE / name).read_text().replace(old, revision))
    checks = HERE / 'checks.dm'
    checks.write_text(re.sub(r'"revision"="[0-9a-f]{40}"', f'"revision"="{revision}"', checks.read_text()))
    runpy.run_path(str(HERE / 'prepare.py'), run_name='__main__')
    bin_folder = engine()
    env = {**os.environ, 'LD_LIBRARY_PATH': str(bin_folder)}
    subprocess.run([bin_folder / 'DreamMaker', 'mechanics.dme'], cwd=HERE, env=env, check=True, timeout=120)
    results = HERE / 'results.json'
    results.unlink(missing_ok=True)
    subprocess.run([bin_folder / 'DreamDaemon', 'mechanics.dmb', '54397', '-ports', '54397', '-ip', '127.0.0.1', '-invisible',
                    '-safe', '-close', '-once', '-logself'], cwd=HERE, env=env, timeout=30)
    data = json.loads(results.read_text())
    failed = [row['id'] for row in data['checks'] if not row['passed']]
    if failed or data['passed'] != data['total'] or data['byondVersion'] != VERSION:
        raise RuntimeError('Native checks failed: ' + (', '.join(failed) or data['byondVersion']))
    data['manifestSha256'] = hashlib.sha256((HERE / 'manifest.json').read_bytes()).hexdigest()
    data['recordedAtUtc'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    results.write_text(json.dumps(data, indent=4) + '\n')
    kept = {k: v for k, v in json.loads(PUBLIC.read_text()).items() if k in ('procedures', 'limitations', 'execution')}
    blocks = json.loads((HERE / 'manifest.json').read_text())['sourceBlocks']
    PUBLIC.write_text(json.dumps({**data, 'sourceBlocks': blocks, **kept}, indent=2) + '\n')
    return data


def main():
    before = {p: p.read_bytes() for p in FILES if p.exists()}
    try:
        return record(json.loads((ROOT / 'guide/sources/ratwood-current/manifest.json').read_text())['revision'])
    except BaseException:
        for path, content in before.items():
            path.write_bytes(content)
        raise
    finally:
        for name in ['mechanics.dmb', 'mechanics.rsc']:
            (HERE / name).unlink(missing_ok=True)


if __name__ == '__main__':
    data = main()
    print(f"{data['passed']}/{data['total']} native checks passed on BYOND {data['byondVersion']}")
