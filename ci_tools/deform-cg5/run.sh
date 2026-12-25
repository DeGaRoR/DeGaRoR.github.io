#!/bin/bash
# [CLOUD] DEFORM deform-cg5: every sized card's balance on the V5 head (the corners with the map), the PC-6's added mass
R=$(pwd); T=$R/ci_tools/deform-cg5; export O=$R/ci/deform-cg5; mkdir -p $O
cd flyDiy && node tools/build.js > $O/build.txt 2>&1 || { echo "FAIL build" > $O/summary.txt; exit 1; }
node tools/_size_cg_probe.js --json=$O/cgprobe.json > $O/cgprobe.txt 2>&1; echo "cgprobe rc $?" > $O/table.txt
node $T/cg5.js > $O/cg5.txt 2>&1; echo "cg5 rc $?" >> $O/table.txt
{ echo "DONE deform-cg5"; cat $O/table.txt; grep -h "BELOW ZERO\|worse by\|NOT APPLIED" $O/cg5.txt; } > $O/summary.txt
