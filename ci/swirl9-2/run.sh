#!/bin/bash
# REDS job swirl9-2: swirl9-1's (1) Cub / Jodel take-off, -9 vs -3 (drift 0), right side + calm, on the merge of the pair (rudder assist 1g) and -9. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/swirl9-2"
echo "swirl9-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/cub.js" >> "$S" 2>&1; echo "CHECK cub.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/cub.js" . > "$OUT/cub.txt" 2>&1; echo "PROBE | exit $?" >> "$S"; cut -c1-600 "$OUT/cub.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE swirl9-2" >> "$S"
