# ci/deform-w4-stormlog/stormlog_stats.py <csv> [switch_t]: the wind's max / p99.9 (CG + 1 m and the fin's centroid), spikes
# (U > 23 m/s, or a rise > 10 m/s within 0.5 s = 10 rows), U above its mean + 15.2 m/s (the mean: the trailing 60 s, else
# all rows so far when under 60 s in), and the source tags: 'switch' within 1 s after the day's switch, 'hitch' within 0.5 s
# after a hitch row, else 'gusts' (the climate's gust generator: the day's mean is steady over a minute - logged day_kts/storm_I).
import csv, sys, math
rows = list(csv.DictReader(open(sys.argv[1])))
rows = [r for r in rows if r['cg_U'] not in ('NaN', 'nan', '')]
T = [float(r['t']) for r in rows]
evs = [(float(r['t']), r['ev']) for r in rows if r['ev']]
def pct(a, q):
    s = sorted(a); k = (len(s) - 1) * q; i = int(math.floor(k)); j = min(i + 1, len(s) - 1); return s[i] + (s[j] - s[i]) * (k - i)
def src(t):
    for te, e in evs:
        if 'switch' in e and 0 <= t - te <= 1.0: return 'switch'
        if 'hitch' in e and 0 <= t - te <= 0.5: return 'hitch'
    return 'gusts'
print('rows %d, t %.2f..%.2f s' % (len(rows), T[0], T[-1]))
for key in ('cg', 'fin'):
    U = [float(r[key + '_U']) for r in rows]
    imax = max(range(len(U)), key=lambda i: U[i])
    print('%s: U max %.2f m/s at t %.2f; p99.9 %.2f; p99 %.2f; mean %.2f' % (key, U[imax], T[imax], pct(U, 0.999), pct(U, 0.99), sum(U) / len(U)))
    spikes = []; i = 0
    while i < len(U):
        rise = max((U[i] - U[j] for j in range(max(0, i - 10), i)), default=0)
        if U[i] > 23 or rise > 10:
            j = i; pk = i
            while j + 1 < len(U) and (U[j + 1] > 23 or max((U[j + 1] - U[m] for m in range(max(0, j + 1 - 10), j + 1)), default=0) > 10): j += 1; pk = j if U[j] > U[pk] else pk
            spikes.append((T[i], T[j], U[pk], rise, src(T[i]))); i = j + 1
        else: i += 1
    print('%s spikes (> 23 m/s or > 10 m/s in 0.5 s): %d %s' % (key, len(spikes), '; '.join('t %.2f-%.2f peak %.2f rise %.2f %s' % s for s in spikes[:20])))
    over = []; 
    for i in range(len(U)):
        lo = T[i] - 60; w = [U[m] for m in range(i + 1) if T[m] >= lo]; mu = sum(w) / len(w)
        if U[i] > mu + 15.2: over.append((T[i], U[i], mu, src(T[i])))
    print('%s above trailing-60 s mean + 15.2 m/s: %d %s' % (key, len(over), '; '.join('t %.2f U %.2f mean %.2f %s' % o for o in over[:20])))
    g = [U[i] - sum(U[m] for m in range(i + 1) if T[m] >= T[i] - 60) / len([m for m in range(i + 1) if T[m] >= T[i] - 60]) for i in range(len(U))]
    k = max(range(len(g)), key=lambda i: g[i]); print('%s largest excess over the trailing-60 s mean: %.2f m/s at t %.2f (U %.2f, %s)' % (key, g[k], T[k], U[k], src(T[k])))
tp = [float(r['tie_pk']) for r in rows]; k = max(range(len(tp)), key=lambda i: tp[i])
print('tie share max %.4f at t %.2f (%s); cut pkB end %s; yields end %s breaks end %s; cg moved end %s m' % (tp[k], T[k], src(T[k]), rows[-1]['cut_pkB'], rows[-1]['yields'], rows[-1]['breaks'], rows[-1]['cg_moved_m']))
ang = [float(r['offNose_deg']) for r in rows]; print('wind from (deg off the nose, + = right): mean %.1f, min %.1f, max %.1f' % (sum(ang) / len(ang), min(ang), max(ang)))
