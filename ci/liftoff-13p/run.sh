#!/bin/bash
# REDS job liftoff-13p (28 Dec): Pilot 995ef24ec0 (the new climb law), build + _liftoff_check.js --plateau (8 flights).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-13p HEAD $(git rev-parse HEAD)" > "$S"
cd flyDiy; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node tools/_liftoff_check.js --plateau > "$OUT/plateau.txt" 2>&1; echo "PLATEAU | exit $?" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE liftoff-13p" >> "$S"
