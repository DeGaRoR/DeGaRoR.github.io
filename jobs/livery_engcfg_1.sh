#!/bin/bash
# livery-engcfg-1 (* Livery, 24 Dec): GATE ENGCONFIG with every cache off on claude/ready/engconfig-four-1 (cd24ed683, the
# four re-pinned on brutus-1 d2f7ac3db), and on its parent for the comparison. Forced checkouts, HEAD checked, built.
# Never commits; writes only ci/livery-engcfg-1/. Usage from the repo root of a full clone: bash livery_engcfg_1.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-engcfg-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
R=cd24ed683ac37842662218d7dfa92b0e7b6d3ada
M=d2f7ac3dbbbfc18fa54a4c8d3426ddc1d2394ba8
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/ready/engconfig-four-1 claude/a0-brutus-1 || true
WT=$REPO/../livery-engcfg-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $M
echo "livery-engcfg-1: caches OFF; R = ready $R, M = its parent (brutus-1) $M" > "$LOG"
for side in R M; do
  s=${!side}
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  if [ "$(git rev-parse HEAD)" != "$s" ]; then echo "$side CHECKOUT FAILED" >> "$LOG"; cd "$REPO"; continue; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_$side.log" 2>&1) || echo "$side BUILD FAILED" >> "$LOG"
  cd flyDiy
  timeout 1500 node --max-old-space-size=4096 tools/engconfig_fixtures.js > "$OUT/fixtures_$side.log" 2>&1
  timeout 3000 node --max-old-space-size=4096 tools/_engconfig_check.js > "$OUT/engconfig_$side.log" 2>&1
  git checkout -q -f -- . ; cd "$REPO"
  { echo "== $side HEAD $s"; cat "$OUT/fixtures_$side.log"; grep -E "^GATE|FAIL" "$OUT/engconfig_$side.log"; } >> "$LOG"
done
echo "livery-engcfg-1 DONE" >> "$LOG"
cat "$LOG"
