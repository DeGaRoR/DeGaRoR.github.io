#!/bin/bash
# [CLOUD] DEFORM deform-grace6: SPAWN-GRACE gear-only (this ref's parent ab88a44aae = claude/deform-spawngrace-wip-6, on
# 5147a1aee6 = master 129e7b9ce3 + noseleg code + STANDYIELD-2). P1 (summary PARTIAL): FLEX (live 39.4 % on the soft shell),
# ULTRALIGHT, STANDYIELD over the whole list, DMGDRIVE; eqv over the whole list on the cure. P2: the 30 damage / gear /
# take-off / tow gates. Then the base (5147a1aee6's 30_solver = master's, laid over, rebuilt) eqv, and the compare: the
# crash and tilt rows must be identical to the base, the standing rows may only lose yields. Built in place. Node only.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-grace6; mkdir -p $O; : > $O/steps.txt
E=$R/ci_tools/deform-grace6/eqv.js
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1) solver $(git rev-parse --short=10 HEAD:flyDiy/src/core/30_solver.js)" >> $O/steps.txt
summ() { { echo "$1 deform-grace6"; cat $O/steps.txt; for f in $O/gates_p1.txt $O/gates_p2.txt; do [ -f $f ] && { echo "== $(basename $f)"; grep -E "^GATE|  FAIL|^FAIL|NO VERDICT|softShell|NEG|fold" $f | cut -c1-260 | head -90; }; done; [ -f $O/compare.txt ] && { echo "== compare"; head -80 $O/compare.txt; }; for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f; }; done; } > $O/summary.txt; }
eqv() { for pair in "0 1" "2 3"; do for s in $pair; do (node $E --shard=$s/4 > $O/eqv_$1_$s.jsonl 2> $O/eqv_$1_$s.err; echo "  eqv $1 $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_$1_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=2 --verbose --only=FLEX,ULTRALIGHT,STANDYIELD,DMGDRIVE > $O/gates_p1.txt 2>&1; echo "  P1 gates rc $? $(date +%T)" >> $O/steps.txt
eqv cure
cd $R; summ "PARTIAL (P1 + eqv on the cure done; P2 and the base running)"; cd flyDiy
P2=DMGMEMBERS,DMGCERT,DMGGEAR,GEARFALL,DMGSETTLE,SETTLE,STAND,DMGINTEGRITY,DMGSCAR,DMGFALL,DMGNOSE,DMGNOSEOVER,TREECRASH,DMGDETERMINISM,DMGTYRE,DMGDAMP,TAILWHEEL,TAKEOFF,DMGPLOUGH,DMGFLOATTO,TOW,WINCH,TRAILER,TOWNKIT,HUB,LINKFLEX,DESIGNCHECK,DMGCLUSTERS,DMGINST,GENPAIRS
node tools/run_gates.js --no-build --jobs=2 --verbose --only=$P2 > $O/gates_p2.txt 2>&1; echo "  P2 gates rc $? $(date +%T)" >> $O/steps.txt
git -C $R show 5147a1aee6:flyDiy/src/core/30_solver.js > src/core/30_solver.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; echo "base build rc $? $(date +%T) solver $(git hash-object src/core/30_solver.js | cut -c1-10)" >> $O/steps.txt
eqv base
git -C $R checkout -- flyDiy/src/core/30_solver.js
cd $R
node -e "
const fs=require('fs'),O='$O';const rd=n=>{const m=new Map();for(let s=0;s<4;s++){const f=O+'/eqv_'+n+'_'+s+'.jsonl';if(!fs.existsSync(f))continue;for(const l of fs.readFileSync(f,'utf8').split('\n'))if(l.trim()){const j=JSON.parse(l);if(j.n!=null&&j.m)m.set(j.n+'|'+j.c+'|'+j.m,j);}}return m;};
const A=rd('cure'),B=rd('base');let same=0,diff=0,noY=0;const lines=[];
for(const [k,b] of B){const a=A.get(k);if(!a){lines.push('MISSING on gear-only '+k);diff++;continue;}
 const eq=a.h===b.h&&a.y===b.y&&a.b===b.b;if(eq){same++;continue;}diff++;
 const tag=(b.m==='stand'&&b.y===0&&b.b===0)?'BREACH (base stands clean)':b.m==='stand'?'cured?':'BREACH (power/crash must be identical)';
 lines.push(tag+' list:'+b.n+' '+b.f+' ['+b.c+' '+b.m+'] base y '+b.y+' b '+b.b+' | gear-only y '+a.y+' b '+a.b+(a.br.join()!==b.br.join()?' | broken differ: base '+b.br.slice(0,6).join(',')+' / gear-only '+a.br.slice(0,6).join(','):''));}
for(const k of A.keys())if(!B.has(k)){lines.push('MISSING on base '+k);diff++;}
const WANT=+(process.env.EQV_ROWS||264);if(A.size<WANT||B.size<WANT)console.log('FAIL ROWS: base '+B.size+' / gear-only '+A.size+' of '+WANT+' expected (44 planes x raw+cert x stand/tilt/crash): a crashed shard is red, never identical');console.log('rows base '+B.size+' gear-only '+A.size+' | identical '+same+' | differ '+diff);lines.sort().forEach(l=>console.log('  '+l));" > $O/compare.txt 2>&1
summ "DONE"; cat $O/summary.txt
