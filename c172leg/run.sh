#!/bin/bash
# run.sh (* A0 REDS, 25 Dec): A0's split of TOUR's C172 crash (w3 > tw_ski, impact 9 g + prop strike at t 913.7 on
# physics-trial-2). Each arm is the tour's own flight HOME > w3 > tw_ski with a 10 Hz trace (leg.js):
#   plain      physics-trial-2 ff5a4dd659 as the tour flew it (the control: does this rig crash where TOUR did?)
#   nonoseleg  physics-trial-2 minus the nose-leg damping (nonoseleg.patch = ba97f058c6 reverted: 30_solver.js only)
#   nokeel     physics-trial-2 + 3ad713a352's FLYDIY_NOKEEL switch (nokeel.patch, clampSpec), FLYDIY_NOKEEL=1
#   cardmap    physics-trial-2 with the card's sizing map forced (genSizeMapSet)
#   a0phys     claude/a0-physics-1 4df4d06d4f (master + stab ties + gliders + selflaunch: no sizing, no keel, no NOSE-LEG)
# Usage: bash run.sh <jobs dir> <out dir> [batches]  - batches '|'-separated, each run at once
#   (default "plain nonoseleg nokeel|cardmap a0phys": 3 then 2, never more than 3 flights at once in one container)
# Trees are built here for testing only, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/rc.txt"
BATCHES=${3:-"plain nonoseleg nokeel|cardmap a0phys"}
T2=ff5a4dd65917dabe7637416c909072abcb68999a; A0P=4df4d06d4f92e02a3cd82843a3dbc29a621a6fbe
W=${LEG_TREES:-/tmp/c172leg}; mkdir -p "$W"
git fetch -q origin "$T2" "$A0P" 2>/dev/null || git fetch -q origin claude/physics-trial-2 claude/a0-physics-1
for d in t2:$T2 nk:$T2 nn:$T2 a0p:$A0P; do n=${d%%:*}; r=${d#*:}; git worktree add -f --detach "$W/$n" "$r" > /dev/null 2>&1; echo "tree $n $(git -C "$W/$n" rev-parse HEAD)" >> "$O/rc.txt"; done
( cd "$W/nk" && git apply "$J/nokeel.patch" && echo "nokeel.patch applied: $(git diff --stat | tail -1)" >> "$O/rc.txt" ) || echo "nokeel.patch FAILED" >> "$O/rc.txt"
( cd "$W/nn" && git apply "$J/nonoseleg.patch" && echo "nonoseleg.patch applied: $(git diff --stat | tail -1)" >> "$O/rc.txt" ) || echo "nonoseleg.patch FAILED" >> "$O/rc.txt"
for n in t2 nk nn a0p; do ( cd "$W/$n/flyDiy" && node tools/build.js > "$O/build_$n.log" 2>&1; echo "build $n rc $?" >> "$O/rc.txt" ) & done; wait
run() {
  local tree env args
  case $1 in
    plain) tree=t2; env=FLYDIY_NOKEEL=0; args="";;
    cardmap) tree=t2; env=FLYDIY_NOKEEL=0; args="--map=card";;
    nokeel) tree=nk; env=FLYDIY_NOKEEL=1; args="";;
    nonoseleg) tree=nn; env=FLYDIY_NOKEEL=0; args="";;
    a0phys) tree=a0p; env=FLYDIY_NOKEEL=0; args="";;
    *) echo "unknown arm $1" >> "$O/rc.txt"; return;;
  esac
  ( cd "$W/$tree/flyDiy" && env LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" $env timeout 5400 node --max-old-space-size=3072 "$J/leg.js" "$1" $args > "$O/$1.log" 2>&1; echo "run $1 rc $?" >> "$O/rc.txt" )
}
IFS='|' read -ra BS <<< "$BATCHES"
for b in "${BS[@]}"; do
  echo "batch: $b" >> "$O/rc.txt"
  for a in $b; do run "$a" & done; wait
  for a in $b; do echo "== $a: $(grep -E '^== LEG .* > tw_ski' "$O/$a.log" | cut -c1-300)"; grep -E "^   damage" "$O/$a.log" | tail -1 | cut -c1-300; done >> "$O/rc.txt"
  echo "batch done: $b" >> "$O/rc.txt"
done
echo "C172LEG DONE" >> "$O/rc.txt"
