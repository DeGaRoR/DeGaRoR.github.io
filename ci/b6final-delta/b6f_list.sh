#!/bin/bash
# from the job worktree: each entry of /tmp/claude-0/s/347597138356/scratchpad/q/b6f_gates.txt alone (re-read before each); GATE@nodrop = the gate with COVERBLOCKS_CONTROL=nodrop; push after each
WT=$PWD; O=$WT/ci/b6final-delta; i=0
while :; do i=$((i+1)); e=$(sed -n ${i}p /tmp/claude-0/s/347597138356/scratchpad/q/b6f_gates.txt | tr -d ' \r'); [ -z "$e" ] && break
  cp /tmp/claude-0/s/347597138356/scratchpad/q/b6f_gates.txt $O/gates.txt; g=${e%@*}
  if [ "$e" != "$g" ]; then n=${g}_CONTROL_nodrop; COVERBLOCKS_CONTROL=nodrop bash /tmp/claude-0/s/347597138356/scratchpad/rss_one.sh $WT/flyDiy $g $O/$n.log $O/$n.rss.txt; echo "(run with COVERBLOCKS_CONTROL=nodrop)" >> $O/$n.log
  else bash /tmp/claude-0/s/347597138356/scratchpad/rss_one.sh $WT/flyDiy $g $O/$g.log $O/$g.rss.txt; fi
  bash /tmp/claude-0/s/347597138356/scratchpad/q/fbpush.sh $WT b6final-delta "after $e"
done
