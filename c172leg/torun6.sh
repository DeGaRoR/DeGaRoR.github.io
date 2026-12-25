#!/bin/bash
# torun6.sh (* A0 REDS, 25 Dec eve, A0: decides whether FIN-KEEL leaves the physics release): three trees, sources only, built here
# for testing, never committed: t3 = physics-trial-3 51b0cbf4a9 (the reference); hr = Pilot HOP-RUDDER claude/pilot-hoprudder-1
# af4d876da8 (one commit on t3, 43_pilot +21); nk = Deform 4b WITHOUT FIN-KEEL (arg 3). Cases (to5.js, TO_FULL=1):
#   a  w3 > tw_ski, the 8 nudges (pose_w3.json), on t3 + hr + nk: in the box, brakeOneMain, oneMainS, cross, hops, gLand; 0.1 s rows
#      (with dr) of any leg that leaves the box or crosses within 0.5 m
#   (flat HOME left out, A0 + Pilot: case (a) only; TO_ROWS=1 prints every nudge's 0.1 s rows with dr)
# then on nk: run_gates DMGINTEGRITY + DMGWALL + SIZING + SIZECORE (--jobs=1). Usage: bash torun6.sh <jobs dir> <out dir> <nk full SHA>
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to6_rc.txt"
T3=51b0cbf4a9574768a69fbe7121626a27aa786ef8; HR=af4d876da87f4f2c1934920aca9a96330f9a4ce9; NK=$3
W=${LEG_TREES:-/tmp/c172leg6}; mkdir -p "$W"
git fetch -q origin "$T3" "$HR" "$NK" 2>/dev/null || git fetch -q origin claude/physics-trial-3 claude/pilot-hoprudder-1
for k in t3 hr nk; do
  ref=$T3; [ $k = hr ] && ref=$HR; [ $k = nk ] && ref=$NK
  [ -d "$W/$k" ] || git worktree add -f --detach "$W/$k" "$ref" > /dev/null 2>&1
  git -C "$W/$k" checkout -q -f --detach "$ref" && git -C "$W/$k" clean -fdq flyDiy/src
  echo "$k HEAD $(git -C "$W/$k" rev-parse HEAD) (want $ref)" >> "$O/to6_rc.txt"
done
for k in hr nk; do echo "$k vs t3 src: $(git -C "$W/$k" diff --stat "$T3" -- flyDiy/src | tail -1)" >> "$O/to6_rc.txt"; done
for k in t3 hr nk; do ( cd "$W/$k/flyDiy" && node tools/build.js > "$O/to6_build_$k.log" 2>&1; echo "build $k rc $?" >> "$O/to6_rc.txt" ) & done; wait
fly() {  # fly <tree> <case> <from> <to> <n> <pose>
  local k=$1 c=$2
  ( cd "$W/$k/flyDiy" && env TO_FULL=1 TO_ROWS=1 TO_FROM=$3 TO_TO=$4 TO_N=$5 LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" timeout 5400 \
      node --max-old-space-size=3072 "$J/to5.js" "${c}_$k" "$6" > "$O/to6_${c}_$k.log" 2>&1; echo "to6 ${c}_$k rc $?" >> "$O/to6_rc.txt" )
}
export -f fly; export W O J
printf '%s\n' "hr a w3 tw_ski 8 $J/pose_w3.json" "nk a w3 tw_ski 8 $J/pose_w3.json" "t3 a w3 tw_ski 8 $J/pose_w3.json" \
  | xargs -P 3 -L 1 bash -c 'fly "$@"' _
for ck in a_hr a_nk a_t3; do c=${ck%%_*}; k=${ck#*_};
  grep -E "^(POSE|NO STRIP|TO )" "$O/to6_${c}_$k.log" | cut -c1-1200 | sed "s/^/${c}_$k /" >> "$O/to6_rc.txt"
  grep -qE "^TO " "$O/to6_${c}_$k.log" || tail -5 "$O/to6_${c}_$k.log" | sed "s/^/${c}_$k TAIL /" >> "$O/to6_rc.txt"
done
( cd "$W/nk/flyDiy" && timeout 5400 node tools/run_gates.js --no-build --jobs=1 --verbose --only=DMGINTEGRITY,DMGWALL,SIZING,SIZECORE > "$O/to6_gates_nk.log" 2>&1; echo "gates nk rc $?" >> "$O/to6_rc.txt" )
grep -E "^GATE |^\s+FAIL" "$O/to6_gates_nk.log" | cut -c1-400 | sed "s/^/nk /" >> "$O/to6_rc.txt"
echo "C172TO6 DONE" >> "$O/to6_rc.txt"
