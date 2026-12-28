#!/bin/bash
# REDS job ws794-local-1-built (28 Dec): build World-airfields claude/ws794-local-1 b606fe783d (for World-rocks, the 1060 shimmer before/after) and copy the BUILT FILES into OUT/built/ (paths kept). No commit of a build anywhere: the files travel on the results branch only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/built"; S="$OUT/summary.txt"
echo "ws794-local-1-built HEAD $(git rev-parse HEAD)" > "$S"
node flyDiy/tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
git status --porcelain --untracked-files=all | grep -v " ci/" | sed "s/^...//" > "$OUT/built_files.txt"; while read -r f; do mkdir -p "$OUT/built/$(dirname "$f")"; cp "$f" "$OUT/built/$f"; done < "$OUT/built_files.txt"; echo "FILES $(wc -l < "$OUT/built_files.txt")" >> "$S"
git checkout -q -- flyDiy; git clean -fdq flyDiy; echo "DONE ws794-local-1-built" >> "$S"
