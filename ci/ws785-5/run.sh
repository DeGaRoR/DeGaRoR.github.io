#!/bin/bash
# REDS job ws785-5 (28 Dec): World-airfields claude/ws785-ways-2 502365a98c (candidate 3 591d5616a2 + scratch _ws785_ways.js): after side only (before = ws785-4). Node only.
# Usage (repo root): bash ci/ws785-5/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws785-5 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws785-5" >> "$S"
node flyDiy/tools/build.js > "$OUT/build_after.txt" 2>&1; echo "BUILD after | exit $?" >> "$S"
timeout 1800 node flyDiy/tools/_ws785_ways.js > "$OUT/after.txt" 2>&1; echo "WAYS after | exit $?" >> "$S"
git checkout -q -- flyDiy
sed -i "s/^RUNNING ws785-5/RAN ws785-5/" "$S"; echo "DONE ws785-5" >> "$S"
