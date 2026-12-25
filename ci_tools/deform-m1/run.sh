#!/bin/bash
# [CLOUD] DEFORM deform-m1: the maps commit's proof - SIZING (--check) and SIZECORE (with H and I) on trial-4b's head
R=$(pwd); O=$R/ci/deform-m1; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" > $O/steps.txt
node tools/size_cards.js --check > $O/check.txt 2>&1; echo "check rc $?" >> $O/steps.txt
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; echo "sizecore rc $?" >> $O/steps.txt
{ echo "DONE deform-m1"; cat $O/steps.txt; cut -c1-220 $O/check.txt; grep -A50 "^I\. " $O/sizecore.txt | cut -c1-200; grep "FAIL\|^GATE" $O/sizecore.txt | cut -c1-220; } > $O/summary.txt; cat $O/summary.txt
