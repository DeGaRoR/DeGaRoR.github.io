#!/bin/bash
# REDS job liftoff-1 (28 Dec): Pilot's claude/pilot-liftoff-1 077164b200 = master 4d5ce1961a + 43_pilot.js + _liftoff_check.js (GATE LIFTOFF).
# Usage (repo root, fresh detached worktree): bash ci/liftoff-1/run.sh OUT
#   1 build (stop on fail)  2 --selftest  3 run_gates --jobs=1 --only=LIFTOFF (8 shards, shardAlone)  4 --show --compare, shards 0..3 of 4 in parallel
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/table"; S="$OUT/summary.txt"
echo "liftoff-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING liftoff-1" >> "$S"
node flyDiy/tools/build.js > "$OUT/build.txt" 2> "$OUT/build.err"; B=$?; echo "BUILD | exit $B" >> "$S"
[ $B -eq 0 ] || { echo "FAIL liftoff-1 (build; stderr in build.err)" >> "$S"; exit 1; }
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --selftest > "$OUT/selftest.txt" 2>&1; E=$?; echo "SELFTEST | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/selftest.txt" | tail -1)" >> "$S"
T0=$(date +%s); node flyDiy/tools/run_gates.js --no-build --jobs=1 --verbose --only=LIFTOFF > "$OUT/LIFTOFF.log" 2>&1; E=$?; echo "LIFTOFF | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE LIFTOFF' "$OUT/LIFTOFF.log" | sort | uniq -c | tr '\n' ';')" >> "$S"
grep -E "^\s*FAIL" "$OUT/LIFTOFF.log" | sed 's/^/LIFTOFF | /' >> "$S"
T0=$(date +%s); for i in 0 1 2 3; do node flyDiy/tools/_liftoff_check.js --show --compare --shard=$i/4 > "$OUT/table/shard$i.txt" 2>&1 & done; wait
echo "TABLE | $(( $(date +%s)-T0 )) s | lines $(cat "$OUT"/table/shard*.txt | wc -l)" >> "$S"
sed -i 's/^RUNNING liftoff-1/RAN liftoff-1/' "$S"; echo "DONE liftoff-1" >> "$S"
