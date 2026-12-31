#!/bin/bash
# lz_one.sh <flyDiy dir> <gate> <log>: run one gate alone on the 3-hour copy, append exit and wall
cd $1; T0=$(date +%s); node tools/run_gates_long.js --no-build --jobs=1 --verbose --only=$2 > $3 2>&1; e=$?; echo "$2 exit $e, wall $(( $(date +%s)-T0 )) s" | tee -a $3; grep -E "^GATE |^\s*FAIL|first demand" $3 | cut -c1-300
