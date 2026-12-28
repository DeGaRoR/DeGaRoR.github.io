#!/bin/bash
# JOB planes-flexbis-3 (REDS' reds WS-783 WINGFLEX arch chinook 1.12 % [NEW], WS-786 DESIGNCHECK the boom 4.2 mm vs 1.8):
# which merge of the 28 Dec tree moved them. From flyDiy/ of a fresh worktree at THIS commit. For each point (flexbis-1 found both reds already on d33acdc92a: flexbis-2 found them red back to 16 Dec: these 12 points run 1-16 Dec;
# live release d33acdc92a, the 28 Dec tree's first-parent merges around the suspects, the RC 933949d592): a detached
# worktree, node tools/build.js (a fresh core: the committed one can be stale), then WINGFLEX on the Chinook alone and
# DESIGNCHECK whole. Reads only; nothing is committed from the points.
# Usage: bash ci_input/planes-flexbis/job.sh <outdir>   -> <outdir>/table.txt, one block a point
O=${1:?outdir}; mkdir -p "$O"; O=$(cd "$O" && pwd); R=$(git rev-parse --show-toplevel)
PTS="70766db12b d66b7964df 2a751985a5 8b86593e40 83ecc3f577 7b5d47e430 bb791078c8 c1f012ff0a e88d4d9b59 886d71f4ac 03ca090295 af8f4506ba"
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
