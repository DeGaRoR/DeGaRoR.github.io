#!/bin/bash
# REDS job ref334-4 (ref334-3: (B) never ran - the fuselage broke in the climb; gentler climb, beams described): THE REFEREE FLIGHT ON NACA L-334 - the user's Spitfire card in a harness copy
# (2,805 kg, 1,170 bhp) on the pair 21e7c16afb (the rudder assist + Engines' swirl -6), swirl LIVE / NEW finCap 0 (-1) /
# NEW (-3 = -6): (A) the tail-high take-off's rudder against fig. 23, (B) the rudder to trim, wings level, against fig. 10,
# with the yaw split by source. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/ref334-4"
echo "ref334-4 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/ref334.js" >> "$S" 2>&1; echo "CHECK ref334.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/ref334.js" . > "$OUT/ref334.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
grep -vE "^    [ 0-9.]+\| [0-9.]+ \(" "$OUT/ref334.txt" | cut -c1-400 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE ref334-4" >> "$S"
