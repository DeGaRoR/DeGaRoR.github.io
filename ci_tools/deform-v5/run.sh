#!/bin/bash
# [CLOUD] DEFORM deform-v5: GEN_SIZE_V 5 - build, restamp v4 -> v5, index, SIZING, SIZECORE (F: every path + the strict
# negatives), the four paths, CERTGATES selftest, FINKEEL, FLOWNBAKE, AUDIOENG; the restamped cards copied out
R=$(pwd); T=$R/ci_tools/deform-v5; O=$R/ci/deform-v5; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
node tools/size_cards.js --restamp > $O/restamp.txt 2>&1; st restamp $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
node tools/size_cards.js --check > $O/check.txt 2>&1; st check $?
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; st sizecore $?
node $T/twopaths.js > $O/twopaths.txt 2>&1; st twopaths $?
node tools/_certgates_check.js --selftest > $O/certgates.txt 2>&1; st certgates $?
node tools/_finkeel_check.js > $O/finkeel.txt 2>&1; st finkeel $?
node tools/_flown_bake_check.js > $O/flownbake.txt 2>&1; st flownbake $?
node tools/audio/_engine_check.js > $O/audioeng.txt 2>&1; st audioeng $?
node tools/_specfix_check.js > $O/specfix.txt 2>&1; st specfix $?
node tools/_joinparity_check.js > $O/joinparity.txt 2>&1; st joinparity $?
{ echo "DONE deform-v5"; cat $O/steps.txt; grep -h "^FAIL" $O/sizecore.txt; grep -h "^GATE \|PASS\b" $O/specfix.txt $O/joinparity.txt $O/check.txt $O/finkeel.txt $O/flownbake.txt $O/audioeng.txt | tail -8; } > $O/summary.txt
