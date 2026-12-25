#!/bin/bash
# [CLOUD] DEFORM deform-ccub (A0 25 Dec): ENERGYBASE's Carbon Cub -3.59 kg, CG 3.6 mm forward - its mass ledger on the
# commit before FIN-KEEL (9b66214209~1) and on it, line by line; also on trial-4b c7f0187a23 and the no-keel arm 27d380e001
if [ "$0" != "/tmp/ccub_run.sh" ]; then cp "$0" /tmp/ccub_run.sh; exec bash /tmp/ccub_run.sh; fi
R=$(pwd); O=$R/ci/deform-ccub; mkdir -p $O; : > $O/steps.txt
for c in 9b66214209~1 9b66214209 c7f0187a23 27d380e001; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '~' '_')
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; git checkout -q -f $c; node -e "
const C=require('./tools/flight_core.js'),LB=require('./tools/_load_build.js'),path=require('path');
const s=LB.loadBuild(path.resolve('builds/candidates/carbon_cub_ss.json')).spec,d=C.buildGen(s),L=d.parts.ledger||{};let e=0;const rows=[];
for(const k in L){if(!L[k].payload)e+=L[k].mass;rows.push(k+' '+(+L[k].mass).toFixed(3)+(L[k].payload?' (payload)':''));}
let m=0,x=0,y=0;d.nodes.forEach(n=>{m+=n.m;x+=n.m*n.p[0];y+=n.m*n.p[1];});
console.log('TOTAL empty '+e.toFixed(3)+' kg; node mass '+m.toFixed(3)+' cg '+(x/m).toFixed(4)+','+(y/m).toFixed(4)+'; '+d.beams.length+' members, '+d.nodes.length+' nodes; tail.keel '+JSON.stringify(s.tail&&s.tail.keel));rows.sort().forEach(r=>console.log(r));" > $O/ledger_$n.txt 2>&1)
  echo "$c $(head -1 $O/ledger_$n.txt | cut -c1-200)" >> $O/steps.txt
done
{ echo "DONE deform-ccub"; cat $O/steps.txt; echo "-- before vs on FIN-KEEL"; diff $O/ledger_9b66214209_1.txt $O/ledger_9b66214209.txt; echo "-- trial-4b vs no-keel"; diff $O/ledger_c7f0187a23.txt $O/ledger_27d380e001.txt; } > $O/summary.txt; cat $O/summary.txt
