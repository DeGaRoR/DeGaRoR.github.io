#!/bin/bash
# REDS job rollf-1 (A0 31 Dec): the user's Spitfire card unchanged on the game's autopilot from HOME - its take-off roll logged (throttle, rudder, brakes, heading, offset) and its power rule's figures. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/rollf-1"
echo "rollf-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/rollf.js" >> "$S" 2>&1; echo "CHECK rollf.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node "$P/rollf.js" . > "$OUT/rollf.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
cut -c1-500 "$OUT/rollf.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE rollf-1" >> "$S"
