#!/bin/bash
# reds-grace (* A0 REDS, 26 Dec, A0: Deform s SPAWN-GRACE fe14c88289 split over two workers): SIDE=cure runs this ref (the cure +
# ci_tools), SIDE=live checks out live e1957d192a (checkout -f BEFORE the build, never after). Each: build, GATE STANDYIELD
# (c67b6eedf9 s file, copied in for the job only) over the WHOLE list as shards 0..3 of 4 (two at a time), then Deform s 20 gates.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
case "$SIDE" in cure|live) ;; *) echo "SIDE=cure|live"; exit 2;; esac
if [ "$0" != "/tmp/rgrace_run.sh" ]; then cp "$0" /tmp/rgrace_run.sh; cp ci_tools/reds-grace/_standyield_check.js /tmp/rg_sy.js; exec bash /tmp/rgrace_run.sh; fi
R=$(pwd); O=$R/ci/reds-grace-$SIDE; mkdir -p $O; : > $O/steps.txt
GATES=DMGMEMBERS,DMGCERT,DMGGEAR,GEARFALL,DMGSETTLE,SETTLE,STAND,DMGINTEGRITY,DMGSCAR,DMGFALL,DMGNOSE,DMGNOSEOVER,TREECRASH,DMGDETERMINISM,DMGTYRE,DMGDAMP,TAILWHEEL,TAKEOFF,DMGPLOUGH,DMGFLOATTO
if [ $SIDE = live ]; then git checkout -q -f e1957d192a46e09ff299bcc73bb32e49b884e126 || { echo "checkout FAILED" >> $O/steps.txt; exit 1; }; fi
echo "$SIDE HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
cp /tmp/rg_sy.js flyDiy/tools/_standyield_check.js; rm -rf flyDiy/tools/.joincache
(cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "  build rc $? $(date +%T)" >> $O/steps.txt
 for pair in "0 1" "2 3"; do for i in $pair; do timeout 2400 node tools/_standyield_check.js --shard=$i/4 > $O/sy_$i.txt 2>&1 & done; wait; done
 for i in 0 1 2 3; do echo "  STANDYIELD $i/4: $(grep "^GATE" $O/sy_$i.txt) $(grep "every listed plane" $O/sy_$i.txt | cut -c1-90)" >> $O/steps.txt; grep "FAIL" $O/sy_$i.txt | sed "s/^/    /" >> $O/steps.txt; done
 node tools/run_gates.js --no-build --jobs=2 --verbose --only=$GATES > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
 grep "^GATE" $O/gates.txt | sed "s/^/  /" >> $O/steps.txt; grep -E "^s+FAIL" $O/gates.txt | sed "s/^/    /" >> $O/steps.txt)
rm -f flyDiy/tools/_standyield_check.js
{ echo "DONE reds-grace-$SIDE"; cat $O/steps.txt; } > $O/summary.txt; cat $O/summary.txt
