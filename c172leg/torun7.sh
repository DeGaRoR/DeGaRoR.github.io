#!/bin/bash
# torun7.sh (* A0 REDS, 25 Dec eve, Pilot's confound note): the CONTROL for torun6's nk arm. nk = 906746f11d = trial-4b WITHOUT
# FIN-KEEL's flight, whose parent is tb = physics-trial-4b c7f0187a23 (WITH the keel). nk vs t3 mixes the keel with all of 4b;
# nk vs tb is the keel alone. Case (a) only, the same as torun6: w3 > tw_ski, the 8 nudges (pose_w3.json), to5.js TO_FULL=1 TO_ROWS=1.
# No gates. Usage: bash torun7.sh <jobs dir> <out dir>
set -u
J=$(cd "$1" && pwd); O=$2; mkdir -p "$O"; : > "$O/to7_rc.txt"
TB=c7f0187a2332d50d4abb3b749067c5e837ca3852; W=${LEG_TREES:-/tmp/c172leg7}; mkdir -p "$W"
git fetch -q origin "$TB" 2>/dev/null || git fetch -q origin claude/physics-trial-4b
[ -d "$W/tb" ] || git worktree add -f --detach "$W/tb" "$TB" > /dev/null 2>&1
git -C "$W/tb" checkout -q -f --detach "$TB" && git -C "$W/tb" clean -fdq flyDiy/src
echo "tb HEAD $(git -C "$W/tb" rev-parse HEAD) (want $TB)" >> "$O/to7_rc.txt"
echo "tb vs nk 906746f11d src: $(git -C "$W/tb" diff --stat 906746f11dc0f6e14b5cbd9a04ec1851a0d9e046 -- flyDiy/src 2>/dev/null | tail -1)" >> "$O/to7_rc.txt"
( cd "$W/tb/flyDiy" && node tools/build.js > "$O/to7_build_tb.log" 2>&1; echo "build tb rc $?" >> "$O/to7_rc.txt" )
( cd "$W/tb/flyDiy" && env TO_FULL=1 TO_ROWS=1 TO_FROM=w3 TO_TO=tw_ski TO_N=8 LEG_OUT="$O" LEG_HEAD="$(git rev-parse HEAD)" timeout 5400 \
    node --max-old-space-size=3072 "$J/to5.js" a_tb "$J/pose_w3.json" > "$O/to7_a_tb.log" 2>&1; echo "to7 a_tb rc $?" >> "$O/to7_rc.txt" )
grep -E "^(POSE|NO STRIP|TO )" "$O/to7_a_tb.log" | cut -c1-1200 | sed "s/^/a_tb /" >> "$O/to7_rc.txt"
grep -qE "^TO " "$O/to7_a_tb.log" || tail -5 "$O/to7_a_tb.log" | sed "s/^/a_tb TAIL /" >> "$O/to7_rc.txt"
echo "C172TO7 DONE" >> "$O/to7_rc.txt"
