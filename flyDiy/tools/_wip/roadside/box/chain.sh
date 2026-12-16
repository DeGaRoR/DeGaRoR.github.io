#!/bin/bash
# one run at a time, each under its own token, not before Perf Lead's quiet time ends (A0, 16 Dec)
while [ "$(date +%H%M)" -lt 1316 ]; do sleep 30; done
for s in side2 cars edges hist; do echo "#### $s $(date +%T)"; CPU_WEIGHT=1 bash D:/Dev/flydiy-notes/cpu_token.sh run WORLD-MAPREDS -- bash D:/Dev/_tmp/world/box/$s.sh > D:/Dev/_tmp/world/box/$s.out 2>&1; echo "#### $s ended $? $(date +%T)"; touch D:/Dev/_tmp/world/box/$s.done; done
