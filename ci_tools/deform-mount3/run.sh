#!/bin/bash
# [CLOUD] DEFORM deform-mount3: MOUNT-2 (this ref's parent ea0b30ebe9 = claude/deform-mount-wip-1, on the SPAWN-GRACE ready
# 5297af921a): the wing-engine bearer in proportion + the post and CG legs lumped. P1 (decisive, summary PARTIAL): the
# probe on 7 cards, STANDYIELD over the whole list, the structure / mount / fleet gates. P2: the 30 damage / gear /
# take-off / tow gates. Then the base (5297af921a's 61_gen_frame + 60_gen_spec laid over, rebuilt) for every gate not
# PASS, except the 11 whose base rows REDS holds from grace5-30. Built in place, no checkout. Node only.
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-mount3; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
summ() { { echo "$1 deform-mount3"; cat $O/steps.txt; echo "== probe"; cut -c1-330 $O/probe.txt 2>/dev/null; for s in 0 1 2 3; do [ -f $O/sy_$s.txt ] && { echo "== sy_$s"; grep -iE "FAIL|NEG|^GATE" $O/sy_$s.txt | cut -c1-260 | head -12; }; done; for f in $O/gates_p1.txt $O/gates_p2.txt $O/base.txt; do [ -f $f ] && { echo "== $(basename $f)"; grep -E "^GATE|  FAIL|^FAIL|NO VERDICT" $f | cut -c1-260 | head -80; }; done; } > $O/summary.txt; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
for f in builds/player/twin_otter_v2_2026-12-24.json builds/player/baron_2026-12-20.json builds/candidates/dc3_2026-10.json builds/player/lazair_2026-12-04.json builds/candidates/build_v7_ultralight_2026-09-05_floats.json builds/boatlab/be103.json builds/boatlab/fourBare.json; do
  [ -f $f ] || { echo "MISSING $f" >> $O/probe.txt; continue; }
  timeout 600 node ../ci_tools/deform-mount3/mprobe.js $f >> $O/probe.txt 2>&1 || echo "  rc $? on $f" >> $O/probe.txt
done; echo "probe done $(date +%T)" >> $O/steps.txt
for pair in "0 1" "2 3"; do
  for s in $pair; do (node tools/_standyield_check.js --shard=$s/4 > $O/sy_$s.txt 2>&1; echo "  STANDYIELD $s/4 rc $? $(grep '^GATE' $O/sy_$s.txt)" >> $O/steps.txt) & done; wait
done
P1=FLEET,MOUNT,MOUNTMATCH,ENGUNITS,GEN,GENPAIRS,DMGCERT,DMGMEMBERS,CGBAND,ARCHETYPES,TANKMOUNT,CERTGATES,DMGCERTCOST,DMGPOD,DMGHULL,DMGWIND,DMGCOMPOSITE
node tools/run_gates.js --no-build --jobs=2 --verbose --only=$P1 > $O/gates_p1.txt 2>&1; echo "  P1 gates rc $? $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (P1 done, P2 running)"; cd flyDiy
P2=DMGGEAR,GEARFALL,DMGSETTLE,SETTLE,STAND,DMGINTEGRITY,DMGSCAR,DMGFALL,DMGNOSE,DMGNOSEOVER,TREECRASH,DMGDETERMINISM,DMGTYRE,DMGDAMP,TAILWHEEL,TAKEOFF,DMGPLOUGH,DMGFLOATTO,TOW,WINCH,TRAILER,TOWNKIT,HUB,LINKFLEX,DESIGNCHECK,DMGCLUSTERS,DMGINST
node tools/run_gates.js --no-build --jobs=2 --verbose --only=$P2 > $O/gates_p2.txt 2>&1; echo "  P2 gates rc $? $(date +%T)" >> $O/steps.txt
KNOWN=" DMGGEAR DMGSCAR TREECRASH DMGDETERMINISM DMGTYRE DMGDAMP TAILWHEEL TAKEOFF TOW DESIGNCHECK DMGCLUSTERS "
RED=$(grep -h "^GATE " $O/gates_p1.txt $O/gates_p2.txt | grep -v ": PASS" | sed 's/^GATE \([A-Z0-9_-]*\):.*/\1/' | sort -u | while read g; do case "$KNOWN" in *" $g "*) ;; *) echo $g;; esac; done | tr '\n' ',' | sed 's/,$//')
echo "  not PASS outside the known 11: ${RED:-none}" >> $O/steps.txt
if [ -n "$RED" ]; then
  git -C $R show 5297af921a:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js; git -C $R show 5297af921a:flyDiy/src/core/60_gen_spec.js > src/core/60_gen_spec.js
  rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; echo "base build rc $? $(date +%T)" >> $O/steps.txt
  node tools/run_gates.js --no-build --jobs=2 --verbose --only=$RED > $O/base.txt 2>&1; echo "  base gates rc $? $(date +%T)" >> $O/steps.txt
  git -C $R checkout -- flyDiy/src/core/61_gen_frame.js flyDiy/src/core/60_gen_spec.js
fi
cd $R; summ "DONE"; cat $O/summary.txt
