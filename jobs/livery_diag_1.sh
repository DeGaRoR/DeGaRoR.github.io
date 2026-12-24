#!/bin/bash
# livery-diag-1 (* Livery, 24 Dec): WHAT moved at brutus-1's cut 3 merge (c4a7fe190) against its first parent (master 9bc7a13a5),
# for the two rows the bisect pinned there: PROCURE meridian|c172f|engine=io360 (eff.toM 21 vs 25) and ENGCONFIG "four: DIFFERS".
# Never commits; writes only ci/livery-diag-1/. Usage from the repo root of a full clone: bash livery_diag_1.sh
set -u
REPO=$(pwd); OUT=$REPO/ci/livery-diag-1; mkdir -p "$OUT"
A=9bc7a13a5ca5b3ca8282cd3131a76da4e91ead44      # master (green)
B=c4a7fe190e72895db5b8b677213d94569e679e9a      # brutus-1: merge cut 3 (red)
git fetch -q origin claude/a0-brutus-1 master || true
WT=$REPO/../livery-diag-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" $A
for side in A B; do
  s=${!side}
  cd "$WT" && git checkout -q --detach "$s" && git checkout -q -- . && git clean -fdq flyDiy
  (cd flyDiy && node tools/build.js > "$OUT/build_$side.log" 2>&1) || echo "build $side FAILED" >> "$OUT/summary.txt"
  cd flyDiy
  # 1. PROCURE's measured effects (EFF lines) for every c172f job
  timeout 1500 node --max-old-space-size=4096 tools/_procure_check.js --emit > "$OUT/procure_emit_$side.log" 2>&1
  grep -E "EFF .*c172f|FAIL" "$OUT/procure_emit_$side.log" > "$OUT/procure_c172f_$side.txt"
  # 2. the four's rebake, written in this throwaway worktree only, then the diff against the saved file
  timeout 1200 node --max-old-space-size=4096 tools/engconfig_fixtures.js --write > "$OUT/fixtures_write_$side.log" 2>&1
  git diff --stat -- tools/fixtures/test_copies > "$OUT/fixtures_stat_$side.txt"
  git diff -U1 -- tools/fixtures/test_copies/build_v10_engcfg_four_2026-10-22.json | head -400 > "$OUT/four_diff_$side.txt"
  git checkout -q -- tools/fixtures/test_copies
  cd "$REPO"
done
{
  echo "livery-diag-1 DONE: A = master 9bc7a13a5, B = brutus-1 cut 3 merge c4a7fe190"
  echo "== PROCURE c172f EFF, A:"; cat "$OUT/procure_c172f_A.txt"
  echo "== PROCURE c172f EFF, B:"; cat "$OUT/procure_c172f_B.txt"
  echo "== fixtures rebake stat, A (the four should be absent: it is the bake on master):"; cat "$OUT/fixtures_stat_A.txt"
  echo "== fixtures rebake stat, B:"; cat "$OUT/fixtures_stat_B.txt"
  echo "== the four's diff, B (first 400 lines in four_diff_B.txt):"; head -120 "$OUT/four_diff_B.txt"
} >> "$OUT/summary.txt"
cat "$OUT/summary.txt"
