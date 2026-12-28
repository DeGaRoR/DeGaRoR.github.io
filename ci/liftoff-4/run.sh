#!/bin/bash
# REDS job liftoff-4 (28 Dec): Pilot's claude/pilot-liftoff-4 f332791ab2 = liftoff-3 b3945e37a3 + the hard strips w8 w14 tw_ski, tree clearance, a crash fails (126 flights) (WS-740 + WS-755, guard LIFTOFF).
# Usage (repo root, fresh detached worktree): bash ci/liftoff-4/run.sh OUT
#   1 build (stop on fail)  1b --mine  2 --selftest  3 run_gates --jobs=1 --only=LIFTOFF (8 shards, shardAlone)  4 --show --compare, shards 0..3 of 4 in parallel
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/table"; S="$OUT/summary.txt"
echo "liftoff-4 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING liftoff-4" >> "$S"
node flyDiy/tools/build.js > "$OUT/build.txt" 2> "$OUT/build.err"; B=$?; echo "BUILD | exit $B" >> "$S"
[ $B -eq 0 ] || { echo "FAIL liftoff-4 (build; stderr in build.err)" >> "$S"; exit 1; }
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --mine > "$OUT/mine.txt" 2>&1; E=$?; echo "MINE | exit $E | $(( $(date +%s)-T0 )) s | $(wc -l < "$OUT/mine.txt") lines" >> "$S"
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --selftest > "$OUT/selftest.txt" 2>&1; E=$?; echo "SELFTEST | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/selftest.txt" | tail -1)" >> "$S"
T0=$(date +%s); node flyDiy/tools/run_gates.js --no-build --jobs=1 --verbose --only=LIFTOFF > "$OUT/LIFTOFF.log" 2>&1; E=$?; echo "LIFTOFF | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE LIFTOFF' "$OUT/LIFTOFF.log" | sort | uniq -c | tr '\n' ';')" >> "$S"
grep -E "^\s*FAIL" "$OUT/LIFTOFF.log" | sed 's/^/LIFTOFF | /' >> "$S"
T0=$(date +%s); for i in 0 1 2 3; do node flyDiy/tools/_liftoff_check.js --show --compare --shard=$i/4 > "$OUT/table/shard$i.txt" 2>&1 & done; wait
echo "TABLE | $(( $(date +%s)-T0 )) s | lines $(cat "$OUT"/table/shard*.txt | wc -l)" >> "$S"
sed -i 's/^RUNNING liftoff-4/RAN liftoff-4/' "$S"; echo "DONE liftoff-4" >> "$S"
