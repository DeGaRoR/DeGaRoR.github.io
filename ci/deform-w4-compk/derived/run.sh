#!/bin/bash
# DERIVED by shard, resumable: node _derived_check.js --shard=k/18 from <side>/flyDiy/tools, one at a time, 2400 s wall each.
S=/tmp/claude-0/s/234689479037/scratchpad; L=$S/g13d
for side in card master; do
  [ $side = card ] && W=$S/c13 || W=$S/m13
  for k in $(seq 0 17); do
    f=$L/${side}_$k.log
    grep -q "^GATE DERIVED" $f 2>/dev/null && continue
    avail=$(awk '/MemAvailable/{printf "%d", $2/1048576}' /proc/meminfo)
    if [ "$avail" -lt 6 ]; then echo "$side $k | SKIPPED: MemAvailable ${avail} GB < 6 GB" >> $L/steps.txt; continue; fi
    a=$(date -u +%FT%TZ)
    (cd $W/flyDiy/tools && timeout 2400 node _derived_check.js --shard=$k/18 > $f 2>&1 < /dev/null); e=$?
    echo "$side $k | cd $W/flyDiy/tools && timeout 2400 node _derived_check.js --shard=$k/18 | exit $e | $a | $(date -u +%FT%TZ) | MemAvailable ${avail} GB" >> $L/steps.txt
  done
done
touch $L/done
