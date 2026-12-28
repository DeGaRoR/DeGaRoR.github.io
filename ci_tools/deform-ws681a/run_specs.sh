#!/bin/bash
# [CLOUD] DEFORM deform-specs-2: the game specs of the DC-3, the T-RUEX and the Cub (_load_build.js, the page's own load chain) for
# remote_calc's dmg_ms.js on the 1060 (A0 28 Dec: the box is measuring). Builds the core first (_load_build.js reads the committed
# core, fresh), dumps, puts the tree back. Node only, ~3 min.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-specs-2; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy; rm -rf tools/.joincache; node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
node $R/ci_tools/deform-ws681a/dump_specs.js tools $O/specs.json > $O/dump.txt 2>&1; echo "dump rc $? $(date +%T) $(cat $O/dump.txt | tail -1)" >> $O/steps.txt
cd $R; git checkout -q -- flyDiy; { echo "DONE deform-specs-2"; cat $O/steps.txt; cat $O/dump.txt; } > $O/summary.txt; cat $O/summary.txt
