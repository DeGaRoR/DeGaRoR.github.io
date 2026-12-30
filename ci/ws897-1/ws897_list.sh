#!/bin/bash
# from the job worktree: run the gates of /tmp/claude-0/s/347597138356/scratchpad/q/ws897_gates.txt one at a time, alone, re-reading the file before each (gates appended later are run too); push after each
WT=$PWD; O=$WT/ci/ws897-1; i=0
while :; do i=$((i+1)); g=$(sed -n ${i}p /tmp/claude-0/s/347597138356/scratchpad/q/ws897_gates.txt | tr -d ' \r'); [ -z "$g" ] && break
  cp /tmp/claude-0/s/347597138356/scratchpad/q/ws897_gates.txt $O/gates.txt
  ( cd $WT/flyDiy && T0=$(date +%s); node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$g > $O/$g.log 2>&1; e=$?; echo "$g exit $e, wall $(($(date +%s)-T0)) s" | tee -a $O/$g.log; grep -E "^GATE $g:|^$g +(PASS|FAIL)" $O/$g.log )
  bash /tmp/claude-0/s/347597138356/scratchpad/q/fbpush.sh $WT ws897-1 "after $g"
done
