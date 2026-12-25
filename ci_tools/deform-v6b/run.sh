#!/bin/bash
# [CLOUD] DEFORM deform-v6b: the sizing-6 head's tree - 437c -> trim -> Camel -> PC-6 hold-out -> V6 code (+ DMGMEMBERS's
# gate in the tree): the cards re-signed v5 -> v6 here, copied out, the flyDiy tree's hash printed (the head committed
# from these cards must have the same tree), then the stamp checks, the corners, and the FULL node count (--all) on it
R=$(pwd); T=$R/ci_tools/deform-v6b; O=$R/ci/deform-v6b; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
node tools/size_cards.js --restamp > $O/restamp.txt 2>&1; st restamp $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
(cd $R && GIT_INDEX_FILE=$O/.idx git read-tree HEAD && GIT_INDEX_FILE=$O/.idx git add -A flyDiy/builds flyDiy/src/core/sizing_index.json && GIT_INDEX_FILE=$O/.idx git write-tree --prefix=flyDiy/builds/ > $O/tree_builds.txt && GIT_INDEX_FILE=$O/.idx git write-tree --prefix=flyDiy/src/core/ > $O/tree_core.txt; rm -f $O/.idx); st trees $?
node tools/build.js > $O/build2.txt 2>&1; st build2 $?
node tools/size_cards.js --check > $O/check.txt 2>&1; st check $?
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; st sizecore $?
node $T/keydiff.js > $O/keydiff.txt 2>&1; st keydiff $?
O=$O node $T/corners.js > $O/corners.txt 2>&1; st corners $?
node tools/run_gates.js --no-build --all --jobs=4 > $O/gates.txt 2>&1; st gates-all $?
{ echo "DONE deform-v6b"; cat $O/steps.txt; echo "trees: builds $(cat $O/tree_builds.txt) core $(cat $O/tree_core.txt)"; grep -h "^REFUSED\|^FAIL" $O/restamp.txt $O/sizecore.txt | cut -c1-400; grep -h "GATE \|^SIZING" $O/check.txt $O/sizecore.txt | cut -c1-200; grep -E "^[A-Z0-9]+ +(FAIL|SKIP)|^BATTERY|^GATES" $O/gates.txt | cut -c1-200; grep -v "SIZING STALE" $O/corners.txt | grep -i "pc6\|beaver\|camel" | cut -c1-300; } > $O/summary.txt
