#!/bin/bash
# REDS job liftoff-8 (28 Dec): Pilot's claude/pilot-liftoff-8 63cd301661 = liftoff-7 + the far end only over a clear climb-out, winds along the strip (182 flights) - the ready candidate; step 6 the w14 page (WS-740 + WS-755, guard LIFTOFF).
# Usage (repo root, fresh detached worktree): bash ci/liftoff-8/run.sh OUT
#   1 build (stop on fail)  1b --mine  2 --selftest  3 run_gates --jobs=1 --only=LIFTOFF (8 shards, shardAlone)  4 --show --compare, shards 0..3 of 4 in parallel  6 the w14 drawn trees (_liftoff_trees.js, then --drawn)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/table"; S="$OUT/summary.txt"
echo "liftoff-8 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING liftoff-8" >> "$S"
node flyDiy/tools/build.js > "$OUT/build.txt" 2> "$OUT/build.err"; B=$?; echo "BUILD | exit $B" >> "$S"
[ $B -eq 0 ] || { echo "FAIL liftoff-8 (build; stderr in build.err)" >> "$S"; exit 1; }
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --mine > "$OUT/mine.txt" 2>&1; E=$?; echo "MINE | exit $E | $(( $(date +%s)-T0 )) s | $(wc -l < "$OUT/mine.txt") lines" >> "$S"
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --selftest > "$OUT/selftest.txt" 2>&1; E=$?; echo "SELFTEST | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/selftest.txt" | tail -1)" >> "$S"
T0=$(date +%s); node flyDiy/tools/run_gates.js --no-build --jobs=1 --verbose --only=LIFTOFF > "$OUT/LIFTOFF.log" 2>&1; E=$?; echo "LIFTOFF | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE LIFTOFF' "$OUT/LIFTOFF.log" | sort | uniq -c | tr '\n' ';')" >> "$S"
grep -E "^\s*FAIL" "$OUT/LIFTOFF.log" | sed 's/^/LIFTOFF | /' >> "$S"
T0=$(date +%s); for i in 0 1 2 3; do node flyDiy/tools/_liftoff_check.js --show --compare --shard=$i/4 > "$OUT/table/shard$i.txt" 2>&1 & done; wait
echo "TABLE | $(( $(date +%s)-T0 )) s | lines $(cat "$OUT"/table/shard*.txt | wc -l)" >> "$S"
grep -E "shard [0-9]+/[0-9]+|LIFTOFF.*[0-9]+\.[0-9] s" "$OUT/LIFTOFF.log" | sed "s/^/LIFTOFF-WALL | /" | tail -20 >> "$S"
T0=$(date +%s); node flyDiy/tools/_liftoff_trees.js w14 "$OUT/trees_w14.json" > "$OUT/trees.out" 2> "$OUT/trees.err"; E=$?; echo "TREES | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"
if [ $E -eq 0 ]; then T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --show --drawn="$OUT/trees_w14.json" --strip=w14 --plane=C172,DC-3 > "$OUT/w14_drawn.txt" 2> "$OUT/w14_drawn.err"; E=$?; echo "W14DRAWN | exit $E | $(( $(date +%s)-T0 )) s | $(wc -l < "$OUT/w14_drawn.txt") lines" >> "$S"; fi
sed -i 's/^RUNNING liftoff-8/RAN liftoff-8/' "$S"; echo "DONE liftoff-8" >> "$S"
