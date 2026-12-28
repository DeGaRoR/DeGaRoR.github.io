#!/bin/bash
# bootstall-2 (Garage-phone, A0 + REDS 28 Dec): bootstall-1 + THE WORLD. The full game boots the garage first and builds the world
# after it (FLYDIY_LAB.gfS): each boot is followed until the world is done or 900 s. The HP-class presets forced (W1 reads "potato"):
# ?gfx=retro and ?gfx=laptop. Today's live build against Brutus-2 (the 25 Dec load that worked on the HP). One at a time.
set -u
R=$(git rev-parse --show-toplevel); O=$R/ci/bootstall-2/out; P=$R/ci/bootstall-2/bootstall.js; mkdir -p $O
#        today (live)  Brutus-2
for s in 1caec30089   80cca29619; do
  W=/tmp/bs2_$s; rm -rf $W
  git worktree add -f --detach $W $s >/dev/null 2>&1 || { echo "$s: worktree add FAILED"; continue; }
  for g in retro laptop; do
    echo "=== $(date +%T) $s gfx=$g HEAD $(git -C $W rev-parse --short HEAD)"
    timeout -k 20 960 node $P --tree=$W --label=$s-$g --q=gfx=$g --cap=900 --out=$O/$s-$g.jsonl > $O/$s-$g.txt 2>&1; rc=$?
    echo "=== $(date +%T) $s gfx=$g rc=$rc $(grep VERDICT $O/$s-$g.txt | tail -1)"
  done
  git worktree remove -f $W >/dev/null 2>&1 || rm -rf $W
done
echo "=== BOOTSTALL-2 END"
