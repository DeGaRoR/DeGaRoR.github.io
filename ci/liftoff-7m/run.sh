#!/bin/bash
# REDS job liftoff-7m (28 Dec): Pilot's claude/pilot-liftoff-7 30b13c495a (liftoff-6 + a short-field take-off tries both ends): build, then --mine.
# Usage (repo root): bash ci/liftoff-7m/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-7m HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING liftoff-7m" >> "$S"
node flyDiy/tools/build.js > "$OUT/build.txt" 2> "$OUT/build.err"; B=$?; echo "BUILD | exit $B" >> "$S"; [ $B -eq 0 ] || { echo "FAIL liftoff-7m (build)" >> "$S"; exit 1; }
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --mine > "$OUT/mine.txt" 2>&1; E=$?; echo "MINE | exit $E | $(( $(date +%s)-T0 )) s | $(wc -l < "$OUT/mine.txt") lines" >> "$S"
git checkout -- . 2>/dev/null; sed -i "s/^RUNNING liftoff-7m/RAN liftoff-7m/" "$S"; echo "DONE liftoff-7m" >> "$S"
