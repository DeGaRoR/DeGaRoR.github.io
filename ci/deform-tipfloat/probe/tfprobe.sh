#!/bin/bash
# deform-tipfloat probes: petrel_bind2 (with the energy layer) and tf_keys on card and master, one at a time, each waiting for 7 GB
P=/tmp/claude-0/s/438414216750/scratchpad/probe; O=$P/tf; mkdir -p $O
waitmem() { while [ $(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo) -lt 7000 ]; do sleep 20; done; }
for side in card master; do W=/workspace/wt/tipfloat-card; [ $side = master ] && W=/workspace/wt/probe-master
  waitmem; echo "petrel bind $side $(date -u +%T)" >> $O/progress.txt
  (cd $W/flyDiy && timeout 600 node --max-old-space-size=3000 $P/petrel_bind2.js builds/candidates/superpetrel_V4_2.json > $O/petrel_bind_$side.txt 2>&1; echo "exit $?" >> $O/petrel_bind_$side.txt)
  for b in "petrel builds/candidates/superpetrel_V4_2.json" "stearman builds/candidates/stearman_2026-10.json" "c172floats bugReports/cessnaFloatsWOrks.json" "c172 builds/cessna172r_2026-11-08.json"; do set -- $b
    waitmem; echo "keys $1 $side $(date -u +%T)" >> $O/progress.txt
    (cd $W/flyDiy && timeout 600 node --max-old-space-size=3000 $P/tf_keys.js $2 > $O/keys_${1}_$side.txt 2>&1; echo "exit $?" >> $O/keys_${1}_$side.txt)
  done; done
echo "ALL DONE $(date -u +%T)" >> $O/progress.txt
