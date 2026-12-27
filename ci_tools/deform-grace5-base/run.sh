#!/bin/bash
# [CLOUD] DEFORM deform-grace5-base: the BASE reads for deform-grace5-30's 11 red gates. This ref's parent is d1b1d02344
# (noseleg-1 + its fix-up), which differs from REDS' ff0d48a4b7 (the -5 tree) by flyDiy/src/core/30_solver.js ONLY, so
# each gate here against grace5-30 is a clean A/B of the spawn grace. Built once, no checkout. Node only.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-grace5-base; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1) solver $(git rev-parse --short=10 HEAD:flyDiy/src/core/30_solver.js)" >> $O/steps.txt
[ "$(git rev-parse --short=10 HEAD:flyDiy/src/core/30_solver.js)" = "bc9f80dc3a" ] || { echo "WRONG SOLVER - not the base" >> $O/steps.txt; cat $O/steps.txt; exit 3; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
G=DMGSCAR,TREECRASH,DMGTYRE,DMGDAMP,TAILWHEEL,TAKEOFF,TOW,DESIGNCHECK,DMGCLUSTERS
node tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
for g in DMGGEAR DMGDETERMINISM; do
  node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g > $O/gate_$g.txt 2>&1; echo "  $g alone rc $? $(date +%T) $(grep '^GATE' $O/gate_$g.txt | head -1)" >> $O/steps.txt
done
cd $R; { echo "DONE deform-grace5-base (base d1b1d02344 for grace5-30's 11 reds)"; cat $O/steps.txt; echo "== gates"; grep -h "^GATE\|  FAIL\|^FAIL\|NO VERDICT" $O/gates.txt $O/gate_DMGGEAR.txt $O/gate_DMGDETERMINISM.txt | cut -c1-260 | head -90; } > $O/summary.txt; cat $O/summary.txt
