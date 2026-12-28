#!/bin/bash
# REDS job grassfoot-1-built (28 Dec): build World-rocks claude/grassfoot-1 bd5d924405 and copy the BUILT FILES into OUT/built/ (paths kept). No commit of a build anywhere: the files travel on the results branch only.
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT/built"; S="$OUT/summary.txt"
echo "grassfoot-1-built HEAD $(git rev-parse HEAD)" > "$S"
node flyDiy/tools/build.js > "$OUT/build.log" 2>&1; echo "BUILD | exit $?" >> "$S"
git status --porcelain --untracked-files=all | grep -v " ci/" | sed "s/^...//" > "$OUT/built_files.txt"; while read -r f; do mkdir -p "$OUT/built/$(dirname "$f")"; cp "$f" "$OUT/built/$f"; done < "$OUT/built_files.txt"; echo "FILES $(wc -l < "$OUT/built_files.txt")" >> "$S"
git checkout -q -- flyDiy; git clean -fdq flyDiy; echo "DONE grassfoot-1-built" >> "$S"
