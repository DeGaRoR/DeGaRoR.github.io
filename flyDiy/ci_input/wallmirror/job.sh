#!/bin/bash
# job.sh <outdir>: DMGWALL-RIDE's float32 mirror, where it parts from the CPU - the metal trunk-2.5 unsized, members 0 and 1
# (riding), every member's mirror on, DMGWALL_MDIAG=1 (the worst places with their covering triangle). From flyDiy/.
OUT=$1; mkdir -p $OUT
node tools/build.js > $OUT/build.txt 2>&1; echo "build exit $?" >> $OUT/summary.txt
[ "${WM_SIZED:-0}" = 1 ] || node -e "const fs=require('fs'),f='builds/cessna172r_2026-11-08.json',j=JSON.parse(fs.readFileSync(f,'utf8'));delete j.spec.sizing;fs.writeFileSync(f,JSON.stringify(j))"
DMGWALL_MDIAG=1 DMGWALL_MIRROR=all DMGWALL_WALLRIDE=1 FLYDIY_CERT=1 node --max-old-space-size=6144 tools/_dmg_wall_study.js --build metal --cases ${WM_CASES:-trunk-2.5,trunk-2.5#1} --schemes inh --out $OUT/m.json > $OUT/m.log 2>&1; echo "study exit $?" >> $OUT/summary.txt
git checkout -q -- builds/cessna172r_2026-11-08.json
node -e "
const r=JSON.parse(require('fs').readFileSync('$OUT/m.json','utf8'));const seen=new Set();
(function walk(o,p){if(!o||typeof o!=='object'||seen.has(o))return;seen.add(o);if(o.mh||o.mirrorMax!=null){console.log(p+': mirrorMax '+(o.mirrorMax*1000).toFixed(3)+' mm over '+o.mirrorN+', past 0.1 mm '+(o.mh?o.mh.o01:0)+', past 1 mm '+(o.mh?o.mh.o1:0));if(o.mh)for(const w of o.mh.worst)console.log('   '+JSON.stringify(w));}for(const k of Object.keys(o))walk(o[k],p+'.'+k);})(r,'res');
" >> $OUT/summary.txt 2>&1
echo DONE-SUM >> $OUT/summary.txt
