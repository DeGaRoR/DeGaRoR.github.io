#!/bin/bash
# [CLOUD] DEFORM deform-eqv: SPAWN-GRACE -4 (this ref's parent) against live e1957d192a, eqv.js over the whole player
# list, shards 0..3 two at a time, on each build: stand / tilt (brake + 60 % power, one wheel low) / crash, raw + cert.
# First -4 (this ref), then live: checkout -f, HEAD check, build - NEVER a checkout after a build. Then compare.sh
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/eqv_run.sh" ]; then cp "$0" /tmp/eqv_run.sh; cp ci_tools/deform-eqv/eqv.js /tmp/eqv.js; exec bash /tmp/eqv_run.sh; fi
R=$(pwd); O=$R/ci/deform-eqv; mkdir -p $O; : > $O/steps.txt
for c in cure e1957d192a46e09ff299bcc73bb32e49b884e126; do
  n=$(echo $c | cut -c1-10)
  if [ $c != cure ]; then git checkout -q -f $c || { echo "$n checkout FAILED" >> $O/steps.txt; continue; }; [ "$(git rev-parse HEAD)" = "$c" ] || { echo "$n HEAD MISMATCH" >> $O/steps.txt; continue; }; fi
  echo "$n HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$n.txt 2>&1; echo "  build rc $? $(date +%T)" >> $O/steps.txt
   for pair in "0 1" "2 3"; do for s in $pair; do (node /tmp/eqv.js --shard=$s/4 > $O/eqv_${n}_$s.jsonl 2> $O/eqv_${n}_$s.err; echo "  eqv $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_${n}_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done)
done
node -e "
const fs=require('fs'),O='$O';const rd=n=>{const m=new Map();for(let s=0;s<4;s++){const f=O+'/eqv_'+n+'_'+s+'.jsonl';if(!fs.existsSync(f))continue;for(const l of fs.readFileSync(f,'utf8').split('\n'))if(l.trim()){const j=JSON.parse(l);if(j.n!=null&&j.m)m.set(j.n+'|'+j.c+'|'+j.m,j);}}return m;};
const A=rd('cure'),B=rd('e1957d192a');let same=0,diff=0,noY=0;const lines=[];
for(const [k,b] of B){const a=A.get(k);if(!a){lines.push('MISSING on -4 '+k);diff++;continue;}
 const eq=a.h===b.h&&a.y===b.y&&a.b===b.b;if(eq){same++;continue;}diff++;
 const tag=(b.m==='stand'&&b.y===0&&b.b===0)?'BREACH (live stands clean)':b.m==='stand'?'cured?':'BREACH (power/crash must be identical)';
 lines.push(tag+' list:'+b.n+' '+b.f+' ['+b.c+' '+b.m+'] live y '+b.y+' b '+b.b+' | -4 y '+a.y+' b '+a.b+(a.br.join()!==b.br.join()?' | broken differ: live '+b.br.slice(0,6).join(',')+' / -4 '+a.br.slice(0,6).join(','):''));}
for(const k of A.keys())if(!B.has(k)){lines.push('MISSING on live '+k);diff++;}
const WANT=+(process.env.EQV_ROWS||264);if(A.size<WANT||B.size<WANT)console.log('FAIL ROWS: live '+B.size+' / -4 '+A.size+' of '+WANT+' expected (44 planes x raw+cert x stand/tilt/crash): a crashed shard is red, never identical');console.log('rows live '+B.size+' -4 '+A.size+' | identical '+same+' | differ '+diff);lines.sort().forEach(l=>console.log('  '+l));" > $O/compare.txt 2>&1
cd $R; { echo "DONE deform-eqv"; cat $O/steps.txt; echo "== compare"; head -80 $O/compare.txt; for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -5 $f; }; done; } > $O/summary.txt; cat $O/summary.txt
