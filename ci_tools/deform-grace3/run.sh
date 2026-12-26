#!/bin/bash
# [CLOUD] DEFORM deform-grace3: SPAWN-GRACE -3 7e471e6d2a (this ref's parent) - REDS' GATE STANDYIELD (c67b6eedf9's file,
# copied in for the job only) over the WHOLE list, shards 0..3 (the index is 0..N-1), two at a time; then the 20 damage /
# gear / take-off gates and the 12 pushed ones. Built once, no checkout. Live's own reads: reds-grace-live + deform-grace2
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-grace3; mkdir -p $O; : > $O/steps.txt
cp ci_tools/deform-grace3/_standyield_check.js flyDiy/tools/_standyield_check.js
echo "HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
for pair in "0 1" "2 3"; do
  for s in $pair; do (node tools/_standyield_check.js --shard=$s/4 > $O/sy_$s.txt 2>&1; echo "  STANDYIELD $s/4 rc $? $(grep '^GATE' $O/sy_$s.txt)" >> $O/steps.txt) & done; wait
done
G1=DMGMEMBERS,DMGCERT,DMGGEAR,GEARFALL,DMGSETTLE,SETTLE,STAND,DMGINTEGRITY,DMGSCAR,DMGFALL,DMGNOSE,DMGNOSEOVER,TREECRASH,DMGDETERMINISM,DMGTYRE,DMGDAMP,TAILWHEEL,TAKEOFF,DMGPLOUGH,DMGFLOATTO
G2=TOW,WINCH,TRAILER,TOWNKIT,HUB,LINKFLEX,DESIGNCHECK,DMGCLUSTERS,DMGINST,GENPAIRS
node tools/run_gates.js --no-build --jobs=2 --verbose --only=$G1,$G2 > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
cd $R; { echo "DONE deform-grace3"; cat $O/steps.txt; for s in 0 1 2 3; do echo "== sy_$s"; grep -i "FAIL\|yield\|^GATE" $O/sy_$s.txt | cut -c1-260 | head -14; done; echo "== gates"; grep "^GATE\|  FAIL\|^FAIL" $O/gates.txt | cut -c1-250 | head -50; } > $O/summary.txt; cat $O/summary.txt
