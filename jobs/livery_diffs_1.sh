#!/bin/bash
# livery-diffs-1 (* Livery, 25 Dec): three node-only diffs for the Brutus-3 reds, field by field. Caches OFF, forced
# checkouts, HEAD checked, each tree built. Never commits; writes only ci/livery-diffs-1/.
#  A. ENGUNITS check 5, #124 Dart 40 (builds/player/blue_plane_4_2026-12-20.json): brutus-1 88761dc5a with WS-482's 13
#     default cage keys stripped is 50 of 53; this lists the Dart's spec fields, this tree's layers vs the base c1d0e0def
#     layers (the 6 E0 layers through FLYDIY_LAYER_OVERRIDE, exactly as the gate does).
#  B. ENGCONFIG push-pull: the fixture's saved spec vs the game's load (gameSpecFull) on heads-1's merge 97d4274d07 and on
#     its first parent 6f35554915 (the A/B REDS asked for: the 2 heads fields must move there and nowhere else).
#  C. ENGCONFIG "the cards": engconfig_fixtures.js's own bake of pushpull + trimotor vs their saved files, on 88761dc5a.
# Usage from the repo root of a full clone: bash jobs/livery_diffs_1.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-diffs-1; mkdir -p "$OUT"; LOG=$OUT/summary.txt
M=88761dc5ad6603124e130cdbaa07d5c7babbafe1
P1=6f35554915a9ba88fa7156eb83de3ab207616972
HM=97d4274d0710e329cf263524bfa1b7ae94aa9929
BASE=c1d0e0def9b15d6478be9ded99686492009dfd5b
PP=tools/fixtures/test_copies/build_v10_engcfg_pushpull_2026-10-22.json
DART=builds/player/blue_plane_4_2026-12-20.json
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
WT=$REPO/../livery-diffs-wt
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$M"
echo "livery-diffs-1: caches OFF; M = $M, heads-1 merge = $HM, its first parent = $P1, ENGUNITS base = $BASE" > "$LOG"
BD=$OUT/base_layers; mkdir -p "$BD"
for f in _cage_cowl.js _cage_eng.js _eng_mesh.js _cage_parts.js _cage_gen.js _cowl_gen.js; do
  git show "$BASE:flyDiy/tools/$f" > "$BD/$f" || echo "BASE LAYER $f FAILED" >> "$LOG"
done
tree() { # checkout + build; 0 when ready
  cd "$WT" && git checkout -q -f --detach "$1" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  if [ "$(git rev-parse HEAD)" != "$1" ]; then echo "$2 CHECKOUT FAILED (HEAD $(git rev-parse HEAD))" >> "$LOG"; cd "$REPO"; return 1; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_$2.log" 2>&1) || echo "$2 BUILD FAILED" >> "$LOG"
  cd "$REPO"; return 0
}
if tree "$M" M; then
  cd "$WT/flyDiy"
  timeout 900 node --max-old-space-size=4096 "$J/diff1.js" "$WT/flyDiy" "$BD" "$DART" > "$OUT/A_dart.txt" 2>&1; echo "A exit $?" >> "$LOG"
  timeout 1500 node --max-old-space-size=4096 "$J/fixdiff.js" "$WT/flyDiy" pushpull trimotor > "$OUT/C_fixdiff.txt" 2>&1; echo "C exit $?" >> "$LOG"
  timeout 600 node --max-old-space-size=4096 "$J/savedvsload.js" "$WT/flyDiy" "$PP" > "$OUT/B_M.txt" 2>&1; echo "B(M) exit $?" >> "$LOG"
  git checkout -q -f -- . ; cd "$REPO"
fi
for side in P1 HM; do
  s=${!side}
  if tree "$s" "$side"; then
    cd "$WT/flyDiy"
    timeout 600 node --max-old-space-size=4096 "$J/savedvsload.js" "$WT/flyDiy" "$PP" > "$OUT/B_$side.txt" 2>&1; echo "B($side) exit $?" >> "$LOG"
    git checkout -q -f -- . ; cd "$REPO"
  fi
done
{ echo "== A. Dart 40, master layers vs base layers:"; cut -c1-400 "$OUT/A_dart.txt"
  echo "== B. push-pull saved vs load, first parent P1:"; cut -c1-300 "$OUT/B_P1.txt"
  echo "== B. push-pull saved vs load, heads-1 merge HM:"; cut -c1-300 "$OUT/B_HM.txt"
  echo "== B. push-pull saved vs load, brutus-1 M:"; cut -c1-300 "$OUT/B_M.txt"
  echo "== C. fixtures bake vs saved on M:"; cut -c1-300 "$OUT/C_fixdiff.txt"
  echo "livery-diffs-1 DONE"; } >> "$LOG"
cat "$LOG"
