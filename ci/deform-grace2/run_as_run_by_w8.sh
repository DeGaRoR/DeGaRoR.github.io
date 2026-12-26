#!/bin/bash
# [CLOUD] DEFORM deform-grace2: SPAWN-GRACE -2 (an outside push ends the grace) against live, on the gates whose sims are
# pushed (sim.impulse): TOW, WINCH, TRAILER, TOWNKIT, HUB, LINKFLEX, DESIGNCHECK, DMGCLUSTERS, DMGINST, GENPAIRS + the
# arm-sensitive DMGDETERMINISM, TAKEOFF. First -2 (this ref), then live: checkout -f, build - NEVER a checkout after a build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/grace2_run.sh" ]; then cp "$0" /tmp/grace2_run.sh; exec bash /tmp/grace2_run.sh; fi
R=$(pwd); O=$R/ci/deform-grace2; mkdir -p $O; : > $O/steps.txt
GATES=TOW,WINCH,TRAILER,TOWNKIT,HUB,LINKFLEX,DESIGNCHECK,DMGCLUSTERS,DMGINST,GENPAIRS,TAKEOFF   # W8: DMGDETERMINISM SKIPPED-BROWSER (it launches Chromium); nothing else changed
for c in cure e1957d192a46e09ff299bcc73bb32e49b884e126; do
  n=$(echo $c | cut -c1-10)
  if [ $c != cure ]; then git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }; fi
  echo "$n HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "  build rc $? $(date +%T)" >> $O/steps.txt
   node tools/run_gates.js --no-build --jobs=2 --verbose --only=$GATES > $O/gates_$n.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt)
done
{ echo "DONE deform-grace2"; cat $O/steps.txt; for f in $O/gates_*.txt; do echo "== $(basename $f)"; grep "^GATE\|  FAIL" $f | cut -c1-250 | head -30; done; } > $O/summary.txt; cat $O/summary.txt
