#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad; cd $S/h2/flyDiy
a=$(date -u +%FT%TZ); GATES_CORE=1 node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=PARTS,ENGUNITS,SKIS,HEATNET,STOL,COOL,JOIN > $S/h2o/gates.log 2>&1 < /dev/null; e=$?
echo "a | GATES_CORE=1 node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=PARTS,ENGUNITS,SKIS,HEATNET,STOL,COOL,JOIN > gates.log 2>&1 | exit $e | $a | $(date -u +%FT%TZ)" >> $S/h2o/steps.txt
a=$(date -u +%FT%TZ); GATES_CORE=1 node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=STRIPINC > $S/h2o/stripinc.log 2>&1 < /dev/null; e=$?
echo "b | GATES_CORE=1 node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=STRIPINC > stripinc.log 2>&1 | exit $e | $a | $(date -u +%FT%TZ)" >> $S/h2o/steps.txt
a=$(date -u +%FT%TZ); node tools/_engunits_check.js --verbose --jobs=2 > $S/h2o/engunits_verbose.log 2>&1 < /dev/null; e=$?
echo "c | node tools/_engunits_check.js --verbose --jobs=2 > engunits_verbose.log 2>&1 | exit $e | $a | $(date -u +%FT%TZ)" >> $S/h2o/steps.txt; touch $S/h2o/done
