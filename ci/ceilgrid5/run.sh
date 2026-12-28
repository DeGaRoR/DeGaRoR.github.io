#!/usr/bin/env bash
# ceilgrid-5 (* Engines · heat, 28 Dec 2026; WS-791). Node only, NOT timing. B = engines-ceilgrid 2b172ed547 (HEAD^; HEAD adds ci/ only).
# ceilgrid-4 hit the job's 3000 s and run_gates' 1800 s before 11e began (every row read was PASS): here the gate straight with 9000 s,
# then through the LONG copy of run_gates (job.gate.timeout || 10800_000, as the RC counts run it; checked with cmp: one line differs).
#   bash ci/ceilgrid5/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/ceilgrid-5-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (engines-ceilgrid; HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $?" >> "$S"
timeout 9000 node --max-old-space-size=4000 tools/_groundceil_check.js > "$OUT/straight.log" 2>&1; RC=$?
echo "GROUNDCEIL straight (exit $RC):" >> "$S"; grep -E "^(PASS|FAIL)|GATE GROUNDCEIL|lap|from [0-9]+ s\)|^\([0-9.]+ s\)" "$OUT/straight.log" | cut -c1-300 >> "$S"
sed 's/job\.gate\.timeout || 1800_000/job.gate.timeout || 10800_000/' tools/run_gates.js > tools/run_gates_long.js
echo "long copy: $(diff tools/run_gates.js tools/run_gates_long.js | grep -c '^>') line(s) differ" >> "$S"
node tools/run_gates_long.js --jobs=1 --only=GROUNDCEIL > "$OUT/rg.log" 2>&1; RC=$?
echo "run_gates_long --only=GROUNDCEIL (exit $RC): $(grep -E 'BATTERY|GROUNDCEIL (PASS|FAIL)' "$OUT/rg.log" | tr '\n' ' ')" >> "$S"
rm -f tools/run_gates_long.js
echo DONE >> "$S"
