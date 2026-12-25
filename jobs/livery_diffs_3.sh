#!/bin/bash
# livery-diffs-3 (* Livery, 25 Dec): livery-diffs-2 again, with the SAVED fixtures PINNED. -2 compared each tree against its
# own saved fixture, so its "jump" at a6ee965958 is only where REDS' re-bake (d2720dfba0) enters the line. Here every point
# is compared against the fixtures as they are on brutus-1 88761dc5a (pushpull, trimotor, four copied into the checkout
# before the runs). Then a BISECT along brutus-1's first-parent line, from the re-bake base 8dec759d6 to heads-1's first
# parent 6f35554915, for the first commit whose load moves cooling.headsOut (savedvsload's rows). Built, caches OFF.
# Never commits; writes only ci/livery-diffs-3/. Usage from the repo root, on claude/livery-jobs: bash jobs/livery_diffs_3.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-diffs-3; mkdir -p "$OUT"; LOG=$OUT/summary.txt
M=88761dc5ad6603124e130cdbaa07d5c7babbafe1
FX=tools/fixtures/test_copies; PP=$FX/build_v10_engcfg_pushpull_2026-10-22.json
PIN=$OUT/pinned; mkdir -p "$PIN"
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
# (the bisect walks the first-parent history: a shallow clone is deepened first)
[ "$(git rev-parse --is-shallow-repository)" = true ] && { git fetch -q --unshallow origin || echo "UNSHALLOW FAILED" >> "$LOG"; }
WT=$REPO/../livery-diffs3-wt
F0=$(git rev-parse 8dec759d6^{commit}); F1=$(git rev-parse 6f35554915^{commit})
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$F0"
echo "livery-diffs-3: caches OFF; saved fixtures PINNED to $M" > "$LOG"
git fetch -q origin "$M" 2>/dev/null || true
for f in pushpull trimotor four; do git show "$M:flyDiy/$FX/build_v10_engcfg_${f}_2026-10-22.json" > "$PIN/$f.json" || echo "PIN $f FAILED" >> "$LOG"; done
# one point: checkout, build, pinned fixtures in, the two diffs; prints the count of heads rows in saved-vs-load
point() {
  local s=$(git rev-parse "$1^{commit}") tag=$2
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  if [ "$(git rev-parse HEAD)" != "$s" ]; then cd "$REPO"; echo "== $tag $1: CHECKOUT FAILED" >> "$LOG"; echo X; return; fi
  (cd flyDiy && node tools/build.js > "$OUT/build_$tag.log" 2>&1) || echo "== $tag $1: BUILD FAILED" >> "$LOG"
  for f in pushpull trimotor four; do cp "$PIN/$f.json" "$WT/flyDiy/$FX/build_v10_engcfg_${f}_2026-10-22.json"; done
  cd flyDiy
  timeout 600 node --max-old-space-size=4096 "$J/savedvsload.js" "$WT/flyDiy" "$PP" > "$OUT/B_$tag.txt" 2>&1
  timeout 1500 node --max-old-space-size=4096 "$J/fixdiff.js" "$WT/flyDiy" pushpull trimotor > "$OUT/C_$tag.txt" 2>&1
  git checkout -q -f -- . ; cd "$REPO"
  { echo "== $tag $1 $(git log -1 --format='%s' "$s" | cut -c1-140)"; echo "-- saved(pinned) vs load:"; cut -c1-260 "$OUT/B_$tag.txt"; echo "-- bake vs saved(pinned):"; cut -c1-260 "$OUT/C_$tag.txt"; } >> "$LOG"
  grep -c "cooling.heads" "$OUT/B_$tag.txt"
}
echo "=== WALK (the same 10 points as -2)" >> "$LOG"
for p in 8dec759d6 13096de6a0 6121924252 7a4bed5987 90a50484c4 a6ee965958 c4a7fe190e a08c64eaf9 50c9b395a7 6f35554915; do
  n=$(point "$p" "w_$p" | tail -1); echo "WALK $p heads-rows $n" >> "$LOG"
done
echo "=== BISECT (first-parent, 8dec759d6 .. 6f35554915, on 'heads rows > 0')" >> "$LOG"
mapfile -t L < <(git rev-list --first-parent --reverse "$F0..$F1")
lo=-1; hi=$(( ${#L[@]} - 1 ))       # L[hi] = F1 is known to move them; index -1 = F0
n0=$(grep "^WALK 8dec759d6 " "$LOG" | awk '{print $4}')
if [ "$n0" != "0" ]; then echo "BISECT SKIPPED: the re-bake base itself shows $n0 heads rows against the pinned fixture" >> "$LOG"; else
  while [ $((hi - lo)) -gt 1 ]; do
    mid=$(( (lo + hi) / 2 )); n=$(point "${L[$mid]}" "b_${L[$mid]:0:10}" | tail -1)
    echo "BISECT ${L[$mid]:0:10} (index $mid of ${#L[@]}) heads-rows $n" >> "$LOG"
    if [ "$n" = "0" ]; then lo=$mid; else hi=$mid; fi
  done
  P=$( [ $lo -ge 0 ] && echo ${L[$lo]} || echo $F0 )
  echo "FIRST MOVING (first-parent): ${L[$hi]} $(git log -1 --format='%s' ${L[$hi]} | cut -c1-200)" >> "$LOG"
  echo "  its first parent: $P" >> "$LOG"
  git log -1 --format='  parents: %P' ${L[$hi]} >> "$LOG"
fi
echo "livery-diffs-3 DONE" >> "$LOG"
cat "$LOG"
