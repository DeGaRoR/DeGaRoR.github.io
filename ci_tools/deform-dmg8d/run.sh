#!/bin/bash
# [CLOUD] DEFORM deform-dmg8d: GATE DMGMEMBERS on 51064f379e (the new 8d pinned, (2) narrowed, (2) MEMBER FIRST) - the proof
R=$(pwd); O=$R/ci/deform-dmg8d; mkdir -p $O; cd $R/flyDiy
echo "HEAD $(git rev-parse --short HEAD)" > $O/steps.txt
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" >> $O/steps.txt
node tools/_dmg_members_check.js > $O/dmgmembers.txt 2>&1; echo "dmgmembers rc $?" >> $O/steps.txt
{ echo "DONE deform-dmg8d"; cat $O/steps.txt; grep "8d\|(2)\|(sized\|REPORT\|OPEN\|FAIL\|^GATE\|checks$\|^[A-Z][A-Za-z0-9 ]*:$" $O/dmgmembers.txt | cut -c1-500; } > $O/summary.txt; cat $O/summary.txt
