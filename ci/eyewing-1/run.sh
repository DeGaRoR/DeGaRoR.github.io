#!/bin/bash
# REDS job eyewing-1 (28 Dec): World world/eyewing 0437a3bf50 (WS-792, the low-wing C172's cockpit eye): build, eye_wing.js (3 node pages, no Chrome).
# Usage (repo root): bash ci/eyewing-1/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "eyewing-1 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING eyewing-1" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=BUILD; st node tools/build.js > "$OUT/build.txt" 2>&1
STEP=EYE; st sh -c 'node tools/perf/eye_wing.js' > "$OUT/eye.txt" 2>&1
grep -E "^(EYE|EYEPIC)" "$OUT/eye.txt" | cut -c1-500 >> "$S"
git checkout -q -- . 2>/dev/null
sed -i "s/^RUNNING eyewing-1/RAN eyewing-1/" "$S"; echo "DONE eyewing-1" >> "$S"
