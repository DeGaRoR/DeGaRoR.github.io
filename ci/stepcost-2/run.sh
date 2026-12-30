#!/bin/bash
# REDS job stepcost-2 (30 Dec, SMOOTH BRUTUS-5 row 6b): Pilot 7e63cc8a80 on TV2b - build, then GATE PILOTSTEP --show (the slowest
# pilot steps + every phase change, with the world questions and VPROFILE.plan's ms), then the new gate through run_gates --jobs=1.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "stepcost-2 HEAD $(git rev-parse HEAD) node $(node -v) nproc $(nproc)" > "$S"
cd flyDiy; node --check tools/_pilotstep_check.js >> "$S" 2>&1; echo "CHECK | exit $?" >> "$S"; rm -rf tools/.joincache; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node tools/_pilotstep_check.js --show > "$OUT/pilotstep_show.txt" 2>&1; echo "SHOW | exit $? | $(grep '^GATE' "$OUT/pilotstep_show.txt")" >> "$S"
timeout 1800 node tools/_pilotstep_check.js --show --fill=60000 > "$OUT/pilotstep_show_dense.txt" 2>&1; echo "SHOW60K | exit $? | $(grep '^GATE' "$OUT/pilotstep_show_dense.txt")" >> "$S"
timeout 1800 node tools/_pilotstep_check.js --show --fill=0 > "$OUT/pilotstep_show_notrees.txt" 2>&1; echo "SHOW0 | exit $? | $(grep '^GATE' "$OUT/pilotstep_show_notrees.txt")" >> "$S"
timeout 1800 node tools/run_gates.js --jobs=1 --only=PILOTSTEP > "$OUT/run_gates_pilotstep.txt" 2>&1; echo "RUNGATES | exit $? | $(grep 'GATE PILOTSTEP' "$OUT/run_gates_pilotstep.txt" | tail -1)" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE stepcost-2" >> "$S"
