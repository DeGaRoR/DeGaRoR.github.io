#!/bin/bash
# [CLOUD] DEFORM deform-perfrest-a: WS-681 perf at rest (this ref's parent = claude/deform-perfrest-wip-1 on master d33acdc92a):
# the gates on the worker link - SIMWORKER-START, SIMWORKER, DMGSKIN, DMGPAGEW (--jobs=1: page-in-node runs) - then the probe:
# DMGPAGEW's flight with FLYDIY_SIMW.perf() sampled through the crash and the lying (armedN appears, ageMs grows once the
# clock stops). Node only (the page in node, no Chrome). Exits FAIL on a failed build, a red gate or a probe without samples.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-perfrest-a; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy; rm -rf tools/.joincache; node tools/build.js > $O/build.txt 2>&1; RB=$?; echo "build rc $RB $(date +%T)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=1 --verbose --only=SIMWORKER-START,SIMWORKER,DMGSKIN,DMGPAGEW > $O/gates.txt 2>&1; RG=$?; echo "gates rc $RG $(date +%T)" >> $O/steps.txt
cp $R/ci_tools/deform-perfrest/_probe_perfrest.js tools/_probe_perfrest.js
node tools/_probe_perfrest.js > $O/probe.txt 2>&1; RP=$?; echo "probe rc $RP $(date +%T)" >> $O/steps.txt
grep -c '^PERFS ' $O/probe.txt >> $O/steps.txt
cd $R; git checkout -q -- flyDiy
ST=DONE; [ $RB = 0 ] && [ $RG = 0 ] && grep -q '^PERFS \[{' $O/probe.txt || ST=FAIL
{ echo "$ST deform-perfrest-a"; cat $O/steps.txt; echo "== gates"; grep -E "^GATE [A-Z0-9-]+: |^\s*FAIL" $O/gates.txt | cut -c1-260; echo "== probe"; grep -vE '^PERFS ' $O/probe.txt | tail -8 | cut -c1-260; grep '^PERFS ' $O/probe.txt | cut -c1-6000; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
