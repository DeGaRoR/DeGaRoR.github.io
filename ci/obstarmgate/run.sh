#!/usr/bin/env bash
# obstarmgate-3 (* Engines · heat, 29 Dec 2026; WS-768 part 2). Node only, NOT timing. B = b286235f47 (HEAD^ = Deform's OBST-NEAR wip-3 7107651958
# + GATE OBSTARM on the in-reach count, out.obstNear; HEAD adds ci/ only). The gate straight (its first run: every row printed), then
# run_gates --jobs=1 --only=OBSTARM (A NEW GATE through the battery's door before the ready).
#   bash ci/obstarmgate/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/obstarmgate-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
echo "B $(git rev-parse HEAD^) (HEAD $(git rev-parse --short HEAD) = + ci)" >> "$S"
cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1; echo "build exit $?" >> "$S"
timeout 3600 node --max-old-space-size=4000 tools/_obstarm_check.js > "$OUT/straight.log" 2>&1; echo "OBSTARM straight (exit $?):" >> "$S"; cut -c1-400 "$OUT/straight.log" >> "$S"
node tools/run_gates.js --jobs=1 --only=OBSTARM > "$OUT/rg.log" 2>&1; echo "run_gates --only=OBSTARM (exit $?): $(grep -E 'BATTERY|OBSTARM (PASS|FAIL)|GATE OBSTARM' "$OUT/rg.log" | tr '\n' ' ')" >> "$S"
echo DONE >> "$S"
