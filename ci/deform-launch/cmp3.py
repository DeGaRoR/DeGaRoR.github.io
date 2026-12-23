# cmp3.py - deform-launch 3): out/cd_lf (F) vs out/cd_sz (B): per file, Ft / Fc identical? else the max |dFt| (and |dFc|) member, its tags, the case on F
import json, glob, base64, struct
def load(d):
    R = {}
    for p in glob.glob(d + '/*.jsonl'):
        for l in open(p):
            l = l.strip()
            if l: r = json.loads(l); R[r['file']] = r
    return R
F, B = load('out/cd_lb'), load('old_25f9e55a83/out/cd_sz')   # B = 68ffa3a9a6, unchanged: its census from the old run is reused
def arr(s):
    b = base64.b64decode(s); return list(struct.unpack('<%dd' % (len(b) // 8), b))
movers, same, errs, missing = [], [], [], []
for f in sorted(set(F) | set(B)):
    if f not in F or f not in B: missing.append(f + (' (no F)' if f not in F else ' (no B)')); continue
    a, b = F[f], B[f]
    if 'err' in a or 'err' in b: errs.append('%s: F %s | B %s' % (f, a.get('err', 'ok'), b.get('err', 'ok'))); continue
    fa, fb, ca, cb = arr(a['Ft']), arr(b['Ft']), arr(a['Fc']), arr(b['Fc'])
    if fa == fb and ca == cb: same.append(f); continue
    dT = [abs(x - y) for x, y in zip(fa, fb)]; dC = [abs(x - y) for x, y in zip(ca, cb)]
    iT = max(range(len(dT)), key=lambda i: dT[i]); iC = max(range(len(dC)), key=lambda i: dC[i])
    movers.append({ 'file': f, 'cat': a['cat'], 'towHook': a['towHook'], 'nMovedT': sum(1 for x in dT if x > 0), 'nMovedC': sum(1 for x in dC if x > 0),
        'maxdFt': '%s beam %d: %.3f -> %.3f kN (F case %s)' % (a['tags'][iT], iT, fb[iT] / 1e3, fa[iT] / 1e3, a['names'][a['byT'][iT]]),
        'maxdFc': '%s beam %d: %.3f -> %.3f kN (F case %s)' % (a['tags'][iC], iC, cb[iC] / 1e3, ca[iC] / 1e3, a['names'][a['byC'][iC]]),
        'launchCases': [x for x in a['names'] if x.startswith(('tow581', 'winch', 'hook'))][:3], 'msF': a['ms'], 'msB': b['ms'] })
hooked = [f for f in F if 'err' not in F[f] and (F[f]['towHook'] or F[f]['cat'] == 'sailplane')]
out = ['files compared %d: identical %d, movers %d, errors %d, missing %d' % (len(same) + len(movers), len(same), len(movers), len(errs), len(missing))]
out.append('hooked or sailplane on F (refs.towHook or category sailplane): %d: %s' % (len(hooked), ', '.join(sorted(hooked))))
out.append('movers NOT hooked/sailplane: ' + (', '.join(m['file'] for m in movers if m['file'] not in hooked) or 'none'))
out.append('hooked/sailplane that did NOT move: ' + (', '.join(f for f in hooked if f in same) or 'none'))
for m in movers: out.append('MOVER %s [%s, towHook %s] members moved Ft %d / Fc %d | max dFt %s | max dFc %s' % (m['file'], m['cat'], m['towHook'], m['nMovedT'], m['nMovedC'], m['maxdFt'], m['maxdFc']))
out += ['ERROR ' + e for e in errs] + ['MISSING ' + x for x in missing]
msF = sum(F[f]['ms'] for f in same + [m['file'] for m in movers]); msB = sum(B[f]['ms'] for f in same + [m['file'] for m in movers])
out.append('cert time, all compared files: F %.0f s vs B %.0f s (x%.3f); movers only: x%.3f' % (msF / 1e3, msB / 1e3, msF / msB, sum(m['msF'] for m in movers) / max(1, sum(m['msB'] for m in movers))))
open('fleet.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out))
