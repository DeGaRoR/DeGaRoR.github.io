#!/bin/bash
# REDS job liftoff-6m (28 Dec): Pilot's claude/pilot-liftoff-6 ec044407d7 (liftoff-5 + the refusal's words / the plan's record): build, then --mine.
# Usage (repo root): bash ci/liftoff-6m/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-6m HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING liftoff-6m" >> "$S"
node flyDiy/tools/build.js > "$OUT/build.txt" 2> "$OUT/build.err"; B=$?; echo "BUILD | exit $B" >> "$S"; [ $B -eq 0 ] || { echo "FAIL liftoff-6m (build)" >> "$S"; exit 1; }
T0=$(date +%s); node flyDiy/tools/_liftoff_check.js --mine > "$OUT/mine.txt" 2>&1; E=$?; echo "MINE | exit $E | $(( $(date +%s)-T0 )) s | $(wc -l < "$OUT/mine.txt") lines" >> "$S"
git checkout -- . 2>/dev/null; sed -i "s/^RUNNING liftoff-6m/RAN liftoff-6m/" "$S"; echo "DONE liftoff-6m" >> "$S"
