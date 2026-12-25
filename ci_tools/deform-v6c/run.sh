#!/bin/bash
# [CLOUD] DEFORM deform-v6c: the sizing-6 head's tree (437c -> trim -> Camel -> PC-6 hold-out -> V6 code, + DMGMEMBERS's
# gate and FINKEEL's verdict line in the tree): the cards re-signed v5 -> v6 here and copied out, the trees' hashes
# printed (the head committed from these cards must match), then A0's list: SIZING, SIZECORE, DMGMEMBERS, CERTGATES,
# FINKEEL, SPECFIX, FLOWNBAKE
R=$(pwd); O=$R/ci/deform-v6c; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
node tools/size_cards.js --restamp > $O/restamp.txt 2>&1; st restamp $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
(cd $R && GIT_INDEX_FILE=$O/.idx git read-tree HEAD && GIT_INDEX_FILE=$O/.idx git add -A flyDiy/builds flyDiy/src/core/sizing_index.json && GIT_INDEX_FILE=$O/.idx git write-tree --prefix=flyDiy/builds/ > $O/tree_builds.txt && GIT_INDEX_FILE=$O/.idx git write-tree --prefix=flyDiy/src/core/ > $O/tree_core.txt; rm -f $O/.idx); st trees $?
node tools/build.js > $O/build2.txt 2>&1; st build2 $?
node tools/run_gates.js --no-build --jobs=4 --verbose --only=SIZING,SIZECORE,DMGMEMBERS,CERTGATES,FINKEEL,SPECFIX,FLOWNBAKE > $O/gates.txt 2>&1; st gates $?
{ echo "DONE deform-v6c"; cat $O/steps.txt; echo "trees: builds $(cat $O/tree_builds.txt) core $(cat $O/tree_core.txt)"; grep -h "^REFUSED" $O/restamp.txt | cut -c1-300; tail -3 $O/restamp.txt | cut -c1-300; grep -E "^  ?FAIL|^GATE |^SIZING|^[A-Z0-9]+ +(PASS|FAIL|SKIP) " $O/gates.txt | cut -c1-260; } > $O/summary.txt
