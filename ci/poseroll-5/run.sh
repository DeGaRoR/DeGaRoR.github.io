#!/bin/bash
# REDS wrapper (A0 29 Dec, lowest priority, a MEASURE not a gate): build the tree, then Garage's pose_roll_probe.
# Usage (repo root): bash ci/poseroll-5/run.sh OUT    -> push OUT to claude/ci-results-poseroll-5
# exit 3 from the probe = its own self-check failed (not a result).
OUT=${1:-out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
echo "JOB poseroll-5 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$OUT/summary.txt"
( cd flyDiy && node tools/build.js ) > "$OUT/build.txt" 2>&1; e=$?; echo "BUILD | exit $e" >> "$OUT/summary.txt"
[ $e -eq 0 ] || exit $e
node --check flyDiy/tools/perf/pose_roll_probe.js; echo "CHECK | exit $?" >> "$OUT/summary.txt"
( cd flyDiy && node tools/perf/pose_roll_probe.js --n 12,50,128 --at home,w7 --out "$OUT/probe" ) > "$OUT/probe.log" 2>&1; e=$?
echo "PROBE | exit $e $(date -u +%T)" >> "$OUT/summary.txt"
tail -60 "$OUT/probe.log" >> "$OUT/summary.txt"; echo "DONE poseroll-5 $(date -u +%FT%TZ)" >> "$OUT/summary.txt"
