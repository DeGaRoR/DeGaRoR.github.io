#!/bin/bash
# REDS job hulleye-1 (28 Dec): World world/hulleye f19de37bd5 = master 4d5 + tools/perf/hull_eye.js. A reading, 2 node pages, no Chrome.
# Usage (repo root): bash ci/hulleye-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "hulleye-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING hulleye-1" >> "$S"; cd flyDiy || exit 2
node tools/build.js > "$OUT/build.txt" 2>&1; B=$?; echo "BUILD | exit $B" >> "$S"; [ $B -eq 0 ] || { echo "FAIL hulleye-1 (build)" >> "$S"; exit 1; }
T0=$(date +%s); node tools/perf/hull_eye.js > "$OUT/hull.txt" 2>&1; E=$?; echo "HULL | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; grep -E "^HULL" "$OUT/hull.txt" >> "$S"
git checkout -- . 2>/dev/null; sed -i "s/^RUNNING hulleye-1/RAN hulleye-1/" "$S"; echo "DONE hulleye-1" >> "$S"
