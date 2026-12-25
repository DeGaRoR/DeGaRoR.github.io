#!/bin/bash
# run.sh (* A0 REDS, 25 Dec): A0's split of TOUR's C172 crash (w3 > tw_ski, impact 9 g + prop strike at t 913.7 on
# physics-trial-2). Four runs at once, each the tour's own flight HOME > w3 > tw_ski with a 10 Hz trace (leg.js):
#   plain    physics-trial-2 ff5a4dd659 as the tour flew it (the control: does this rig crash where TOUR did?)
#   cardmap  physics-trial-2 with the card's sizing map forced (genSizeMapSet)
#   nokeel   physics-trial-2 + 3ad713a352's FLYDIY_NOKEEL switch (nokeel.patch, clampSpec), FLYDIY_NOKEEL=1
#   a0phys   claude/a0-physics-1 4df4d06d4f (master + stab ties + gliders + selflaunch: no sizing, no keel, no NOSE-LEG)
# Usage: bash run.sh <jobs dir> <out dir>, from any clone of the repo. Trees are built here for testing only, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/rc.txt"
T2=ff5a4dd65917dabe7637416c909072abcb68999a; A0P=4df4d06d4f92e02a3cd82843a3dbc29a621a6fbe
W=${LEG_TREES:-/tmp/c172leg}; mkdir -p "$W"
git fetch -q origin "$T2" "$A0P" 2>/dev/null || git fetch -q origin claude/physics-trial-2 claude/a0-physics-1
for d in t2:$T2 nk:$T2 a0p:$A0P; do n=${d%%:*}; r=${d#*:}; git worktree add -f --detach "$W/$n" "$r" > /dev/null 2>&1; echo "tree $n $(git -C "$W/$n" rev-parse HEAD)" >> "$O/rc.txt"; done
( cd "$W/nk" && git apply "$J/nokeel.patch" && echo "nokeel.patch applied: $(git diff --stat | tail -1)" >> "$O/rc.txt" ) || echo "nokeel.patch FAILED" >> "$O/rc.txt"
for n in t2 nk a0p; do ( cd "$W/$n/flyDiy" && node tools/build.js > "$O/build_$n.log" 2>&1; echo "build $n rc $?" >> "$O/rc.txt" ) & done; wait
run() { ( cd "$W/$1/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" $3 timeout 5400 node --max-old-space-size=3072 "$J/leg.js" "$2" $4 > "$O/$2.log" 2>&1; echo "run $2 rc $?" >> "$O/rc.txt" ) ; }
run t2 plain "FLYDIY_NOKEEL=0" "" &
run t2 cardmap "FLYDIY_NOKEEL=0" "--map=card" &
run nk nokeel "FLYDIY_NOKEEL=1" "" &
run a0p a0phys "FLYDIY_NOKEEL=0" "" &
wait
for n in plain cardmap nokeel a0phys; do echo "== $n: $(grep -E '^== LEG .* > tw_ski' "$O/$n.log" | cut -c1-300)"; grep -E "^   damage" "$O/$n.log" | tail -1 | cut -c1-300; done >> "$O/rc.txt"
echo "C172LEG DONE" >> "$O/rc.txt"
