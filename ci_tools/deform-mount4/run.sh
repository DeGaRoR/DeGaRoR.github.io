#!/bin/bash
# [CLOUD] DEFORM deform-mount4: MOUNT-2 + the body pylon (the Be-103), ENGUNITS check 6 restated (A0 27 Dec: placed or
# fixed, REDS' four conditions) with its selftest, STANDYIELD over the boat lab too. This ref's parent = the code. Node only.
# (1) the cure: build; the probe on be103; ENGUNITS (whole) + ENGUNITS --selftest-bearer; STANDYIELD (the whole list, the
#     boat lab in it, 4 shards); GEN, MOUNT, MOUNTMATCH, DMGHULL, DMGCERT, FLEET. Summary PARTIAL.
# (2) the base for the be103 rows: 5297af921a's 61_gen_frame (master's strength rule, the body pylon untouched) laid over,
#     rebuilt: the probe on be103; STANDYIELD on the boat lab's 8; ENGUNITS --selftest-bearer (the as-built row must go red
#     on the old rule: the rows see the exemption).
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
R=$(pwd); O=$R/ci/deform-mount4; mkdir -p $O; : > $O/steps.txt
echo "HEAD $(git rev-parse --short=10 HEAD) parent $(git rev-parse --short=10 HEAD~1)" >> $O/steps.txt
BOATS=114,115,116,117,118,119,120,121
summ() { { echo "$1 deform-mount4"; cat $O/steps.txt; for f in probe probe_base; do [ -f $O/$f.txt ] && { echo "== $f"; cut -c1-330 $O/$f.txt; }; done
  for f in selftest selftest_base; do [ -f $O/$f.txt ] && { echo "== $f"; cut -c1-300 $O/$f.txt; }; done
  [ -f $O/gates.txt ] && { echo "== gates"; grep -E "^GATE|  FAIL|^FAIL|NO VERDICT|BEARER|bearer|be103" $O/gates.txt | cut -c1-260 | head -70; }
  [ -f $O/sy_base.txt ] && { echo "== STANDYIELD boat lab, base"; grep -E "FAIL|GATE|parked" $O/sy_base.txt | cut -c1-220 | head -40; }
  for f in $O/*.err; do [ -s $f ] && { echo "== $(basename $f)"; head -3 $f; }; done; } > $O/summary.txt; }
rm -rf flyDiy/tools/.joincache
cd flyDiy && node tools/build.js > $O/build.txt 2>&1; echo "build rc $? $(date +%T)" >> $O/steps.txt
node ../ci_tools/deform-mount4/mprobe.js builds/boatlab/be103.json > $O/probe.txt 2> $O/probe.err; echo "  probe rc $? $(date +%T)" >> $O/steps.txt
node tools/_engunits_check.js --selftest-bearer > $O/selftest.txt 2>&1; echo "  ENGUNITS --selftest-bearer rc $? $(date +%T)" >> $O/steps.txt
node tools/run_gates.js --no-build --jobs=2 --verbose --only=ENGUNITS,ENGUNITS-SELFTEST,STANDYIELD,GEN,MOUNT,MOUNTMATCH,DMGHULL,DMGCERT,FLEET > $O/gates.txt 2>&1; echo "  gates rc $? $(date +%T)" >> $O/steps.txt
cd $R; summ "PARTIAL (the cure done; the base running)"; cd flyDiy
git -C $R show 5297af921a:flyDiy/src/core/61_gen_frame.js > src/core/61_gen_frame.js
rm -rf tools/.joincache; node tools/build.js > $O/build_base.txt 2>&1; echo "base build rc $? $(date +%T)" >> $O/steps.txt
node ../ci_tools/deform-mount4/mprobe.js builds/boatlab/be103.json > $O/probe_base.txt 2> $O/probe_base.err; echo "  base probe rc $? $(date +%T)" >> $O/steps.txt
node tools/_engunits_check.js --selftest-bearer > $O/selftest_base.txt 2>&1; echo "  base ENGUNITS --selftest-bearer rc $? (must be 1: the old rule turns the as-built row red) $(date +%T)" >> $O/steps.txt
node tools/_standyield_check.js --planes $BOATS > $O/sy_base.txt 2>&1; echo "  base STANDYIELD boat lab rc $? $(date +%T)" >> $O/steps.txt
git -C $R checkout -- flyDiy/src/core/61_gen_frame.js
cd $R; summ "DONE"; cat $O/summary.txt
