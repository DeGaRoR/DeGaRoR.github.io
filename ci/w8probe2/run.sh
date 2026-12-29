#!/usr/bin/env bash
# w8probe-2 (* Engines · heat, 29 Dec 2026). Node only; ms are a cloud worker's - read w8 against w1. B = HEAD^ (any tree: it runs on
# MASTER, fetched and built in a worktree of its own). The steps alone profiled per site (probe2.js), w8 then w1, twice (the order
# swapped the second time), and w20 once.
#   bash ci/w8probe2/run.sh <outdir>   -> <outdir>/summary.txt ends in DONE
OUT=${1:-$PWD/ci/w8probe2-out}; mkdir -p "$OUT"; S="$OUT/summary.txt"; : > "$S"
MW="$PWD/../w8probe2-master"; rm -rf "$MW"
timeout 120 git fetch -q origin 4d5ce1961ac5bdebe7b897116c4d3ba3b261cf7d:refs/w8probe/master 2>>"$OUT/master.log" || timeout 120 git fetch -q origin master:refs/w8probe/master 2>>"$OUT/master.log"
git worktree add -f "$MW" refs/w8probe/master >> "$OUT/master.log" 2>&1; echo "master $(git -C "$MW" rev-parse --short HEAD)" >> "$S"
( cd "$MW/flyDiy" && node tools/build.js >> "$OUT/master.log" 2>&1 ); echo "master build exit $?" >> "$S"
for sp in w8,w1 w1,w8 w20; do echo "#### $sp" >> "$S"; timeout 900 node ci/w8probe2/probe2.js "$MW/flyDiy" $sp >> "$S" 2>&1; echo "(exit $?)" >> "$S"; done
git worktree remove --force "$MW" >/dev/null 2>&1
echo DONE >> "$S"
