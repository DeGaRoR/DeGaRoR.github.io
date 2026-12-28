#!/bin/bash
# REDS job ws785-4 (28 Dec): World-airfields claude/ws785-ways-1 451f066bd3 (cure 7b497b2bfa + scratch tools/_ws785_ways.js): after = this tree, before = master 4d5ce1961a in its own worktree with the script copied in, each on its own fresh core. Node only.
# Usage (repo root): bash ci/ws785-4/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; ROOT="$(pwd)"; M="$ROOT/../ws785m"
echo "ws785-4 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws785-4" >> "$S"
node flyDiy/tools/build.js > "$OUT/build_after.txt" 2>&1; echo "BUILD after | exit $?" >> "$S"
timeout 1800 node flyDiy/tools/_ws785_ways.js > "$OUT/after.txt" 2>&1; echo "WAYS after | exit $?" >> "$S"
git worktree prune; rm -rf "$M"; git worktree add -f --detach "$M" 4d5ce1961a > "$OUT/worktree.txt" 2>&1; echo "worktree master | exit $? | HEAD $(git -C "$M" rev-parse HEAD)" >> "$S"
cp flyDiy/tools/_ws785_ways.js "$M/flyDiy/tools/"
( cd "$M" && node flyDiy/tools/build.js > "$OUT/build_before.txt" 2>&1; echo "BUILD before | exit $?" >> "$S"; timeout 1800 node flyDiy/tools/_ws785_ways.js > "$OUT/before.txt" 2>&1; echo "WAYS before | exit $?" >> "$S" )
git worktree remove --force "$M" > /dev/null 2>&1; git checkout -q -- flyDiy
sed -i "s/^RUNNING ws785-4/RAN ws785-4/" "$S"; echo "DONE ws785-4" >> "$S"
