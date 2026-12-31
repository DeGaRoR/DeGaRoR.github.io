#!/bin/bash
# REDS job tailrise-1 (A0 31 Dec): the tail-rise peak against the rise pace (step / 1.5 / 3 / 5 s), LIVE and NEW -3, the yaw split and the gyro by hand at the peak, the load factor at the first yield. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/tailrise-1"
echo "tailrise-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/tailrise.js" >> "$S" 2>&1; echo "CHECK tailrise.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/tailrise.js" . > "$OUT/tailrise.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
grep -vE "^    [ 0-9.]+\| [0-9.]+ \(" "$OUT/tailrise.txt" | cut -c1-400 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE tailrise-1" >> "$S"
