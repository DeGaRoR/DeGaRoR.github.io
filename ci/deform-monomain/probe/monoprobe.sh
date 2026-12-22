#!/bin/bash
# deform-monomain (1)-(3): mono_probe.js on card and master, one at a time, each waiting for 7 GB MemAvailable
P=/tmp/claude-0/s/438414216750/scratchpad/probe; O=$P/mono; mkdir -p $O
waitmem() { while [ $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo) -lt 7000 ]; do sleep 20; done; }
for b in "ls4 builds/candidates/ls4_2026-11.json" "archaeopteryx builds/archaeopteryx_2026-11-10.json" "sailPlane builds/candidates/sailPlane.json" "cub builds/cub_2026-09-20_corrected.json" "c172 builds/cessna172r_2026-11-08.json"; do
  set -- $b; for side in card master; do W=/workspace/wt/monomain-card; [ $side = master ] && W=/workspace/wt/probe-master
    waitmem; echo "$1 $side start $(date -u +%T)" >> $O/progress.txt
    (cd $W/flyDiy && timeout 600 node --max-old-space-size=3000 $P/mono_probe.js $2 "$1 $side" > $O/${1}_$side.txt 2>&1; echo "exit $?" >> $O/${1}_$side.txt)
  done; done
echo "ALL DONE $(date -u +%T)" >> $O/progress.txt
