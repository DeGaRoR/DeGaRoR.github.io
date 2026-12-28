#!/bin/bash
# REDS job liftoff-12s (28 Dec, A0: the verdict before midnight): GATE LIFTOFF on pilot-liftoff-12 517a624ca1, its 24 shards spread over workers.
# Usage (repo root): bash ci/liftoff-12s/run.sh OUT "i j"   (the shard numbers of 24 this worker runs)
export OUT="$1"; SH="$2"; [ -n "$OUT" ] && [ -n "$SH" ] || { echo "usage: run.sh OUT \"i j\""; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-12s HEAD $(git rev-parse HEAD) shards $SH" > "$S"; echo "RUNNING liftoff-12s" >> "$S"; cd flyDiy
node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
for i in $SH; do t=$(date +%s); timeout 7200 node tools/_liftoff_check.js --shard=$i/24 > "$OUT/shard_$i.txt" 2>&1; rc=$?; echo "SHARD $i/24 | exit $rc | $(( $(date +%s) - t )) s | $(grep -E "^GATE LIFTOFF" "$OUT/shard_$i.txt" | tail -1) | $(grep -E "^SHARD " "$OUT/shard_$i.txt" | tail -1)" >> "$S"; grep -E "^\s*FAIL" "$OUT/shard_$i.txt" | sed "s/^/  [$i] /" >> "$S"; done
cd ..; git checkout -q -- flyDiy; sed -i "s/^RUNNING liftoff-12s/RAN liftoff-12s/" "$S"; echo "DONE liftoff-12s" >> "$S"
if [ -n "$SELFTEST" ]; then cd flyDiy; timeout 3600 node tools/_liftoff_check.js --selftest > "$OUT/selftest.txt" 2>&1; echo "SELFTEST | exit $? | $(grep -E "GATE LIFTOFF" "$OUT/selftest.txt" | tail -1)" >> "$S"; cd ..; git checkout -q -- flyDiy; fi
