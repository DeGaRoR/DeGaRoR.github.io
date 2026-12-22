#!/bin/bash
# usage: bisect2.sh <lo idx (older, value >= T)> <hi idx (newer, value < T)> <T>  on fp_chain.txt (newest first); each probe in its own worktree, removed after
W=/tmp/claude-0/s/508612108181/scratchpad; mapfile -t CH < <(awk '{print $1}' $W/logs/fp_chain.txt)
val() { local S=$1 out; out=$($W/tools/row_at.sh $S); echo "$out" >> $W/logs/bisect_runs.txt; git -C /workspace/DeGaRoR.github.io worktree remove --force $W/wt_${S:0:10} 2>/dev/null; echo "$out" | sed -n 's/.*ROD root bend \([0-9.]*\).*/\1/p'; }
lo=$1; hi=$2; T=$3
while [ $((lo-hi)) -gt 1 ]; do mid=$(((lo+hi)/2)); v=$(val ${CH[$mid]}); echo "idx $mid ${CH[$mid]:0:10} -> $v"; if awk "BEGIN{exit !($v < $T)}"; then hi=$mid; else lo=$mid; fi; done
echo "FIRST under $T: idx $hi ${CH[$hi]}  (its first parent idx $lo ${CH[$lo]})"
