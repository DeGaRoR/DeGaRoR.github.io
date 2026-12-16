#!/bin/bash
# nothing of mine starts on the box before 18:00 (A0, 16 Dec 15:5x); then one at a time
while [ "$(date +%H%M)" -lt 1800 ]; do sleep 30; done
for s in edges2 hist pw var cars3; do echo "#### $s $(date +%T)"; CPU_WEIGHT=1 bash D:/Dev/flydiy-notes/cpu_token.sh run WORLD-MAPREDS -- bash D:/Dev/_tmp/world/box/$s.sh > D:/Dev/_tmp/world/box/$s.out 2>&1; touch D:/Dev/_tmp/world/box/$s.done; done
