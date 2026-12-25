#!/bin/bash
# [CLOUD] DEFORM deform-c172: why the sized Cessna's bench breaks a wing member before its strut group (A0 25 Dec)
R=$(pwd); T=$R/ci_tools/deform-c172; O=$R/ci/deform-c172; mkdir -p $O; cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1
node $T/probe.js > $O/probe.txt 2>&1; echo "probe rc $?" >> $O/probe.txt
{ echo "DONE deform-c172"; cut -c1-400 $O/probe.txt; } > $O/summary.txt; cat $O/summary.txt
