#!/bin/bash
# REDS job poseroll-1 (28 Dec): Garage's claude/garage-poseroll-1 4355a33608 = master 4d5 + tools/perf/pose_roll_probe.js. A measurement, no verdict. Node only.
# Usage (repo root): bash ci/poseroll-1/run.sh OUT   1 build  2 node --check  3 a one-plane try (--n 1 --roll 60)  4 the six planes
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary_job.txt"
echo "poseroll-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING poseroll-1" >> "$S"; cd flyDiy || exit 2
node tools/build.js > "$OUT/build.txt" 2>&1; B=$?; echo "BUILD | exit $B" >> "$S"; [ $B -eq 0 ] || { echo "FAIL poseroll-1 (build)" >> "$S"; exit 1; }
node --check tools/perf/pose_roll_probe.js > "$OUT/check.txt" 2>&1; E=$?; echo "CHECK | exit $E" >> "$S"; [ $E -eq 0 ] || { echo "FAIL poseroll-1 (syntax)" >> "$S"; exit 1; }
T0=$(date +%s); node tools/perf/pose_roll_probe.js --n 1 --stand 40 --roll 60 --out "$OUT/try" > "$OUT/try.out" 2>&1; E=$?; echo "TRY | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"
T0=$(date +%s); node tools/perf/pose_roll_probe.js --n 1,50,57,129,128,12 --stand 40 --roll 300 --out "$OUT/poseroll" > "$OUT/poseroll.out" 2>&1; E=$?; echo "SIX | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"
git checkout -- . 2>/dev/null; sed -i "s/^RUNNING poseroll-1/RAN poseroll-1/" "$S"; echo "DONE poseroll-1" >> "$S"
