#!/bin/bash
# REDS job swirl9-1 (Engines' -9, A0's one judging, 31 Dec): -9 against -3 on the same tree (PAR.propFx.drift 0): (1) the Cub / Jodel
# take-off, Direction 50 / 100 %, right side + calm; (2) the user's Spitfire card on the ground, castor; (3) ref334-16's trim table. out.swDr printed. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/swirl9-1"
echo "swirl9-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
for f in cub castor ref334; do node --check "$P/$f.js" >> "$S" 2>&1; echo "CHECK $f.js | exit $?" >> "$S"; done
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/cub.js" . > "$OUT/cub.txt" 2>&1; echo "===== (1) CUB / JODEL | exit $?" >> "$S"; cut -c1-600 "$OUT/cub.txt" >> "$S"
timeout 1200 node "$P/castor.js" . > "$OUT/castor.txt" 2>&1; echo "===== (2) SPITFIRE ON THE GROUND, CASTOR | exit $?" >> "$S"; grep -vE "every 0.5 s" "$OUT/castor.txt" | cut -c1-600 >> "$S"
timeout 2400 node "$P/ref334.js" . > "$OUT/ref334.txt" 2>&1; echo "===== (3) TRIM TABLE | exit $?" >> "$S"; grep -vE "^beam |^      [0-9]+\.[0-9]+ s \|" "$OUT/ref334.txt" | cut -c1-700 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE swirl9-1" >> "$S"
