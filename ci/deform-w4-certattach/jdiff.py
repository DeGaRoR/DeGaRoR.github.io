# usage: python3 -I jdiff.py a.json b.json  - every leaf path whose value differs (arrays by index), and key-set differences
import sys, json
a, b = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
out = []
def walk(x, y, p):
    if type(x) != type(y): out.append((p, 'type', repr(x)[:120], repr(y)[:120])); return
    if isinstance(x, dict):
        for k in sorted(set(x) | set(y)):
            if k not in x: out.append((p + '.' + k, 'only in b', '', repr(y[k])[:120]))
            elif k not in y: out.append((p + '.' + k, 'only in a', repr(x[k])[:120], ''))
            else: walk(x[k], y[k], p + '.' + k)
    elif isinstance(x, list):
        if len(x) != len(y): out.append((p, 'length', len(x), len(y)))
        for i in range(min(len(x), len(y))): walk(x[i], y[i], p + '[%d]' % i)
    elif x != y: out.append((p, 'value', repr(x)[:120], repr(y)[:120]))
walk(a, b, '$')
print('%d differing leaves' % len(out))
import re, collections
g = collections.Counter(re.sub(r'\[\d+\]', '[]', o[0]) for o in out)
for k, n in g.most_common(): print('  %6d  %s' % (n, k))
for o in out[:40]: print('  ', o)
