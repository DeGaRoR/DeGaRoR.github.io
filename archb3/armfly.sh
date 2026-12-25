#!/bin/bash
# armfly.sh (* A0 REDS, A0's two ARCHETYPES arms): on ONE ref - the two failing cards alone (_arch_check.js --only=caravan /
# archaeopteryx), the whole GATE ARCHETYPES (4 shards) + LINEUP + COMMITHYGIENE, and the LISTED Archaeopteryx (list:85) + the
# user's Beaver C-IYUK (list:129, governed prop) by tools/pilot_trace.js (the calm HOME circuit).
# Usage: bash armfly.sh <repo clone> <out dir> <full sha> <tag>
set -u
REPO=$1; OUT=$2; R=$3; TAG=$4; mkdir -p "$OUT"; d=/tmp/arm_$TAG
git -C "$REPO" worktree add -f --detach "$d" "$R" >/dev/null 2>&1
cd "$d/flyDiy" || { echo "no tree" > "$OUT/arm_$TAG.txt"; exit 3; }
{
echo "== $TAG HEAD $(git rev-parse HEAD) start $(date -u +%H:%M:%SZ)"
node tools/build.js > "$OUT/build_$TAG.log" 2>&1; echo "build $?"
for k in caravan archaeopteryx; do timeout 1500 node tools/_arch_check.js --only=$k > "$OUT/card_${TAG}_$k.log" 2>&1; echo "card $k rc $?"
  grep -E "^\s*(ok|FAIL)\s" "$OUT/card_${TAG}_$k.log" | sed 's/^/   /'; done
for f in builds/archaeopteryx_2026-11-10.json builds/player/beaver_c-iyuk_2026-12-10.json; do
  b=$(basename $f .json); timeout 1500 node tools/pilot_trace.js $f --max 900 > "$OUT/lf_${TAG}_$b.log" 2>&1; echo "listed $b rc $?"
  tail -1 "$OUT/lf_${TAG}_$b.log" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);console.log("   outcome "+j.outcome+" t "+j.t+" phases "+(j.phases||[]).join(">")+" goArounds "+j.goArounds+" takeoff "+JSON.stringify(j.takeoff)+" landing "+JSON.stringify(j.landing))}catch(e){console.log("   (no JSON last line) "+s.slice(0,200))}})'
done
timeout 3000 node tools/run_gates.js --no-build --jobs=4 --verbose --only=${ARM_GATES:-ARCHETYPES,LINEUP,COMMITHYGIENE} > "$OUT/gates_$TAG.log" 2>&1; echo "gates rc $?"
grep -E "^GATE |^\s*FAIL" "$OUT/gates_$TAG.log" | cut -c1-300 | sed 's/^/   /'
echo "end $(date -u +%H:%M:%SZ)"; echo "REDS ARM $TAG DONE"
} > "$OUT/arm_$TAG.txt" 2>&1
