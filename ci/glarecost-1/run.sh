#!/bin/bash
# REDS job glarecost-1 (28 Dec): World 3837f9bbbd (world/glarecost = 4d5 + tools/perf/glare_cost.js): node --check, --strings, no browser, no build.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; echo "glarecost-1 HEAD $(git rev-parse HEAD)" > "$S"; cd flyDiy
node --check tools/perf/glare_cost.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" >> "$S"
timeout 900 node tools/perf/glare_cost.js . "$OUT/pics" --strings > "$OUT/strings.txt" 2>&1; echo "STRINGS | exit $?" >> "$S"; grep -E "^GLARESTRINGS" "$OUT/strings.txt" | tail -1 >> "$S"
cd ..; git checkout -q -- flyDiy 2>/dev/null; echo "DONE glarecost-1" >> "$S"
