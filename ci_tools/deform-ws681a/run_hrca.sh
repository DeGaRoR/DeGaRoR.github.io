#!/bin/bash
# [CLOUD] DEFORM deform-ws681h-rc-a: WS-681 H CUT ONTO THE RELEASE CANDIDATE 933949d592 (this ref's parent 1733560589 = claude/deform-ws681h-rc-2: the cut 9d30ae5290 + the guard skipping a slack wire; claude/deform-ws681h-rc-1,
# A0 28 Dec) - THE DAMAGE GATES on that tree, as deform-ws681h-a on the old base: ARMLOAD, FLATPOST, STANDYIELD, FLEX, ULTRALIGHT and the
# DMG gates (--jobs=2) - STANDYIELD ALONE FIRST (REDS 28 Dec: the Twin Otter parked) - then DMGCERT ALONE (--jobs=1: it times a cache - W4 / W5 only, never W6-W10). Node only. The candidate's own
# rows (its release count) are the base for any red.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-ws681h-rc-a; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-ws681h-rc-a"; cat $O/steps.txt; for f in gates_sy gates gates_cert; do [ -f $O/$f.txt ] && { echo "== $f"; grep -E "^GATE [A-Z0-9-]+: |^\s*FAIL" $O/$f.txt | cut -c1-260 | head -120; }; done; } > $O/summary.txt; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T) solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=1 --verbose --only=STANDYIELD > $O/gates_sy.txt 2>&1; echo "  STANDYIELD alone rc $? $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (STANDYIELD alone done; the damage gates running)"; cd flyDiy
node tools/run_gates.js --no-build --jobs=2 --verbose --only=ARMLOAD,FLATPOST,FLEX,ULTRALIGHT,DMGMEMBERS,DMGDRIVE,DMGFALL,DMGINTEGRITY,DMGOCCUPANT,DMGSETTLE,DMGNOSEOVER,DMGNOSE,DMGWRECK,DMGWALL,DMGGEAR,DMGCLUSTERS,DMGDAMP,DMGTYRE,DMGSCAR,DMGDETERMINISM,DMGFABRIC,DMGCOMPOSITE,DMGPOD > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (the gates done; DMGCERT alone running)"; cd flyDiy
node tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGCERT > $O/gates_cert.txt 2>&1; echo "  DMGCERT alone rc $? $(date +%T)" >> $O/steps.txt
cd $R; git checkout -q -- flyDiy; summ "DONE"; cat $O/summary.txt
