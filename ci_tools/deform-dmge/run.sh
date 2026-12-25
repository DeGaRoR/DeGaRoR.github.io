#!/bin/bash
# [CLOUD] DEFORM deform-dmge: GATE DMGMEMBERS with the new 8d (fittings >= 1.0 x, members beside them >= 1.15 x, the
# physics-capped named) and (2) narrowed, on trial-4b; the pin is EMPTY on purpose - this run names the capped members
R=$(pwd); O=$R/ci/deform-dmge; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" > $O/steps.txt
node tools/_dmg_members_check.js > $O/dmgmembers.txt 2>&1; echo "dmgmembers rc $?" >> $O/steps.txt
{ echo "DONE deform-dmge"; cat $O/steps.txt; grep "8d\|(sized\|REPORT\|OPEN\|FAIL\|^GATE\|checks$\|^[A-Z][A-Za-z0-9 ]*:$" $O/dmgmembers.txt | cut -c1-900; } > $O/summary.txt; cat $O/summary.txt
