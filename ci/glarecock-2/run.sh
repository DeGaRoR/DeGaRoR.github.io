#!/bin/bash
# REDS job glarecock-2 (28 Dec): World 379b104dc3 (world/glarecockpit = 4d5 + tools/perf/glare_cockpit.js): node --check, --strings pages A and B, no browser, no build.
# Usage (repo root): bash ci/glarecock-2/run.sh OUT
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/pics"; S="$OUT/summary.txt"
echo "glarecock-2 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING glarecock-2" >> "$S"
cd flyDiy
node --check tools/perf/glare_cockpit.js > "$OUT/check.txt" 2>&1; echo "CHECK | exit $?" >> "$S"
for P in A B; do timeout 900 node tools/perf/glare_cockpit.js . "$OUT/pics" --page $P --strings > "$OUT/strings_$P.txt" 2>&1; echo "STRINGS_$P | exit $?" >> "$S"; grep -E "GLARESTRINGS" "$OUT/strings_$P.txt" | tail -1 >> "$S"; done
cd ..; git checkout -q -- flyDiy
sed -i "s/^RUNNING glarecock-2/RAN glarecock-2/" "$S"; echo "DONE glarecock-2" >> "$S"
