#!/bin/bash
# REDS job cubcheck-2 (A0 31 Dec): the Cub and the Jodel, Direction 50 / 100 %, 3 m/s across from BOTH sides, LIVE vs NEW; the worst of both sides. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/cubcheck-2"
echo "cubcheck-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
node --check "$P/cub.js" >> "$S" 2>&1; echo "CHECK cub.js | exit $?" >> "$S"
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2400 node "$P/cub.js" . > "$OUT/cub.txt" 2>&1; echo "PROBE | exit $?" >> "$S"
cut -c1-600 "$OUT/cub.txt" >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE cubcheck-2" >> "$S"
