#!/bin/bash
# [CLOUD] DEFORM deform-dmge-3: GATE DMGMEMBERS with the new 8d (on a certificate-stamped sim) + (2) narrowed + (2)
# MEMBER FIRST (the pinned list: metal WF-WF x1.68); the 8d pin empty (a naming run); then the bench's run-to-run spread:
# the metal Cessna's child 3 times more, each in its own process (nAtB, the first member)
R=$(pwd); O=$R/ci/deform-dmge3; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $?" > $O/steps.txt
node tools/_dmg_members_check.js > $O/dmgmembers.txt 2>&1; echo "dmgmembers rc $?" >> $O/steps.txt
for i in 1 2 3; do node tools/_dmg_members_check.js --build metal > $O/metal_$i.txt 2>&1; node -e "
const l=require('fs').readFileSync('$O/metal_$i.txt','utf8').split('\n').reverse().find(x=>x.indexOf('RESULT ')===0);const r=JSON.parse(l.slice(7)),b=r.bench||{};
console.log('metal run $i: first member '+(b.fb&&b.fb.tags)+' at '+b.nAtB+' g, factor '+(b.nAtB/(1.5*r.limN)).toFixed(4)+', group '+(b.g0&&b.g0.key)+' at '+b.nAtG)" >> $O/spread.txt 2>&1; done
{ echo "DONE deform-dmge-3"; cat $O/steps.txt; grep "8d\|(2)\|(sized\|REPORT\|OPEN\|FAIL\|^GATE\|checks$\|^[A-Z][A-Za-z0-9 ]*:$" $O/dmgmembers.txt | cut -c1-900; echo "-- spread"; cat $O/spread.txt; } > $O/summary.txt; cat $O/summary.txt
