#!/bin/bash
# [CLOUD] DEFORM deform-to8 (A0 25 Dec, cure (b)): the Twin Otter v2 cut again with 8 rounds (was 5: short 8, worst 1.26 at
# the main gear mount), the final recipe otherwise (--trim=4), the balance rule in force; the map + its log pushed
R=$(pwd); O=$R/ci/deform-to8; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" > $O/steps.txt
timeout 5400 node tools/size_cards.js --cut=builds/player/twin_otter_v2_2026-12-24.json --trim=4 --rounds=8 --out=$O/sizing_twin_otter_v2_2026-12-24.json > $O/cut.txt 2>&1; echo "cut rc $? $(date +%T)" >> $O/steps.txt
{ echo "DONE deform-to8"; cat $O/steps.txt; grep "^round\|^trim\|the pass from\|^BALANCE" $O/cut.txt; node -e "const s=require('fs').readFileSync('$O/cut.txt','utf8');const j=JSON.parse(s.slice(s.indexOf('{')));console.log('short',j.short,'under',JSON.stringify(j.under),'kg',JSON.stringify(j.kg))"; } > $O/summary.txt 2>&1; cat $O/summary.txt
