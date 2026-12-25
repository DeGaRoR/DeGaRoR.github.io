#!/bin/bash
# [CLOUD] DEFORM deform-sp (A0 25 Dec): the Super Petrel's map (the listed V4_2, the final recipe, the balance rule) and
# every composite plane on the list on the certified bench, first break vs its own ultimate
R=$(pwd); T=$R/ci_tools/deform-sp; O=$R/ci/deform-sp; mkdir -p $O; : > $O/steps.txt; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
( timeout 5400 node tools/size_cards.js --cut=builds/candidates/superpetrel_V4_2.json --trim=4 --out=$O/sizing_superpetrel_V4_2.json > $O/cut_sp.txt 2>&1; echo "cut rc $? $(date +%T)" >> $O/steps.txt ) &
node $T/probe.js tools/fixtures/test_copies/superpetrel_V4_1.json > $O/probe.txt 2> $O/probe_err.txt; echo "probe rc $? $(date +%T)" >> $O/steps.txt
wait
node $T/probe.js "" builds/candidates/superpetrel_V4_2.json=$O/sizing_superpetrel_V4_2.json 2>/dev/null | grep "NEW cut" > $O/probe_sp_map.txt; echo "probe-map rc $? $(date +%T)" >> $O/steps.txt
{ echo "DONE deform-sp"; cat $O/steps.txt; cat $O/probe.txt; cat $O/probe_sp_map.txt; grep "^trim\|the pass from\|^BALANCE" $O/cut_sp.txt; } > $O/summary.txt; cat $O/summary.txt
