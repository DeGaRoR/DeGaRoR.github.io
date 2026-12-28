#!/bin/bash
# [CLOUD] DEFORM deform-ws681h-rc: WS-681 H, the lean cure, CUT ONTO THE RELEASE CANDIDATE 933949d592 (this ref's parent 1733560589 = claude/deform-ws681h-rc-2: the cut 9d30ae5290 + the guard skipping a slack wire;
# a slack wire, A0 28 Dec) against THE CANDIDATE AS THE NEW BASE (its solver: grace-3 + STEER-2) - the bar of deform-ws681h
# again: THE OLD RULE TO THE BIT, everywhere. Two cores: base (the candidate's 30_solver.js), then H LAST on the clean sources (the
# committed core fresh for _load_build.js); each flies by FLYDIY_CORE.
# (1) careful.js: seconds in careful mode after spawn / a hard landing / a crash - DC-3, T-RUEX, Cub.
# (2) Perf Lead's referee (diverge.js): the 8 crash cases and the 9 landings, base -> H, the first differing step (dumps named by case).
# (3) eqv2 (264 rows) per core, cmp.js base vs H (A0's "a little different").
# (4) EVERY ROW THAT DIFFERS, flown again frame by frame on both cores (eqvstep.js) and compared (stepcmp.js): the first differing
#     frame against the base's first break - REDS 28 Dec: "after the first break" must be SHOWN, row by row.
# (5) GATE DMGDETERMINISM's 12 crashes (cub / jodel / metal x taxi / noseover / trunk0 / trunk25, cert on), base -> H (detcmp.js) - the
#     referee's set for good (A0 28 Dec). (6) GATE ARMLOAD + FLATPOST on H.
# Node only. Nothing is deleted: cores, dumps and step records in ci_tools/deform-ws681a/work (not under ci/, never pushed).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-ws681h-rc; CI=$R/ci_tools/deform-ws681a; WK=$CI/work; CO=$WK/cores; DD=$WK/dumps; ST=$WK/steps; mkdir -p $O $CO $DD $ST; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-ws681h-rc"; cat $O/steps.txt; for f in careful_base careful_H; do [ -f $O/$f.jsonl ] && { echo "== $f"; cat $O/$f.jsonl; }; done;
  [ -f $O/referee.txt ] && { echo "== referee (base -> H: the first differing step)"; cat $O/referee.txt; };
  [ -f $O/det.txt ] && { echo "== DMGDETERMINISM's crashes (cert on), base -> H"; cat $O/det.txt; };
  [ -f $O/gates.txt ] && { echo "== gates"; grep -E '^GATE |^\s*(FAIL|OPEN)' $O/gates.txt; };
  [ -f $O/cmp_H.txt ] && { echo "== eqv base vs H"; grep -v '^  IDENTICAL' $O/cmp_H.txt; };
  [ -f $O/rowsteps.txt ] && { echo "== every differing row, frame by frame (base vs H)"; cat $O/rowsteps.txt; };
  for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f; }; done; } > $O/summary.txt; }
cd flyDiy
build() { rm -rf tools/.joincache; node tools/build.js > $O/build_$1.txt 2>&1; echo "build $1 rc $? $(date +%T) solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/$1.js; }
git -C $R show 933949d592:flyDiy/src/core/30_solver.js > src/core/30_solver.js
build base
git -C $R checkout -q -- flyDiy
build H
[ "$(git -C $R status --porcelain -- flyDiy/src | wc -l)" = 0 ] || { echo "SOURCES NOT H's" >> $O/steps.txt; cd $R; summ "FAIL"; exit 3; }
echo "  the committed core is H's fresh build (sources clean)" >> $O/steps.txt
for c in base H; do FLYDIY_CORE=$CO/$c.js node $CI/careful.js > $O/careful_$c.jsonl 2> $O/careful_$c.err; echo "  careful $c rc $? $(date +%T)" >> $O/steps.txt; done
cd $R; summ "PARTIAL (careful seconds done; the referee, eqv, the row steps running)"; cd flyDiy
DV=$CI/diverge.js
for cs in cub/trunk25/0 cub/trunk25/1 cub/trunk0/0 cub/trunk0/1 metal/trunk0/0 metal/trunk0/1 metal/nosein softShell/flex c172/land/a c172/land/b c172/land/c cub/land/a cub/land/b cub/land/c dc3/land/a dc3/land/b dc3/land/c; do tg=${cs//\//_}
  for c in base H; do FLYDIY_CORE=$CO/$c.js timeout 900 node --max-old-space-size=6144 $DV dump $R $cs $DD/${tg}_$c.bin > $DD/${tg}_$c.log 2>&1 || echo "$cs $c DUMP rc $? $(grep -m1 -E 'Error|STALE' $DD/${tg}_$c.log | cut -c1-200)" >> $O/referee.txt; done
  echo "$cs base -> H: $(node $DV cmp $DD/${tg}_base.bin $DD/${tg}_H.bin 2>&1 | head -1 | cut -c1-200)" >> $O/referee.txt; node $DV cmp $DD/${tg}_base.bin $DD/${tg}_H.bin > $O/cmp_ref_${tg}.txt 2>&1
done; echo "  referee done $(date +%T)" >> $O/steps.txt
for k in cub jodel metal; do for id in taxi noseover trunk0 trunk25; do for c in base H; do FLYDIY_CORE=$CO/$c.js timeout 900 node $CI/armwhy.js det $k $id $DD/det_${k}_${id}_$c.json > $DD/det_${k}_${id}_$c.log 2>&1 || echo "  det $k/$id $c rc $? $(grep -m1 -E 'Error|STALE' $DD/det_${k}_${id}_$c.log | cut -c1-160)" >> $O/steps.txt; done
  node $CI/detcmp.js $DD/det_${k}_${id}_base.json $DD/det_${k}_${id}_H.json "$k/$id/on base -> H" >> $O/det.txt; done; done; echo "  det done $(date +%T)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=2 --verbose --only=ARMLOAD,FLATPOST > $O/gates.txt 2>&1; echo "  gates ARMLOAD,FLATPOST rc $? $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (careful + referee + DMGDETERMINISM's crashes + 2 gates done; eqv, the row steps running)"; cd flyDiy
for c in base H; do for pair in "0 1" "2 3"; do for s in $pair; do (FLYDIY_CORE=$CO/$c.js node $CI/eqv2.js --shard=$s/4 > $O/eqv_${c}_$s.jsonl 2> $O/eqv_${c}_$s.err; echo "  eqv $c $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_${c}_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done; done
cd $R; node $CI/cmp.js $O H > $O/cmp_H.txt 2>&1; cd flyDiy
node -e "const fs=require('fs'),O=process.argv[1];const rd=n=>{const m=new Map();for(let s=0;s<4;s++){const f=O+'/eqv_'+n+'_'+s+'.jsonl';if(!fs.existsSync(f))continue;for(const l of fs.readFileSync(f,'utf8').split('\n'))if(l.trim()){const j=JSON.parse(l);if(j.n!=null&&j.m)m.set(j.n+' '+j.c+' '+j.m,j);}}return m;};const B=rd('base'),H=rd('H');for(const [k,b] of B){const w=H.get(k);if(!w||b.err||w.err||b.h!==w.h||b.y!==w.y||b.b!==w.b)console.log(k);}" "$O" > $O/diffrows.txt
echo "  differing rows: $(wc -l < $O/diffrows.txt) $(date +%T)" >> $O/steps.txt
while read -r n cm md; do tg="${n}_${cm}_${md}"
  for c in base H; do FLYDIY_CORE=$CO/$c.js timeout 900 node $CI/eqvstep.js $n $cm $md $ST/${tg}_$c.jsonl > $ST/${tg}_$c.log 2>&1 || echo "  $tg $c STEP rc $? $(grep -m1 -E 'Error|STALE' $ST/${tg}_$c.log | cut -c1-160)" >> $O/rowsteps.txt; done
  node $CI/stepcmp.js $ST/${tg}_base.jsonl $ST/${tg}_H.jsonl "list:$n $cm $md" >> $O/rowsteps.txt
done < $O/diffrows.txt
echo "  row steps done $(date +%T)" >> $O/steps.txt
cd $R; git -C $R checkout -q -- flyDiy; summ "DONE"; cat $O/summary.txt
