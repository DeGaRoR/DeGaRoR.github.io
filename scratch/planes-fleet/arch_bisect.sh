#!/bin/bash
# arch_bisect.sh : the Chinook-alike's settle at a spread of master commits (does the pod bay break?). Run from the repo root.
S=scratch/planes-fleet
git fetch -q --unshallow 2>/dev/null || true
for s in "$@"; do
  d=../b_$s; [ -d $d ] || git worktree add -f -q --detach $d $s 2>/dev/null || { echo "$s NO TREE"; continue; }
  echo "== $s $(git log -1 --format='%ad %s' --date=format:'%m-%d %H:%M' $s | cut -c1-80)"
  timeout 300 node $S/arch_trace2.js $d/flyDiy/tools chinook 0 2>&1 | grep -E "FIRST|settled|Error|error" | cut -c1-300 | head -3
  git worktree remove -f $d 2>/dev/null
done
