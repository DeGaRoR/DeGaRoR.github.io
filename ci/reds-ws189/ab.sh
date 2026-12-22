#!/bin/bash
# REDS (never to land): WS-189 on the hp-test-3 cut, A/B on ONE worker. B = this tree built here (uncommitted build),
# A = the cut 579fb232f as committed (built). The same gates, the same --jobs. Usage (repo root): OUT=ci/<id> bash ci/reds-ws189/ab.sh
OUT=${OUT:-ci/reds-ws189-ab}; mkdir -p "$OUT"; R=$(pwd); G=${G:-OBSTACLE,DMGTYRE,DMGSCAR,DMGGEAR,DMGCLUSTERS,DMGDAMP,DMGSETTLE,DMGWALL,DMGLOOK,TAXICLEAR,HITBOX}
cp ci/reds-ws189/ab.sh /tmp/ab_keep.sh 2>/dev/null
echo "== B (WS-189 on the cut) $(git rev-parse HEAD) $(date -u +%T)" >> "$OUT/run.log"
( cd flyDiy && node tools/build.js > "$R/$OUT/build.log" 2>&1; echo "build exit $? $(grep -oE 'build [0-9a-f]{12}' "$R/$OUT/build.log" | tail -1)" >> "$R/$OUT/run.log"
  node tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > "$R/$OUT/B.log" 2>&1; echo "B exit $?" >> "$R/$OUT/run.log" )
grep -E "^GATE " "$OUT/B.log" | sed 's/^/B /' >> "$OUT/run.log"
git checkout -q 579fb232f621 -- flyDiy && git status --short flyDiy | head -3 >> "$OUT/run.log"
echo "== A (the cut 579fb232f, built as committed) $(date -u +%T)" >> "$OUT/run.log"
( cd flyDiy && node tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > "$R/$OUT/A.log" 2>&1; echo "A exit $?" >> "$R/$OUT/run.log" )
grep -E "^GATE " "$OUT/A.log" | sed 's/^/A /' >> "$OUT/run.log"
git checkout -q HEAD -- flyDiy; echo "END $(date -u +%T)" >> "$OUT/run.log"
