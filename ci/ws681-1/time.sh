#!/bin/bash
# time.sh: the timing runs, each tree's own core (no hooks), one at a time, a finished output kept
for pc in c172:builds/cessna172r_2026-11-08.json cub:builds/cub_2026-09-20.json dc3:builds/candidates/dc3_2026-10.json; do L=${pc%%:*}; F=${pc#*:}; S="$(cat /tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-1-1798323993/ws/scn_$L.json)"
  for side in br_fp1 br_fp0 ma; do O=/tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-1-1798323993/ws/${L}_${side}_time.json; [ -f $O ] && continue
    case $side in br_fp1) W=/tmp/claude-0/s/644629377003/scratchpad/bis/wt-ws-br-1798323993; fp=1;; br_fp0) W=/tmp/claude-0/s/644629377003/scratchpad/bis/wt-ws-br-1798323993; fp=0;; ma) W=/tmp/claude-0/s/644629377003/scratchpad/bis/wt-gc2-ma-1798318461; fp=1;; esac
    (cd $W/flyDiy && WS_SCN="$S" node /tmp/claude-0/s/644629377003/scratchpad/bis/ws1/ws.js . $F ${L}_${side}_time $O.tmp time $fp >> /tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-1-1798323993/ws/run_time.log 2>&1) && mv $O.tmp $O
  done; done
date -u +%FT%TZ > /tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-1-1798323993/ws/time.end
