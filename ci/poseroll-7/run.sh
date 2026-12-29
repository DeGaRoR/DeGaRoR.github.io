#!/bin/bash
# REDS wrapper (Garage via REDS 29 Dec night, A0 limits of -5/-6, lowest priority, a MEASURE not a gate): syntax check FIRST (stop if it fails), build, then
# Garage's pose_roll_probe. Usage (repo root): bash ci/poseroll-7/run.sh OUT    -> push OUT to claude/ci-results-poseroll-7
# exit 3 from the probe = its own self-check failed (not a result).
OUT=${1:-out}; mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
echo "JOB poseroll-7 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$OUT/summary.txt"
node --check flyDiy/tools/perf/pose_roll_probe.js > "$OUT/check.txt" 2>&1; e=$?; echo "CHECK | exit $e" >> "$OUT/summary.txt"
if [ $e -ne 0 ]; then cat "$OUT/check.txt" >> "$OUT/summary.txt"; echo "STOPPED: syntax check failed, no run" >> "$OUT/summary.txt"; exit $e; fi
( cd flyDiy && node tools/build.js ) > "$OUT/build.txt" 2>&1; e=$?; echo "BUILD | exit $e" >> "$OUT/summary.txt"
[ $e -eq 0 ] || exit $e
( cd flyDiy && node tools/perf/pose_roll_probe.js --n 12,50,128 --at home,w7 --out "$OUT/probe" ) > "$OUT/probe.log" 2>&1; e=$?
echo "PROBE | exit $e $(date -u +%T)" >> "$OUT/summary.txt"
tail -60 "$OUT/probe.log" >> "$OUT/summary.txt"; echo "DONE poseroll-7 $(date -u +%FT%TZ)" >> "$OUT/summary.txt"
