#!/bin/bash
S=/tmp/claude-0/s/877877209957/scratchpad; P=$S/pg3
while [ ! -e $S/.pg3_card ]; do sleep 5; done
cd $S/w_pg3/flyDiy; node -e "const fs=require('fs');let s=fs.readFileSync('tools/run_gates.js','utf8');if(!s.includes('job.gate.timeout || 1800_000'))throw 'no';fs.writeFileSync('tools/run_gates_long.js',s.replace('job.gate.timeout || 1800_000','10800_000'))"
echo "card INSTANT retry alone start $(date -u +%TZ)" >> $P/steps.txt
node --max-old-space-size=4096 tools/run_gates_long.js --no-build --verbose --jobs=1 --only=INSTANT > $P/card_instant_retry.log 2>&1; echo "card INSTANT retry exit $? $(date -u +%TZ)" >> $P/steps.txt; rm -f tools/run_gates_long.js
cd /workspace/DeGaRoR.github.io && git worktree add -q --detach $S/w_pg3b ca43f895e6323c8bd39e0456fd24f9b6adeb0863; cd $S/w_pg3b && [ "$(git rev-parse --short=10 HEAD)" = "ca43f895e6" ] && echo "base HEAD checked ca43f895e6" >> $P/steps.txt || { echo "base HEAD WRONG" >> $P/steps.txt; exit 1; }
cd flyDiy; node tools/build.js > $P/build_base.log 2>&1; echo "base build exit $? $(date -u +%TZ)" >> $P/steps.txt
LIST=PROGRAMS,FRAMECOST; grep -q "^GATE INSTANT: FAIL" $P/card_instant_retry.log && LIST=$LIST,INSTANT
node -e "const fs=require('fs');let s=fs.readFileSync('tools/run_gates.js','utf8');fs.writeFileSync('tools/run_gates_long.js',s.replace('job.gate.timeout || 1800_000','10800_000'))"
echo "base $LIST start $(date -u +%TZ)" >> $P/steps.txt
node --max-old-space-size=4096 tools/run_gates_long.js --no-build --verbose --jobs=1 --only=$LIST > $P/base.log 2>&1; echo "base exit $? $(date -u +%TZ)" >> $P/steps.txt; rm -f tools/run_gates_long.js
touch $S/.pg3_done
