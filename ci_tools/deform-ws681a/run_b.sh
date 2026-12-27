#!/bin/bash
# [CLOUD] DEFORM deform-ws681a-b2: WS-681 STEP A (A) and WS-681-3 whole (W) against their base (the grace ready 2447f1459d's solver).
# The rerun of deform-ws681a-b (on b26670a200), which lost careful / the crash cases / eqv to STALE CORE: _load_build.js requires
# the committed core, which judges itself against its sources - so the LAST build here is A's, on A's own sources (the committed
# core fresh), and every core under test flies by FLYDIY_CORE. The 9 landings ran there: IDENTICAL base -> A and base -> W.
# Three cores: A = this ref's parent a6f196991f (claude/deform-ws681a-wip-2); W = A with the latch never set (job-only sed,
# never committed); base.
# (1) careful.js: seconds in careful mode after spawn, a hard landing and a crash - DC-3, T-RUEX, Cub - per core.
# (2) Perf Lead's referee (diverge.js): the 8 crash cases, base -> A and base -> W, the first differing step (each dump named by
#     its case and core: a dump that fails leaves no file, and its compare errors - never a stale IDENTICAL).
# (3) eqv2, 44 planes x raw/cert x stand/tilt/crash (crash 300 frames + 300 lying on): A must be IDENTICAL on every row;
#     W identical on stand / tilt, its crash rows judged "a little different" (cmp.js, A0 27 Dec).
# Node only. Nothing is deleted: the cores and the dumps live in ci_tools/deform-ws681a/work (not under ci/, never pushed).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-ws681a-b2; CI=$R/ci_tools/deform-ws681a; WK=$CI/work; CO=$WK/cores; DD=$WK/dumps; mkdir -p $O $CO $DD; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-ws681a-b2"; cat $O/steps.txt; for f in careful_base careful_A careful_W; do [ -f $O/$f.jsonl ] && { echo "== $f"; cat $O/$f.jsonl; }; done;
  [ -f $O/referee.txt ] && { echo "== referee (base -> cand: the first differing step)"; cat $O/referee.txt; };
  for c in A W; do [ -f $O/cmp_$c.txt ] && { echo "== eqv base vs $c"; cat $O/cmp_$c.txt; }; done; for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f; }; done; } > $O/summary.txt; }
cd flyDiy
build() { rm -rf tools/.joincache; node tools/build.js > $O/build_$1.txt 2>&1; echo "build $1 rc $? $(date +%T) solver $(git hash-object src/core/30_solver.js)" >> $O/steps.txt; cp tools/flight_core.js $CO/$1.js; }
git -C $R show 2447f1459d:flyDiy/src/core/30_solver.js > src/core/30_solver.js
build base
git -C $R checkout -q -- flyDiy
sed -i 's/^    if (STRUCT_LATCH \&\& !structOld \&\& (DMG\.breaks/    if (false \&\& !structOld \&\& (DMG.breaks/' src/core/30_solver.js
[ "$(grep -c '^    if (false && !structOld && (DMG.breaks' src/core/30_solver.js)" = 1 ] || { echo "W PATCH FAILED" >> $O/steps.txt; cd $R; summ "FAIL"; exit 3; }
build W
git -C $R checkout -q -- flyDiy
build A
[ "$(git -C $R status --porcelain -- flyDiy/src | wc -l)" = 0 ] || { echo "SOURCES NOT A's" >> $O/steps.txt; cd $R; summ "FAIL"; exit 3; }
echo "  the committed core is A's fresh build (sources clean)" >> $O/steps.txt
for c in base A W; do FLYDIY_CORE=$CO/$c.js node $CI/careful.js > $O/careful_$c.jsonl 2> $O/careful_$c.err; echo "  careful $c rc $? $(date +%T)" >> $O/steps.txt; done
cd $R; summ "PARTIAL (careful seconds done; the referee, then eqv)"; cd flyDiy
DV=$CI/diverge.js
for cs in cub/trunk25/0 cub/trunk25/1 cub/trunk0/0 cub/trunk0/1 metal/trunk0/0 metal/trunk0/1 metal/nosein softShell/flex; do tg=${cs//\//_}
  for c in base A W; do FLYDIY_CORE=$CO/$c.js timeout 900 node --max-old-space-size=6144 $DV dump $R $cs $DD/${tg}_$c.bin > $DD/${tg}_$c.log 2>&1 || echo "$cs $c DUMP rc $? $(grep -m1 -E 'Error|STALE' $DD/${tg}_$c.log | cut -c1-200)" >> $O/referee.txt; done
  for c in A W; do echo "$cs base -> $c: $(node $DV cmp $DD/${tg}_base.bin $DD/${tg}_$c.bin 2>&1 | head -1 | cut -c1-200)" >> $O/referee.txt; node $DV cmp $DD/${tg}_base.bin $DD/${tg}_$c.bin > $O/cmp_ref_${tg}_$c.txt 2>&1; done
done; echo "  referee done $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (careful + referee done; eqv running)"; cd flyDiy
for c in base A W; do for pair in "0 1" "2 3"; do for s in $pair; do (FLYDIY_CORE=$CO/$c.js node $CI/eqv2.js --shard=$s/4 > $O/eqv_${c}_$s.jsonl 2> $O/eqv_${c}_$s.err; echo "  eqv $c $s/4 rc $? $(date +%T) $(wc -l < $O/eqv_${c}_$s.jsonl) lines" >> $O/steps.txt) & done; wait; done; done
cd $R; node $CI/cmp.js $O A > $O/cmp_A.txt 2>&1; node $CI/cmp.js $O W > $O/cmp_W.txt 2>&1
git -C $R checkout -q -- flyDiy; summ "DONE"; cat $O/summary.txt
