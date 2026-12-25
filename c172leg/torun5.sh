#!/bin/bash
# torun5.sh (* A0 REDS, 25 Dec): Pilot's HOP-BRAKE alone, claude/pilot-hopbrake-2 51ca99bda3 (one commit on physics-trial-3
# 51b0cbf4a9, the climb law withdrawn), against trial-3 plain. to5.js = to.js with TO_FROM / TO_TO and an 'auto' pose (the
# strip centre, then the pilot's own ap.lineupPose). Cases, each on both trees (hb, t3), TO_FULL=1 (the landing and the stop):
#   a  w3 > tw_ski, the 8 nudges (pose_w3.json): A0's bar 8/8 in the box, brakeOneMain = 0
#   b  w2 > HOME (flat concrete), 3 nudges: stop unchanged or shorter vs t3
#   c  w15 > mt_strip (Ardent Altiport), 3 nudges   d  w14 > w4 (Mountainside Strip), 3 nudges: the same bar
# Three flights at a time. Usage: bash torun5.sh <jobs dir> <out dir>, from any clone. Trees built for testing, never committed.
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to5_rc.txt"
T3=51b0cbf4a9574768a69fbe7121626a27aa786ef8; HB=51ca99bda3ee79cf4d235a2a5f331020b806b1d4
W=${LEG_TREES:-/tmp/c172leg5}; mkdir -p "$W"
git fetch -q origin "$T3" "$HB" 2>/dev/null || git fetch -q origin claude/physics-trial-3 claude/pilot-hopbrake-2
for k in hb t3; do
  ref=$T3; [ $k = hb ] && ref=$HB
  [ -d "$W/$k" ] || git worktree add -f --detach "$W/$k" "$ref" > /dev/null 2>&1
  git -C "$W/$k" checkout -q -f --detach "$ref" && git -C "$W/$k" clean -fdq flyDiy/src
  echo "$k HEAD $(git -C "$W/$k" rev-parse HEAD) (want $ref)" >> "$O/to5_rc.txt"
done
echo "hb vs t3 src: $(git -C "$W/hb" diff --stat "$T3" -- flyDiy/src | tail -1)" >> "$O/to5_rc.txt"
for k in hb t3; do ( cd "$W/$k/flyDiy" && node tools/build.js > "$O/to5_build_$k.log" 2>&1; echo "build $k rc $?" >> "$O/to5_rc.txt" ) & done; wait
fly() {  # fly <tree> <case> <from> <to> <n> <pose>
  local k=$1 c=$2
  ( cd "$W/$k/flyDiy" && env TO_FULL=1 TO_FROM=$3 TO_TO=$4 TO_N=$5 LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" timeout 5400 \
      node --max-old-space-size=3072 "$J/to5.js" "${c}_$k" "$6" > "$O/to5_${c}_$k.log" 2>&1; echo "to5 ${c}_$k rc $?" >> "$O/to5_rc.txt" )
}
export -f fly; export W O J
printf '%s\n' "hb a w3 tw_ski 8 $J/pose_w3.json" "t3 a w3 tw_ski 8 $J/pose_w3.json" "hb b w2 HOME 3 auto" "t3 b w2 HOME 3 auto" \
  "hb c w15 mt_strip 3 auto" "t3 c w15 mt_strip 3 auto" "hb d w14 w4 3 auto" "t3 d w14 w4 3 auto" \
  | xargs -P 3 -L 1 bash -c 'fly "$@"' _
for c in a b c d; do for k in hb t3; do
  grep -E "^(POSE|NO STRIP|TO )" "$O/to5_${c}_$k.log" | cut -c1-1200 | sed "s/^/${c}_$k /" >> "$O/to5_rc.txt"
  grep -qE "^TO " "$O/to5_${c}_$k.log" || tail -5 "$O/to5_${c}_$k.log" | sed "s/^/${c}_$k TAIL /" >> "$O/to5_rc.txt"
done; done
echo "C172TO5 DONE" >> "$O/to5_rc.txt"
