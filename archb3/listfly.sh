#!/bin/bash
# listfly.sh (* A0 REDS, A0's ask): does a PLAYER meet ARCHETYPES' red? The LISTED Archaeopteryx (list:85) and the user's
# Beaver C-IYUK (list:129, governed propeller), flown by THE PILOT (tools/pilot_trace.js <card file>, the calm HOME circuit),
# on live and on Brutus-3's count tree. Usage: bash listfly.sh <repo clone> <out dir>
set -u
REPO=$1; OUT=$2; mkdir -p "$OUT"; W=/tmp/listfly; mkdir -p $W
for r in 00457e2f319d5690143eb84f28a4b85997a1b7a4 4ca2120cbf4b71b94dc0e3b45f92245196ed9684; do
  d=$W/$r; git -C "$REPO" worktree add -f --detach "$d" "$r" >/dev/null 2>&1
  ( cd "$d/flyDiy" && echo "== $r HEAD $(git rev-parse HEAD)" && node tools/build.js > "$OUT/lbuild_$r.log" 2>&1; echo "build $?"
    for f in builds/archaeopteryx_2026-11-10.json builds/player/beaver_c-iyuk_2026-12-10.json; do
      b=$(basename $f .json); timeout 1500 node tools/pilot_trace.js $f --max 900 > "$OUT/lf_${r}_$b.log" 2>&1; echo "$b rc $?"
      tail -1 "$OUT/lf_${r}_$b.log" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);console.log("   outcome "+j.outcome+" t "+j.t+" phases "+(j.phases||[]).join(">")+" goArounds "+j.goArounds+" takeoff "+JSON.stringify(j.takeoff)+" landing "+JSON.stringify(j.landing))}catch(e){console.log("   (no JSON last line) "+s.slice(0,200))}})'
    done ) > "$OUT/lf_$r.txt" 2>&1
done
{ cat "$OUT"/lf_*.txt; echo "REDS LISTFLY DONE"; } > "$OUT/summary_listfly.txt"
