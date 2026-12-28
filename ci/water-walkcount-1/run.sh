#!/bin/bash
# REDS job water-walkcount-1 (28 Dec): World-water claude/scratch-water-walkcount 22ef46cd55 (WS-776 follow-up, A0): the scene matrix walk at w20, master vs mwfix-2, node only.
# Usage (repo root): bash ci/water-walkcount-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "water-walkcount-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING water-walkcount-1" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=CHECK; st node --check tools/perf/_walkcount_probe.js > "$OUT/check.txt" 2>&1
STEP=GAMER; st node tools/perf/_walkcount_probe.js --spawn w20 --preset gamer > "$OUT/gamer.txt" 2>&1
grep -E "^WALKCOUNT_(OK|JSON)" "$OUT/gamer.txt" | cut -c1-400 >> "$S"
STEP=RETRO; st node tools/perf/_walkcount_probe.js --spawn w20 --preset retro > "$OUT/retro.txt" 2>&1
grep -E "^WALKCOUNT_(OK|JSON)" "$OUT/retro.txt" | cut -c1-400 >> "$S"
sed -i "s/^RUNNING water-walkcount-1/RAN water-walkcount-1/" "$S"; echo "DONE water-walkcount-1" >> "$S"
