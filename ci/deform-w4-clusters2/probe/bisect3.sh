#!/bin/bash
# bisect the side list (oldest first) on the twin row (< T = moved); each probe in its own worktree, removed after
W=/tmp/claude-0/s/508612108181/scratchpad; mapfile -t CH < $W/logs/side_list.txt
val() { local S=$1 out; out=$($W/tools/row_at.sh $S); echo "$out" >> $W/logs/bisect_runs.txt; git -C /workspace/DeGaRoR.github.io worktree remove --force $W/wt_${S:0:10} 2>/dev/null; echo "$out" | sed -n 's/.*ROD root bend \([0-9.]*\).*/\1/p'; }
T=0.93; base=08929769386ad9465a16055eba79a0c61db43647
echo "merge base ${base:0:10} -> $(val $base)"
n=${#CH[@]}; vt=$(val ${CH[$((n-1))]}); echo "tip ${CH[$((n-1))]:0:10} -> $vt"
lo=-1; hi=$((n-1))
while [ $((hi-lo)) -gt 1 ]; do mid=$(((lo+hi)/2)); v=$(val ${CH[$mid]}); echo "side idx $mid ${CH[$mid]:0:10} -> $v"; if awk "BEGIN{exit !($v < $T)}"; then hi=$mid; else lo=$mid; fi; done
echo "FIRST under $T on the side: idx $hi ${CH[$hi]}"
