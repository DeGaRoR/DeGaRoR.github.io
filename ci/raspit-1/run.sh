#!/bin/bash
# REDS job raspit-1 (REDS 31 Dec): the rudder assist on the users Spitfire card driven as GATE RUDDERASSIST drives it (its take-off copied), swirl live/new x OFF/D50/D100 x travel today/real. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/raspit-1"
echo "raspit-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/raspit.js" >> "$S" 2>&1; echo "CHECK raspit.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/raspit.js" . > "$OUT/raspit.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
cut -c1-600 "$OUT/raspit.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE raspit-1" >> "$S"
