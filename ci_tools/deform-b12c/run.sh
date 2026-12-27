#!/bin/bash
# [CLOUD] DEFORM deform-b12c: b12 wip-2 (this ref's parent fcad180e22: 1ef02a4e56 + DMGHEAL's cowl case on its own page) -
# GATE DMGHEAL and DMGHEAL --selftest only (app.js and the other 10 gates read green on 1ef02a4e56 in deform-b12b). Node only
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-b12c; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
timeout 1500 node tools/_dmg_heal_check.js > $O/heal.txt 2>&1; echo "  DMGHEAL rc $? $(date +%T) $(grep '^GATE' $O/heal.txt)" >> $O/steps.txt
timeout 2400 node tools/_dmg_heal_check.js --selftest > $O/selftest.txt 2>&1; echo "  DMGHEAL --selftest rc $? $(date +%T) $(grep '^GATE' $O/selftest.txt)" >> $O/steps.txt
cd $R; { echo "DONE deform-b12c"; cat $O/steps.txt; echo "== heal"; cut -c1-600 $O/heal.txt; echo "== selftest"; cut -c1-600 $O/selftest.txt; } > $O/summary.txt; cat $O/summary.txt
