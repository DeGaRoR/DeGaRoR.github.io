#!/bin/bash
# bootstall-1 (Garage-phone, A0 28 Dec): WHERE THE FULL GAME'S BOOT STOPS, per release, on software GL (headless Chromium).
# The HP stuck at 18 % from s 106 to the 600-s cap on the live build (f24c47152ea4 = 1caec30089); on 25 Dec it loaded in 75-82 s.
# Each release's own tree (its built index.html), a fresh profile, the Welcome card answered as a player would; one at a time.
set -u
R=$(git rev-parse --show-toplevel); O=$R/ci/bootstall-1/out; P=$R/ci/bootstall-1/bootstall.js; mkdir -p $O
#        today (live)  Brutus-4 v5   reds 26-27    Brutus-3 b    Brutus-2
for s in 1caec30089   d33acdc92a    129e7b9ce3    e1957d192a    80cca29619; do
  W=/tmp/bs_$s; rm -rf $W
  git worktree add -f --detach $W $s >/dev/null 2>&1 || { echo "$s: worktree add FAILED"; continue; }
  echo "=== $(date +%T) $s HEAD $(git -C $W rev-parse --short HEAD)"
  timeout -k 20 700 node $P --tree=$W --label=$s --cap=600 --out=$O/$s.jsonl > $O/$s.txt 2>&1; rc=$?
  echo "=== $(date +%T) $s rc=$rc $(grep VERDICT $O/$s.txt | tail -1)"
  git worktree remove -f $W >/dev/null 2>&1 || rm -rf $W
done
echo "=== BOOTSTALL-1 DONE"
