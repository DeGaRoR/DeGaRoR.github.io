#!/bin/bash
# REDS job poselist-probe-1 (Garage, WS-771 part 2): pose_roll_probe on claude/garage-poselist-probe-1 add4249b0c (poselist-1 + the tool, the same tool as poseroll-3 63f445fe22), --n 12,50,128. A measure, no verdict.
# Usage (repo root, a fresh detached worktree): bash ci/poselist-probe-1/run.sh "$PWD/out-poselist-probe-1"
OUT="${1:?out}"; mkdir -p "$OUT/poselist"; S="$OUT/summary.txt"; echo "JOB poselist-probe-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc) start $(date -u +%FT%TZ)" > "$S"
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js ) > "$OUT/build.txt" 2>&1; echo "BUILD exit $?" >> "$S"
( cd flyDiy && node tools/perf/pose_roll_probe.js --n 12,50,128 --out "$OUT/poselist" ) > "$OUT/probe.log" 2>&1; echo "PROBE exit $? $(date -u +%T)" >> "$S"; ls "$OUT/poselist" >> "$S"; echo "DONE poselist-probe-1" >> "$S"
