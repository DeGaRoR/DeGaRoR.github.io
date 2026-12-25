#!/bin/bash
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
# [CLOUD] DEFORM deform-ccub3 (A0 25 Dec, the rest of the -3.59 kg: FIN-KEEL is -0.307 kg only): ENERGYBASE's Carbon Cub -3.59 kg, CG 3.6 mm forward - its mass ledger on the
# commit before FIN-KEEL (9b66214209~1) and on it, line by line; also on trial-4b c7f0187a23 and the no-keel arm 27d380e001
if [ "$0" != "/tmp/ccub3_run.sh" ]; then cp "$0" /tmp/ccub3_run.sh; exec bash /tmp/ccub3_run.sh; fi
R=$(pwd); O=$R/ci/deform-ccub3; mkdir -p $O; : > $O/steps.txt
for c in 00457e2f319d5690143eb84f28a4b85997a1b7a4 7b8044a5ba bcb69fcd1791634afd36cae5657867727210521b 086182c8ef2bba8d0c7cee327dc1366e32c47c6b 817d1690526f5a9fc5397660a8cdfffed333dec8; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '~' '_')
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; node -e "
const C=require('./tools/flight_core.js'),LB=require('./tools/_load_build.js'),path=require('path');
const s=LB.loadBuild(path.resolve('builds/candidates/carbon_cub_ss.json')).spec,d=C.buildGen(s),L=d.parts.ledger||{};let e=0;const rows=[];
for(const k in L){if(!L[k].payload)e+=L[k].mass;rows.push(k+' '+(+L[k].mass).toFixed(3)+(L[k].payload?' (payload)':''));}
let m=0,x=0,y=0;d.nodes.forEach(n=>{m+=n.m;x+=n.m*n.p[0];y+=n.m*n.p[1];});
console.log('TOTAL empty '+e.toFixed(3)+' kg; node mass '+m.toFixed(3)+' cg '+(x/m).toFixed(4)+','+(y/m).toFixed(4)+'; '+d.beams.length+' members, '+d.nodes.length+' nodes; tail.keel '+JSON.stringify(s.tail&&s.tail.keel));rows.sort().forEach(r=>console.log(r));" > $O/ledger_$n.txt 2>&1)
  echo "$c $(head -1 $O/ledger_$n.txt | cut -c1-200)" >> $O/steps.txt
done
{ echo "DONE deform-ccub3"; cat $O/steps.txt; echo "-- live 00457e2f31 vs M1 7b8044a5ba"; diff $O/ledger_00457e2f319d5690143eb84f28a4b85997a1b7a4.txt $O/ledger_7b8044a5ba.txt; echo "-- M1 vs M1 without bee9695fa4 (section back)"; diff $O/ledger_7b8044a5ba.txt $O/ledger_bcb69fcd1791634afd36cae5657867727210521b.txt; echo "-- M1 vs M1 without both composite shear commits"; diff $O/ledger_7b8044a5ba.txt $O/ledger_086182c8ef2bba8d0c7cee327dc1366e32c47c6b.txt; echo "-- M1 vs the keel cure 817d169052 (4b-2b + KEEL-BODY)"; diff $O/ledger_7b8044a5ba.txt $O/ledger_817d1690526f5a9fc5397660a8cdfffed333dec8.txt; } > $O/summary.txt; cat $O/summary.txt
