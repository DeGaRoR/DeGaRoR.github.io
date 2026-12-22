#!/bin/bash
# REDS (never to land): hp-test-3's pinned gates at the default AEROSTEP and at K=1 (the old stepping, forced by the
# aerok.js preload), plus the references on this core. Usage (repo root): OUT=ci/<id> bash ci/reds-hp3/run3.sh
OUT=${OUT:-ci/reds-hp3t}; mkdir -p "$OUT"; R=$(pwd); PRE=$R/ci/reds-hp3/aerok.js
G=${G:-DMGFABRIC,POD,DMGSKINGPU,STOL,DMGWRECK,DMGDRIVE,DMGPAGEW}; RG=${RG:-run_gates.js}
cd flyDiy
[ "$BUILD" = 1 ] && { node tools/build.js > "$R/$OUT/build.log" 2>&1; echo "build exit $? $(grep -o "build [0-9a-f]\{12\}" "$R/$OUT/build.log" | tail -1)" >> "$R/$OUT/run.log"; }
for K in ${KS:-default 1}; do
  if [ $K = default ]; then E=""; else E="AEROK=1 NODE_OPTIONS=--require=$PRE"; fi
  echo "== K=$K $(date -u +%T) $G" >> "$R/$OUT/run.log"
  env $E node tools/$RG --no-build --jobs=2 --verbose --only=$G > "$R/$OUT/k$K.log" 2>&1; echo "K=$K exit $?" >> "$R/$OUT/run.log"
  grep -E "^GATE [A-Z]+: " "$R/$OUT/k$K.log" | sort -u >> "$R/$OUT/run.log"
done
echo "== references $(date -u +%T)" >> "$R/$OUT/run.log"
[ "$NOCAP" = 1 ] || { cd "$R" && OUT=$OUT bash ci/reds-hp3/capture.sh; git checkout -q -- flyDiy/tools; }
echo "END $(date -u +%T)" >> "$R/$OUT/run.log"
