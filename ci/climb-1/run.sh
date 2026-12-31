#!/bin/bash
# REDS job climb-1 (REDS + A0 31 Dec): the user Spitfire card harness copy breaks fuselage beams 482-488 in the climb - card or harness? 5 variants after lift-off, nz + controls + those beams strain every 0.25 s. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/climb-1"
echo "climb-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/climb.js" >> "$S" 2>&1; echo "CHECK climb.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/climb.js" . > "$OUT/climb.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
grep -E "^#####|^    phases|DONE|Error|    at " "$OUT/climb.txt" | cut -c1-400 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE climb-1" >> "$S"
