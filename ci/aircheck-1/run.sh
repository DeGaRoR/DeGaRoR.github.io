#!/bin/bash
# REDS job aircheck-1 (A0 31 Dec, GATE RUDDERASSIST restated): the heading on the wheels vs the track / offset in the first airborne second, Cub / Jodel / C172, calm and both sides, D50 / D100, LIVE vs NEW, plus pedal mutants. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/aircheck-1"
echo "aircheck-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/aircheck.js" >> "$S" 2>&1; echo "CHECK aircheck.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
SMOKE=1 timeout 300 node "$P/aircheck.js" . > "$OUT/smoke.txt" 2>&1; echo "SMOKE | exit $?" >> "$S"; tail -3 "$OUT/smoke.txt" | cut -c1-300 >> "$S"
timeout 2400 node "$P/aircheck.js" . > "$OUT/aircheck.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
cut -c1-600 "$OUT/aircheck.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE aircheck-1" >> "$S"
