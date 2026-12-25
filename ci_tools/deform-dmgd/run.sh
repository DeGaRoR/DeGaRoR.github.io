#!/bin/bash
# [CLOUD] DEFORM deform-dmgd: GATE DMGMEMBERS with its 8d row (the fittings' 1.15 over their certified load) on trial-4b
R=$(pwd); O=$R/ci/deform-dmgd; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" > $O/steps.txt
node tools/_dmg_members_check.js > $O/dmgmembers.txt 2>&1; echo "dmgmembers rc $?" >> $O/steps.txt
{ echo "DONE deform-dmgd"; cat $O/steps.txt; grep "8d\|(sized)\|FAIL\|^GATE\|checks$\|:$" $O/dmgmembers.txt | cut -c1-260; } > $O/summary.txt; cat $O/summary.txt
