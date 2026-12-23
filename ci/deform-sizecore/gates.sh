#!/bin/bash
S=/tmp/claude-0/s/234689479037/scratchpad
for x in "szf F" "szm M"; do set -- $x; a=$(date -u +%FT%TZ); cd $S/$1/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=SAILPLANE,DMGCERT,DMGCERTCOST,REALBAND,COMMITHYGIENE > $S/szo/gates_$2.log 2>&1 < /dev/null; e=$?
echo "EXIT=$e" >> $S/szo/gates_$2.log; echo "(3) $2 | node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=SAILPLANE,DMGCERT,DMGCERTCOST,REALBAND,COMMITHYGIENE (flyDiy/) | exit $e | $a | $(date -u +%FT%TZ)" >> $S/szo/steps.txt; touch $S/szo/gates_done_$2; done
