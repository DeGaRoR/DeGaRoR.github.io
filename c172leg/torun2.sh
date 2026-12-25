#!/bin/bash
# torun2.sh (* A0 REDS, 25 Dec): the aeroplane players fly = physics-trial-3 51b0cbf4a (V5: sized + keel). The take-off off
# w3 AND the landing at tw_ski (to.js TO_FULL=1: lined up on the tour's roll start, the leg flown on to the stop, 8 nudges),
# three arms at once, then t3map:
#   t3       physics-trial-3 as the host builds it (V5: the map should apply; to.js prints the build's sizing)
#   t3map    physics-trial-3 with the card's map forced (TO_MAP=card) - the same if V5 applies it
#   pf3      physics-trial-3 + liftground.patch (Pilot's d9401518f LIFTOFF-GROUND)
#   live     brutus-2 live 00457e2f3 (the landing's base)
# Usage: bash torun2.sh <jobs dir> <out dir>, from any clone; reuses /tmp/c172leg/live when there. Trees built here for
# testing only, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to2_rc.txt"
T3=51b0cbf4a9574768a69fbe7121626a27aa786ef8; LIVE=00457e2f319d5690143eb84f28a4b85997a1b7a4
W=${LEG_TREES:-/tmp/c172leg}; mkdir -p "$W"
git fetch -q origin "$T3" "$LIVE" 2>/dev/null || git fetch -q origin claude/physics-trial-3
for d in live:$LIVE t3:$T3 pf3:$T3; do n=${d%%:*}; r=${d#*:}
  [ -d "$W/$n" ] || git worktree add -f --detach "$W/$n" "$r" > /dev/null 2>&1
  echo "tree $n $(git -C "$W/$n" rev-parse HEAD)" >> "$O/to2_rc.txt"; done
if grep -q "rising-ground" "$W/pf3/flyDiy/src/core/43_pilot.js"; then echo "pf3: liftground.patch already in" >> "$O/to2_rc.txt"
else ( cd "$W/pf3" && git apply "$J/liftground.patch" ) && echo "pf3: liftground.patch applied" >> "$O/to2_rc.txt" || echo "pf3: liftground.patch FAILED" >> "$O/to2_rc.txt"; fi
for n in live t3 pf3; do echo "$n src diff: $(git -C "$W/$n" diff --stat -- flyDiy/src | tail -1)" >> "$O/to2_rc.txt"; done
for n in live t3 pf3; do [ -f "$W/$n/flyDiy/tools/flight_core.js" ] && [ "$n" = live ] && { echo "build live: kept (torun.sh's)" >> "$O/to2_rc.txt"; continue; }
  ( cd "$W/$n/flyDiy" && node tools/build.js > "$O/to2_build_$n.log" 2>&1; echo "build $n rc $?" >> "$O/to2_rc.txt" ) & done; wait
go() { ( cd "$W/$1/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" TO_FULL=1 $3 timeout 5400 node --max-old-space-size=3072 "$J/to.js" "$2" "$J/pose_w3.json" > "$O/to2_$2.log" 2>&1; echo "to $2 rc $?" >> "$O/to2_rc.txt" ); }
go t3 t3 "TO_MAP=0" & go pf3 pf3 "TO_MAP=0" & go live live "TO_MAP=0" & wait   # (never more than 3 flights at once in one container)
echo "first three done" >> "$O/to2_rc.txt"
go t3 t3map "TO_MAP=card"
for a in t3 t3map pf3 live; do grep -E "^TO " "$O/to2_$a.log" | cut -c1-600; done >> "$O/to2_rc.txt"
echo "C172TO2 DONE" >> "$O/to2_rc.txt"
