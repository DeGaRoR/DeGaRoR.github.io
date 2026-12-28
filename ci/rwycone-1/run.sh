#!/bin/bash
# REDS job rwycone-1 (28 Dec): Pilot 4cc90d41cb, build + tools/_rwycone_census.js alone (~1 min), read-only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "rwycone-1 HEAD $(git rev-parse HEAD)" > "$S"; cd flyDiy
node tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 900 node tools/_rwycone_census.js > "$OUT/rwycone.txt" 2>&1; echo "RWYCONE | exit $?" >> "$S"; echo "MATTERS lines: $(grep -c MATTERS "$OUT/rwycone.txt")" >> "$S"
cd ..; git checkout -q -- flyDiy; echo "DONE rwycone-1" >> "$S"
