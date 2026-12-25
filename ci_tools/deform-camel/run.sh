#!/bin/bash
# [CLOUD] DEFORM deform-camel (A0 25 Dec): the Camel's TRIMMED map cut by size_cards' own recipe (--cut --trim=4) on the V5
# head, written into its card (--into), the index, GATE SIZING (with its recipe re-cut) and SIZECORE; the card copied out
R=$(pwd); O=$R/ci/deform-camel; mkdir -p $O/cards; : > $O/steps.txt
st() { echo "== $1 rc $2 $(date +%T)" >> $O/steps.txt; }
cd $R/flyDiy; C=builds/candidates/camel_2026-10.json
node tools/build.js > $O/build.txt 2>&1; st build $?
node tools/size_cards.js --cut=$C --trim=4 --out=$O/sizing_camel_2026-10.json > $O/cut.txt 2>&1; st cut $?
node tools/size_cards.js --into=$O > $O/into.txt 2>&1; st into $?
node tools/size_cards.js --index > $O/index.txt 2>&1; st index $?
mkdir -p $O/cards/flyDiy/builds/candidates $O/cards/flyDiy/src/core; cp $C $O/cards/flyDiy/$C; cp src/core/sizing_index.json $O/cards/flyDiy/src/core/
node tools/size_cards.js --check > $O/check.txt 2>&1; st check $?
node tools/_size_core_check.js > $O/sizecore.txt 2>&1; st sizecore $?
{ echo "DONE deform-camel"; cat $O/steps.txt; grep -h "RESULT\|^trim\|the pass from" $O/cut.txt | tail -12; grep -h "camel" $O/into.txt $O/check.txt; tail -1 $O/check.txt; grep -h "^FAIL" $O/sizecore.txt; } > $O/summary.txt
