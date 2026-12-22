# agg.py - aggregate pp_hook pid files: distinct (row, field, caller) with counts and who hit them.
import json, glob, collections, subprocess, sys, os
P = '/tmp/claude-0/s/516317770612/scratchpad/pp/'; ROOT = '/workspace/wtd/flyDiy'
def who(s):
    a = s['argv']; b = os.path.basename(a[0]) if a else '?'
    return b + (' ' + ' '.join(x for x in a[1:] if x.startswith('--shard')) if len(a) > 1 else '')
def run(dirname):
    procs = []; c = collections.defaultdict(lambda: {'n': 0, 'by': collections.Counter(), 'stack': None})
    for f in sorted(glob.glob(P + dirname + '/*.json')):
        s = json.load(open(f)); procs.append(s)
        for k, e in s['reads'].items():
            d = c[(e['row'], e['field'], e['caller'])]; d['n'] += e['n']; d['by'][who(s)] += e['n']; d['stack'] = d['stack'] or e['stack']
    callers = sorted(set(k[2] for k in c) | set(x for d in c.values() for x in [y.split(' ')[0] for y in (d['stack'] or [])]))
    mp = dict(l.split('\t') for l in subprocess.run(['python3', P + 'mapline.py', ROOT], input='\n'.join(callers), capture_output=True, text=True).stdout.strip().split('\n') if '\t' in l)
    return procs, c, mp
if __name__ == '__main__':
    procs, c, mp = run(sys.argv[1])
    print(len(procs), 'processes;', sum(1 for s in procs if s['wrapped']), 'wrapped POWERPLANTS')
    nw = collections.Counter(who(s) for s in procs if not s['wrapped']); print('not wrapped (never defined POWERPLANTS):', dict(nw))
    for k, d in sorted(c.items(), key=lambda kv: (mp.get(kv[0][2], kv[0][2]), kv[0][0], kv[0][1])):
        print(f"{k[0]:20s} {k[1]:8s} {mp.get(k[2], k[2]):40s} {d['n']:8d}  by {dict(d['by'])}")
        print('      stack:', ' <- '.join(mp.get(x.split(' ')[0], x.split(' ')[0]) + (' ' + x.split(' ',1)[1] if ' ' in x else '') for x in d['stack'][:4]))
