#!/bin/bash
# [CLOUD] DEFORM deform-podwhy: GATE POD's twinf on the release candidate (this ref's parent = 2cd9f6f185) - does MOUNT-2 FLY it
# differently? Two cores, each joined by build.js: new = the tree as it is (MOUNT-2 in), base = the same tree with 61_gen_frame.js
# from 2447f1459d (mount-1's parent; MOUNT-2's only change that does anything - its 60_gen_spec.js lines are comments). podwhy.js on
# both: POD's 300 steps for the six builds, damage as built and damage off, step by step. Node only, ~5 min. Restores flyDiy/.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-podwhy; G=$R/ci_tools/deform-podwhy; mkdir -p $O $G/work; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
rm -rf tools/.joincache; node tools/build.js > $O/build_new.txt 2>&1; R1=$?; cp tools/flight_core.js $G/work/new.js; echo "build new rc $R1 frame $(git hash-object src/core/61_gen_frame.js)" >> $O/steps.txt
git -C $R show 2447f1459d:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; R2=$?; cp tools/flight_core.js $G/work/base.js; echo "build base rc $R2 frame $(git hash-object src/core/61_gen_frame.js)" >> $O/steps.txt
git -C $R checkout -q -- flyDiy
for c in base new; do timeout 900 node --max-old-space-size=4096 $G/podwhy.js $G/work/$c.js > $O/$c.json 2> $O/$c.err; echo "podwhy $c rc $? $(date +%T)" >> $O/steps.txt; done
node -e "
const fs=require('fs'),O=process.argv[1];const B=JSON.parse(fs.readFileSync(O+'/base.json','utf8')),N=JSON.parse(fs.readFileSync(O+'/new.json','utf8'));
for(const k of Object.keys(B)){const b=B[k],n=N[k];
 for(const m of ['asBuilt','dmgOff']){const x=b[m],y=n[m];let d=-1;for(let i=0;i<300;i++)if(x.H[i]!==y.H[i]){d=i;break;}
  console.log(k.padEnd(6)+' '+m.padEnd(7)+' sim '+x.sim+' -> '+y.sim+(x.sim===y.sim?' SAME':' DIFFER, first differing step '+(d+1)+' (yields by then base '+(d>=0?x.Y[d]:'-')+' new '+(d>=0?y.Y[d]:'-')+')')+' | yields '+x.yields+' -> '+y.yields+', breaks '+x.breaks+' -> '+y.breaks+(x.first?' | base first yield '+JSON.stringify(x.first):'')+(y.first?' | new first '+JSON.stringify(y.first):''));}
 console.log('       lumped members '+b.lumpN+' -> '+n.lumpN+(b.lumpN!==n.lumpN?' new: '+n.lump.filter(t=>b.lump.indexOf(t)<0).join(' '):'')+'; base yielded: '+JSON.stringify(b.asBuilt.yielded));}
" "$O" > $O/cmp.txt 2>&1
ST=DONE; [ $R1 = 0 ] && [ $R2 = 0 ] && [ -s $O/base.json ] && [ -s $O/new.json ] && [ -s $O/cmp.txt ] || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-podwhy"; cat $O/steps.txt; echo "== cmp"; cat $O/cmp.txt; for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -5 $f; }; done; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
