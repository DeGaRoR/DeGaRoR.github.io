#!/bin/bash
# REDS job glaredry (28 Dec): World world/glareslot2 3aab0405ab: the glare rig dry run in a software browser, page B (the Camel) first, then A. Not a timing run.
# Usage (repo root): bash ci/glaredry/run.sh OUT   (OUT/B and OUT/A; PNGs may be skipped)
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; R="$PWD"
echo "glaredry HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING glaredry" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=BUILD; st node tools/build.js > "$OUT/build.txt" 2>&1
for P in B A; do mkdir -p "$OUT/$P"; STEP=PAGE_$P; st node tools/perf/glare_slot2.js . "$OUT/$P" --page $P --soft --secs 840 > "$OUT/run_$P.txt" 2>&1; grep -E "circuit|paused|STILL|COST|FAIL" "$OUT/run_$P.txt" | tail -12 | cut -c1-300 >> "$S"; done
git -C "$R" checkout -q -- flyDiy 2>/dev/null
sed -i "s/^RUNNING glaredry/RAN glaredry/" "$S"; echo "DONE glaredry" >> "$S"
