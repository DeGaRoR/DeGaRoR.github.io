#!/bin/bash
# torun4.sh (* A0 REDS, 25 Dec): Pilot's claude/pilot-liftground-2 e5d44b72f (LIFTOFF-GROUND 2 climb fix + HOP-BRAKE: the
# brake waits for both mains, + 0.3 s after a hop), its 43_pilot diff over physics-1 4df4d06d4 applied on physics-trial-3
# 51b0cbf4a (the players' aeroplane: sized + keel) as hopbrake.patch. Three node flights at once:
#   to.js hb   8 nudges off w3 to tw_ski (TO_FULL=1): A0's take-off bar (wheels + prop >= 1 m, nz < 3) AND the landing:
#              peak |cross| in tw_ski's own frame + its margin to the half width, the brake while one main is down, stopLeft
#   to.js t3   the same on trial-3 without the patch (the base for stopLeft and the cross)
#   leg.js     the whole tour leg HOME > w3 > tw_ski on the patched tree (each roll start's direction printed)
# Usage: bash torun4.sh <jobs dir> <out dir>, from any clone. Trees are built here for testing only, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to4_rc.txt"
T3=51b0cbf4a9574768a69fbe7121626a27aa786ef8
W=${LEG_TREES:-/tmp/c172leg}; mkdir -p "$W"
git fetch -q origin "$T3" 2>/dev/null || git fetch -q origin claude/physics-trial-3
for k in hb t3; do
  [ -d "$W/$k" ] || git worktree add -f --detach "$W/$k" "$T3" > /dev/null 2>&1
  git -C "$W/$k" checkout -q -f --detach "$T3" && git -C "$W/$k" clean -fdq flyDiy/src
done
( cd "$W/hb" && git apply "$J/hopbrake.patch" ) && echo "hb: hopbrake.patch applied" >> "$O/to4_rc.txt" || echo "hb: hopbrake.patch FAILED" >> "$O/to4_rc.txt"
for k in hb t3; do echo "$k HEAD $(git -C "$W/$k" rev-parse HEAD) src diff: $(git -C "$W/$k" diff --stat -- flyDiy/src | tail -1)" >> "$O/to4_rc.txt"; done
for k in hb t3; do ( cd "$W/$k/flyDiy" && node tools/build.js > "$O/to4_build_$k.log" 2>&1; echo "build $k rc $?" >> "$O/to4_rc.txt" ) & done; wait
for k in hb t3; do
  ( cd "$W/$k/flyDiy" && env TO_FULL=1 LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" timeout 5400 node --max-old-space-size=3072 "$J/to.js" $k "$J/pose_w3.json" > "$O/to4_$k.log" 2>&1; echo "to $k rc $?" >> "$O/to4_rc.txt" ) &
done
( cd "$W/hb/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" LEG_RING=7200 timeout 5400 node --max-old-space-size=3072 "$J/leg.js" hb_leg > "$O/hb_leg.log" 2>&1; echo "leg hb_leg rc $?" >> "$O/to4_rc.txt" ) &
wait
for k in hb t3; do grep -E "^TO " "$O/to4_$k.log" | cut -c1-900 >> "$O/to4_rc.txt"; done
grep -E "^== (LEG|ROLL START)" "$O/hb_leg.log" | cut -c1-500 >> "$O/to4_rc.txt"
grep -E "^   (damage|landing)" "$O/hb_leg.log" | cut -c1-400 >> "$O/to4_rc.txt"
echo "C172TO4 DONE" >> "$O/to4_rc.txt"
