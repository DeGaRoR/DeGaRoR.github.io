#!/bin/bash
# [CLOUD] DEFORM deform-armwhy: THE ARM-TERM PROBE on W (this ref's parent 6963f27931 = claude/deform-ws681w-wip-1, on the grace
# ready 2447f1459d). Three cores: base (2447's solver), W (W's sources), P = W + armwhy_patch.js (writes on DMG only), P LAST so
# the committed core is P's fresh build on the sources then in the tree (_load_build.js); each flies by FLYDIY_CORE.
# (1) P IS W: careful.js and GATE DMGDETERMINISM's cub/trunk25 + cub/noseover on W and P must be the same to the bit.
# (2) A0's "name the seven": cub/trunk25/on and cub/noseover/on, base vs W - the first differing frame against the first break,
#     the members broken in one and not the other, groups, cuts, occupants, CG, work (detcmp.js).
# (3) THE PROBE on P (armwhy.js probe): per careful case and per crash row still careful under W, which term arms each frame and
#     what (member / cut / node, its ratio, its state) - probesum.js reads it short.
# Node only. Nothing is deleted: cores and records in ci_tools/deform-ws681a/work (not under ci/, never pushed).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-armwhy; CI=$R/ci_tools/deform-ws681a; WK=$CI/work; CO=$WK/cores; DT=$WK/det; mkdir -p $O $CO $DT; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-armwhy"; cat $O/steps.txt;
  [ -f $O/identity.txt ] && { echo "== (1) P is W (the probe's patch moves nothing)"; cat $O/identity.txt; };
  [ -f $O/det.txt ] && { echo "== (2) DMGDETERMINISM's crashes, base vs W"; cat $O/det.txt; };
  [ -f $O/probesum.txt ] && { echo "== (3) the arm-term probe (P)"; cat $O/probesum.txt; };
  for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f; }; done; } > $O/summary.txt; }
cd flyDiy
build() { rm -rf tools/.joincache; node tools/build.js > $O/build_$1.txt 2>&1; echo "build $1 rc $? $(date +%T) solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/$1.js; }
git -C $R show 2447f1459d:flyDiy/src/core/30_solver.js > src/core/30_solver.js
build base
git -C $R checkout -q -- flyDiy
build W
node $CI/armwhy_patch.js src/core/30_solver.js >> $O/steps.txt 2>&1 || { echo "PATCH FAILED" >> $O/steps.txt; cd $R; git -C $R checkout -q -- flyDiy; summ "FAIL"; exit 3; }
build P
[ "$(git -C $R status --porcelain -- flyDiy/src | wc -l)" = 1 ] || { echo "SOURCES NOT W + the patch: $(git -C $R status --porcelain -- flyDiy/src | tr '\n' ' ')" >> $O/steps.txt; cd $R; git -C $R checkout -q -- flyDiy; summ "FAIL"; exit 3; }
echo "  the committed core is P's fresh build (W's sources + the probe's patch)" >> $O/steps.txt
# (1) + (2)
for cs in cub/trunk25 cub/noseover; do k=${cs%/*}; id=${cs#*/}
  for c in base W P; do FLYDIY_CORE=$CO/$c.js timeout 900 node $CI/armwhy.js det $k $id $DT/${k}_${id}_$c.json > $DT/${k}_${id}_$c.log 2>&1 || echo "  $cs $c DET rc $? $(grep -m1 -E 'Error|STALE' $DT/${k}_${id}_$c.log | cut -c1-160)" >> $O/steps.txt; done
  node $CI/detcmp.js $DT/${k}_${id}_W.json $DT/${k}_${id}_P.json "$cs/on W -> P" | head -1 >> $O/identity.txt
  node $CI/detcmp.js $DT/${k}_${id}_base.json $DT/${k}_${id}_W.json "$cs/on base -> W" >> $O/det.txt
done
for c in W P; do FLYDIY_CORE=$CO/$c.js node $CI/careful.js > $O/careful_$c.jsonl 2> $O/careful_$c.err; echo "  careful $c rc $? $(date +%T)" >> $O/steps.txt; done
cmp -s $O/careful_W.jsonl $O/careful_P.jsonl && echo "careful.js: W and P the same, byte for byte ($(grep -c plane $O/careful_W.jsonl) cases)" >> $O/identity.txt || { echo "careful.js: W and P DIFFER - the probe's patch moves the physics, its readings VOID" >> $O/identity.txt; diff $O/careful_W.jsonl $O/careful_P.jsonl | head -6 >> $O/identity.txt; }
cd $R; summ "PARTIAL (identity + the seven done; the probe running)"; cd flyDiy
# (3)
FLYDIY_CORE=$CO/P.js timeout 3000 node --max-old-space-size=6144 $CI/armwhy.js probe $O/probe.jsonl > $O/probe.log 2> $O/probe.err; echo "  probe rc $? $(date +%T) $(wc -l < $O/probe.jsonl) lines" >> $O/steps.txt
node $CI/probesum.js $O/probe.jsonl > $O/probesum.txt 2>&1
cd $R; git -C $R checkout -q -- flyDiy; summ "DONE"; cat $O/summary.txt
