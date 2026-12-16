#!/bin/bash
# PROBE ONLY: the planned finals of the Cub on older versions, each on its own map and on today's. Run from the repo root: bash flyDiy/tools/_p_since.sh > since.log
R=$(pwd); W=$(mktemp -d); cp flyDiy/tools/_p_finals.js flyDiy/tools/fixtures/island_jolene.json "$W"/
for s in 935b493b7:L40T-1dec c956af2e7:hf75-7dec 62abb308e464:hf150-10dec c2d1b708178f:hf165-12dec 174fae882650:hf177-14dec 5b059c2461fb:hf182-15dec; do
 h=${s%%:*}; n=${s#*:}; D="$W/$n"; git worktree add -q --detach "$D" $h || { echo "$n: no worktree"; continue; }
 for m in own today; do
  sed "s#path.join(T,'fixtures','island_jolene.json')#process.env.PREM||path.join(T,'fixtures','island_jolene.json')#" "$W/_p_finals.js" > "$D/flyDiy/tools/_p_finals.js"
  if [ $m = today ]; then export PREM="$W/island_jolene.json"; else unset PREM; fi
  ( cd "$D/flyDiy" && FLYDIY_STALE_OK=1 node --max-old-space-size=4096 tools/_p_finals.js sweep cub 2>&1 ) | grep -E ' (w11|w4|w17|mn_strip|w8) |rror' | cut -c1-300 | sed "s/^/$n $m-map | /"
 done
 git worktree remove --force "$D"
done
