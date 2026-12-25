#!/bin/bash
# [CLOUD] DEFORM deform-dmgm: GATE DMGMEMBERS with the sized-card rows (A0 25 Dec), on trial-3 + the gate commit
R=$(pwd); O=$R/ci/deform-dmgm2; mkdir -p $O; cd flyDiy
node tools/build.js > $O/build.txt 2>&1
node tools/_dmg_members_check.js > $O/dmgmembers.txt 2>&1; echo "rc $?" >> $O/dmgmembers.txt
{ echo "DONE deform-dmgm2"; grep -E "FAIL|NEG|G1840|G1894|sized|^GATE|checks" $O/dmgmembers.txt | cut -c1-400; } > $O/summary.txt
