#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; W=$S/w_sw; D=$S/sw; mkdir -p $D; cd $W/flyDiy
echo "write start $(date -u +%TZ)" > $D/steps.txt
node tools/snapshots.js --write > $D/write.log 2>&1; echo "write exit $? $(date -u +%TZ)" >> $D/steps.txt
cd $W; git diff --text > $D/snap.patch; git diff --stat > $D/snap_stat.txt; git diff --numstat | awk '$1=="-"{print "BINARY "$3}' > $D/binaries.txt; git diff --name-only > $D/changed.txt
cd tools 2>/dev/null; cd $W/flyDiy/tools
g(){ side=$1; shift; for X in "SNAPSHOTS snapshots.js --check" "CONTRACTS _contracts_check.js" "FREIGHT _freight_check.js" "PROCURE _procure_check.js"; do set -- $X; id=$1; shift; echo "== $id ($side) start $(date -u +%TZ)" >> $D/steps.txt; timeout 3600 node --max-old-space-size=4096 "$@" > $D/${side}_$id.log 2>&1; echo "== $id ($side) exit $? $(date -u +%TZ)" >> $D/steps.txt; done; }
g P
cd $W && git checkout -q -- . && git diff --quiet && echo "clean (= built c6ff5cd98) restored $(date -u +%TZ)" >> $D/steps.txt; cd $W/flyDiy/tools
g B
touch $S/.sw_done
