#!/bin/bash
# torun3.sh (* A0 REDS, 25 Dec): Pilot's LIFTOFF-GROUND 2 (claude/pilot-liftground-1 164272e47: the climb holds the lift-off
# speed, TO-NEAR-GROUND in the direction scorer, the refusal at the roll's start) on physics-trial-3 51b0cbf4a, judged by
# A0's bar: the wheels (the lowest node) AND the prop >= 1 m clear of the ground from lift-off to + 10 s, nz < 3. Two at once:
#   to.js   8 nudges, lined up on the tour's roll start off w3 (the take-off alone; the heading is the pose's)
#   leg.js  the whole tour leg HOME > w3 > tw_ski (the pilot picks w3's take-off direction: each roll start's
#           takeoffDir / dirX / dirWhy printed as "== ROLL START")
# Usage: bash torun3.sh <jobs dir> <out dir>, from any clone. The tree is built here for testing only, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to3_rc.txt"
T3=51b0cbf4a9574768a69fbe7121626a27aa786ef8
W=${LEG_TREES:-/tmp/c172leg}; mkdir -p "$W"
git fetch -q origin "$T3" 2>/dev/null || git fetch -q origin claude/physics-trial-3
[ -d "$W/p3" ] || git worktree add -f --detach "$W/p3" "$T3" > /dev/null 2>&1
echo "tree p3 $(git -C "$W/p3" rev-parse HEAD)" >> "$O/to3_rc.txt"
if grep -q "TO-NEAR-GROUND" "$W/p3/flyDiy/src/core/43_pilot.js"; then echo "p3: liftground2.patch already in" >> "$O/to3_rc.txt"
else ( cd "$W/p3" && git apply "$J/liftground2.patch" ) && echo "p3: liftground2.patch applied" >> "$O/to3_rc.txt" || echo "p3: liftground2.patch FAILED" >> "$O/to3_rc.txt"; fi
echo "p3 src diff: $(git -C "$W/p3" diff --stat -- flyDiy/src | tail -1)" >> "$O/to3_rc.txt"
( cd "$W/p3/flyDiy" && node tools/build.js > "$O/to3_build.log" 2>&1; echo "build p3 rc $?" >> "$O/to3_rc.txt" )
( cd "$W/p3/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" timeout 3600 node --max-old-space-size=3072 "$J/to.js" lg2 "$J/pose_w3.json" > "$O/to3_lg2.log" 2>&1; echo "to lg2 rc $?" >> "$O/to3_rc.txt" ) &
( cd "$W/p3/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" LEG_RING=7200 timeout 5400 node --max-old-space-size=3072 "$J/leg.js" lg2_leg > "$O/lg2_leg.log" 2>&1; echo "leg lg2_leg rc $?" >> "$O/to3_rc.txt" ) &
wait
grep -E "^TO " "$O/to3_lg2.log" | cut -c1-700 >> "$O/to3_rc.txt"
grep -E "^== (LEG|ROLL START)" "$O/lg2_leg.log" | cut -c1-500 >> "$O/to3_rc.txt"
grep -E "^   damage" "$O/lg2_leg.log" | cut -c1-300 >> "$O/to3_rc.txt"
echo "C172TO3 DONE" >> "$O/to3_rc.txt"
