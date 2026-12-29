#!/bin/bash
# REDS wrapper: build the tree (never committed: ws828_lane.js loads dev.html), then World·water's look. Usage (repo root): bash ci/water-ws828-1l/run.sh OUT
OUT=${1:-out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
( cd flyDiy && node tools/build.js ) > "$OUT/build.txt" 2>&1; e=$?; echo "BUILD | exit $e" > "$OUT/summary.txt"
grep -o '"build":"[^"]*"' flyDiy/version.json >> "$OUT/summary.txt" 2>/dev/null
[ $e -eq 0 ] || exit $e
node --check flyDiy/tools/ws828_lane.js && node --check flyDiy/src/viewer/render_field.js; echo "CHECK | exit $?" >> "$OUT/summary.txt"
node flyDiy/tools/ws828_lane.js --out "$OUT" > "$OUT/lane.log" 2>&1; echo "LANE | exit $?" >> "$OUT/summary.txt"
tail -40 "$OUT/lane.log" >> "$OUT/summary.txt"; echo DONE >> "$OUT/summary.txt"
