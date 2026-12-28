#!/bin/bash
# [CLOUD] DEFORM deform-gwhy: WHICH MEMBERS FAIL THE GUARD IN THE DC-3's DIVE, AND DOES CAREFUL MODE CHANGE THEM (A0 28 Dec). This
# ref's parent = claude/deform-ws681h-rc-2 1733560589 (H on the candidate + the slack-wire guard). Two cores: plain (the clean
# sources: rc-2 itself) and diag (ci_tools/deform-gwhy/solver_diag.js = rc-2's 30_solver.js + counters behind globalThis.__GW, never a
# ready). gwhy.js flies dc3 dive@60, truex dive@60, dc3 land, cub crash@12 on plain, then on diag with the counters on: the end
# hashes must match (the counters read only). Node only, ~10 min. Deletes nothing; restores flyDiy/ at the end.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-gwhy; G=$R/ci_tools/deform-gwhy; CO=$G/work; mkdir -p $O $CO; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
cd flyDiy
cp $G/solver_diag.js src/core/30_solver.js
rm -rf tools/.joincache; node tools/build.js > $O/build_diag.txt 2>&1; RB2=$?; echo "build diag rc $RB2 solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/diag.js
git -C $R checkout -q -- flyDiy
rm -rf tools/.joincache; node tools/build.js > $O/build_plain.txt 2>&1; RB1=$?; echo "build plain rc $RB1 solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/plain.js
# (the plain build LAST: _load_build asserts tools/flight_core.js is fresh against src/core - a ready is sources only, so the committed core is stale)
FLYDIY_CORE=$CO/plain.js GW=0 timeout 1800 node --max-old-space-size=6144 $G/gwhy.js > $O/plain.jsonl 2> $O/plain.err; echo "plain rc $? $(date +%T)" >> $O/steps.txt
FLYDIY_CORE=$CO/diag.js GW=1 timeout 1800 node --max-old-space-size=6144 $G/gwhy.js > $O/diag.jsonl 2> $O/diag.err; echo "diag rc $? $(date +%T)" >> $O/steps.txt
node -e "const fs=require('fs'),O=process.argv[1];const rd=f=>fs.readFileSync(O+'/'+f,'utf8').split('\n').filter(l=>l.startsWith('{')).map(JSON.parse);const P=rd('plain.jsonl'),D=rd('diag.jsonl');for(const d of D){const p=P.find(x=>x.run===d.run)||{};console.log(d.run+': hash plain '+p.h+' diag '+d.h+(p.h&&p.h===d.h?' SAME':' DIFFER')+' | careful '+d.car+' guardN '+d.guardN+' gFrames '+d.gFrames+' y '+d.y+' b '+d.b+(d.err?' ERR '+d.err:''));}" "$O" > $O/cmp.txt 2>&1
ST=DONE; [ $RB1 = 0 ] && [ $RB2 = 0 ] && [ -s $O/diag.jsonl ] && ! grep -q DIFFER $O/cmp.txt && ! grep -q '"err"' $O/diag.jsonl $O/plain.jsonl || ST=FAIL
cd $R; git checkout -q -- flyDiy
{ echo "$ST deform-gwhy"; cat $O/steps.txt; echo "== cmp"; cat $O/cmp.txt; echo "== diag"; cat $O/diag.jsonl | cut -c1-5000; for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -5 $f; }; done; } > $O/summary.txt; cat $O/summary.txt; [ $ST = DONE ]
