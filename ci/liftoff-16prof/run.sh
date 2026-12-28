#!/bin/bash
# REDS job liftoff-16prof (28 Dec): Pilot b61b5f23c5, build + _liftoff_check.js --profile (24 flights).
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "liftoff-16prof HEAD $(git rev-parse HEAD)" > "$S"
cd flyDiy; node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node tools/_liftoff_check.js --profile > "$OUT/profile.txt" 2>&1; echo "PROFILE | exit $?" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE liftoff-16prof" >> "$S"
