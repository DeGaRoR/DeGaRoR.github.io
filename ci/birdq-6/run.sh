#!/bin/bash
# REDS job birdq-6 (FLIGHTQ base red, 31 Dec): birdq-5's census missed 3 cards whose names hold a space (my ls split them):
# the same census.js line for each, the names quoted. node only, on the Brutus-5 base (this job's parent).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/birdq-6"
echo "birdq-6 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node "$P/census.js" . "tools/fixtures/test_copies/cessnaMetal (1).json" "tools/fixtures/test_copies/flydiy-build (3).json" "builds/candidates/flydiy-build (4).json" > "$OUT/census.txt" 2>&1; echo "CENSUS | exit $?" >> "$S"
cut -c1-600 "$OUT/census.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE birdq-6" >> "$S"
