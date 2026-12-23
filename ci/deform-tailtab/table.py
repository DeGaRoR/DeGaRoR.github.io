# table.py - deform-tailtab: table.md and summary numbers from tailtab.jsonl (rows harsh / reg per build) and real.json
# (real empty: tools/real_refs.js PLANES[x].file -> REFS[PLANES[x].ref].empty; real_refs has no 'facts' field)
import json, sys
T = '/tmp/claude-0/s/234689479037/scratchpad/ttr/'
rows = [json.loads(l) for l in open(T + 'tailtab.jsonl') if l.strip()]
real = json.load(open(T + 'real.json'))
order = [l.strip() for l in open(T + 'builds.txt') if l.strip()]
by = {}
for r in rows: by.setdefault(r['file'], {})[r['tc']] = r
f2 = lambda x: '-' if x is None else ('%.2f' % x)
W = lambda r: '; '.join('%s %s (%s) r %.2f by %s' % (w[0], w[1], w[2], w[3], w[4]) for w in (r.get('worst') or [])[:3]) or '-'
out = ['# deform-tailtab: the elevator\'s sizing case, harsh vs reg (side 0e33bac1e5)', '',
       'The sizing mass is an ESTIMATE (each under-built member\'s section grown by its ratio; rho from E\'s nearest material).',
       'Real empty: tools/real_refs.js PLANES[x].file -> REFS[PLANES[x].ref].empty (real_refs has no facts.empty field; matched by the build file path).', '',
       '| build | empty kg | harsh: n under / tail n / sizing kg (tail kg) | reg: n under / tail n / sizing kg (tail kg) / stick.n | delta sizing harsh-reg kg | empty+harsh | empty+reg | real empty | certS harsh / reg | unconv harsh / reg |',
       '|---|---|---|---|---|---|---|---|---|---|']
tot = {'val': [0, 0], 'pl': [0, 0]}; stickB = 0; worst = []
for f in order:
    d = by.get(f, {}); h, g = d.get('harsh', {}), d.get('reg', {})
    grp = 'pl' if f.startswith('builds/player/') else 'val'
    if 'err' in h or 'err' in g or not h or not g:
        out.append('| %s | ERR | harsh: %s | reg: %s | | | | | | |' % (f, h.get('err', 'ok' if h else 'no row'), g.get('err', 'ok' if g else 'no row'))); continue
    st = g.get('stick'); sn = (st.get('n') if isinstance(st, dict) and 'n' in st else (len(st) if isinstance(st, (list, dict)) else 0)) if st else 0
    if sn: stickB += 1
    tot[grp][0] += h['dmKg']; tot[grp][1] += g['dmKg']
    rr = real.get(f); re_ = rr['empty'] if rr else None
    out.append('| %s | %s | %d / %d / %s (%s) | %d / %d / %s (%s) / %s | %s | %s | %s | %s | %s / %s | %d / %d |' % (
        f, f2(h['empty']), h['n'], h['nTail'], f2(h['dmKg']), f2(h['dmTailKg']), g['n'], g['nTail'], f2(g['dmKg']), f2(g['dmTailKg']), sn,
        f2(h['dmKg'] - g['dmKg']), f2(h['empty'] + h['dmKg']), f2(g['empty'] + g['dmKg']), '-' if re_ is None else re_, h['certS'], g['certS'], h['unconv'], g['unconv']))
    worst.append('- %s: harsh: %s | reg: %s' % (f, W(h), W(g)))
out += ['', 'The worst 3 members per case (beam, end tags, class, ratio, governing case):'] + worst
out += ['', 'stick (reg) raw per build:'] + ['- %s: %s' % (f, json.dumps(by.get(f, {}).get('reg', {}).get('stick'))[:400]) for f in order]
open(T + 'table.md', 'w').write('\n'.join(out) + '\n')
print('DONE deform-tailtab: validated + sizing harsh %.2f kg total vs reg %.2f kg total; user planes harsh %.2f kg vs reg %.2f kg; stick warnings reg %d builds' % (tot['val'][0], tot['val'][1], tot['pl'][0], tot['pl'][1], stickB))
