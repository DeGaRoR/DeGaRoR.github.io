# tabd.py - deform-tfdef: out/<A|K>/<card>/{rr.json, sz_<card>.jsonl, map_<card>.json, d.json}, out/ties.txt, real_empty.txt -> tables.txt; GT_A / GT_K = the glider-trial LS4
import json, re, os
REAL = {}
for l in open('real_empty.txt'):
    f = l.split()[0]; m = re.search(r'empty=([\d.]+)', l); REAL[f] = float(m.group(1)) if m else None
TIES = {l.split(':')[0]: l.split(': ', 1)[1].strip() for l in open('out/ties.txt') if ':' in l}
files = [l.strip() for l in open('builds.txt') if l.strip()]
def ld(p):
    try: return json.loads(open(p).readline())
    except Exception: return None
br = lambda x: 'none' if x is None else '%.2f' % x
out = []; P = out.append; tot = {('val', 'A'): [0, 0, 0], ('val', 'K'): [0, 0, 0], ('user', 'A'): [0, 0, 0], ('user', 'K'): [0, 0, 0]}; heads = []; nov = []
def block(V, T, card, f, grp):
    r, s, d = ld(T + '/rr.json'), ld(T + '/sz_%s.jsonl' % card), ld(T + '/d.json')
    if not (r and s and d) or 'err' in s: P('  %s: NO VERDICT YET / FAILED (rr %s sz %s d %s)' % (V, bool(r), bool(s), bool(d))); nov.append(card + ' ' + V); return None
    rd = s['rounds']; U, Z = d['unsized'], d['sized']
    rises = [x['k'] for i, x in enumerate(rd) if i and x['under'] > rd[i - 1]['under']]
    P('  %s: beams %d; unconv round 0 (rr) %s; unconv per round %s; under per round %s%s; stillUnder %d' % (V, r['nBeams'], ', '.join('%s(conv %.4f res %.2f)' % (k, x['conv'], x['res']) for k, x in (r['unconv'] or {}).items()) or 'none', [x['unconv'] for x in rd], [x['under'] for x in rd], ('  <-- RISES at round ' + ','.join(map(str, rises))) if rises else '', s.get('stillUnder', 0)))
    P('     empty0 %.2f -> empty1 %.2f kg (%+.2f, %+.2f %%); sized %d; kgByClass %s' % (s['empty0'], s['empty1'], s['empty1'] - s['empty0'], 100 * (s['empty1'] - s['empty0']) / s['empty0'], s['sized'], s['kgByClass']))
    if REAL.get(f): re_ = REAL[f]; P('     REALBAND real empty %.0f kg: before %+.1f %%, after %+.1f %%%s' % (re_, 100 * (s['empty0'] - re_) / re_, 100 * (s['empty1'] - re_) / re_, '  <-- OVER REAL + 3 %' if (s['empty1'] - re_) / re_ > 0.03 else ''))
    P('     atCap %d %s' % (len(s.get('atCap') or []), s.get('atCap') or ''))
    if s.get('stillUnder'): P('     worst of the last round %s' % rd[-1].get('worst'))
    for nm, x in (('unsized', U), ('sized', Z)):
        fb = x.get('firstBreak')
        P('     %-7s ult %.2f | first break %s | %s (lets go %s) | first broken %s' % (nm, x['ult'], br(x.get('breakAt')), x['verdict'], br(x.get('brokeAt')), ('%s b%d %s %s %s' % (fb['tags'], fb['beam'], fb['cls'], fb['seam'], fb['how'])) if fb else 'none'))
    if grp: t = tot[(grp, V)]; t[0] += s['empty0']; t[1] += s['empty1']; t[2] += 1
    return dict(e0=s['empty0'], e1=s['empty1'], b0=U.get('breakAt'), b1=Z.get('breakAt'), g1=Z.get('brokeAt'), ult=Z['ult'], cap=len(s.get('atCap') or []), su=s.get('stillUnder', 0), u0=len(r['unconv'] or {}), up=[x['unconv'] for x in rd])
rows = []
for f in files:
    card = os.path.basename(f)[:-5]; grp = 'val' if f in REAL else 'user'
    P('== %s [%s]   ties: %s' % (f, 'validated' if grp == 'val' else 'user', TIES.get(f, '?')))
    a = block('A', 'out/A/' + card, card, f, grp); k = block('K', 'out/K/' + card, card, f, grp)
    if a and k:
        P('  K vs A: frame alone (empty0) %+.2f kg; sized kg %+.2f vs %+.2f; sized first break %s vs %s (ult %.2f); lets go %s vs %s; atCap %d vs %d; stillUnder %d vs %d; unconv round 0 %d vs %d, max per round %d vs %d' % (
          k['e0'] - a['e0'], k['e1'] - k['e0'], a['e1'] - a['e0'], br(k['b1']), br(a['b1']), a['ult'], br(k['g1']), br(a['g1']), k['cap'], a['cap'], k['su'], a['su'], k['u0'], a['u0'], max(k['up']), max(a['up'])))
        rows.append('%-40s sized 1st break A %s K %s (ult %.2f) | kg A %+.2f K %+.2f | atCap A %d K %d | stillUnder A %d K %d | unconv(max/round) A %d K %d' % (card, br(a['b1']), br(k['b1']), a['ult'], a['e1'] - a['e0'], k['e1'] - k['e0'], a['cap'], k['cap'], a['su'], k['su'], max(a['up']), max(k['up'])))
P('== GLIDER TRIAL: builds/candidates/ls4_2026-11.json on claude/deform-glidertrial 6922a4208e')
for V in ['GT_A', 'GT_K']:
    if os.path.isdir('out/' + V + '/ls4_2026-11'): block(V, 'out/' + V + '/ls4_2026-11', 'ls4_2026-11', None, None)
def g(k):
    e0, e1, c = tot[k]; return '+%.2f kg (%+.2f %%, %d)' % (e1 - e0, 100 * (e1 - e0) / e0 if e0 else 0, c)
H = 'validated A %s / K %s; user A %s / K %s%s' % (g(('val', 'A')), g(('val', 'K')), g(('user', 'A')), g(('user', 'K')), ('; NO VERDICT ' + ', '.join(nov)) if nov else '')
open('tables.txt', 'w').write(H + '\n\n' + '\n'.join(rows) + '\n\n' + '\n'.join(out) + '\n'); print(H); print('\n'.join(rows))
