# tabm.py - deform-tfminl: out/<V>_<plane>/{rr.json, sz_<card>.jsonl, map_<card>.json, d.json} -> tables.txt ; plus deform-tailframe's A / B (3891dbec35) for the LS4 and Beaver
import json, glob, os, hashlib
def ld(p):
    try: return json.loads(open(p).readline())
    except Exception: return None
br = lambda x: 'none' if x is None else '%.2f' % x
W = ['HB-HB', 'HF-S6TL', 'HF-S6TR', 'VX-S6TL', 'VX-S6TR', 'VX-TPB', 'VX-TPT']
out = []; P = out.append; res = {}
for tag, plane, card in [('ls4', 'LS4', 'ls4_2026-11'), ('beaver', 'Beaver', 'beaver_2026-12-04')]:
    P('=' * 30 + ' ' + plane)
    for V in ['B', 'E', 'F']:
        T = 'out/%s_%s' % (V, tag)
        if not os.path.isdir(T): continue
        r, s, d = ld(T + '/rr.json'), ld(T + '/sz_%s.jsonl' % card), ld(T + '/d.json')
        if not (r and s and d) or 'err' in s: P(' %s: NO VERDICT (rr %s sz %s d %s)' % (V, bool(r), bool(s), bool(d))); continue
        rd = s['rounds']; U, Z = d['unsized'], d['sized']
        mp = open(T + '/map_%s.json' % card, 'rb').read(); res[(tag, V)] = dict(s=s, d=d, r=r, map=hashlib.sha256(mp).hexdigest()[:16])
        rises = [x['k'] for i, x in enumerate(rd) if i and x['under'] > rd[i - 1]['under']]
        P(' %s (%s): beams %d; certificate unconverged at round 0 (unsized, rr.js): %s' % (V, ', '.join('%s=%s' % (k, v) for k, v in r['rules'].items() if k.startswith('tailRoot')), r['nBeams'],
          ', '.join('%s (conv %.4f res %.2f)' % (k, x['conv'], x['res']) for k, x in (r['unconv'] or {}).items()) or 'none'))
        P('    unconv per round (probe) %s; under per round %s%s; stillUnder %d' % ([x['unconv'] for x in rd], [x['under'] for x in rd], ('  <-- RISES at round ' + ','.join(map(str, rises))) if rises else '', s.get('stillUnder', 0)))
        P('    empty0 %.2f -> empty1 %.2f kg (%+.2f); sized %d; kgByClass %s' % (s['empty0'], s['empty1'], s['empty1'] - s['empty0'], s['sized'], s['kgByClass']))
        P('    atCap %d %s' % (len(s.get('atCap') or []), s.get('atCap') or ''))
        if s.get('stillUnder'): P('    worst of the last round %s' % rd[-1].get('worst'))
        for nm, x in (('unsized', U), ('sized', Z)):
            fb = x.get('firstBreak')
            P('    %-7s ult %.2f | first break %s | %s (lets go %s) | first broken %s' % (nm, x['ult'], br(x.get('breakAt')), x['verdict'], br(x.get('brokeAt')), ('%s b%d %s %s %s' % (fb['tags'], fb['beam'], fb['cls'], fb['seam'], fb['how'])) if fb else 'none'))
        mx = lambda t: max([m['r'] for m in r['members'] if m['tags'] == t] or [0])
        P('    watched asks, max r unsized: ' + '  '.join('%s %.2f' % (t, mx(t)) for t in W if any(m['tags'] == t for m in r['members'])))
        P('    members past 1 unsized: %d; the top 12: %s' % (r['over'], ', '.join('%s %.2f (%s/%s)' % (m['tags'], m['r'], m['byT'], m['byC']) for m in r['members'][:12])))
    b, e = res.get((tag, 'B')), res.get((tag, 'E'))
    if b and e:
        same = b['map'] == e['map'] and b['s']['empty0'] == e['s']['empty0'] and b['s']['empty1'] == e['s']['empty1'] and [x['under'] for x in b['s']['rounds']] == [x['under'] for x in e['s']['rounds']] and b['d']['sized'].get('breakAt') == e['d']['sized'].get('breakAt') and b['d']['unsized'].get('breakAt') == e['d']['unsized'].get('breakAt')
        P(' E vs B on this commit: map sha %s vs %s -> %s' % (e['map'], b['map'], 'IDENTICAL (map, empty0/1, under per round, first breaks)' if same else 'DIFFERENT'))
        res[(tag, 'same')] = same
open('tables.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
