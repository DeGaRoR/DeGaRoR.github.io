#!/bin/bash
# PROBE ONLY. bash flyDiy/tools/_p_night.sh <alti|flut> <out dir>: each version in its own worktree, two at a time
W=$(git rev-parse --show-toplevel); O=$2; mkdir -p "$O"; N="node --max-old-space-size=4096"; X=$(mktemp -d)
get() { git cat-file -e $1^{commit} 2>/dev/null || git fetch -q origin $1 || git fetch -q origin; git worktree add -q --detach $X/$2 $1; }
if [ "$1" = alti ]; then
  one() { get $2 $1; cp $W/flyDiy/tools/_p_alti.js $X/$1/flyDiy/tools/; (cd $X/$1/flyDiy; $N tools/_p_alti.js tools $1 300 > $O/$1.log 2>&1); }
  get $(git rev-parse HEAD) warm >/dev/null 2>&1
  one D 2e787db3e0802a66a6ef539383612163050d502a; one A 92c02ff11490d2876aa20f3e9cf2ae030d04e8e3; one M 2d66eb3ff; one B f2c450bda; one C c2016e5f7
else
  B="$W/flyDiy"; get 59839532dfecbc2307f8e7310c33d93480de3b5b m; cp $B/tools/_p_flut.js $X/m/flyDiy/tools/
  export FLUT_OUT=$O
  (cd $X/m/flyDiy; TAG=master $N tools/_p_flut.js ls4 > $O/fl_master.log 2>&1) & (cd $B; TAG=bundle $N tools/_p_flut.js ls4 > $O/fl_bundle.log 2>&1) & wait
  (cd $X/m/flyDiy; TAG=others VS=30,36,42 $N tools/_p_flut.js motorglider,archaeopteryx > $O/fl_others.log 2>&1)
fi
for d in $X/*; do git worktree remove --force $d; done; tail -n 3 $O/*.log
