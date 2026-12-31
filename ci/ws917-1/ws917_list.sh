#!/bin/bash
WT=$PWD; O=$WT/ci/ws917-1; i=0
while :; do i=$((i+1)); g=$(sed -n ${i}p /tmp/claude-0/s/347597138356/scratchpad/q/ws917_gates.txt | tr -d ' \r'); [ -z "$g" ] && break
  cp /tmp/claude-0/s/347597138356/scratchpad/q/ws917_gates.txt $O/gates.txt
  bash /tmp/claude-0/s/347597138356/scratchpad/rss_one.sh $WT/flyDiy $g $O/$g.log $O/$g.rss.txt
  bash /tmp/claude-0/s/347597138356/scratchpad/q/fbpush.sh $WT ws917-1 "after $g"
done
