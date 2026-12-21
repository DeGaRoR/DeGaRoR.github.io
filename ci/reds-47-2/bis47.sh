#!/bin/bash
# the commit that moved the metal Cessna's fin (Sv 1.5076 -> 1.4870) and the one that moved the twin floatplane's outline (profile 1 yt 0.8998 -> 0.9234)
R=$(git rev-parse --show-toplevel); git fetch -q --unshallow origin 2>/dev/null; W=/tmp/claude-0/s/227682572163/scratchpad/bis47; git worktree add -q --detach $W HEAD
val() { (cd $W && git checkout -q -f --detach $1 && cd flyDiy && timeout 900 node $R/ci/reds-47/val.js 2>/dev/null | grep ^VAL | tail -1); }
bis() { # name field lo hi: first-parent list, then inside the merge
  local f=$1 lo=$2 hi=$3 mode=$4; local v0=$(val $lo | grep -oE "\"$f\":[^,}]+") v1=$(val $hi | grep -oE "\"$f\":[^,}]+"); echo "BIS $f lo $lo $v0 hi $hi $v1"; [ "$v0" = "$v1" ] && return
  mapfile -t L < <(git rev-list --reverse $mode $lo..$hi); local a=-1 b=$((${#L[@]}-1))
  while [ $((b-a)) -gt 1 ]; do local m=$(((a+b)/2)); local v=$(val ${L[$m]} | grep -oE "\"$f\":[^,}]+"); echo "  ${L[$m]:0:9} $v"; if [ "$v" = "$v0" ]; then a=$m; else b=$m; fi; done
  echo "MOVED $f at $(git log -1 --format='%h %ad %s' --date=short ${L[$b]} | cut -c1-200) now $(val ${L[$b]} | cut -c1-200)"
  if [ "$mode" = --first-parent ] && [ $(git rev-list --parents -n1 ${L[$b]} | wc -w) -gt 2 ]; then echo "  (a merge: its own commits)"; git log --format='%h %s' ${L[$b]}^1..${L[$b]} -- flyDiy/tools flyDiy/src flyDiy/builds | cut -c1-150 | head -40; fi; }
bis Sv 096013e20 6167a7873 --first-parent
bis yt1 a8cbe6b81 6167a7873 --first-parent
