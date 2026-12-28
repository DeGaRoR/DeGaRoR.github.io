#!/bin/bash
# DATA job bootlift-settle (28 Dec, Garage-phone; WS-790, REDS): read only, never merged. The boot's 'settle' step (worldAtRest)
# left to run to its own end under GATE BOOTLIFT's page (the probe child 'settle', not a gate row): which streamer kept the node
# page's world from resting? Usage (repo root): bash ci/bootlift-settle/run.sh OUT   (node only, ~5 min)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "bootlift-settle HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING bootlift-settle" >> "$S"
node --check flyDiy/tools/_bootlift_check.js > "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "DONE bootlift-settle (syntax)" >> "$S"; exit 1; }
cd flyDiy && T0=$(date +%s); timeout 1200 node --max-old-space-size=6144 tools/_bootlift_check.js --child settle > "../$OUT/settle.json" 2> "../$OUT/settle.err"; E=$?; cd ..
echo "SETTLE | exit $E | $(( $(date +%s)-T0 )) s | $(tail -c 300 "$OUT/settle.json" | tr -d '\n')" >> "$S"
sed -i 's/^RUNNING bootlift-settle/RAN bootlift-settle/' "$S"; echo "DONE bootlift-settle" >> "$S"
