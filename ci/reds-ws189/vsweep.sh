#!/bin/bash
# REDS probe (never to land): build this tree, then GATE OBSTACLE under each side-law variant. Usage (repo root): OUT=ci/<id> bash ci/reds-ws189/vsweep.sh
set -u; R=$(pwd); O="$R/$OUT"; mkdir -p "$O"
(cd flyDiy && node tools/build.js > "$O/build.log" 2>&1); echo "build exit $?" >> "$O/sweep.txt"
for V in 0 1 2 3 4 5 6; do
  (cd flyDiy && WS189V=$V WS189OUT="$O/trace.txt" NODE_OPTIONS="--require=$R/ci/reds-ws189/ws189v.js" timeout 900 node tools/_obstacle_check.js > "$O/V$V.log" 2>&1); r=$?
  echo "V$V exit $r | $(grep -E 'beam: no hull|bow: no hull|neither rebounds|wall throws it back|beam: it stays upright|beam: the lower wing' "$O/V$V.log" | tr -s ' ' | cut -c1-120 | tr '\n' ' ')" >> "$O/sweep.txt"
done
git checkout -q -- flyDiy; echo "END 0" >> "$O/sweep.txt"
