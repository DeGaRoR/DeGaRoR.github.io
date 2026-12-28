#!/bin/bash
# REDS job glarestr-1 (28 Dec): World world/glareslot2-2 108f7a39d2: glare_slot2.js --strings (a stand-in rig compiles every page string, walks the flow), pages A and B. No browser, no build.
# Usage (repo root): bash ci/glarestr-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "glarestr-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING glarestr-1" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=CHECK; st node --check tools/perf/glare_slot2.js > "$OUT/check.txt" 2>&1
for P in A B; do STEP=STRINGS_$P; st node tools/perf/glare_slot2.js . "$OUT" --page $P --strings > "$OUT/strings_$P.txt" 2>&1; grep -E "GLARESTRINGS" "$OUT/strings_$P.txt" | tail -2 >> "$S"; done
sed -i "s/^RUNNING glarestr-1/RAN glarestr-1/" "$S"; echo "DONE glarestr-1" >> "$S"
