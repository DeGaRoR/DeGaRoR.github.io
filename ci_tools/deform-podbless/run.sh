#!/bin/bash
# [CLOUD] DEFORM deform-podbless: GATE POD's own numbers for the re-bless of twinf (A0 28 Dec: MOUNT-2's named change moves twinf's def
# and certificate, its flight 75894bbb unchanged). On the RC 2cd9f6f185 (this ref's parent): _pod_check.js --bless and --bless-bytes, each
# into the tree's tools/_pod_base.json, each copied out to ci/ and the committed file put back after - the job commits nothing. Then
# a row-by-row comparison against the committed file. Node only. Restores flyDiy/.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-podbless; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy; cp tools/_pod_base.json $O/committed.json
rm -rf tools/.joincache; node tools/build.js > $O/build.txt 2>&1; RB=$?; echo "build rc $RB $(date +%T)" >> $O/steps.txt
node tools/_pod_check.js --bless > $O/bless.txt 2>&1; R1=$?; cp tools/_pod_base.json $O/bless_full.json; cp $O/committed.json tools/_pod_base.json; echo "--bless rc $R1 $(date +%T)" >> $O/steps.txt
node tools/_pod_check.js --bless-bytes > $O/blessb.txt 2>&1; R2=$?; cp tools/_pod_base.json $O/bless_bytes.json; cp $O/committed.json tools/_pod_base.json; echo "--bless-bytes rc $R2 $(date +%T)" >> $O/steps.txt
node -e "
const fs=require('fs'),O=process.argv[1];const c=JSON.parse(fs.readFileSync(O+'/committed.json','utf8')),f=JSON.parse(fs.readFileSync(O+'/bless_full.json','utf8')),b=JSON.parse(fs.readFileSync(O+'/bless_bytes.json','utf8'));
const leaves=(o,p,a)=>{if(o&&typeof o==='object'&&!Array.isArray(o)){for(const k of Object.keys(o))leaves(o[k],p?p+'.'+k:k,a);}else a[p]=JSON.stringify(o);return a;};
for(const [n,x] of [['--bless',f],['--bless-bytes',b]]){const A=leaves(c,'',{}),B=leaves(x,'',{});const ks=new Set([...Object.keys(A),...Object.keys(B)]);let d=0;for(const k of ks)if(A[k]!==B[k]){d++;console.log(n+' DIFF '+k+': '+A[k]+' -> '+B[k]);}console.log(n+': '+d+' leaves differ of '+ks.size);}
" "$O" > $O/cmp.txt 2>&1
ST=DONE; [ $RB = 0 ] && [ $R1 = 0 ] && [ $R2 = 0 ] || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-podbless"; cat $O/steps.txt; echo "== cmp (committed -> the gate's own bless)"; cat $O/cmp.txt | cut -c1-400; echo "== bless"; tail -3 $O/bless.txt; echo "== bless-bytes"; tail -3 $O/blessb.txt; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
