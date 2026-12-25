#!/bin/bash
# W26 SCRATCH (A0's review of Codex water-26, never to merge). From flyDiy/: bash tools/w26/job.sh
# old = W26_OLD=1 (the bed, on this same tree), new = Codex's still-water reference. The step cost runs ALONE first.
set -u; W=$(pwd)/tools/w26; R=$W/out; mkdir -p $R
date -u +"START %T"; nproc
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; tail -5 $R/build.log; exit 2; }
node tools/test_water_ground_effect.js > $R/codex_test.log 2>&1; tail -2 $R/codex_test.log
node $W/stepcost.js > $R/stepcost.log 2>&1; cat $R/stepcost.log; date -u +"COST-END %T"
node $W/bake.js --tree . --out $R/specs.json > $R/bake.log 2>&1; cat $R/bake.log | cut -c1-160
for p in works hcsf cubF c172F; do ( for L in old new; do O=0; [ $L = old ] && O=1
  W26_OLD=$O timeout 1500 node $W/tour.js --plane $p --specs $R/specs.json --out $R/tour_${p}_$L.json > $R/tour_${p}_$L.log 2>&1; done ) & done
( for L in old new; do O=0; [ $L = old ] && O=1; W26_OLD=$O node $W/certdiff.js --out $R/cert_$L.json > $R/cert_$L.log 2>&1; done
  node $W/certdiff.js --cmp $R/cert_old.json $R/cert_new.json > $R/cert_cmp.log 2>&1 ) &
( for L in old new; do O=0; [ $L = old ] && O=1; W26_OLD=$O timeout 2400 node $W/size.js --out $R/size_$L.json > $R/size_$L.log 2>&1; done ) &
node $W/steps.js > $R/steps.log 2>&1
wait; date -u +"RUNS-END %T"
node tools/run_gates.js --no-build --jobs=2 --verbose --only=GE,FLOATKIT,FLOATS > $R/gates_new.log 2>&1
W26_OLD=1 node tools/run_gates.js --no-build --jobs=2 --verbose --only=GE > $R/gates_old.log 2>&1
echo "== STEPS"; cat $R/steps.log | cut -c1-220
echo "== TOURS"; grep -h "^LANE\|^LEG\|^EVENTS\|^TOUR\|NOT WIRED\|Error" $R/tour_*.log | cut -c1-400
echo "== CERTS"; cat $R/cert_cmp.log | cut -c1-200; grep -h "^SIZE" $R/size_*.log
node -e "const f=require('fs');try{const a=JSON.parse(f.readFileSync('$R/size_old.json')),b=JSON.parse(f.readFileSync('$R/size_new.json'));for(const k of Object.keys(a)){const A=a[k].map||{},B=b[k].map||{};const ks=new Set([...Object.keys(A),...Object.keys(B)]);let n=0,w=0;for(const q of ks){const x=A[q]||1,y=B[q]||1;if(x!==y){n++;w=Math.max(w,Math.abs(y/x-1));}}console.log('SIZEMAP',k,n?'MOVED '+n+' members, worst '+(100*w).toFixed(1)+' %':'SAME');}}catch(e){console.log('SIZEMAP ERR',e.message)}"
echo "== GATES"; grep -hE "PASS|FAIL" $R/gates_new.log $R/gates_old.log | tail -20
date -u +"END %T"; echo DONE-W26
