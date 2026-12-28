#!/bin/bash
# REDS job turnpads-map-1 (A0 + World·airfields 28 Dec): the island map re-baked on claude/turnpads-manifest-src-1 aa6d0dc369, committed
# ON aa6d0dc369 ITSELF (a second worktree, no ci/ files in it) and pushed as claude/ci-results-turnpads-map-1; then the pixel diff,
# then MAPBAKE + SCENERYED alone on that commit; the logs go on as a second commit (ci/turnpads-map-1-out/) on the same branch.
# Usage from this job worktree's root: bash ci/turnpads-map-1/run.sh
J=$(pwd); M=$(dirname "$J")/map-aa6d; O=$J/out-turnpads-map-1; mkdir -p $O
[ -d "$M" ] || git worktree add -q --detach "$M" aa6d0dc369 || { echo "FAIL no worktree"; exit 3; }
cd "$M"; [ "$(git rev-parse --short=10 HEAD)" = aa6d0dc369 ] || { echo "FAIL HEAD $(git rev-parse HEAD)"; exit 4; }
OLDP=flyDiy/media/map/jolene_map.7f643925.png; git show aa6d0dc369:$OLDP > $O/old.png
(cd flyDiy && node tools/map_bake.js) > $O/bake.txt 2>&1; be=$?; echo "bake exit $be" >> $O/bake.txt
git status --porcelain > $O/status.txt; cat $O/status.txt
BAD=$(grep -vE '^( M| D|\?\?) flyDiy/(media/map/jolene_(map|proj)\.[0-9a-f]{8}\.(png|json)|src/viewer/map_pack\.js)$' $O/status.txt | grep -v '^$' || true)
[ "$be" = 0 ] && [ -z "$BAD" ] || { echo "FAIL bake $be or other files changed: $BAD" | tee $O/RESULT.txt; exit 5; }
NP=$(ls flyDiy/media/map/jolene_map.*.png | grep -v 7f643925 | head -1); NJ=$(ls flyDiy/media/map/jolene_proj.*.json | grep -v ca271b8a | head -1)
node "$J/ci/turnpads-map-1/pngdiff.js" $O/old.png "$NP" "$NJ" > $O/pngdiff.txt 2>&1; echo "pngdiff exit $?" >> $O/pngdiff.txt
git add -A flyDiy/media/map flyDiy/src/viewer/map_pack.js
git -c core.autocrlf=false commit -q -F - <<MSG
TURN-PADS map: the island map re-baked for HOME 13/31's round turning areas (node tools/map_bake.js on aa6d0dc369, a REDS cloud job, A0 28 Dec)

== bake stdout
$(cat $O/bake.txt | cut -c1-300 | head -60)

== pixel diff (World·airfields' pngdiff.js, old 7f643925 -> new)
$(cat $O/pngdiff.txt | head -40)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
MSG
MC=$(git rev-parse HEAD); echo "MAP COMMIT $MC" | tee $O/RESULT.txt
for i in 1 2 3 4; do git push -q origin $MC:refs/heads/claude/ci-results-turnpads-map-1 && break; sleep 15; done
(cd flyDiy && rm -rf tools/.joincache && node tools/build.js > $O/build.txt 2>&1; echo "build exit $?" >> $O/RESULT.txt
 for g in MAPBAKE SCENERYED; do node tools/run_gates.js --no-build --jobs=1 --verbose --only=$g > $O/$g.log 2>&1; echo "$g alone exit $? | $(grep -E "^GATE $g" $O/$g.log | tail -1)" >> $O/RESULT.txt; grep -E '^\s*FAIL' $O/$g.log | cut -c1-260 >> $O/RESULT.txt; done)
git checkout -q -- flyDiy; git clean -fdq flyDiy/tools 2>/dev/null; mkdir -p ci/turnpads-map-1-out; cp $O/*.txt $O/*.log ci/turnpads-map-1-out/
git add ci/turnpads-map-1-out; git -c core.autocrlf=false commit -q -m "CI turnpads-map-1: logs (bake, pixel diff, MAPBAKE, SCENERYED alone on $MC)"
for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/claude/ci-results-turnpads-map-1 && break; sleep 15; done
cat $O/RESULT.txt
