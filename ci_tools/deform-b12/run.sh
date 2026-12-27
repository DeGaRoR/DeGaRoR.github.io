#!/bin/bash
# [CLOUD] DEFORM deform-b12: THE COWL THAT STAYS OFF AFTER A CRASH (A0 27 Dec). On live e1957d192a: the page in node
# (b12probe.js: the user's Cub, 30 m/s on a trunk dead ahead, Fly again x2, then a crash -> the shed -> roll out), the
# cowl's drawn triangles collapsed and the skin records' as-built index (idx0) holding the hole, each stage. Then the fix
# (b12patch.js on app.js wreckCollapse) built: the probe, the probe with the old collapse (FLYDIY_B12_OLD: the selftest),
# and the wreck/heal gates on live and on the fix. checkout -f + HEAD check, THEN build; the patch only after a build's
# checkout (no checkout after it)
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/b12_run.sh" ]; then cp "$0" /tmp/b12_run.sh; cp ci_tools/deform-b12/b12probe.js ci_tools/deform-b12/b12patch.js /tmp/; exec bash /tmp/b12_run.sh; fi
R=$(pwd); O=$R/ci/deform-b12; mkdir -p $O; : > $O/steps.txt
GATES="_dmg_heal_check.js _dmg_page_worker_check.js _dmg_wreck_check.js _dmg_settle_check.js _dmg_crash_ui_check.js _dmg_occupant_check.js"
L=e1957d192a46e09ff299bcc73bb32e49b884e126
for side in live fix; do
  git checkout -q -f $L || { echo "$side checkout FAILED" >> $O/steps.txt; continue; }
  [ "$(git rev-parse HEAD)" = "$L" ] || { echo "$side HEAD MISMATCH" >> $O/steps.txt; continue; }
  echo "$side HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt
  if [ $side = fix ]; then node /tmp/b12patch.js flyDiy/src/viewer/app.js >> $O/steps.txt 2>&1 || { echo "  PATCH FAILED" >> $O/steps.txt; continue; }; fi
  rm -rf flyDiy/tools/.joincache
  (cd flyDiy && node tools/build.js > $O/build_$side.txt 2>&1; echo "  build rc $? $(date +%T)" >> $O/steps.txt
   timeout 2400 node --max-old-space-size=6000 /tmp/b12probe.js > $O/probe_$side.txt 2>&1; echo "  probe rc $? $(date +%T)" >> $O/steps.txt
   if [ $side = fix ]; then timeout 2400 node --max-old-space-size=6000 /tmp/b12probe.js --old=1 > $O/probe_fix_old.txt 2>&1; echo "  probe --old rc $? $(date +%T)" >> $O/steps.txt; fi
   for g in $GATES; do timeout 2400 node tools/$g > $O/gate_${side}_$g.txt 2>&1; echo "  $g rc $? $(tail -1 $O/gate_${side}_$g.txt | cut -c1-120) $(date +%T)" >> $O/steps.txt; done)
done
git checkout -q -f $L
cd $R; { echo "DONE deform-b12"; cat $O/steps.txt; for f in $O/probe_*.txt; do echo "== $(basename $f)"; grep -v '^\s*$' $f | cut -c1-420 | tail -14; done; } > $O/summary.txt; cat $O/summary.txt
