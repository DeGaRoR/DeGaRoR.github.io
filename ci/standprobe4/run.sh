#!/usr/bin/env bash
# standprobe-4 (* Engines · heat, 29 Dec 2026; WS-768 part 1 + WS-747 + WS-821: the stand counter and the split stopwatch, off by default; no dilation on a rig clock). Node only, not timing.
#   B = engines-ws821 a49274956f (STAND-PROBE 4 on 1a31f8a132; HEAD^; HEAD adds ci/ only).
#   1. GATE SIMWORKER-FLOAT straight (every row: 1-5 as before, 6a-6c the counter, 7a-7c the split, 8 WS-821), then through
#      run_gates --jobs=1 --only=SIMWORKER-FLOAT (the battery's verdict)
#   bash ci/standprobe4/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/standprobe4-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (engines-ws821; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
cd flyDiy
node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $?" >> "$S"
node --max-old-space-size=6144 tools/_simworker_float_check.js > "$OUT/straight.log" 2>&1; echo "SIMWORKER-FLOAT straight (exit $?):" >> "$S"
grep -E '^(PASS|FAIL)|^GATE|6[abc] |7[abc] |8 ' "$OUT/straight.log" | cut -c1-400 >> "$S"
node tools/run_gates.js --jobs=1 --only=SIMWORKER-FLOAT > "$OUT/rg.log" 2>&1; echo "run_gates --only=SIMWORKER-FLOAT (exit $?): $(grep -E 'GATE SIMWORKER-FLOAT|BATTERY' "$OUT/rg.log" | tr '\n' ' ' | cut -c1-300)" >> "$S"
echo DONE >> "$S"
