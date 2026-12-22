#!/bin/bash
# REDS probe (never to land): build, then the whole GATE OBSTACLE under V7 (the side spring = K x KTn, capped at KGn) for each
# factor KS and drift speed DS, with the depth trace. Usage (repo root): OUT=ci/<id> KS="1.25 1.5" DS="1.0 1.5" bash ci/reds-ws189/ksweep.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
(cd flyDiy && node tools/build.js > "$O/build.log" 2>&1); echo "build exit $?" >> "$O/sweep.txt"
sed "s/const q = drift(mode, 1.5);/const q = drift(mode, +(process.env.DRIFT || 1.5));/" flyDiy/tools/_obstacle_check.js > flyDiy/tools/_obst_probe.js
grep -c "process.env.DRIFT" flyDiy/tools/_obst_probe.js >> "$O/sweep.txt"
WV=${WV:-7}; for K in $KS; do for D in $DS; do
  (cd flyDiy && DRIFT=$D WS189V=$WV WS189K=$K WS189OUT="$O/trace.txt" NODE_OPTIONS="--require=$R/ci/reds-ws189/ws189v.js" timeout 900 node tools/_obst_probe.js > "$O/V${WV}_K${K}_C${WS189C:-1}_P${WS189P:-0}_D$D.log" 2>&1); r=$?
  echo "V$WV K$K C${WS189C:-1} P${WS189P:-0} D$D exit $r | $(grep -E '^ *FAIL' "$O/V${WV}_K${K}_C${WS189C:-1}_P${WS189P:-0}_D$D.log" | cut -c1-90 | tr '\n' '|') wall: $(grep -E 'neither rebounds' "$O/V${WV}_K${K}_C${WS189C:-1}_P${WS189P:-0}_D$D.log" | grep -oE '[0-9.]+ m/s into / off')" >> "$O/sweep.txt"
done; done
rm -f flyDiy/tools/_obst_probe.js; git checkout -q -- flyDiy; echo "END 0" >> "$O/sweep.txt"
