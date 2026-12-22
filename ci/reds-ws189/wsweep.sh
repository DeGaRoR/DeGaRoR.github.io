#!/bin/bash
# REDS probe (never to land): build, then GATE OBSTACLE's wall row for each side-law variant VS and wall-hold throttle TS
# (the row holds 0.35 against the wall). Usage (repo root): OUT=ci/<id> VS="0 1" TS="0.3 0.35" bash ci/reds-ws189/wsweep.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
(cd flyDiy && node tools/build.js > "$O/build.log" 2>&1); echo "build exit $?" >> "$O/sweep.txt"
sed "s/sim.ctl.thr = 0.35;/sim.ctl.thr = +(process.env.WALLTHR || 0.35);/" flyDiy/tools/_obstacle_check.js > flyDiy/tools/_obst_probe.js
grep -c "process.env.WALLTHR" flyDiy/tools/_obst_probe.js >> "$O/sweep.txt"
for V in $VS; do for T in $TS; do
  (cd flyDiy && WALLTHR=$T WS189V=$V WS189OUT="$O/trace.txt" NODE_OPTIONS="--require=$R/ci/reds-ws189/ws189v.js" timeout 900 node tools/_obst_probe.js > "$O/V${V}_T$T.log" 2>&1); r=$?
  echo "V$V T$T exit $r | $(grep -E 'neither rebounds|wall throws it back' "$O/V${V}_T$T.log" | grep -oE '^ *(ok|FAIL)|[0-9.]+ m/s into / off|worst speed back [0-9.]+' | tr -s ' ' | tr '\n' ' ')" >> "$O/sweep.txt"
done; done
rm -f flyDiy/tools/_obst_probe.js; git checkout -q -- flyDiy; echo "END 0" >> "$O/sweep.txt"
