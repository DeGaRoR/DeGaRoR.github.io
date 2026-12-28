#!/bin/bash
# DATA job bootlift-trace (28 Dec, Garage-phone; WS-790): read only, never merged. GATE BOOTLIFT's 'hard' row alone, with its new
# trace: the chain was lifted by the LAST RESORT at 7.5 s (hard 1.5 s) and again at 15 s (hard 3 s) - it never ends by itself
# under this row: which step does it stand on? Usage (repo root): bash ci/bootlift-trace/run.sh OUT   (node only, ~4 min)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "bootlift-trace HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING bootlift-trace" >> "$S"
node --check flyDiy/tools/_bootlift_check.js > "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "DONE bootlift-trace (syntax)" >> "$S"; exit 1; }
cd flyDiy && T0=$(date +%s); timeout 1500 node --max-old-space-size=6144 tools/_bootlift_check.js --only=hard > "../$OUT/hard.txt" 2>&1; E=$?; cd ..
echo "HARD | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/hard.txt" | tail -1)" >> "$S"
sed -i 's/^RUNNING bootlift-trace/RAN bootlift-trace/' "$S"; echo "DONE bootlift-trace" >> "$S"
