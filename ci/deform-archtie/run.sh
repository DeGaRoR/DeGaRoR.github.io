#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; A=$S/arc; w=$1; out=$2
IDS=STOL,REALBAND,REALREFS,ULTRALIGHT,LIGHTWING,ARCHETYPES,POD,GLIDE,TOW,DMGCERT,CERTGATES,WEIGHT,DESIGNCHECK,GEN
a=$(date -u +%FT%TZ); cd $S/$w/flyDiy && node tools/run_gates.js --no-build --jobs=2 --verbose --only=$IDS > $A/$out 2>&1 < /dev/null; e=$?
echo "EXIT=$e" >> $A/$out; echo "$w | node tools/run_gates.js --no-build --jobs=2 --verbose --only=$IDS > $out | exit $e | $a | $(date -u +%FT%TZ)" >> $A/steps.txt; touch $A/done_$w
