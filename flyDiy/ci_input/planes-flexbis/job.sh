#!/bin/bash
# JOB planes-flexbis-1 (REDS' reds WS-783 WINGFLEX arch chinook 1.12 % [NEW], WS-786 DESIGNCHECK the boom 4.2 mm vs 1.8):
# which merge of the 28 Dec tree moved them. From flyDiy/ of a fresh worktree at THIS commit. For each point (the last
# live release d33acdc92a, the 28 Dec tree's first-parent merges around the suspects, the RC 933949d592): a detached
# worktree, node tools/build.js (a fresh core: the committed one can be stale), then WINGFLEX on the Chinook alone and
# DESIGNCHECK whole. Reads only; nothing is committed from the points.
# Usage: bash ci_input/planes-flexbis/job.sh <outdir>   -> <outdir>/table.txt, one block a point
O=${1:?outdir}; mkdir -p "$O"; O=$(cd "$O" && pwd); R=$(git rev-parse --show-toplevel)
PTS="d33acdc92a 1e61c87ab3 67aa16a5bc edc6a3ec1c 0a2a8791c8 df065f021c 13c7f837f4 933949d592"
for s in $PTS; do
  W="$R/../wt-flexbis-$s"; git -C "$R" worktree remove --force "$W" 2>/dev/null
  git -C "$R" cat-file -e "$s^{commit}" 2>/dev/null || git -C "$R" fetch -q origin master
  if ! git -C "$R" worktree add -q --detach "$W" "$s"; then echo "== $s WORKTREE FAIL" >> "$O/table.txt"; continue; fi
  ( cd "$W/flyDiy" || exit 9
    node tools/build.js > "$O/build_$s.txt" 2>&1; echo "build $?"
    timeout 900 node tools/_wingflex_check.js --verbose --only=chinook > "$O/wf_$s.txt" 2>&1; echo "wingflex $?"
    timeout 900 node tools/_designcheck_check.js > "$O/dc_$s.txt" 2>&1; echo "designcheck $?" ) > "$O/exit_$s.txt" 2>&1
  { echo "== $s $(git -C "$R" log -1 --format=%s "$s" | cut -c1-90)"; cat "$O/exit_$s.txt" | tr '\n' ' '; echo
    grep -m2 'arch chinook ' "$O/wf_$s.txt"; grep -E '^GATE WINGFLEX' "$O/wf_$s.txt" | tail -1
    grep -E "200 N sideways|shellBoom 0|omega" "$O/dc_$s.txt"; grep -E '^GATE DESIGNCHECK' "$O/dc_$s.txt"; } >> "$O/table.txt"
  git -C "$R" worktree remove --force "$W"
done
echo DONE >> "$O/table.txt"
