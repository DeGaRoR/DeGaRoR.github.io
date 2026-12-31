#!/bin/bash
# REDS job aircheck-3 (REDS ruling 31 Dec): GATE RUDDERASSIST restated - air rows = the CRAB BAND (heading outside [0, crab], 8/sqrt k) + track 6; OLD / BAND verdicts per row; calm + into-wind air mutants (Cub, C172) + the 12 ground mutants. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/aircheck-3"
echo "aircheck-3 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/aircheck.js" >> "$S" 2>&1; echo "CHECK aircheck.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
SMOKE=1 timeout 300 node "$P/aircheck.js" . > "$OUT/smoke.txt" 2>&1; echo "SMOKE | exit $?" >> "$S"; tail -3 "$OUT/smoke.txt" | cut -c1-300 >> "$S"
timeout 2400 node "$P/aircheck.js" . > "$OUT/aircheck.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
cut -c1-600 "$OUT/aircheck.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE aircheck-3" >> "$S"
