#!/bin/bash
# [CLOUD] DEFORM deform-grace: the SPAWN-GRACE cure fe14c88289 (on live e1957d192a) against live itself - REDS' GATE
# STANDYIELD (738ffb8b42's file, copied in for the job only) over the WHOLE list in 4 shards, then the damage / gear /
# take-off gates; first the cure (this ref), then live: checkout -f, the gate file back, build - NEVER a checkout after a build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/grace_run.sh" ]; then cp "$0" /tmp/grace_run.sh; cp ci_tools/deform-grace/_standyield_check.js /tmp/_standyield_check.js; exec bash /tmp/grace_run.sh; fi
R=$(pwd); O=$R/ci/deform-grace; mkdir -p $O; : > $O/steps.txt
GATES=DMGMEMBERS,DMGCERT,DMGGEAR,GEARFALL,DMGSETTLE,SETTLE,STAND,DMGINTEGRITY,DMGSCAR,DMGFALL,DMGNOSE,DMGNOSEOVER,TREECRASH,DMGDETERMINISM,DMGTYRE,DMGDAMP,TAILWHEEL,TAKEOFF,DMGPLOUGH,DMGFLOATTO
for c in cure e1957d192a46e09ff299bcc73bb32e49b884e126; do
  n=$(echo $c | cut -c1-10)
  if [ $c != cure ]; then git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }; fi
  cp /tmp/_standyield_check.js flyDiy/tools/_standyield_check.js
  echo "$n HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "  build rc $? $(date +%T)" >> $O/steps.txt
   for s in 1 2 3 4; do node tools/_standyield_check.js --shard=$s/4 > $O/sy_${n}_$s.txt 2>&1; echo "  STANDYIELD $s/4 rc $? $(grep '^GATE' $O/sy_${n}_$s.txt)" >> $O/steps.txt; done
   node tools/run_gates.js --no-build --jobs=2 --verbose --only=$GATES > $O/gates_$n.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt)
done
{ echo "DONE deform-grace"; cat $O/steps.txt; for f in $O/sy_*.txt; do echo "== $(basename $f)"; grep -i "FAIL\|yield" $f | cut -c1-250 | head -12; done; for f in $O/gates_*.txt; do echo "== $(basename $f)"; grep "^GATE\|  FAIL" $f | cut -c1-250 | head -40; done; } > $O/summary.txt; cat $O/summary.txt
