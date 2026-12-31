#!/bin/bash
# REDS job birdq-5 (FLIGHTQ base red, 31 Dec): the census for FLIGHTQ part 4's new "flies badly" copy. birdq-4: the Birdman
# swings 80 deg on its roll since WS-068 (a right build of a knife-edge card), so the row needs a copy that takes off with
# margin and still fails pitch, bank and speed. census.js flies every card of tools/fixtures/test_copies/ and
# builds/candidates/ through part 4's fly() on the Brutus-5 base (this job's parent), two shards side by side. node only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd); S="$OUT/summary.txt"
R=$(git rev-parse --show-toplevel); P="$R/ci/birdq-5"
echo "birdq-5 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd "$R/flyDiy" || exit 1
rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
ls tools/fixtures/test_copies/*.json builds/candidates/*.json | grep -v "/index.json$" > "$OUT/cards.txt"
echo "cards $(wc -l < "$OUT/cards.txt")" >> "$S"
awk 'NR % 2 == 1' "$OUT/cards.txt" > "$OUT/shard0.txt"; awk 'NR % 2 == 0' "$OUT/cards.txt" > "$OUT/shard1.txt"
for k in 0 1; do timeout 6000 node "$P/census.js" . $(cat "$OUT/shard$k.txt") > "$OUT/census$k.txt" 2>&1 & done; wait
echo "== WANTED (quality fail with pitch, bank and speed all fail)" >> "$S"; cat "$OUT"/census*.txt | grep "^WANTED" | cut -c1-500 >> "$S"
echo "== all" >> "$S"; cat "$OUT"/census*.txt | grep -E "^(no|WANTED|ERROR)" | cut -c1-500 | sort -k2 >> "$S"
cd "$R"; git checkout -q -- flyDiy; git clean -fdq flyDiy/tools/.joincache 2>/dev/null; echo "DONE birdq-5" >> "$S"
