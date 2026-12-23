#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; Q=$S/qp; w=$1
a=$(date -u +%FT%TZ); cd $S/$w/flyDiy && node tools/_dmg_gear_check.js > $Q/dmggear_$w.log 2>&1 < /dev/null; e=$?
echo "EXIT=$e" >> $Q/dmggear_$w.log; echo "DMGGEAR $w alone | node tools/_dmg_gear_check.js (called directly, no wall) | exit $e | $a | $(date -u +%FT%TZ)" >> $Q/steps.txt; touch $Q/gear_done_$w
