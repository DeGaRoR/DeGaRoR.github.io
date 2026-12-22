#!/bin/bash
# REDS (never to land): DMGWRECK on this tree with every debris release logged (W.t, the seed), for the 60-vs-12 row.
# Usage (repo root): OUT=ci/<id> bash ci/reds-hp3/wdproof.sh
OUT=${OUT:-ci/reds-wd-out}; mkdir -p "$OUT"; R=$(pwd); export WDLOG="$R/$OUT/releases.jsonl"; : > "$WDLOG"
cd flyDiy
NODE_OPTIONS="--require=$R/ci/reds-hp3/wdprobe.js" node tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGWRECK > "$R/$OUT/dmgwreck.log" 2>&1; echo "exit $?" >> "$R/$OUT/run.log"
grep -E "GATE |FAIL" "$R/$OUT/dmgwreck.log" | cut -c1-400 >> "$R/$OUT/run.log"; wc -l < "$WDLOG" >> "$R/$OUT/run.log"; echo "END $(date -u +%T)" >> "$R/$OUT/run.log"
