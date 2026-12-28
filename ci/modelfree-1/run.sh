#!/bin/bash
# REDS job modelfree-1 (28 Dec): Garage-phone's claude/garage-modelfree-1 06a55747a2 (WS-761, GATE MODELFREE, not in run_gates). Chromium, alone.
# Usage (repo root): bash ci/modelfree-1/run.sh OUT   1 node --check x2  2 the route (cap 1800 s)  3 --selftest (cap 7200 s)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "modelfree-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING modelfree-1" >> "$S"
node --check flyDiy/tools/_modelfree_check.js > "$OUT/check.txt" 2>&1 && node --check flyDiy/src/viewer/app.js >> "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "FAIL modelfree-1 (syntax)" >> "$S"; exit 1; }
T0=$(date +%s); timeout 1800 node flyDiy/tools/_modelfree_check.js > "$OUT/route.txt" 2>&1; E=$?; echo "ROUTE | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/route.txt" | tail -1)" >> "$S"
T0=$(date +%s); timeout 7200 node flyDiy/tools/_modelfree_check.js --selftest > "$OUT/selftest.txt" 2>&1; E=$?; echo "SELFTEST | exit $E | $(( $(date +%s)-T0 )) s | $(grep -E '^GATE' "$OUT/selftest.txt" | tail -1)" >> "$S"
sed -i 's/^RUNNING modelfree-1/RAN modelfree-1/' "$S"; echo "DONE modelfree-1" >> "$S"
