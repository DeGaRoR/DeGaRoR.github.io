#!/usr/bin/env bash
# ceilgrid-4 (* Engines · heat, 28 Dec 2026; WS-791). Node only, NOT timing (the sweep's figures are ceilgrid-2's: the code is the same,
# only GATE GROUNDCEIL's row 11 changed - the lakes apart). B = engines-ceilgrid 3ebc2a8910 (this tree, HEAD^; HEAD adds ci/ only).
#   GATE GROUNDCEIL straight, then run_gates --jobs=1 --only=GROUNDCEIL.   bash ci/ceilgrid3/run.sh <outdir> -> summary.txt ends in DONE
OUT=${1:-$PWD/ci/ceilgrid-4-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (engines-ceilgrid; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
cd flyDiy
node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $?" >> "$S"
timeout 3000 node --max-old-space-size=4000 tools/_groundceil_check.js > "$OUT/straight.log" 2>&1; echo "GROUNDCEIL straight (exit $?):" >> "$S"
grep -E '^(PASS|FAIL)|^GATE|^     \(' "$OUT/straight.log" | cut -c1-400 >> "$S"
node tools/run_gates.js --jobs=1 --only=GROUNDCEIL > "$OUT/rg.log" 2>&1; echo "run_gates --only=GROUNDCEIL (exit $?): $(grep -E 'GATE GROUNDCEIL|BATTERY' "$OUT/rg.log" | tr '\n' ' ' | cut -c1-300)" >> "$S"
echo DONE >> "$S"
