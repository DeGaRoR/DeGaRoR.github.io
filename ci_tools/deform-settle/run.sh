#!/bin/bash
# [CLOUD] DEFORM deform-settle: every listed plane standing on the ground, does it yield / stay armed? On live master,
# then on 4b-2b (9e64b7af19, the Twin Otter on M1's 5-round map); one process per card (timeout 600 s)
if [ "$0" != "/tmp/settle_run.sh" ]; then cp "$0" /tmp/settle_run.sh; cp ci_tools/deform-settle/settle.js /tmp/settle.js; exec bash /tmp/settle_run.sh; fi
R=$(pwd); O=$R/ci/deform-settle; mkdir -p $O; : > $O/steps.txt
for c in origin/master 9e64b7af19; do
  git checkout -q -f $c || { echo "$c checkout FAILED" >> $O/steps.txt; continue; }
  n=$(echo $c | tr '/' '_'); (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1); git checkout -q -f $c; echo "$c built $(git rev-parse --short HEAD) $(date +%T)" >> $O/steps.txt
  cd flyDiy; node -e "
const fs=require('fs'),LS=JSON.parse(fs.readFileSync('builds/lists/plane_lists.json','utf8')).planes||[],by={};LS.forEach(p=>by[p.n]=p);const seen=new Set();
for(const r of JSON.parse(fs.readFileSync('builds/lists/official_planes.json','utf8')).rows||[]){const p=by[r]||{};if(p.file&&!seen.has(p.file)&&fs.existsSync(p.file)){seen.add(p.file);console.log(p.n+' '+p.file);}}" > $O/list_$n.txt
  while read row f; do timeout 600 node /tmp/settle.js $f > $O/tmp.txt 2>&1; echo "$row $(grep RESULT $O/tmp.txt || tail -c 300 $O/tmp.txt | tr '\n' ' ')" >> $O/settle_$n.txt; done < $O/list_$n.txt
  cd $R; echo "$c done $(date +%T)" >> $O/steps.txt
done
{ echo "DONE deform-settle"; cat $O/steps.txt; for f in $O/settle_*.txt; do echo "== $(basename $f): $(grep -c 'FIRST' $f) cards yield (raw or cert) of $(wc -l < $f)"; grep "FIRST\|Error\|rror" $f | cut -c1-700; done; } > $O/summary.txt; cat $O/summary.txt
