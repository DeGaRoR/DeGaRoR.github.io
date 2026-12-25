#!/bin/bash
R=$(pwd); O=$R/ci/deform-keydiff; mkdir -p $O; cd flyDiy
node tools/build.js > $O/build.txt 2>&1
node $R/ci_tools/deform-keydiff/keydiff.js > $O/keydiff.txt 2>&1; echo "rc $?" >> $O/keydiff.txt
{ echo "DONE deform-keydiff"; grep -v "SIZING STALE" $O/keydiff.txt | cut -c1-600; } > $O/summary.txt
