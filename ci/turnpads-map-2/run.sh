#!/bin/bash
# REDS job turnpads-map-2 (fixes map-1, which baked on an unbuilt tree: STALE CORE). The island map re-baked on aa6d0dc369:
# BUILD FIRST (never committed), snapshot git status, bake, and only the bake's own changes - media/map/jolene_{map,proj}.* and
# src/viewer/map_pack.js - are committed ON aa6d0dc369 -> claude/ci-results-turnpads-map-1. Then the pixel diff, a rebuild on that
# commit, MAPBAKE + SCENERYED alone; the logs as a second commit (ci/turnpads-map-2-out/) on the same branch.
# Usage from this job worktree's root: bash ci/turnpads-map-2/run.sh
J=$(pwd); M=$(dirname "$J")/map2-aa6d; O=$J/out-turnpads-map-2; mkdir -p $O
[ -d "$M" ] || git worktree add -q --detach "$M" aa6d0dc369 || { echo "FAIL no worktree"; exit 3; }
cd "$M"; [ "$(git rev-parse --short=10 HEAD)" = aa6d0dc369 ] || { echo "FAIL HEAD $(git rev-parse HEAD)"; exit 4; }
OLDP=flyDiy/media/map/jolene_map.7f643925.png; git show aa6d0dc369:$OLDP > $O/old.png
(cd flyDiy && rm -rf tools/.joincache && node tools/build.js) > $O/build1.txt 2>&1; b1=$?; echo "build1 exit $b1" | tee $O/RESULT.txt; [ $b1 = 0 ] || exit 5
MAPRE='flyDiy/(media/map/jolene_(map|proj)\.[0-9a-f]{8}\.(png|json)|src/viewer/map_pack\.js)$'
git status --porcelain --untracked-files=all | sort > $O/status_built.txt
grep -E "$MAPRE" $O/status_built.txt && { echo "FAIL the build itself touched a map file" | tee -a $O/RESULT.txt; exit 6; }
(cd flyDiy && node tools/map_bake.js) > $O/bake.txt 2>&1; be=$?; echo "bake exit $be" | tee -a $O/RESULT.txt
git status --porcelain --untracked-files=all | sort > $O/status_baked.txt; comm -13 $O/status_built.txt $O/status_baked.txt > $O/status.txt; cat $O/status.txt
BAD=$(grep -vE "^( M| D|\?\?) $MAPRE" $O/status.txt | grep -v '^$' || true)
[ "$be" = 0 ] && [ -z "$BAD" ] && [ -s $O/status.txt ] || { echo "FAIL bake $be, or nothing changed, or other files changed: $BAD" | tee -a $O/RESULT.txt; exit 7; }
NP=$(ls flyDiy/media/map/jolene_map.*.png | grep -v 7f643925 | head -1); NJ=$(ls flyDiy/media/map/jolene_proj.*.json | grep -v ca271b8a | head -1)
node "$J/ci/turnpads-map-2/pngdiff.js" $O/old.png "$NP" "$NJ" > $O/pngdiff.txt 2>&1; echo "pngdiff exit $?" >> $O/pngdiff.txt
git add -A flyDiy/media/map flyDiy/src/viewer/map_pack.js; git diff --cached --name-status > $O/committed.txt; cat $O/committed.txt
git -c core.autocrlf=false commit -q -F - <<MSG
TURN-PADS map: the island map re-baked for HOME 13/31's round turning areas (node tools/map_bake.js on aa6d0dc369 after a build, a REDS cloud job, A0 28 Dec)

== bake stdout
$(cut -c1-300 $O/bake.txt | head -60)

== pixel diff (World·airfields' pngdiff.js, old 7f643925 -> new)
$(head -40 $O/pngdiff.txt)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
MC=$(git rev-parse HEAD); echo "MAP COMMIT $MC" | tee -a $O/RESULT.txt
for i in 1 2 3 4; do git push -q origin $MC:refs/heads/claude/ci-results-turnpads-map-1 && break; sleep 15; done
git checkout -q -- flyDiy; git clean -fdq flyDiy
(cd flyDiy && rm -rf tools/.joincache && node tools/build.js > $O/build2.txt 2>&1; echo "build2 exit $?" >> $O/RESULT.txt
 for g in MAPBAKE SCENERYED; do node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g > $O/$g.log 2>&1; echo "$g alone exit $? | $(grep -E "^GATE $g" $O/$g.log | tail -1)" >> $O/RESULT.txt; grep -E '^\s*FAIL' $O/$g.log | cut -c1-260 >> $O/RESULT.txt; done)
git checkout -q -- flyDiy; git clean -fdq flyDiy; mkdir -p ci/turnpads-map-2-out; cp $O/*.txt $O/*.log ci/turnpads-map-2-out/
git add ci/turnpads-map-2-out; git -c core.autocrlf=false commit -q -m "CI turnpads-map-2: logs (build, bake, pixel diff, MAPBAKE, SCENERYED alone on $MC)"
for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/claude/ci-results-turnpads-map-1 && break; sleep 15; done
cat $O/RESULT.txt
