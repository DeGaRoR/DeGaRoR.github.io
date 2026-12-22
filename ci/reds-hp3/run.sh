#!/bin/bash
# REDS (never to land): DMGFABRIC, POD, DMGSKINGPU on this tree at the default AEROSTEP (3), at K=1 (the old stepping) and
# DMGSKINGPU at K=2. Usage from the repo root: OUT=ci/<id> bash ci/reds-hp3/run.sh
OUT=${OUT:-ci/reds-hp3-out}; mkdir -p "$OUT"; PRE=$(pwd)/ci/reds-hp3/aerok.js
cd flyDiy
for K in default 1 2; do
  G=DMGFABRIC,POD,DMGSKINGPU; [ $K = 2 ] && G=DMGSKINGPU
  if [ $K = default ]; then E=""; else E="AEROK=$K NODE_OPTIONS=--require=$PRE"; fi
  echo "== K=$K $(date -u +%T) $G" >> "../$OUT/run.log"
  env $E node tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > "../$OUT/k$K.log" 2>&1; echo "K=$K exit $?" >> "../$OUT/run.log"
  grep -E "^GATE |GATE [A-Z]+: " "../$OUT/k$K.log" | sort -u >> "../$OUT/run.log"
done
echo "END $(date -u +%T)" >> "../$OUT/run.log"
