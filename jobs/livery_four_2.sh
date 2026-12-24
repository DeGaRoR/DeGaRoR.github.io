#!/bin/bash
# livery-four-2 (* Livery, 24 Dec): ENGCONFIG's four re-baked on brutus-1 9516e068a (genfuel-4 reverted out, A0's call via
# Assist): heads-1's eng_coverStyle 4 only. Caches OFF, forced checkout, HEAD checked, built; engconfig_fixtures.js compared,
# then --write; the four's new file kept WHOLE (ci/livery-four-2/four.json) with its diff against the committed one.
# Never commits; writes only ci/livery-four-2/. Usage from the repo root of a full clone: bash livery_four_2.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-four-2; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=9516e068ac6240917ac9ffc003ee0818e0265218
F=tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 || true
WT=$REPO/../livery-four2-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $C
cd "$WT" && git checkout -q -f --detach "$C" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
echo "livery-four-2: HEAD $(git rev-parse HEAD) (want $C), caches OFF" > "$LOG"
[ "$(git rev-parse HEAD)" = "$C" ] || { echo "CHECKOUT FAILED" >> "$LOG"; exit 1; }
(cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1) || echo "BUILD FAILED" >> "$LOG"
cd flyDiy
timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js > "$OUT/fixtures_cmp.log" 2>&1
echo "fixtures compare exit $?" >> "$LOG"
timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js --write > "$OUT/fixtures_write.log" 2>&1
echo "fixtures write exit $?" >> "$LOG"
git diff --stat -- tools/fixtures/test_copies > "$OUT/fixtures_stat.txt"
git diff -U3 -- "$F" > "$OUT/four_diff.txt"
cp "$F" "$OUT/four.json"
git checkout -q -f -- tools/fixtures/test_copies
cd "$REPO"
{ echo "-- compare:"; cat "$OUT/fixtures_cmp.log"; echo "-- stat:"; cat "$OUT/fixtures_stat.txt"; echo "-- four diff lines: $(wc -l < "$OUT/four_diff.txt")"; echo "livery-four-2 DONE"; } >> "$LOG"
cat "$LOG"
