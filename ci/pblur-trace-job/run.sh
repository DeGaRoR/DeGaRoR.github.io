#!/bin/bash
# REDS wrapper: build the tree (never committed), then Garage·phone's read. Usage (repo root): bash ci/pblur-trace-job/run.sh OUT
OUT=${1:-out}; mkdir -p "$OUT"
( cd flyDiy && node tools/build.js ) > "$OUT/build.txt" 2>&1; e=$?; echo "BUILD | exit $e" > "$OUT/build_verdict.txt"
grep -o '"build":"[^"]*"' flyDiy/version.json >> "$OUT/build_verdict.txt" 2>/dev/null
[ $e -eq 0 ] || exit $e
bash ci/pblur-trace/run.sh "$OUT"
