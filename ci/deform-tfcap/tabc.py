# tabc.py - deform-tfcap: out/<V>_<plane>/ -> tables.txt, with the references: LS4 E and Beaver E from ../deform-tfminl/out (same commit), C172 E here,
# deform-tailframe's B (3891dbec35) for the Beaver and C172 (as the job asks)
import json, os, glob
def ld(p):
    try: return json.loads(open(p).readline())
    except Exception: return None
br = lambda x: 'none' if x is None else '%.2f' % x
W = ['VX-S6TL', 'VX-S6TR', 'HF-S6TL', 'HF-S6TR', 'VX-S7TL', 'VX-S7TR', 'VX-TPB', 'VX-TPT', 'HB-HB']
PL = [('ls4', 'LS4', 'ls4_2026-11', ['E', 'G', 'H', 'I', 'J']), ('beaver', 'Beaver', 'beaver_2026-12-04', ['E', 'H', 'I']), ('cessna172r', 'C172R', 'cessna172r_2026-11-08', ['E', 'H', 'I'])]
def src(tag, V):
    for base in ['out', '../deform-tfminl/out']:
        T = '%s/%s_%s' % (base, V, tag)
        if os.path.isdir(T): return T
out = []; P = out.append; head = {}
for tag, name, card, VS in PL:
    P('=' * 30 + ' ' + name); e0 = None
    tb = ld('../deform-tailframe/out/B/sz_%s.jsonl' % card); tbd = ld('../deform-tailframe/out/B/d_%s.json' % card)
    if tb and tbd: P(' ref deform-tailframe B (3891dbec35, tailRootFrame=1, no minL): empty0 %.2f -> %.2f (%+.2f); under %s; atCap %d; stillUnder %d; first break unsized %s sized %s; lets go %s / %s' % (tb['empty0'], tb['empty1'], tb['empty1'] - tb['empty0'], [x['under'] for x in tb['rounds']], len(tb.get('atCap') or []), tb.get('stillUnder', 0), br(tbd['unsized'].get('breakAt')), br(tbd['sized'].get('breakAt')), br(tbd['unsized'].get('brokeAt')), br(tbd['sized'].get('brokeAt'))))
    for V in VS:
        T = src(tag, V)
        if not T: continue
        r, s, d = ld(T + '/rr.json'), ld(T + '/sz_%s.jsonl' % card), ld(T + '/d.json')
        fl = open(T + '/flags.txt').read().strip() if os.path.exists(T + '/flags.txt') else 'tailRootFrame=1 tailRootFrameMinL=0.2 (deform-tfminl)'
        if not (r and s and d) or 'err' in s: P(' %s: NO VERDICT YET / FAILED (rr %s sz %s d %s) [%s]' % (V, bool(r), bool(s), bool(d), T)); continue
        rd = s['rounds']; U, Z = d['unsized'], d['sized']
        if V == 'E': e0 = s['empty0']
        rises = [x['k'] for i, x in enumerate(rd) if i and x['under'] > rd[i - 1]['under']]
        P(' %s [%s] (%s)' % (V, fl.replace('--rule=', '').replace('tailRootFrame=1 tailRootFrameMinL=0.2', 'E'), T))
        P('    beams %d; unconv round 0 (rr) %s; unconv per round %s; under per round %s%s; stillUnder %d' % (r['nBeams'], ', '.join('%s(conv %.4f res %.2f)' % (k, x['conv'], x['res']) for k, x in (r['unconv'] or {}).items()) or 'none', [x['unconv'] for x in rd], [x['under'] for x in rd], ('  <-- RISES at round ' + ','.join(map(str, rises))) if rises else '', s.get('stillUnder', 0)))
        P('    empty0 %.2f%s -> empty1 %.2f kg (%+.2f); sized %d; kgByClass %s' % (s['empty0'], (' (box depth alone vs E %+.2f kg)' % (s['empty0'] - e0)) if e0 is not None and V != 'E' else '', s['empty1'], s['empty1'] - s['empty0'], s['sized'], s['kgByClass']))
        P('    atCap %d %s' % (len(s.get('atCap') or []), s.get('atCap') or ''))
        if s.get('stillUnder'): P('    worst of the last round %s' % rd[-1].get('worst'))
        for nm, x in (('unsized', U), ('sized', Z)):
            fb = x.get('firstBreak')
            P('    %-7s ult %.2f | first break %s | %s (lets go %s) | first broken %s' % (nm, x['ult'], br(x.get('breakAt')), x['verdict'], br(x.get('brokeAt')), ('%s b%d %s %s %s' % (fb['tags'], fb['beam'], fb['cls'], fb['seam'], fb['how'])) if fb else 'none'))
        mx = lambda t: max([m['r'] for m in r['members'] if m['tags'] == t] or [0])
        P('    watched asks, max r unsized: ' + '  '.join('%s %.2f' % (t, mx(t)) for t in W if any(m['tags'] == t for m in r['members'])) + ' ; members past 1: %d' % r['over'])
        head[(tag, V)] = (Z.get('breakAt'), len(s.get('atCap') or []), s.get('stillUnder', 0), s['empty1'] - s['empty0'], [x['unconv'] for x in rd], mx('VX-S6TL'))
open('tables.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
json.dump({'%s_%s' % k: v for k, v in head.items()}, open('head.json', 'w'))
