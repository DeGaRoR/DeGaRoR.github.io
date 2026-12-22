# mapline.py ROOT(flyDiy) - reads "file:line" strings on stdin, prints "file:line\tsrc:line" mapping a built
# tools/flight_core.js line to the src/core file line with the same text (unique match), else 'ambiguous'/'nomatch'.
import sys, os, glob
root = sys.argv[1]
core = open(os.path.join(root, 'tools/flight_core.js'), encoding='utf8').read().split('\n')
idx = {}
for f in sorted(glob.glob(os.path.join(root, 'src/core/*.js'))):
    for i, l in enumerate(open(f, encoding='utf8').read().split('\n')):
        idx.setdefault(l, []).append((os.path.relpath(f, root), i + 1))
for s in sys.stdin:
    s = s.strip()
    if not s: continue
    f, _, n = s.rpartition(':')
    if f.endswith('tools/flight_core.js'):
        t = core[int(n) - 1]; m = idx.get(t, [])
        r = (m[0][0] + ':' + str(m[0][1])) if len(m) == 1 else ('ambiguous ' + ','.join(a + ':' + str(b) for a, b in m[:4]) if m else 'nomatch')
    else:
        r = os.path.relpath(f, root) if f.startswith('/') else f
        r += ':' + n
    print(s + '\t' + r)
