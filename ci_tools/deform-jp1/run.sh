#!/bin/bash
# [CLOUD] DEFORM deform-jp1: can a worker run the JOINPARITY capture (soft Chromium, SwiftShader)? One plane (the Cub)
# on trial-3, its time, and its spec against the committed fixture's Cub
R=$(pwd); O=$R/ci/deform-jp1; mkdir -p $O; cd $R/flyDiy
echo "nproc $(nproc), mem $(free -m | awk '/Mem/{print $2" MB"}'), chrome $(ls /opt/pw-browsers/chromium-*/chrome-linux/chrome 2>/dev/null | head -1)" > $O/steps.txt
node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
timeout 1800 node tools/join_parity_page.js --only cub --jobs 1 --out $O/cub.json > $O/capture.txt 2>&1; echo "capture rc $? $(date +%T)" >> $O/steps.txt
node -e "
const a=require('./tools/fixtures/join_parity_page.json'),b=require('$O/cub.json');
const A=(a.builds||{}).cub,B=(b.builds||{}).cub;if(!A||!B){console.log('missing',!!A,!!B);process.exit(0);}
const d=[];(function w(x,y,p){if(typeof x!=='object'||x===null||typeof y!=='object'||y===null){if(JSON.stringify(x)!==JSON.stringify(y))d.push(p+': '+JSON.stringify(x)+' -> '+JSON.stringify(y));return;}
for(const k of new Set([...Object.keys(x),...Object.keys(y)]))w(x[k],y[k],p+'.'+k);})(A,B,'cub');
console.log('fields differing vs the committed fixture: '+d.length);console.log(d.slice(0,40).join('\n'));" > $O/compare.txt 2>&1
{ echo "DONE deform-jp1"; cat $O/steps.txt; tail -3 $O/capture.txt; head -12 $O/compare.txt | cut -c1-250; } > $O/summary.txt
