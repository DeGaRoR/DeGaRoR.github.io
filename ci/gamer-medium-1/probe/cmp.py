import re, sys
# Compare two run_gates logs by gate name: each gate's verdict from its own "GATE NAME: ..." lines (sharded gates: every
# shard's line; FAIL if any FAIL, NO VERDICT if a shard printed none), FAIL rows by text (the leading [n.ns] dropped).
def parse(path):
    t = open(path, errors='replace').read().split('\n')
    names, insum = [], False
    for l in t:
        if l.startswith('──────── summary'): insum = True; continue
        if insum:
            m = re.match(r'^(\S+)\s+(PASS|FAIL|\S+)\s+[\d.]+ s', l)
            if m and m.group(1) != 'total': names.append(m.group(1))
    secs, cur = {}, None
    for l in t:
        m = re.match(r'^=== (\S+) ===', l)
        if m: cur = m.group(1); secs.setdefault(cur, []); continue
        if cur: secs[cur].append(l)
    if not names: names = sorted({k.split('/')[0] for k in secs})
    out = {}
    for g in names:
        keys = [k for k in secs if k == g or k.startswith(g + '/')]
        gl, rows, nov = [], [], 0
        for k in keys:
            s = [l for l in secs[k] if re.match(r'^GATE \S+: ', l)]
            if not s: nov += 1
            gl += s
            rows += [re.sub(r'^\s*(\[[0-9.]+s\] )?', '', l).rstrip() for l in secs[k] if re.match(r'^\s*(\[[0-9.]+s\] )?FAIL\b', l)]
        if not keys: v = 'NOT RUN'
        elif nov: v = 'NO VERDICT'
        elif any(re.search(r': (FAIL|\d+ FAIL)', x) for x in gl): v = 'FAIL'
        elif any(': PASS' in x for x in gl): v = 'PASS'
        else: v = 'OTHER'
        out[g] = dict(v=v, gl=gl, rows=rows)
    return out
if __name__ == '__main__':
    B = parse(sys.argv[1]); M = parse(sys.argv[2]) if len(sys.argv) > 2 else {}
    import json; print(json.dumps({'B': B, 'M': M}))
