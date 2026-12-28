#!/bin/bash
# REDS job ws785-6 (28 Dec): airfields 30699ba47a (candidate 3 + scratch _ws785_trees.js): build, then the trees in Jolene HOME climb-outs. Reads only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"
echo "ws785-6 HEAD $(git rev-parse HEAD)" > "$S"
node flyDiy/tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
timeout 1800 node flyDiy/tools/_ws785_trees.js > "$OUT/trees.txt" 2>&1; echo "TREES | exit $?" >> "$S"
git checkout -q -- flyDiy; echo "DONE ws785-6" >> "$S"
