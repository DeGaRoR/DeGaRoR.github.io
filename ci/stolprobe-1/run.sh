#!/bin/bash
# REDS job stolprobe-1 (28 Dec): Pilot's claude/pilot-stolprobe-1 0d71bc335c = master 4d5ce1961a + tools/_pilot_skipfly.js (a probe, not a gate).
# Usage (repo root): bash ci/stolprobe-1/run.sh OUT. A fresh build, then the C172 and the STOL Cub from LINEUP's skip at mn_strip, 60 s each.
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"
echo "stolprobe-1 HEAD $(git rev-parse HEAD)" > "$OUT/summary.txt"
node flyDiy/tools/build.js > "$OUT/build.txt" 2>&1; B=$?; echo "BUILD | exit $B" >> "$OUT/summary.txt"; [ $B -eq 0 ] || { echo "FAIL stolprobe-1 (build)" >> "$OUT/summary.txt"; exit 1; }
for c in builds/cessna172r_2026-11-08.json builds/candidates/stol_cub_showcase.json; do n=$(basename "$c" .json)
  node flyDiy/tools/_pilot_skipfly.js "$c" mn_strip 60 > "$OUT/$n.txt" 2>&1; E=$?; echo "PROBE $n | exit $E | $(wc -l < "$OUT/$n.txt") lines" >> "$OUT/summary.txt"; done
echo "DONE stolprobe-1" >> "$OUT/summary.txt"
