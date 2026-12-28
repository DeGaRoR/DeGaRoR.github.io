#!/bin/bash
# REDS job liftoff-17p (28 Dec): Pilot 15968d850c (diagnosis), build + _liftoff_check.js --trace C172:w15:plateau.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-17p HEAD $(git rev-parse HEAD)" > "$S"
cd flyDiy; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node tools/_liftoff_check.js --trace=C172:w15:plateau > "$OUT/trace.txt" 2>&1; echo "TRACE | exit $?" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE liftoff-17p" >> "$S"
