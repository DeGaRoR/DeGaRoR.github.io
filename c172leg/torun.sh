#!/bin/bash
# torun.sh (* A0 REDS, 25 Dec): A0's coin-toss test - the take-off ALONE off w3 (to.js: lined up where TOUR's leg began
# its roll, the tour's fuel, 8 nudges), four arms at once:
#   live      brutus-2 live 00457e2f319d5690143eb84f28a4b85997a1b7a4
#   t2        physics-trial-2 ff5a4dd659
#   nokeel    physics-trial-2 + nokeel.patch, FLYDIY_NOKEEL=1
#   pilotfix  physics-trial-2 + liftground.patch (Pilot's claude/pilot-liftground-1 d9401518f, 43_pilot.js LIFTOFF-GROUND)
# then the whole leg HOME > w3 > tw_ski on pilotfix (leg.js, 720 s of trace: the take-off window and the landing).
# Usage: bash torun.sh <jobs dir> <out dir>, from any clone; reuses /tmp/c172leg/{t2,nk} when there. Trees built here for
# testing only, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to_rc.txt"
T2=ff5a4dd65917dabe7637416c909072abcb68999a; LIVE=00457e2f319d5690143eb84f28a4b85997a1b7a4
W=${LEG_TREES:-/tmp/c172leg}; mkdir -p "$W"
git fetch -q origin "$T2" "$LIVE" 2>/dev/null || git fetch -q origin claude/physics-trial-2
for d in live:$LIVE t2:$T2 nk:$T2 pf:$T2; do n=${d%%:*}; r=${d#*:}
  [ -d "$W/$n" ] || git worktree add -f --detach "$W/$n" "$r" > /dev/null 2>&1
  echo "tree $n $(git -C "$W/$n" rev-parse HEAD)" >> "$O/to_rc.txt"; done
if grep -q FLYDIY_NOKEEL "$W/nk/flyDiy/src/core/60_gen_spec.js"; then echo "nk: nokeel.patch already in" >> "$O/to_rc.txt"
else ( cd "$W/nk" && git apply "$J/nokeel.patch" ) && echo "nk: nokeel.patch applied" >> "$O/to_rc.txt" || echo "nk: nokeel.patch FAILED" >> "$O/to_rc.txt"; fi
if grep -q "rising-ground" "$W/pf/flyDiy/src/core/43_pilot.js"; then echo "pf: liftground.patch already in" >> "$O/to_rc.txt"
else ( cd "$W/pf" && git apply "$J/liftground.patch" ) && echo "pf: liftground.patch applied" >> "$O/to_rc.txt" || echo "pf: liftground.patch FAILED" >> "$O/to_rc.txt"; fi
for n in live t2 nk pf; do echo "$n src diff: $(git -C "$W/$n" diff --stat -- flyDiy/src | tail -1)" >> "$O/to_rc.txt"; done
for n in live t2 nk pf; do ( cd "$W/$n/flyDiy" && node tools/build.js > "$O/to_build_$n.log" 2>&1; echo "build $n rc $?" >> "$O/to_rc.txt" ) & done; wait
go() { ( cd "$W/$1/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" FLYDIY_NOKEEL=$3 timeout 1800 node --max-old-space-size=3072 "$J/to.js" "$2" "$J/pose_w3.json" > "$O/to_$2.log" 2>&1; echo "to $2 rc $?" >> "$O/to_rc.txt" ); }
go live live 0 & go t2 t2 0 & go nk nokeel 1 & go pf pilotfix 0 & wait
for a in live t2 nokeel pilotfix; do grep -E "^TO " "$O/to_$a.log" | cut -c1-400; done >> "$O/to_rc.txt"
echo "C172TO DONE (the take-offs)" >> "$O/to_rc.txt"
( cd "$W/pf/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" LEG_RING=7200 FLYDIY_NOKEEL=0 timeout 5400 node --max-old-space-size=3072 "$J/leg.js" pilotfix_leg > "$O/pilotfix_leg.log" 2>&1; echo "leg pilotfix_leg rc $?" >> "$O/to_rc.txt" )
echo "== pilotfix_leg: $(grep -E '^== LEG .* > tw_ski' "$O/pilotfix_leg.log" | cut -c1-300)" >> "$O/to_rc.txt"
grep -E "^   damage" "$O/pilotfix_leg.log" | tail -1 | cut -c1-300 >> "$O/to_rc.txt"
echo "C172TO DONE" >> "$O/to_rc.txt"
