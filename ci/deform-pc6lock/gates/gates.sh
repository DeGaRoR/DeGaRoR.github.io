#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; Q=$S/qp; IDS=$(cat $Q/ids.txt)
a=$(date -u +%FT%TZ); cd $S/qf/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$IDS > $Q/f_run.log 2>&1 < /dev/null; e=$?
echo "EXIT=$e" >> $Q/f_run.log; echo "gatesF | run_gates --no-build --jobs=2 --only=<41 ids> | exit $e | $a | $(date -u +%FT%TZ)" >> $Q/steps.txt; touch $Q/gates_done
