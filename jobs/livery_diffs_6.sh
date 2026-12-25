#!/bin/bash
# livery-diffs-6 (* Livery, 25 Dec; -5 got NO VERDICT, the v1 probe broke the layers' loading; v2 patches one log line; for * A0 REDS' rule on the trimotor's 1-ulp): engrows-1's merge 90a50484c4 moves the
# trimotor's stSpan/stChord/elevator.chord by one ulp but touches no tail code. Which INPUT moved? tailprobe.js records
# every R (resolveSpec's tail block, with mass/CG/wing) and every tailRows a designTailSeed call sees in the trimotor's bake,
# on the merge's first parent 7a4bed5987 and on the merge; then the fields that differ, at full precision.
# Built, caches OFF. Never commits; writes only ci/livery-diffs-6/. Usage on claude/livery-jobs: bash jobs/livery_diffs_6.sh
set -u
REPO=$(pwd); J=$REPO/jobs; OUT=$REPO/ci/livery-diffs-6; mkdir -p "$OUT"; LOG=$OUT/summary.txt
export FLYDIY_PROCURE_NOCACHE=1 FLYDIY_JOIN_NOCACHE=1
git fetch -q origin claude/a0-brutus-1 master || true
[ "$(git rev-parse --is-shallow-repository)" = true ] && { git fetch -q --unshallow origin || echo "UNSHALLOW FAILED" >> "$LOG"; }
WT=$REPO/../livery-diffs6-wt
P=$(git rev-parse 7a4bed5987^{commit}); Q=$(git rev-parse 90a50484c4^{commit})
[ -d "$WT" ] || git worktree add -q --detach "$WT" "$P"
echo "livery-diffs-6: caches OFF; P = $P (first parent), Q = $Q (engrows-1's merge)" > "$LOG"
for side in P Q; do
  s=${!side}
  cd "$WT" && git checkout -q -f --detach "$s" && git clean -fdq flyDiy && rm -rf "$WT/flyDiy/tools/.joincache"
  [ "$(git rev-parse HEAD)" = "$s" ] || { echo "$side CHECKOUT FAILED" >> "$LOG"; cd "$REPO"; continue; }
  (cd flyDiy && node tools/build.js > "$OUT/build_$side.log" 2>&1) || echo "$side BUILD FAILED" >> "$LOG"
  (cd flyDiy && timeout 900 node --max-old-space-size=4096 "$J/tailprobe.js" "$WT/flyDiy" trimotor > "$OUT/probe_$side.json" 2> "$OUT/probe_$side.err")
  echo "$side probe exit $? ($(wc -c < "$OUT/probe_$side.json") bytes)" >> "$LOG"
  git checkout -q -f -- . ; cd "$REPO"
done
node -e "
const fs=require('fs'),O=process.argv[1];const rd=f=>{const t=fs.readFileSync(f,'utf8').trim().split('\n').pop();return JSON.parse(t)};
const A=rd(O+'/probe_P.json'),B=rd(O+'/probe_Q.json'),out=[];
const walk=(a,b,p)=>{if(JSON.stringify(a)===JSON.stringify(b))return;
  if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],p+(Array.isArray(a)?'['+k+']':'.'+k));return;}
  out.push(p+': P '+JSON.stringify(a)+'  Q '+JSON.stringify(b));};
walk(A,B,'');console.log('counts P '+JSON.stringify(A.n)+' Q '+JSON.stringify(B.n));console.log(out.length+' differing values:');for(const l of out.slice(0,60))console.log('  '+l);
" "$OUT" >> "$LOG" 2>&1
echo "livery-diffs-6 DONE" >> "$LOG"
cat "$LOG"
