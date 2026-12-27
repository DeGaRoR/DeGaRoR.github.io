#!/bin/bash
# run2.sh <count|time>: the branch b301fad (new rule) and the branch with armOld:true, the ws681-1 scenarios; a finished output kept
M=$1
for pc in c172:builds/cessna172r_2026-11-08.json cub:builds/cub_2026-09-20.json dc3:builds/candidates/dc3_2026-10.json; do L=${pc%%:*}; F=${pc#*:}; S="$(cat /tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-2-1798352775/ws/scn_$L.json)"
  for side in br ao; do O=/tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-2-1798352775/ws/${L}_${side}_$M.json; [ -f $O ] && continue
    P='{}'; [ $side = ao ] && P='{"armOld":true}'
    (cd /tmp/claude-0/s/644629377003/scratchpad/bis/wt-ws2-1798352775/flyDiy && WS_SCN="$S" WS_PARAMS="$P" WS_CORE=/tmp/claude-0/s/644629377003/scratchpad/bis/ws1/cores/br2_ws.js node /tmp/claude-0/s/644629377003/scratchpad/bis/ws1/ws.js . $F ${L}_${side}_$M $O.tmp $M 1 >> /tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-2-1798352775/ws/run_$M.log 2>&1) && mv $O.tmp $O
  done; done
date -u +%FT%TZ > /tmp/claude-0/s/644629377003/scratchpad/bis/cube/ws681-2-1798352775/ws/$M.end
