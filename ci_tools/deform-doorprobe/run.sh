#!/bin/bash
R=$(pwd); O=$R/ci/deform-doorprobe; mkdir -p $O
(cd flyDiy && node tools/build.js > $O/build.txt 2>&1); echo "build rc $?" > $O/steps.txt
node ci_tools/deform-doorprobe/door.js > $O/door.txt 2>&1; echo "door rc $?" >> $O/steps.txt
{ echo "DONE deform-doorprobe"; cat $O/steps.txt; grep -v "^   m" $O/door.txt | cut -c1-300; } > $O/summary.txt
