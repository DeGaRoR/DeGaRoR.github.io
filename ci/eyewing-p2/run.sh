#!/bin/bash
# REDS job eyewing-p2 (28 Dec): World world/eyewing 0437a3bf50 (WS-792, the low-wing C172's cockpit eye): build, eye_wing.js --pics --soft --out "$OUT/pics" (3 software pages + PNGs, Chromium).
# Usage (repo root): bash ci/eyewing-p2/run.sh OUT
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/pics"; S="$OUT/summary.txt"
echo "eyewing-p2 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING eyewing-p2" >> "$S"; cd flyDiy || exit 2
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
STEP=BUILD; st node tools/build.js > "$OUT/build.txt" 2>&1
STEP=EYE; st sh -c 'node tools/perf/eye_wing.js --pics --soft --out "$OUT/pics"' > "$OUT/eye.txt" 2>&1
grep -E "^(EYE|EYEPIC)" "$OUT/eye.txt" | cut -c1-500 >> "$S"
git checkout -q -- . 2>/dev/null
sed -i "s/^RUNNING eyewing-p2/RAN eyewing-p2/" "$S"; echo "DONE eyewing-p2" >> "$S"
