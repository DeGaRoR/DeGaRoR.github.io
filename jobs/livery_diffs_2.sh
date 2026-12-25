#!/bin/bash
# livery-diffs-2 (* Livery, 25 Dec): WHICH merge moved the push-pull's cooling.headsOut / headsAll (and the trimotor's last
# digits), along brutus-1's first-parent line from REDS' re-bake base 8dec759d6 to heads-1's first parent 6f35554915
# (livery-diffs-1: heads-1 is NOT the cause, P1 and the merge show the same 2 fields). At each point, built, caches OFF:
# the push-pull fixture's saved spec vs the game's load (savedvsload.js), and engconfig_fixtures.js's own bake of
# pushpull + trimotor vs their saved files (fixdiff.js). Never commits; writes only ci/livery-diffs-2/.
# Usage from the repo root of a full clone, on claude/livery-jobs: bash jobs/livery_diffs_2.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-diffs-2; mkdir -p "$OUT"; LOG=$OUT/summary.txt
PP=tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json
# oldest first: the re-bake base, then each suspect merge's first parent and the merge itself
PTS="8dec759d6 13096de6a0 6121924252 7a4bed5987 90a50484c4 a6ee965958 c4a7fe190e a08c64eaf9 50c9b395a7 6f35554915"
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
WT=$REPO/../livery-diffs2-wt
F0=$(git rev-parse 8dec759d6)
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$F0"
echo "livery-diffs-2: caches OFF; points (oldest first): $PTS" > "$LOG"
for p in $PTS; do
  s=$(git rev-parse "$p^{commit}" 2>/dev/null) || { echo "== $p: NOT FOUND" >> "$LOG"; continue; }
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "== $p: CHECKOUT FAILED" >> "$LOG"; cd "$REPO"; continue; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_$p.log" 2>&1) || echo "== $p: BUILD FAILED" >> "$LOG"
  cd flyDiy
  timeout 600 node --max-old-space-size=4096 "$J/savedvsload.js" "$WT/flyDiy" "$PP" > "$OUT/B_$p.txt" 2>&1
  timeout 1500 node --max-old-space-size=4096 "$J/fixdiff.js" "$WT/flyDiy" pushpull trimotor > "$OUT/C_$p.txt" 2>&1
  git checkout -q -f -- . ; cd "$REPO"
  { echo "== $p $(git log -1 --format='%s' "$s" | cut -c1-140)"; echo "-- saved vs load:"; cut -c1-260 "$OUT/B_$p.txt"; echo "-- bake vs saved:"; cut -c1-260 "$OUT/C_$p.txt"; } >> "$LOG"
done
echo "livery-diffs-2 DONE" >> "$LOG"
cat "$LOG"
