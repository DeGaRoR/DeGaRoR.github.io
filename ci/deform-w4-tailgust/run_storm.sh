#!/bin/bash
# tailgust (2): PC-6/B2-H4 storms on T with helper 23's finroot_probe.js unchanged, one run after another
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/tg
cd $W/tg_T/flyDiy
for r in r25 r35 g43 g60; do
  date -u +%FT%TZ > $L/storm_${r}_start.txt
  node --max-old-space-size=4096 $L/fin_finroot_probe.js storm builds/candidates/pc6_drafting_2026-11-11.json $r > $L/storm_$r.log 2>&1; echo $? > $L/storm_${r}_exit.txt
  date -u +%FT%TZ > $L/storm_${r}_end.txt
done
echo done > $L/storm_done.txt
