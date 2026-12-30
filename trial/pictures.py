import re, zipfile
def files(name):
    z = zipfile.ZipFile(f'apks/{name}-arm.apk'); out = {}; at = None
    for l in open(f'{name}.txt'):
        m = re.match(r' +resource \S+ ((?:drawable|raw|mipmap)/\S+)', l)
        if m: at = m.group(1)
        elif re.match(r' +resource ', l): at = None
        m = re.search(r'\((.*?)\) \(file\) (\S+)', l)
        if m and at: out[at, m.group(1)] = z.getinfo(m.group(2)).file_size
    return out
a, b = files('step1'), files('step2'); less = {k: (v, b.get(k)) for k, v in a.items() if b.get(k) != v}
print('PICTURES', len(a), 'files,', len(less), 'differ,', sum(v - (w or 0) for v, w in less.values()), 'bytes less')
for name in sorted({k[0] for k in less}): print('  LESS', name, [(k[1], *v) for k, v in less.items() if k[0] == name][:3])
