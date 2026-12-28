#!/bin/bash
# REDS job t29b-build (28 Dec, Assist/A0): build the t29 FORM B tree claude/a0assist/t29b-src 31ad2e1cfa (master 4d5ce1961a + 8 readies, CR 0), commit the BUILT FILES ONLY as its (built) commit, for Assist.
# Usage (repo root, at this commit): bash ci/t29b-build/run.sh OUT ; then push HEAD to refs/heads/claude/a0assist/t29b-built (a new name) and OUT to claude/ci-results-t29b-build
export OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; echo "t29b-build HEAD $(git rev-parse HEAD) start $(date -u +%FT%TZ)" > "$S"
git diff 4d5ce1961a HEAD~0 -- flyDiy | tr -cd "\r" | wc -c | sed "s/^/CR on the diff vs 4d5: /" >> "$S"
( cd flyDiy && rm -rf tools/.joincache && node tools/build.js ) > "$OUT/build.log" 2>&1; be=$?; echo "BUILD | exit $be" >> "$S"; [ "$be" = 0 ] || { echo "FAILED build" >> "$S"; exit 1; }
git status --porcelain --untracked-files=all | grep -v " ci/" > "$OUT/built_files.txt"; cat "$OUT/built_files.txt" | sed "s/^/  /" >> "$S"
grep -vE " flyDiy/(index.html|dev.html|sw.js|version.json|tools/flight_core.js|lab/|chunks/)" "$OUT/built_files.txt" | grep . && { echo "STOP: a changed file that is not a built file" >> "$S"; exit 1; }
git add -A flyDiy; git -c core.autocrlf=false commit -q -m "t29b (built): index.html, dev.html, sw.js, version.json, tools/flight_core.js, lab/, chunks (on claude/a0assist/t29b-src 31ad2e1cfa, for Assist)" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"; echo "BUILT COMMIT $(git rev-parse HEAD) parent $(git rev-parse HEAD~1)" >> "$S"; echo "DONE t29b-build" >> "$S"
