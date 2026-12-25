#!/bin/bash
# [CLOUD] DEFORM deform-cgfix <fix|base>: the CG-envelope corners fly the parent's map (A0 25 Dec, trial-4). fix = this tree;
# base = 64_gen_build.js as on trial-3 51b0cbf4a. Each: build, the sized cards' own envelopes, the gates that read the envelope (A0 25 Dec: FLIGHTQ, CGBAND, REALBAND, SIZING, SIZECORE, PLANEFICHE, PROCURE, FLOWNBAKE, CERTGATES).
M=${1:-fix}; R=$(pwd); T=$R/ci_tools/deform-cgfix; O=$R/ci/deform-cgfix2-$M; mkdir -p $O; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
[ "$M" = base ] && git checkout 51b0cbf4a9 -- flyDiy/src/core/64_gen_build.js
git log -1 --format=%H > $O/head.txt; git diff --stat 51b0cbf4a9 -- flyDiy/src >> $O/head.txt
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
O=$O node $T/corners.js > $O/corners.txt 2>&1; st corners $?
[ "$M" = fix ] && { node $T/absurd.js > $O/absurd.txt 2>&1; st absurd $?; }
node tools/run_gates.js --no-build --jobs=4 --verbose --only=FLIGHTQ,CGBAND,REALBAND,SIZING,SIZECORE,PLANEFICHE,PROCURE,FLOWNBAKE,CERTGATES > $O/gates.txt 2>&1; st gates $?
{ echo "DONE deform-cgfix2-$M"; cat $O/steps.txt; grep "^GATE .*FAIL" $O/gates.txt; grep -c "^GATE .*PASS" $O/gates.txt; cat $O/absurd.txt 2>/dev/null; } > $O/summary.txt
