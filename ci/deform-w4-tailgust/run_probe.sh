#!/bin/bash
# tailgust (1): the probe, P and T, 2 shards a side (4 processes on 4 cores)
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/tg
date -u +%FT%TZ > $L/probe_start.txt
for s in P T; do D=$([ $s = P ] && echo $W/c3_P || echo $W/tg_T)
  for sh in 0 1; do ( cd $D/flyDiy && node --max-old-space-size=4096 $L/tailgust_probe.js $s $L/keys63.txt $sh 2 $L/results_$s.jsonl $L/env_$s > $L/probe_${s}_$sh.log 2>&1; echo $? > $L/probe_${s}_${sh}_exit.txt ) & done
done
wait
date -u +%FT%TZ > $L/probe_end.txt
