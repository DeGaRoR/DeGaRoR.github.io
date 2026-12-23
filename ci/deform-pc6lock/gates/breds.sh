#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; Q=$S/qp; IDS=STOL,DMGCERTCOST,DMGCLUSTERS,DMGSETTLE,DMGPAGEW,DMGWALL,DMGDAMP,DMGTYRE,DMGSCAR,DMGDETERMINISM,REALBAND,POD
a=$(date -u +%FT%TZ); cd $S/qb/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$IDS > $Q/b_reds.log 2>&1 < /dev/null; e=$?
echo "EXIT=$e" >> $Q/b_reds.log; echo "gatesB reds | run_gates --no-build --jobs=2 --only=$IDS | exit $e | $a | $(date -u +%FT%TZ)" >> $Q/steps.txt; touch $Q/breds_done
