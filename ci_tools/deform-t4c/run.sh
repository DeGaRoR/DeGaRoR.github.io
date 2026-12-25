#!/bin/bash
# [CLOUD] DEFORM deform-t4c (A0 25 Dec): trial-4 + K1 (balance) + K2 (CARDS) + K3 (size_cards --resign, SIZECORE I) - is any
# listed plane's map stale on the merged tree? --resign proves each one still holds on the new frame and re-signs it (or
# refuses: a cut), the index, SIZING, SIZECORE with its I table, the 40 listed planes; the re-signed cards copied out
R=$(pwd); T=$R/ci_tools/deform-t4c; O=$R/ci/deform-t4c; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
node tools/_size_core_check.js > $O/sizecore_before.txt 2>&1; st sizecore-before $?
node tools/size_cards.js --resign > $O/resign.txt 2>&1; st resign $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
node tools/build.js > $O/build2.txt 2>&1; st build2 $?
node tools/size_cards.js --check > $O/check.txt 2>&1; st check $?
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; st sizecore $?
node $T/list.js > $O/list.txt 2>&1; st list $?
{ echo "DONE deform-t4c"; cat $O/steps.txt; grep -A60 "^I\. " $O/sizecore_before.txt | grep -v "^ *ok " | head -50 | cut -c1-200; echo "-- resign"; cut -c1-200 $O/resign.txt; echo "-- cards"; cat $O/cards.txt; grep "^GATE" $O/check.txt $O/sizecore.txt; grep "FAIL\|not ok" $O/sizecore.txt | head -10 | cut -c1-200; } > $O/summary.txt
cat $O/summary.txt
