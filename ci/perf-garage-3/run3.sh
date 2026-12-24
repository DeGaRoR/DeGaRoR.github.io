#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; P=$S/pg3
while [ ! -e $S/.pg3_done ]; do sleep 5; done
cd $S/w_pg3b/flyDiy; node -e "const fs=require('fs');let s=fs.readFileSync('tools/run_gates.js','utf8');fs.writeFileSync('tools/run_gates_long.js',s.replace('job.gate.timeout || 1800_000','10800_000'))"
echo "base ROUNDTRIP start $(date -u +%TZ)" >> $P/steps.txt
node --max-old-space-size=4096 tools/run_gates_long.js --no-build --verbose --jobs=1 --only=ROUNDTRIP > $P/base_roundtrip.log 2>&1; echo "base ROUNDTRIP exit $? $(date -u +%TZ)" >> $P/steps.txt; rm -f tools/run_gates_long.js
touch $S/.pg3_done2
