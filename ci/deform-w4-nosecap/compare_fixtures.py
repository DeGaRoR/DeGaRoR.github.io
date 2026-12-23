# compare_fixtures.py card.json.gz master.json.gz [nosestol compare.json] - per record (cards + builds) of two GATE STOL
# fixtures: byte-identical (canonical JSON of the record, keys sorted) or differing, and every differing field by its path.
import gzip, json, sys
A = json.loads(gzip.open(sys.argv[1]).read()); B = json.loads(gzip.open(sys.argv[2]).read())
def paths(a, b, p=''):
    if type(a) != type(b): return [p or '/']
    if isinstance(a, dict):
        out = []
        for k in sorted(set(a) | set(b)):
            if k not in a or k not in b: out.append(p + '/' + k + (' (only card)' if k in a else ' (only master)'))
            else: out += paths(a[k], b[k], p + '/' + k)
        return out
    if isinstance(a, list):
        if len(a) != len(b): return [p + ' (length ' + str(len(a)) + ' vs ' + str(len(b)) + ')']
        out = []
        for i, (x, y) in enumerate(zip(a, b)): out += paths(x, y, p + '[' + str(i) + ']')
        return out
    return [] if a == b else [p]
print('top-level keys: card', sorted(A), '/ master', sorted(B))
for k in sorted(set(A) | set(B)):
    if k in ('cards', 'builds'): continue
    print('  top-level', k, 'same' if A.get(k) == B.get(k) else 'DIFFERS', '| card:', json.dumps(A.get(k))[:300], '| master:', json.dumps(B.get(k))[:300])
same, diff, rows = [], [], []
for grp in ('cards', 'builds'):
    for k in sorted(set(A[grp]) | set(B[grp])):
        a, b = A[grp].get(k), B[grp].get(k)
        if a is None or b is None: rows.append((grp, k, 'MISSING on ' + ('card' if a is None else 'master'), [])); diff.append(grp + ':' + k); continue
        ident = json.dumps(a, sort_keys=True) == json.dumps(b, sort_keys=True)
        ps = paths(a, b)
        (same if ident else diff).append(grp + ':' + k)
        rows.append((grp, k, 'identical' if ident else 'DIFFERS', ps))
for g, k, v, ps in rows: print(f"{g[:-1]:5s} {k:14s} {v:9s} {', '.join(ps)}")
print('records', len(rows), 'identical', len(same), 'differing', len(diff))
other = sorted({p for g, k, v, ps in rows for p in ps if p != '/fly'})
print('fields other than /fly differing:', other if other else 'none')
if len(sys.argv) > 3:
    N = json.load(open(sys.argv[3])); moved = sorted(r['grp'] + ':' + r['k'] for r in N if not r['sameFly'])
    print('nosestol moved', len(moved), '; the same set as differing here:', moved == sorted(diff))
    print('  in differing, not moved:', sorted(set(diff) - set(moved)), '; moved, not differing:', sorted(set(moved) - set(diff)))
