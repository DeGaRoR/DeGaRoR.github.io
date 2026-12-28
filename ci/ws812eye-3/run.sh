#!/bin/bash
# Game job ws812eye-3 (29 Dec; ws812eye-2 passed but its tails / crossing jump at w20 came from off-screen vertices - now on-screen only; ws812eye-1 found the eye origin inert - the roads group frozen - and the meshes out of the frustum; this re-proves the fix with matrixWorld/in-view/draw counts per camera; WS-812 part 1, placed by * A0 REDS): World-airfields' eye-origin roads / aprons
# (claude/ws812-eye-1 55ca88cca1, on top of their strip candidate b606fe783d), with THIS ref's camjit_check.js only:
#   (a) res32 through the real road / apron vertices 3-60 m from the eye (--eye=1), the Cub idling at the stand, w20 and w7,
#       ?paveye=0 (before) vs on (after); the same runs carry --obj=pavement: (the strip, after) and --scan=1 (the census);
#   (b) the 512 m cell crossing through the game's own eyeTick (in --eye=1 on the 'after' runs). Node only, counts not timings.
# Usage (repo root of this ref): bash ci/ws812eye-3/run.sh OUT
OUT="$1"; [ -n "$OUT" ] || { echo "usage: run.sh OUT"; exit 2; }; mkdir -p "$OUT"; S="$OUT/summary.txt"; ME="$PWD"
echo "ws812eye-3 HEAD $(git rev-parse HEAD)" > "$S"; echo "RUNNING ws812eye-3" >> "$S"
st() { T0=$(date +%s); "$@"; E=$?; echo "$STEP | exit $E | $(( $(date +%s)-T0 )) s" >> "$S"; }
git fetch -q origin claude/ws812-eye-3:refs/game/ws812-eye-3 2>>"$OUT/fetch.txt"
WT="$ME/../ws812eye-tree"; rm -rf "$WT"; git worktree add -q --detach "$WT" 55ca88cca1 2>>"$OUT/fetch.txt" || { echo "worktree FAILED" >> "$S"; exit 2; }
echo "tree $(git -C "$WT" rev-parse HEAD)" >> "$S"
cp "$ME/flyDiy/tools/camjit_check.js" "$WT/flyDiy/tools/camjit_check.js"
STEP=CHECK; st node --check "$WT/flyDiy/tools/camjit_check.js" > "$OUT/check.txt" 2>&1
STEP=BUILD; st bash -c "cd '$WT/flyDiy' && node tools/build.js" > "$OUT/build.txt" 2>&1
for AT in w20 w7; do
  STEP=off_$AT; st node "$WT/flyDiy/tools/camjit_check.js" --root="$WT/flyDiy" --out="$OUT/off_$AT.json" --at=$AT --eye=1 --obj=pavement: --scan=1 --query=paveye=0 > "$OUT/off_$AT.txt" 2>&1
  STEP=on_$AT;  st node "$WT/flyDiy/tools/camjit_check.js" --root="$WT/flyDiy" --out="$OUT/on_$AT.json"  --at=$AT --eye=1 --obj=pavement: --scan=1 > "$OUT/on_$AT.txt" 2>&1
done
git worktree remove --force "$WT" 2>>"$OUT/fetch.txt"
sed -i "s/^RUNNING ws812eye-3/RAN ws812eye-3/" "$S"; echo "DONE ws812eye-3" >> "$S"
