#!/bin/bash
# REDS probe (never to land): build, then the bow/beam drift rows of GATE OBSTACLE for each side-law variant VS and drift speed DS.
# Usage (repo root): OUT=ci/<id> VS="0 1" DS="1.0 1.5" bash ci/reds-ws189/dsweep.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
(cd flyDiy && node tools/build.js > "$O/build.log" 2>&1); echo "build exit $?" >> "$O/sweep.txt"
sed "s/const q = drift(mode, 1.5);/const q = drift(mode, +(process.env.DRIFT || 1.5));/" flyDiy/tools/_obstacle_check.js > flyDiy/tools/_obst_probe.js
grep -c "process.env.DRIFT" flyDiy/tools/_obst_probe.js >> "$O/sweep.txt"
for V in $VS; do for D in $DS; do
  (cd flyDiy && DRIFT=$D WS189V=$V WS189OUT="$O/trace.txt" NODE_OPTIONS="--require=$R/ci/reds-ws189/ws189v.js" timeout 900 node tools/_obst_probe.js > "$O/V${V}_D$D.log" 2>&1); r=$?
  echo "V$V D$D exit $r | $(grep -E '(bow|beam): no hull' "$O/V${V}_D$D.log" | grep -oE '^ *(ok|FAIL) +(bow|beam)|footprint [^,]*' | tr -s ' ' | tr '\n' ' ')" >> "$O/sweep.txt"
done; done
rm -f flyDiy/tools/_obst_probe.js; git checkout -q -- flyDiy; echo "END 0" >> "$O/sweep.txt"
