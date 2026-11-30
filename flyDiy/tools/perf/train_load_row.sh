#!/bin/bash
# train_load_row.sh - THE STANDING LOAD-TIME ROW OF A TRAIN (PERF-LEAD, 29 Nov 2026)
#
# The user, 29 Nov ~10:15: "it feels really long here, ensure we are constantly watching for regressions." Every train,
# before or right after its push, gets the SAME two cold loads and is compared with the last train's: a step up flags.
#
# What it runs: two cold loads of the plain address (garage first, the default Cub, the player's defaults), headed
# 5120x1440, through tools/perf/load_matrix.sh; Go pressed 160 s after the load (so the world's background build is whole).
# What it records, per load: the garage on screen (s), the world ready behind it (s, FLYDIY_LAB.gfS.ms), the programs, the
# pavement / island ground / slowest aircraft skin link (s). The median of the two goes on a line of the LEDGER (a CSV,
# one line per train) and is compared with the previous line:
#   FLAG when the garage is > 3 s later, or the world > 8 s later, than the last train's (the two loads of one build
#   differ by ~1 s and ~7 s: the 29 Nov pair) - then bisect the train's merges, starting with any that touch boot, world
#   build, shaders or src/viewer/app.js.
#
# BOX RULES: a GPU run. A0 names the slot; QUIET set (2 loads x ~4 min, ~10 min with the cooling); start on the clock:
#   bash D:/Dev/flydiy-notes/cpu_token.sh run <WHO> --gpu -- bash tools/perf/train_load_row.sh <train> <built parent dir>
# The built dir: the train's tree after `node tools/build.js`, copied out by
#   GATES=none LAB_DEST=<dir> bash tools/perf/lab_build.sh
# Ledger: $TLR_LEDGER (default D:/Dev/flydiy-notes/evidence/train-load-rows.csv). Evidence: <ledger dir>/train-load-<train>/.
# TLR_DRY=<a boot_perf log>: a dry run (load_matrix's LM_DRY): no lock, no Chrome, the parsing proved.
W="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$W" || exit 9
T=${1:?train name, e.g. L40R}; B=${2:?built parent dir}
LED=${TLR_LEDGER:-D:/Dev/flydiy-notes/evidence/train-load-rows.csv}; OUT="$(dirname "$LED")/train-load-$T"; mkdir -p "$OUT"
WHO=${TLR_WHO:-PERF-LEAD}; BL=/d/Dev/DeGaRoR.github.io/flyDiy/tools/perf/boxlock.sh
if [ -z "$TLR_DRY" ]; then
  trap 'bash $BL drop gpu $WHO' EXIT
  bash $BL take gpu $WHO "$WHO: train load row $T" || { echo "no gpu lock"; exit 3; }
fi
# THE AEROPLANE (29 Nov, the user: "realistic planes, like the Cessna T-RUEX"): the Cessna seeded in the working slot (boot_perf
# --seed-build); without it boot_perf's stock pin flew GEN_DEFAULT ('Garage Special') - the ledger's first row is that, context only
X="--rollout --rollout-watch 60 --rollout-secs 200 --seed-build ${TLR_BUILD:-builds/cessna172r_2026-11-08.json} --init-file tools/perf/init_longtasks.js"
printf 'LOAD_1 ; %s ; - ; new ; H5K ; %s\nLOAD_2 ; %s ; - ; new ; H5K ; %s\n' "$B" "$X" "$B" "$X" > "$OUT/rows.txt"
# TLR_XQ=<query>: ONE MORE cold load with that query (e.g. nearfirst=1&settle=near), printed beside the two, never in the ledger
[ -n "$TLR_XQ" ] && printf 'LOAD_X ; %s ; %s ; new ; H5K ; %s\n' "$B" "$TLR_XQ" "$X" >> "$OUT/rows.txt"
LM_DRY=$TLR_DRY LM_HELD=1 LM_NOTOK=1 LM_COOL=95 LM_AFTER=160 LM_SECS=420 LM_EST=60 bash tools/perf/load_matrix.sh "$OUT/rows.txt" "$OUT" 30 2>&1 | grep "server:\|NOT RUN\|FAILED\|^LOAD" | cut -c1-200
python -I - "$OUT" "$LED" "$T" "$B/flyDiy/version.json" "$TLR_XQ" <<'PY'
import io, json, sys, os, statistics as st
O, LED, T, VF = sys.argv[1:5]; XQ = sys.argv[5] if len(sys.argv) > 5 else ''
try: VER = json.load(io.open(VF, encoding='utf-8')).get('build') or '?'
except Exception: VER = '?'
rows = []
for r in ('LOAD_1', 'LOAD_2') + (('LOAD_X',) if XQ else ()):
    try:
        d = json.load(io.open(O + '/' + r + '.json', encoding='utf-8')); ev = d.get('evalOut'); ev = json.loads(ev) if isinstance(ev, str) else ev
        g = (ev or {}).get('gf') or {}; P = {}; lk = {}
        try:
            L = json.load(io.open(O + '/' + r + '.flightlog.json', encoding='utf-8'))
            for e in L['events']:
                if e[1] == 'prog' and len(e) > 3 and isinstance(e[3], dict): P[e[3]['n']] = e[3].get('own') or ''
            for e in L['events']:
                if e[1] == 'progready' and isinstance(e[3], list):
                    o = P.get(e[3][0], '')
                    for k, pre in (('pave', 'pavement / runways'), ('ground', 'terrain / island ground / fine'), ('skin', 'aircraft / skin')):
                        if o.startswith(pre): lk[k] = max(lk.get(k, 0), e[2] / 1000)
        except Exception: pass
        x = {'garage': (d.get('bootGone') or 0) / 1000, 'world': (g.get('ms') or 0) / 1000, 'progs': len(P),
             'pave': lk.get('pave', 0), 'ground': lk.get('ground', 0), 'skin': lk.get('skin', 0)}
        if r != 'LOAD_X': rows.append(x)   # (the extra load is printed, never in the ledger)
        print('%s garage %.1f s, world %.1f s, programs %d, links: pavement %.1f ground %.1f skin %.1f s' % ((r + (' ?' + XQ if r == 'LOAD_X' else ''),) + tuple(x[k] for k in ('garage', 'world', 'progs', 'pave', 'ground', 'skin'))))
    except Exception as e: print(r, 'no data:', e)
if not rows: print('NO ROW: nothing written to the ledger'); sys.exit(2)
m = {k: st.median([x[k] for x in rows]) for k in rows[0]}
prev = None
if os.path.exists(LED):
    L = [l.rstrip('\n').split(',') for l in io.open(LED, encoding='utf-8') if l.strip() and not l.startswith('train,') and 'context' not in l.split(',')[0]]
    if L: prev = L[-1]
line = '%s,%s,%.1f,%.1f,%d,%.1f,%.1f,%.1f,%d' % (T, VER.strip(), m['garage'], m['world'], m['progs'], m['pave'], m['ground'], m['skin'], len(rows))
new = not os.path.exists(LED)
with io.open(LED, 'a', encoding='utf-8') as f:
    if new: f.write('train,build,garage_s,world_s,programs,pavement_link_s,ground_link_s,skin_link_s,loads\n')
    f.write(line + '\n')
print('LEDGER +', line)
if prev:
    dg, dw = m['garage'] - float(prev[2]), m['world'] - float(prev[3])
    flag = dg > 3 or dw > 8
    print('%s against %s: garage %+.1f s, world %+.1f s -> %s' % (T, prev[0], dg, dw, 'FLAG: A STEP UP - bisect the train\'s merges' if flag else 'no step up'))
else: print('the first line of the ledger: nothing to compare with')
PY
