#!/bin/bash
# [CLOUD] DEFORM deform-kbsize: GATE SIZING's own check (size_cards --check) on the keel cure 817d169052 with NO wall -
# deform-keelbody's run_gates killed SIZING at 1800 s before the Beaver, the race Jojo and the PC-6 (both trees alike)
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-kbsize; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
rm -rf flyDiy/tools/.joincache
(cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
 node tools/size_cards.js --check > $O/sizing.txt 2>&1; echo "sizing rc $? $(date +%T)" >> $O/steps.txt)
{ echo "DONE deform-kbsize"; cat $O/steps.txt; grep -v "^ *$" $O/sizing.txt | cut -c1-250 | tail -40; } > $O/summary.txt; cat $O/summary.txt
