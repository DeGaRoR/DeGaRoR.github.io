#!/bin/bash
# turn_run.sh <list nos> - the turn script tried on the box on one plane (a CPU token); not between 16:00 and 16:50 (the 16:32 turn uses this checkout)
T=D:/Dev/_wt/planes-glass/flyDiy/tools; C=D:/Dev/_tmp/planes/fleet/cloud; F="_scratch_fin_turn.js _scratch_fin_probe.js"
N=$(date +%H%M); { [ $N -ge 1600 ] && [ $N -lt 1650 ]; } && { echo "too near the 16:32 turn: $N, nothing started"; exit 2; }
for f in $F; do [ -e $T/$f ] && { echo "$f is already in the tree"; exit 2; }; done; for f in $F; do cp $C/$f $T/; done
cd $T/.. && FLYDIY_STALE_OK=1 timeout 900 node --max-old-space-size=4096 tools/_scratch_fin_turn.js $1 > $C/turn_try.log 2>&1; echo "turn exit $?"
for f in $F; do rm $T/$f; done; git -C $T status --short; git -C $T log -1 --format=%h
