#!/bin/bash
# W26 SCRATCH job e: the ground-effect law at/below the reference, Codex's line vs the clamp; Codex's test; GATE GE.
set -u; R=$(pwd)/tools/w26/oute; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; exit 2; }
W26_NOCLAMP=1 node tools/w26/geclamp.js > $R/noclamp.log 2>&1; node tools/w26/geclamp.js > $R/clamp.log 2>&1
cat $R/noclamp.log $R/clamp.log | cut -c1-200
node tools/test_water_ground_effect.js > $R/codex_test.log 2>&1; echo "codex test:"; tail -2 $R/codex_test.log | cut -c1-200
node tools/run_gates.js --no-build --jobs=2 --only=GE > $R/ge.log 2>&1; grep -hE "PASS|FAIL" $R/ge.log | tail -5
date -u +"END %T"; echo DONE-W26E
