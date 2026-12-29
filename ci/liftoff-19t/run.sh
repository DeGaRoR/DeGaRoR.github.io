#!/bin/bash
# REDS job liftoff-19t (29 Dec): Pilot e1b163529b (diagnosis), build + _liftoff_check.js --trace 8 flights (14t's 7 + C172:w17:stand, Engines-heat's silent stop).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-19t HEAD $(git rev-parse HEAD)" > "$S"
cd flyDiy; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 2700 node tools/_liftoff_check.js --trace=Jodel:w9,Beaver:w14,PC-6:tw_ski,C172:w8:along+3,Cub:mn_strip:along+3,Jodel:w4,C172:w15:plateau,C172:w17:stand > "$OUT/trace.txt" 2>&1; echo "TRACE | exit $?" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE liftoff-19t" >> "$S"
