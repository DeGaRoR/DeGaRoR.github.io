#!/bin/bash
# REDS job liftoff-9s (28 Dec, A0: the verdict before midnight): GATE LIFTOFF on pilot-liftoff-9 9b47511392, its 8 shards spread over workers.
# Usage (repo root): bash ci/liftoff-9s/run.sh OUT "i j"   (the shard numbers of 8 this worker runs)
export OUT="$1"; SH="$2"; [ -n "$OUT" ] && [ -n "$SH" ] || { echo "usage: run.sh OUT \"i j\""; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-9s HEAD $(git rev-parse HEAD) shards $SH" > "$S"; echo "RUNNING liftoff-9s" >> "$S"; cd flyDiy
node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
for i in $SH; do t=$(date +%s); timeout 7200 node tools/_liftoff_check.js --shard=$i/8 > "$OUT/shard_$i.txt" 2>&1; rc=$?; echo "SHARD $i/8 | exit $rc | $(( $(date +%s) - t )) s | $(grep -E "^GATE LIFTOFF" "$OUT/shard_$i.txt" | tail -1) | $(grep -E "^SHARD " "$OUT/shard_$i.txt" | tail -1)" >> "$S"; grep -E "^\s*FAIL" "$OUT/shard_$i.txt" | sed "s/^/  [$i] /" >> "$S"; done
cd ..; git checkout -q -- flyDiy; sed -i "s/^RUNNING liftoff-9s/RAN liftoff-9s/" "$S"; echo "DONE liftoff-9s" >> "$S"
