#!/bin/bash
# Game job ws794proof-2 (28 Dec; proof-1 measured pavement:under, the island-wide depth copy - the pick fixed, WS-794, placed by * A0 REDS): the proof of World-airfields' strip candidate - res32 THROUGH THE
# ACTUAL STRIP MESH (camjit_check.js --obj=pavement:), the Cub idling at the line-up, BEFORE (master 4d5ce1961a, the candidate's
# base) and AFTER (claude/ws794-local-1 b606fe783d), at w20 (Pacific), w7 (the farthest) and home. Each tree gets THIS ref's
# tools/camjit_check.js (the measuring tool only; nothing else of theirs or ours changes). Node only, counts not timings.
# Usage (repo root of this ref): bash ci/ws794proof-2/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; ME="$PWD"
echo "ws794proof-2 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws794proof-2" >> "$S"
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
git fetch -q origin claude/ws794-local-1:refs/game/ws794-local-1 master:refs/game/proof-master 2>>"$OUT/fetch.txt"
declare -A REF=( [before]=4d5ce1961a [after]=b606fe783d )
for L in before after; do
  WT="$ME/../ws794proof-$L"; rm -rf "$WT"; git worktree add -q --detach "$WT" "${REF[$L]}" 2>>"$OUT/fetch.txt" || { echo "$L | worktree FAILED" >> "$S"; continue; }
  echo "$L tree $(git -C "$WT" rev-parse HEAD)" >> "$S"
  cp "$ME/flyDiy/tools/camjit_check.js" "$WT/flyDiy/tools/camjit_check.js"
  STEP=CHECK_$L; st node --check "$WT/flyDiy/tools/camjit_check.js" > "$OUT/check_$L.txt" 2>&1
  STEP=BUILD_$L; st bash -c "cd '$WT/flyDiy' && node tools/build.js" > "$OUT/build_$L.txt" 2>&1
  for AT in w20 w7 home; do
    STEP=${L}_$AT; st node "$WT/flyDiy/tools/camjit_check.js" --root="$WT/flyDiy" --out="$OUT/${L}_$AT.json" --at=$AT --obj=pavement: > "$OUT/${L}_$AT.txt" 2>&1
  done
  git worktree remove --force "$WT" 2>>"$OUT/fetch.txt"
done
sed -i "s/^RUNNING ws794proof-2/RAN ws794proof-2/" "$S"; echo "DONE ws794proof-2" >> "$S"
