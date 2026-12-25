#!/bin/bash
# [CLOUD] DEFORM deform-v6d: claude/deform-sizing-6 (c50cf8d9c9) - GATE SIZING through run_gates (its new bare verdict line)
R=$(pwd); O=$R/ci/deform-v6d; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" > $O/steps.txt
node tools/run_gates.js --no-build --jobs=1 --verbose --only=SIZING > $O/gates.txt 2>&1; echo "gates rc $?" >> $O/steps.txt
{ echo "DONE deform-v6d"; cat $O/steps.txt; grep -E "^GATE |^SIZING|^[A-Z]+ +(PASS|FAIL)|^BATTERY" $O/gates.txt; } > $O/summary.txt
