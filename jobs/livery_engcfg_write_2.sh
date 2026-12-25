#!/bin/bash
# livery-engcfg-write-2 (* Livery, 25 Dec, WS-626 for * A0 REDS): ENGCONFIG's "the cards" on claude/a0-brutus-3 400129cde,
# built, caches OFF. 1) every layout's bake vs its saved file, field by field (fixdiff.js), BEFORE anything is written - so
# a field brutus-3 moved beyond the named table (width-1's cylK + heads, heads-1's coverStyle, the trimotor's 1-ulp) shows;
# 2) engconfig_fixtures.js --write; the new files kept WHOLE in the results with their diffs; 3) GATE ENGCONFIG on the
# written tree. NEVER commits (Livery commits the files once REDS has the table); writes only ci/livery-engcfg-write-2/.
# Usage from the repo root, on claude/livery-jobs: bash jobs/livery_engcfg_write_1.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-engcfg-write-2; mkdir -p "$OUT"; LOG=$OUT/summary.txt
C=400129cdedf87ce6f6f40ac0b70271c247a3253c
FX=tools/fixtures/test_copies
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-3 || true
git fetch -q origin "$C" 2>/dev/null || true
WT=$REPO/../livery-engcfgw2-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$C"
cd "$WT" && git checkout -q -f --detach "$C" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
echo "livery-engcfg-write-2: HEAD $(git rev-parse HEAD) (want $C), caches OFF" > "$LOG"
[ "$(git rev-parse HEAD)" = "$C" ] || { echo "CHECKOUT FAILED" >> "$LOG"; exit 1; }
(cd flyDiy && node tools/build.js > "$OUT/build.log" 2>&1) || echo "BUILD FAILED" >> "$LOG"
cd flyDiy
timeout 1800 node --max-old-space-size=4096 "$J/fixdiff.js" "$WT/flyDiy" pushpull trimotor four > "$OUT/before_fixdiff.txt" 2>&1
echo "fixdiff exit $?" >> "$LOG"
timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js > "$OUT/fixtures_cmp.log" 2>&1; echo "fixtures compare exit $?" >> "$LOG"
timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js --write > "$OUT/fixtures_write.log" 2>&1; echo "fixtures write exit $?" >> "$LOG"
git diff --stat -- "$FX" > "$OUT/fixtures_stat.txt"
for f in pushpull trimotor four; do
  F=$FX/build_v10_engcfg_${f}_2026-10-22.json
  git diff -U2 -- "$F" > "$OUT/${f}_diff.txt"; cp "$F" "$OUT/${f}.json"
done
timeout 3000 node --max-old-space-size=4096 tools/_engconfig_check.js > "$OUT/engconfig_after.log" 2>&1; echo "ENGCONFIG after write exit $?" >> "$LOG"
git checkout -q -f -- . ; cd "$REPO"
{ echo "-- bake vs saved BEFORE the write:"; cut -c1-260 "$OUT/before_fixdiff.txt"; echo "-- stat:"; cat "$OUT/fixtures_stat.txt";
  echo "-- ENGCONFIG after the write:"; grep -E "^GATE|FAIL" "$OUT/engconfig_after.log" | cut -c1-260; echo "livery-engcfg-write-2 DONE"; } >> "$LOG"
cat "$LOG"
