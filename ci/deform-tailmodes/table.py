# table.py - deform-tailmodes: the fleet table from fleet.jsonl (+ plane_lists names), sorted by (a)'s Hz. python3 table.py <plane_lists.json>
import json, sys, statistics as st
L = json.load(open(sys.argv[1]))['planes']; name = {p['file']: (i, p.get('name', '')) for i, p in enumerate(L) if p.get('file')}
VAL = ['builds/cub_2026-09-20_corrected.json', 'builds/jodel_2026-09-20_corrected.json', 'builds/cessna172r_2026-11-08.json', 'builds/candidates/dc3_2026-10.json',
       'builds/candidates/stearman_2026-10.json', 'builds/candidates/camel_2026-10.json', 'builds/candidates/tigermoth_2026-10.json', 'builds/archaeopteryx_2026-11-10.json',
       'builds/candidates/pc6_drafting_2026-11-11.json']
R = [json.loads(l) for l in open('fleet.jsonl')]
key = lambda r: (r['tail1'] is None, r['tail1']['hz'] if r['tail1'] else 1e9)
R.sort(key=key)
fm = lambda x, n=2: '-' if x is None else f'{x:.{n}f}'
out = ['MARK: V = the validated set, P = builds/player/* (the user\'s). (a) = the lowest mode <= 40 Hz with >= 50 % of its strain energy in cls tail (stab + fin + fittings);',
       'tail1/tail2 = Hz shape (tail share); fittings = n / kg (A x L x rho) for the stab and the fin; VD m/s; wash = mean st.wash on the stab (stab/vtail strips) / fin strips;',
       'engines = spec mounts; prop ahead = an engine forward of the tail (x); b = stab semichord at mid-span (m); max = the most tail-heavy mode when no (a).', '',
       'row | mark | name | file | tail1 | tail2 | stab fittings | fin fittings | VD | stab wash / fin wash | engines | prop ahead | b | first elastic Hz | (no (a): most tail-heavy)']
for r in R:
    i, nm = name.get(r['file'], ('?', ''))
    mk = 'V' if r['file'] in VAL else ('P' if r['file'].startswith('builds/player/') else '')
    t = lambda m: '-' if not m else f"{m['hz']:.2f} {m['shape']} ({100*m['tail']:.0f}%)"
    tm = r.get('tailMax'); tmx = f"{tm['hz']:.2f} Hz tail {100*tm['tail']:.0f}%" if (not r['tail1'] and tm) else ''
    out.append(f"{i} | {mk} | {nm} | {r['file']} | {t(r['tail1'])} | {t(r['tail2'])} | {r['fit']['stab']['n']} / {r['fit']['stab']['kg']:.3f} | {r['fit']['fin']['n']} / {r['fit']['fin']['kg']:.3f} | {fm(r['VD'],1)} | {fm(r['stabWash'])} / {fm(r['finWash'])} | {r['engines']} | {'yes' if r.get('propAheadOfTail') else 'no'} | {fm(r['stabSemichord'],3)} | {fm(r['firstHz'])} | {tmx}")
hz = [r['tail1']['hz'] for r in R if r['tail1']]
val = [r['tail1']['hz'] for r in R if r['tail1'] and r['file'] in VAL]
mn = min((r for r in R if r['tail1']), key=lambda r: r['tail1']['hz'])
out += ['', f"STATS: {len(R)} builds; with a tail mode <= 40 Hz: {len(hz)}; min {min(hz):.2f} Hz ({mn['file']}), median {st.median(hz):.2f} Hz; validated {len(val)}/9: {min(val):.2f}-{max(val):.2f} Hz",
        'validated: ' + '; '.join(f"{name[r['file']][1]} {t(r['tail1'])}" for r in R if r['file'] in VAL),
        'no tail mode <= 40 Hz: ' + '; '.join(f"{name.get(r['file'],('?',''))[1]} ({r['file']})" for r in R if not r['tail1'])]
open('table.txt', 'w').write('\n'.join(out) + '\n'); print('\n'.join(out[-3:]))
json.dump({'min': [min(hz), mn['file']], 'median': st.median(hz), 'val': [min(val), max(val)]}, open('stats.json', 'w'))
