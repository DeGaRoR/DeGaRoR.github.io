#!/bin/bash
# [CLOUD] DEFORM deform-v6: GEN_SIZE_V 6 (the player's loading out of the key) - build, the 20 cards re-signed v5 -> v6
# (proven, byte for byte), index, SIZING, SIZECORE (G: every loading path), the loading key diff, the envelope corners,
# then the gates that read the stamp or the envelope; the re-signed cards copied out
R=$(pwd); T=$R/ci_tools/deform-v6; O=$R/ci/deform-v6; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy
node tools/build.js > $O/build.txt 2>&1; st build $?
node tools/size_cards.js --restamp > $O/restamp.txt 2>&1; st restamp $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
(cd $R && git diff --name-only -- flyDiy/builds flyDiy/src/core/sizing_index.json) > $O/cards.txt
while read f; do mkdir -p "$O/cards/$(dirname "$f")"; cp "$R/$f" "$O/cards/$f"; done < $O/cards.txt
node tools/build.js > $O/build2.txt 2>&1; st build2 $?
node tools/size_cards.js --check > $O/check.txt 2>&1; st check $?
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; st sizecore $?
node $T/keydiff.js > $O/keydiff.txt 2>&1; st keydiff $?
O=$O node $T/corners.js > $O/corners.txt 2>&1; st corners $?
node tools/run_gates.js --no-build --jobs=4 --verbose --only=SPECFIX,CERTGATES,FINKEEL,FLOWNBAKE,AUDIOENG,CGBAND,REALBAND,PLANEFICHE,PROCURE,FLIGHTQ > $O/gates.txt 2>&1; st gates $?
{ echo "DONE deform-v6"; cat $O/steps.txt; grep -h "^REFUSED\|^FAIL" $O/restamp.txt $O/sizecore.txt | cut -c1-400; grep -h "GATE " $O/check.txt $O/sizecore.txt $O/gates.txt | grep -v "^\[" | cut -c1-200; grep -v "SIZING STALE" $O/corners.txt | grep -i "pc6\|beaver" | cut -c1-300; } > $O/summary.txt
