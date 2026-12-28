"""Checks a finished app bundle for what Google Play asks of new apps, before anybody uploads it.

    python3 scripts/check-bundle.py app-release.aab AndroidManifest.xml permissions.txt version.json

The manifest is the merged one that Gradle leaves behind: the one in the bundle is not text.
Raise TARGET when Google does: https://developer.android.com/google/play/requirements/target-sdk
"""

import json
import struct
import sys
import xml.etree.ElementTree as ET
import zipfile

TARGET = 36
PAGE = 16 * 1024
ANDROID = '{http://schemas.android.com/apk/res/android}'


def page_size(library):
    """The smallest alignment of the parts of a 64-bit library that go into memory"""
    if library[:5] != b'\x7fELF\x02':
        raise ValueError('not a 64-bit library')
    (start,) = struct.unpack_from('<Q', library, 32)
    size, count = struct.unpack_from('<HH', library, 54)
    parts = [struct.unpack_from('<IIQQQQQQ', library, start + size * i) for i in range(count)]
    return min(part[7] for part in parts if part[0] == 1)


def check(bundle, manifest, allowed, version):
    problems = []
    root = ET.parse(manifest).getroot()
    app = root.find('application')
    target = int(root.find('uses-sdk').get(ANDROID + 'targetSdkVersion'))
    big, middle, small = map(int, version.split('.'))

    if target < TARGET:
        problems.append(f'Made for Android API {target}, and Google Play asks for {TARGET}')
    if root.get(ANDROID + 'versionName') != version:
        problems.append(f'Does not say it is {version}')
    if root.get(ANDROID + 'versionCode') != str(big * 10000 + middle * 100 + small):
        problems.append(f'Has the wrong version code: {root.get(ANDROID + "versionCode")}')
    if app.get(ANDROID + 'debuggable') == 'true':
        problems.append('Is a build for developers')
    asked = {e.get(ANDROID + 'name') for tag in ('uses-permission', 'uses-permission-sdk-23')
             for e in root.iter(tag)}
    for extra in sorted(asked - set(allowed)):
        problems.append(f'Asks for a permission that is not in permissions.txt: {extra}')

    with zipfile.ZipFile(bundle) as files:
        libraries = [n for n in files.namelist() if n.endswith('.so')]
        kinds = {}
        for name in libraries:
            kinds.setdefault(name.split('/')[2], set()).add(name.split('/')[-1])
        if 'arm64-v8a' not in kinds:
            problems.append('Has no code for 64-bit phones')
        # Packages can bring more kinds than the app is built for, and it would not start on those
        for kind, names in sorted(kinds.items()):
            for name in sorted(kinds.get('arm64-v8a', names) - names):
                problems.append(f'Would not start on {kind}: {name} is missing')
        for name in libraries:
            if name.split('/')[2] in ('arm64-v8a', 'x86_64') and page_size(files.read(name)) < PAGE:
                problems.append(f'Does not fit memory pages of 16 KB: {name}')

    print(f'{root.get("package")} {version}, API {target}, {sorted(kinds)}, '
          f'{len(libraries)} libraries, {len(asked)} permissions')
    return problems


if __name__ == '__main__':
    bundle, manifest, allowed, version = sys.argv[1:]
    with open(allowed) as lines, open(version) as text:
        found = check(bundle, manifest, lines.read().split(), json.load(text)['version'])
    for problem in found:
        print(f'::error::{problem}')
    sys.exit(1 if found else 0)
