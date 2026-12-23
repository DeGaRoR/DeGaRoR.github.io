# tab.py - deform-sizing 2)-4): the tables from out/sz_*.jsonl -> tables.txt
import json, glob, re
REAL = {}
for l in open('out/real_empty.txt'):
    f = l.split()[0]; m = re.search(r'empty=([\d.]+)', l); REAL[f] = float(m.group(1)) if m else None
VAL = list(REAL.keys())
recs = []
for p in sorted(glob.glob('out/sz_*.jsonl')):
    for l in open(p):
        l = l.strip()
        if l: recs.append(json.loads(l))
recs.sort(key=lambda r: (r['file'] not in VAL, VAL.index(r['file']) if r['file'] in VAL else r['file']))
out = []; P = out.append
tot = {'val': [0, 0], 'user': [0, 0]}; over3 = []; under = []; certf = []; anomalies = []
for r in recs:
    f = r['file']; v = f in VAL
    P('=' * 100); P(f + ('  [validated]' if v else '  [user]'))
    if 'err' in r: P('  ERROR: ' + r['err']); anomalies.append(f + ': ERROR ' + r['err']); continue
    e0, e1 = r['empty0'], r['empty1']; d = e1 - e0
    tot['val' if v else 'user'][0] += d; tot['val' if v else 'user'][1] += e0
    P('  empty %.2f -> %.2f kg  (+%.2f kg, +%.2f %%)   sized members %d   wall %.0f s' % (e0, e1, d, 100 * d / e0, r['sized'], r['ms'] / 1000))
    P('  kgByClass ' + ', '.join('%s +%.2f' % (k, x) for k, x in r['kgByClass'].items()) + '  (each class alone; sum %.2f vs total %.2f)' % (sum(r['kgByClass'].values()), d))
    for rd in r['rounds']:
        s = '  round %d: under %d, certMs %d, unconv %d' % (rd['k'], rd['under'], rd['certMs'], rd['unconv'])
        if 'mapped' in rd: s += ', mapped %d hit %d' % (rd['mapped'], rd['hit'])
        if 'mapped' in rd and rd['hit'] < rd['mapped']: s += '  <-- HIT BELOW MAPPED'; anomalies.append('%s round %d: "mapped": %d, "hit": %d' % (f, rd['k'], rd['mapped'], rd['hit']))
        P(s)
    c0 = r['rounds'][0]['certMs']; cl = r['rounds'][-1]['certMs']; tc = sum(x['certMs'] for x in r['rounds'])
    certf.append(tc / c0 if c0 else None)
    P('  cert time: round 0 %d ms, all rounds %d ms (x%.2f of one certificate)' % (c0, tc, tc / c0 if c0 else 0))
    P('  stillUnder %d; atCap %d%s' % (r['stillUnder'], len(r['atCap']), (': ' + '; '.join('%s %s %.2f %s' % tuple(x) for x in r['atCap'][:8]) + (' ...' if len(r['atCap']) > 8 else '')) if r['atCap'] else ''))
    if r['stillUnder']: under.append(f)
    P('  destroy %s -> %s' % (r['destroy0'], r['destroy1']))
    P('  worst 5 of round 0: ' + '; '.join('%s %s r %.2f by %s' % tuple(x) for x in r['rounds'][0]['worst']))
    if v:
        re_ = REAL[f]
        if re_:
            pct = 100 * (e1 - re_) / re_; flag = pct > 3
            P('  REALBAND empty %.0f kg: empty0 %+.1f %%, empty1 %+.1f %%%s' % (re_, 100 * (e0 - re_) / re_, pct, '  <-- OVER REAL + 3 %' if flag else ''))
            if flag: over3.append('%s (%.0f vs %.0f, %+.1f %%)' % (f.split('/')[-1].replace('.json', ''), e1, re_, pct))
for f in VAL:
    if not any(r['file'] == f for r in recs): P('MISSING (no record): ' + f); anomalies.append('no record: ' + f)
P('=' * 100)
P('TOTALS: validated +%.2f kg (+%.2f %% of %.1f); user +%.2f kg (+%.2f %% of %.1f)' % (tot['val'][0], 100 * tot['val'][0] / max(1, tot['val'][1]), tot['val'][1], tot['user'][0], 100 * tot['user'][0] / max(1, tot['user'][1]), tot['user'][1]))
P('over real + 3 %: ' + (', '.join(over3) or 'none'))
P('still under at the cap: %d builds: %s' % (len(under), ', '.join(x.split('/')[-1] for x in under)))
cf = [x for x in certf if x]; P('cert time factor (all rounds / round 0): mean x%.2f, range x%.2f..x%.2f' % (sum(cf) / len(cf), min(cf), max(cf)) if cf else 'cert time: none')
P('anomalies (errors, hit < mapped): ' + ('\n  ' + '\n  '.join(anomalies) if anomalies else 'none'))
# 3) the ledgers
for key in ['cub_2026-09-20_corrected', 'cessna172r_2026-11-08']:
    r = next((x for x in recs if key in x['file']), None)
    if not r or 'ledger0' not in r: P('LEDGER ' + key + ': no record'); continue
    P('=' * 100); P('LEDGER %s (ledger0 -> ledger1, kg; payload rows excluded as in empty)' % r['file'])
    for k in r['ledger0']:
        a = r['ledger0'][k]; b = r.get('ledger1', {}).get(k)
        P('  %-40s %10.2f -> %10.2f%s' % (k, a, b if b is not None else float('nan'), '  (%+.2f)' % (b - a) if b is not None and abs(b - a) > 0.005 else ''))
    P('  %-40s %10.2f -> %10.2f' % ('SUM', sum(r['ledger0'].values()), sum(r.get('ledger1', {}).values())))
open('tables.txt', 'w').write('\n'.join(out) + '\n')
print('\n'.join(out[-12:]))
