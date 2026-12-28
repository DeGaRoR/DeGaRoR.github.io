#!/bin/bash
# REDS job grassfoot-2-built (28 Dec): build World-rocks claude/grassfoot-1 804ecbab0e (WS-798, the desk fixes; the next serve) and copy the BUILT FILES into OUT/built/ (paths kept). No commit of a build anywhere: the files travel on the results branch only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/built"; S="$OUT/summary.txt"
echo "grassfoot-2-built HEAD $(git rev-parse HEAD)" > "$S"
node flyDiy/tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
git status --porcelain --untracked-files=all | grep -v " ci/" | sed "s/^...//" > "$OUT/built_files.txt"; while read -r f; do mkdir -p "$OUT/built/$(dirname "$f")"; cp "$f" "$OUT/built/$f"; done < "$OUT/built_files.txt"; echo "FILES $(wc -l < "$OUT/built_files.txt")" >> "$S"
git checkout -q -- flyDiy; git clean -fdq flyDiy; echo "DONE grassfoot-2-built" >> "$S"
