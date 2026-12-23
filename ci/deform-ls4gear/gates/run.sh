#!/bin/bash
# ls4gear gates: $1 = F2|B
S=/tmp/claude-0/s/234689479037/scratchpad; G=$S/lsg; side=$1
[ $side = F2 ] && W=$S/lf2 || W=$S/lb; o=$G/$( [ $side = F2 ] && echo f_run.log || echo b_run.log )
a=$(date -u +%FT%TZ); cd $W/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=RETRACT,GEAR,MONOWHEEL,GEN,STOL,REALBAND,GLIDE,TOW,DMGCERT,CERTGATES,POD,DESIGNCHECK,WEIGHT > $o 2>&1 < /dev/null; e=$?
echo "EXIT=$e" >> $o; echo "$side | cd $W/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=RETRACT,GEAR,MONOWHEEL,GEN,STOL,REALBAND,GLIDE,TOW,DMGCERT,CERTGATES,POD,DESIGNCHECK,WEIGHT | exit $e | $a | $(date -u +%FT%TZ)" >> $G/steps.txt
touch $G/done_$side
