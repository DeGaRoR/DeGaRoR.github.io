#!/bin/bash
# REDS job stepcost-1 (30 Dec, SMOOTH BRUTUS-5 row 6b): Pilot e0e4983e8d on TV2b - build, then GATE PILOTSTEP --show (the slowest
# pilot steps + every phase change, with the world questions and VPROFILE.plan's ms), then the new gate through run_gates --jobs=1.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-1 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy; rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node tools/_pilotstep_check.js --show > "$OUT/pilotstep_show.txt" 2>&1; echo "SHOW | exit $? | $(grep '^GATE' "$OUT/pilotstep_show.txt")" >> "$S"
timeout 1800 node tools/run_gates.js --jobs=1 --only=PILOTSTEP > "$OUT/run_gates_pilotstep.txt" 2>&1; echo "RUNGATES | exit $? | $(grep 'GATE PILOTSTEP' "$OUT/run_gates_pilotstep.txt" | tail -1)" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-1" >> "$S"
