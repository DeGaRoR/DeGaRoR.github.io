#!/bin/bash
# REDS job ws681h-rc (28 Dec): Deform's H on the release candidate (claude/deform-ws681h-rc-2 1733560589 = rc-1 9d30ae5290 + the slack-wire guard line).
# PART A (W4 or W5 only: DMGCERT times a cache): Deform's run_hrca.sh as written (STANDYIELD ALONE FIRST, the damage gates --jobs=2, DMGCERT alone),
# then REDS's extras: COMMITHYGIENE, and the two NEW gates each alone through run_gates --jobs=1 --only=ID, then JOINPARITY (the RC's base = 3 rogues:
# _dragpause, _glareseat, _posetol; H's two new gate files must not add a fourth).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-ws681h-rc-a
bash ci_tools/deform-ws681a/run_hrca.sh
cd flyDiy; node tools/build.js > $O/extra_build.txt 2>&1; echo "REDS extra build rc $? $(date +%T)" >> $O/steps.txt
for g in COMMITHYGIENE ARMLOAD FLATPOST JOINPARITY; do node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g > $O/extra_$g.txt 2>&1; echo "REDS extra $g alone rc $? $(date +%T) $(grep -E "^GATE $g" $O/extra_$g.txt | tail -1 | cut -c1-120)" >> $O/steps.txt; done
grep -E "no tool flies" $O/extra_JOINPARITY.txt >> $O/steps.txt || true
cd $R; git checkout -q -- flyDiy; { echo "DONE (with REDS extras) deform-ws681h-rc-a"; cat $O/steps.txt; for f in gates_sy gates gates_cert; do [ -f $O/$f.txt ] && { echo "== $f"; grep -E "^GATE [A-Z0-9-]+: |^\s*FAIL" $O/$f.txt | cut -c1-260 | head -120; }; done; for g in COMMITHYGIENE ARMLOAD FLATPOST JOINPARITY; do echo "== extra $g"; grep -E "^GATE |^\s*FAIL|^FAIL" $O/extra_$g.txt | cut -c1-260 | head -20; done; } > $O/summary.txt; cat $O/summary.txt
