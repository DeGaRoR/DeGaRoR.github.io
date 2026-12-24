#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; P=$S/pg3; cd $S/w_pg3/flyDiy
# wait for the paused F batch's node to finish (box sharing)
while pgrep -f "run_gates_long.js --no-build --jobs=2 --verbose --only=EVENWAIT" >/dev/null; do sleep 5; done
echo "card node start $(date -u +%TZ)" >> $P/steps.txt
node --max-old-space-size=4096 tools/run_gates.js --no-build --verbose --jobs=2 --only=MATONCE,PROGRAMS,GARAGEFIRST,GARAGEBUGS,EDBUGS,POSEHIDDEN,COMMITHYGIENE,FRAMECOST,INSTANT,INSTANTREL,UISMOKE,UISMOKE-PHONE,PHONEBENCH > $P/card_node.log 2>&1; echo "card node exit $? $(date -u +%TZ)" >> $P/steps.txt
node --max-old-space-size=4096 tools/run_gates.js --no-build --verbose --jobs=1 --only=ROUNDTRIP > $P/card_roundtrip.log 2>&1; echo "card roundtrip exit $? $(date -u +%TZ)" >> $P/steps.txt
touch $S/.pg3_card
