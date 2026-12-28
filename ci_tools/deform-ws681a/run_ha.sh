#!/bin/bash
# [CLOUD] DEFORM deform-ws681h-a: WS-681 H, the lean cure (this ref's parent 00b93f32f8 = claude/deform-ws681h-wip-1: the guard + the lean armFrame, on the grace ready
# 2447f1459d) - THE GATES on its own tree: ARMLOAD, FLATPOST, STANDYIELD, FLEX, ULTRALIGHT and the DMG gates (--jobs=2), then
# DMGCERT ALONE (--jobs=1: it times a cache - W4 / W5 only, never W6-W10). Node only. The base's rows for the known reds are
# grace7's P2 (the same tree without step A); A0 28 Dec: the full damage gates, before the merged tree.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-ws681h-a; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-ws681h-a"; cat $O/steps.txt; for f in gates gates_cert; do [ -f $O/$f.txt ] && { echo "== $f"; grep -E "^GATE [A-Z0-9-]+: |^\s*FAIL" $O/$f.txt | cut -c1-260 | head -120; }; done; } > $O/summary.txt; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T) solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=2 --verbose --only=ARMLOAD,FLATPOST,STANDYIELD,FLEX,ULTRALIGHT,DMGMEMBERS,DMGDRIVE,DMGFALL,DMGINTEGRITY,DMGOCCUPANT,DMGSETTLE,DMGNOSEOVER,DMGNOSE,DMGWRECK,DMGWALL,DMGGEAR,DMGCLUSTERS,DMGDAMP,DMGTYRE,DMGSCAR,DMGDETERMINISM,DMGFABRIC,DMGCOMPOSITE,DMGPOD > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (the gates done; DMGCERT alone running)"; cd flyDiy
node tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGCERT > $O/gates_cert.txt 2>&1; echo "  DMGCERT alone rc $? $(date +%T)" >> $O/steps.txt
cd $R; git checkout -q -- flyDiy; summ "DONE"; cat $O/summary.txt
