#!/bin/bash
# REDS job ref334-14: the Spitfire bay's break ~4 s into the first trim point - the unsnap or real flight? LIVE, the first point only, rows every 0.25 s, with and without the unsnap. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/ref334-14"
echo "ref334-14 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/ref334.js" >> "$S" 2>&1; echo "CHECK ref334.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
echo "===== WITH THE UNSNAP (as -9..-13)" >> "$S"
ONEPT=1 timeout 1200 node "$P/ref334.js" . > "$OUT/a.txt" 2>&1; echo "PROBE a | exit $?" >> "$S"; grep -vE "^beam |^    [0-9]+\.[0-9]+ \|" "$OUT/a.txt" | cut -c1-330 >> "$S"
echo "===== NO UNSNAP (flown on from the climb)" >> "$S"
ONEPT=1 NOUNSNAP=1 timeout 1200 node "$P/ref334.js" . > "$OUT/b.txt" 2>&1; echo "PROBE b | exit $?" >> "$S"; grep -vE "^beam |^    [0-9]+\.[0-9]+ \|" "$OUT/b.txt" | cut -c1-330 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE ref334-14" >> "$S"
