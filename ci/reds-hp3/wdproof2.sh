#!/bin/bash
# REDS (never to land): DMGWRECK with the cabin solid on (as is) and off (WDNOSOLID=1), every release logged.
# Usage (repo root): OUT=ci/<id> bash ci/reds-hp3/wdproof2.sh
OUT=${OUT:-ci/reds-wd2-out}; mkdir -p "$OUT"; R=$(pwd)
cd flyDiy
for S in 0 1; do export WDLOG="$R/$OUT/releases_s$S.jsonl"; : > "$WDLOG"
  WDNOSOLID=$S NODE_OPTIONS="--require=$R/ci/reds-hp3/wdprobe.js" node tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGWRECK > "$R/$OUT/dmgwreck_s$S.log" 2>&1; echo "nosolid=$S exit $?" >> "$R/$OUT/run.log"
  grep -E "GATE |FAIL|frame rate does not move" "$R/$OUT/dmgwreck_s$S.log" | cut -c1-300 >> "$R/$OUT/run.log"; done
echo "END $(date -u +%T)" >> "$R/$OUT/run.log"
