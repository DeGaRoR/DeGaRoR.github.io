#!/bin/bash
# bisect the first-parent chain (fp_chain.txt: newest first) on the twin row's ROD root bend; each probe in its own worktree, removed after
W=/tmp/claude-0/s/508612108181/scratchpad; mapfile -t CH < <(awk '{print $1}' $W/logs/fp_chain.txt)
val() { local S=$1 out; out=$($W/tools/row_at.sh $S); echo "$out" >> $W/logs/bisect_runs.txt; git -C /workspace/DeGaRoR.github.io worktree remove --force $W/wt_${S:0:10} 2>/dev/null; echo "$out" | sed -n 's/.*ROD root bend \([0-9.]*\).*/\1/p'; }
lo=$((${#CH[@]}-1)); hi=0   # lo = oldest (index high), hi = newest
vlo=$(val ${CH[$lo]}); echo "oldest ${CH[$lo]:0:10} -> $vlo"
vhi=0.897
while [ $((lo-hi)) -gt 1 ]; do mid=$(((lo+hi)/2)); v=$(val ${CH[$mid]}); echo "idx $mid ${CH[$mid]:0:10} -> $v"; if [ "$v" = "$vhi" ]; then hi=$mid; else lo=$mid; fi; done
echo "FIRST with $vhi: idx $hi ${CH[$hi]}  (its first parent idx $lo ${CH[$lo]})"
