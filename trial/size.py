import collections, hashlib, sys, zipfile, zlib
f = sys.argv[1]; z = zipfile.ZipFile(f); MB = 2 ** 20
kept, raw, squeezed = collections.Counter(), collections.Counter(), collections.Counter()
for i in z.infolist():
    p = i.filename.split('/')
    if f.endswith('.aab') and p[0] == 'base': p = p[1:]
    k = '/'.join(p[:2]) if p[0] in ('lib', 'org') else 'dex' if p[-1].endswith('.dex') else p[0]
    if p[0] in ('BUNDLE-METADATA', 'META-INF'): k = p[0]
    kept[k] += i.compress_size; raw[k] += i.file_size
    squeezed[k] += min(i.file_size, len(zlib.compress(z.read(i), 6)))
import os
print(f'SIZE {f.split("/")[-1]}: {os.path.getsize(f)/MB:.2f} MB | ' + ', '.join(f'{k} {v/MB:.2f} (raw {raw[k]/MB:.2f}, squeezed {squeezed[k]/MB:.2f})' for k, v in kept.most_common(12)))
