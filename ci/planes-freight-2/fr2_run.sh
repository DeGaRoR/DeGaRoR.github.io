#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; D=$S/fr2; mkdir -p $D
R1=100f995412e54e8bb9652586b7294516ac3c57e7; R2=9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44
cd /workspace/DeGaRoR.github.io; git worktree add -q --detach $S/w_fr1 $R1; git worktree add -q --detach $S/w_fr2 $R2
cd $S/w_fr1 && [ "$(git rev-parse HEAD)" = "$R1" ] && echo "1 HEAD ok $R1" >> $D/steps.txt || { echo "1 HEAD WRONG" >> $D/steps.txt; exit 1; }
(cd flyDiy && node tools/build.js > $D/build1.log 2>&1; echo "1 build exit $? $(date -u +%TZ)" >> $D/steps.txt)
cd $S/w_fr1/flyDiy/tools
for X in "FREIGHT _freight_check.js" "SNAPSHOTS snapshots.js --check" "CONTRACTS _contracts_check.js" "PROCURE _procure_check.js" "COMMITHYGIENE _commit_hygiene.js"; do set -- $X; id=$1; shift; echo "== $id start $(date -u +%TZ)" >> $D/steps.txt; FLYDIY_FREIGHT_NOCACHE=1 timeout 3600 node --max-old-space-size=4096 "$@" > $D/1_$id.log 2>&1; echo "== $id exit $? $(date -u +%TZ)" >> $D/steps.txt; done
cd $S/w_fr2 && [ "$(git rev-parse HEAD)" = "$R2" ] && echo "2 HEAD ok $R2" >> $D/steps.txt || { echo "2 HEAD WRONG" >> $D/steps.txt; exit 1; }
(cd flyDiy && node tools/build.js > $D/build2.log 2>&1; echo "2 build exit $? $(date -u +%TZ)" >> $D/steps.txt)
git add -A; cd flyDiy; node tools/snapshots.js --write > $D/write2.log 2>&1; echo "2 write exit $? $(date -u +%TZ)" >> $D/steps.txt
cd $S/w_fr2; git diff --text -- flyDiy/src > $D/master_src.patch; git diff --stat > $D/master_stat.txt; git diff --numstat | awk '$1=="-"{print "BINARY "$3}' > $D/bin2.txt
touch $S/.fr2_done
