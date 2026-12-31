#!/bin/bash
# REDS job castor-1 (A0 + Engines 31 Dec): the referee take-off with the tail wheel as is / FIXED law / free CASTOR (a harness copy of the params), LIVE and -3, the tail wheel side force logged. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/castor-1"
echo "castor-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/castor.js" >> "$S" 2>&1; echo "CHECK castor.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/castor.js" . > "$OUT/castor.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
grep -vE "^    [ 0-9.]+\| [0-9.]+ \(" "$OUT/castor.txt" | cut -c1-400 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE castor-1" >> "$S"
