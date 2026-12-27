#!/bin/bash
# [CLOUD] DEFORM deform-mount5: the MOUNT-2 ready (this ref's parent c64c26664b = claude/ready/deform-mount-1, on the grace
# ready 2447f1459d on d33acdc92a) on its OWN tree - d33's b11 (the big tail wheel 0.45 m) moved the Twin Otter's stance.
# P1 (summary PARTIAL): the probe on the Twin Otter, the Baron and be103; STANDYIELD (4 shards, the boat lab in), ENGUNITS,
# ENGUNITS-SELFTEST, MOUNT, MOUNTMATCH, GEN, DMGHULL, FLEET, FLEX, ULTRALIGHT (DMGCERT apart: it times a cache, and this
# worker refuses timing gates); eqv over the whole list. Then the
# base (2447f1459d's 61 / 60 laid over, rebuilt): eqv, and the compare - only the Twin Otter, the Baron (and be103, not in
# the eqv list) may differ. Node only.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-mount5; mkdir -p $O; : > $O/steps.txt
E=$R/ci_tools/deform-mount5/eqv.js; P=$R/ci_tools/deform-mount5/mprobe.js
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-mount5"; cat $O/steps.txt; [ -f $O/probe.txt ] && { echo "== probe"; cut -c1-330 $O/probe.txt; }; [ -f $O/gates.txt ] && { echo "== gates"; grep -E "^GATE [A-Z0-9-]+: |  FAIL|^FAIL|softShell cantilever:|PASS 6 MOUNT-2" $O/gates.txt | cut -c1-260 | head -80; }; [ -f $O/twin.txt ] && { echo "== THE TWIN OTTER, before (the grace ready) / after (MOUNT-2), every eqv row"; cat $O/twin.txt; }; [ -f $O/compare.txt ] && { echo "== compare"; head -60 $O/compare.txt; }; for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f; }; done; } > $O/summary.txt; }
eqv() { for pair in "0 1" "2 3"; do for s in $pair; do (node $E --shard=$s/4 > $O/eqv_$1_$s.jsonl 2> $O/eqv_$1_$s.err; echo "  eqv $1 $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_$1_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
for c in builds/player/twin_otter_v2_2026-12-24.json builds/player/baron_2026-12-20.json builds/boatlab/be103.json; do node $P $c >> $O/probe.txt 2>> $O/probe.err; done; echo "  probe done $(date +%T)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=2 --verbose --only=STANDYIELD,ENGUNITS,ENGUNITS-SELFTEST,MOUNT,MOUNTMATCH,GEN,DMGHULL,FLEET,FLEX,ULTRALIGHT > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
eqv cure
cd $R; summ "PARTIAL (the gates + eqv on the cure done; the base running)"; cd flyDiy
git -C $R show 2447f1459d:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js; git -C $R show 2447f1459d:flyDiy/src/core/60_gen_spec.js > src/core/60_gen_spec.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; echo "base build rc $? $(date +%T)" >> $O/steps.txt
eqv base
git -C $R checkout -- flyDiy/src/core/61_gen_frame.js flyDiy/src/core/60_gen_spec.js
cd $R
node -e "
const fs=require('fs'),O='$O';const rd=n=>{const m=new Map();for(let s=0;s<4;s++){const f=O+'/eqv_'+n+'_'+s+'.jsonl';if(!fs.existsSync(f))continue;for(const l of fs.readFileSync(f,'utf8').split('\n'))if(l.trim()){const j=JSON.parse(l);if(j.n!=null&&j.m)m.set(j.n+'|'+j.c+'|'+j.m,j);}}return m;};
const A=rd('cure'),B=rd('base');let same=0,diff=0,noY=0;const lines=[];
for(const [k,b] of B){const a=A.get(k);if(!a){lines.push('MISSING on mount-2 '+k);diff++;continue;}
 const eq=a.h===b.h&&a.y===b.y&&a.b===b.b;if(eq){same++;continue;}diff++;
 const tag=(b.m==='stand'&&b.y===0&&b.b===0)?'BREACH (base stands clean)':b.m==='stand'?'cured?':'BREACH (power/crash must be identical)';
 lines.push(tag+' list:'+b.n+' '+b.f+' ['+b.c+' '+b.m+'] base y '+b.y+' b '+b.b+' | mount-2 y '+a.y+' b '+a.b+(a.br.join()!==b.br.join()?' | broken differ: base '+b.br.slice(0,6).join(',')+' / mount-2 '+a.br.slice(0,6).join(','):''));}
for(const k of A.keys())if(!B.has(k)){lines.push('MISSING on base '+k);diff++;}
const WANT=+(process.env.EQV_ROWS||264);if(A.size<WANT||B.size<WANT)console.log('FAIL ROWS: base '+B.size+' / mount-2 '+A.size+' of '+WANT+' expected (44 planes x raw+cert x stand/tilt/crash): a crashed shard is red, never identical');console.log('rows base '+B.size+' mount-2 '+A.size+' | identical '+same+' | differ '+diff);lines.sort().forEach(l=>console.log('  '+l));" > $O/compare.txt 2>&1
node -e "const fs=require('fs'),O='$O';const rd=n=>{const m=new Map();for(let s=0;s<4;s++){const f=O+'/eqv_'+n+'_'+s+'.jsonl';if(!fs.existsSync(f))continue;for(const l of fs.readFileSync(f,'utf8').split('\n'))if(l.trim()){const j=JSON.parse(l);if(j.n!=null&&j.m&&/twin_otter/.test(j.f))m.set(j.c+' '+j.m,j);}}return m;};const B=rd('base'),A=rd('cure');for(const k of ['raw stand','cert stand','raw tilt','cert tilt','raw crash','cert crash']){const b=B.get(k)||{},a=A.get(k)||{};console.log('  '+k.padEnd(11)+' before y '+b.y+' b '+b.b+(b.br&&b.br.length?' ('+b.br.slice(0,8).join(',')+')':'')+'  |  after y '+a.y+' b '+a.b+(a.br&&a.br.length?' ('+a.br.slice(0,8).join(',')+')':''));}" > $O/twin.txt 2>&1
summ "DONE"; cat $O/summary.txt
