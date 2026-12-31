#!/bin/bash
# REDS job cubcheck-1 (A0 31 Dec, -3 acceptance item): the gate take-off on the Cub and the Jodel, swirl LIVE vs NEW, OFF / D50 / D100, calm and 3 m/s across; heading tail down / up. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/cubcheck-1"
echo "cubcheck-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/cub.js" >> "$S" 2>&1; echo "CHECK cub.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/cub.js" . > "$OUT/cub.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
cut -c1-600 "$OUT/cub.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE cubcheck-1" >> "$S"
