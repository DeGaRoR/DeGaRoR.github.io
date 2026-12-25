#!/bin/bash
# [CLOUD] DEFORM deform-keelbody (A0 25 Dec, cure (a)): DMGINTEGRITY, FINKEEL, SIZING, STOL, COMMITHYGIENE on the cure
# 817d169052 and on its base 9e64b7af19. Each point: checkout -f, caches off, build, the gates - NEVER a checkout after the build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/keelbody_run.sh" ]; then cp "$0" /tmp/keelbody_run.sh; exec bash /tmp/keelbody_run.sh; fi
R=$(pwd); O=$R/ci/deform-keelbody; mkdir -p $O; : > $O/steps.txt
RUN=${DRY:+echo}
for c in 817d1690526f5a9fc5397660a8cdfffed333dec8 9e64b7af1940a2feee767913483556e6fb1428d2; do
  n=$(echo $c | cut -c1-10)
  $RUN git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }
  echo "$n HEAD $(git rev-parse --short HEAD)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && $RUN node tools/build.js > $O/build_$n.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
   $RUN node tools/run_gates.js --no-build --jobs=2 --verbose --only=DMGINTEGRITY,FINKEEL,SIZING,STOL,COMMITHYGIENE > $O/gates_$n.txt 2>&1; echo "gates rc $? $(date +%T)" >> $O/steps.txt)
done
{ echo "DONE deform-keelbody"; cat $O/steps.txt; for f in $O/gates_*.txt; do echo "== $(basename $f)"; grep "^GATE\|FAIL\|PASS\|SKIP" $f | cut -c1-300 | head -60; done; } > $O/summary.txt; cat $O/summary.txt
