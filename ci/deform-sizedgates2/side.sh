#!/bin/bash
# deform-sizedgates2 one side: side.sh <F|M> <sha> ; runs every batch of batches.txt with the 3 h runner copy, pushes after each
S=/tmp/claude-0/s/877877209957/scratchpad; D=$S/dsg; SIDE=$1; SHA=$2; W=$S/w_dsg$SIDE; O=$S/out_deform-sizedgates2/ci/deform-sizedgates2/$SIDE; mkdir -p $O
[ -d $W ] || (cd /workspace/DeGaRoR.github.io && git worktree add -q --detach $W $SHA)
cd $W && [ "$(git rev-parse HEAD)" = "$SHA" ] && echo "$SIDE HEAD ok $SHA $(date -u +%TZ)" >> $O/steps.txt || { echo "$SIDE HEAD WRONG" >> $O/steps.txt; exit 1; }
cd flyDiy; [ -e $O/build.log ] || { node tools/build.js > $O/build.log 2>&1; echo "build exit $? $(date -u +%TZ)" >> $O/steps.txt; }
node -e "const fs=require('fs');let s=fs.readFileSync('tools/run_gates.js','utf8');if(!s.includes('job.gate.timeout || 1800_000'))throw 'no';fs.writeFileSync('tools/run_gates_long.js',s.replace('job.gate.timeout || 1800_000','10800_000'))"
while read n j list; do
  [ -e $O/b$n.log ] && grep -q "^BATCH-END" $O/b$n.log && continue
  echo "batch $n start $(date -u +%TZ)" >> $O/steps.txt
  node --max-old-space-size=4096 tools/run_gates_long.js --no-build --jobs=$j --verbose --only=$list > $O/b$n.log 2>&1; r=$?
  echo "BATCH-END exit $r" >> $O/b$n.log; echo "batch $n exit $r $(date -u +%TZ)" >> $O/steps.txt
  flock $S/.dsg_push.lock $S/push.sh $S/out_deform-sizedgates2 claude/ci-results-deform-sizedgates2 "ci deform-sizedgates2: $SIDE batch $n" >/dev/null 2>&1
done < $D/batches.txt
rm -f tools/run_gates_long.js; touch $S/.dsg_$SIDE
