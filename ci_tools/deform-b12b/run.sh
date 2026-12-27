#!/bin/bash
# [CLOUD] DEFORM deform-b12b: b12's fix (claude/deform-b12-wip-1 1ef02a4e56 = this ref's parent, on master 129e7b9ce3):
# the cure built - GATE DMGHEAL (with its new cowl case C), DMGHEAL --selftest (heldonly + FLYDIY_B12_OLD), the probe, and
# the skin/wreck gates; then master 129e7b9ce3 built for every gate NOT green on the cure (base or red?). checkout -f +
# HEAD check, THEN build; never a checkout after a build without the next build
[ -f flyDiy/tools/build.js ] || { echo "run from the repo root"; exit 2; }
if [ "$0" != "/tmp/b12b_run.sh" ]; then cp "$0" /tmp/b12b_run.sh; cp ci_tools/deform-b12b/b12probe.js /tmp/; exec bash /tmp/b12b_run.sh; fi
R=$(pwd); O=$R/ci/deform-b12b; mkdir -p $O; : > $O/steps.txt
CURE=1ef02a4e56e6465cd3356047670ee8cb2ed0db7e; BASE=129e7b9ce3
GATES="_dmg_heal_check.js _dmg_page_worker_check.js _dmg_wreck_check.js _dmg_settle_check.js _dmg_crash_ui_check.js _dmg_occupant_check.js _dmg_skin_check.js _dmg_skingpu_check.js _dmg_scuff_check.js _dmg_fabric_check.js _dmg_wall_check.js _dmg_glass_check.js"
co() { git checkout -q -f $1 || { echo "$1 checkout FAILED" >> $O/steps.txt; return 1; }; case "$(git rev-parse HEAD)" in $1*) ;; *) echo "$1 HEAD MISMATCH" >> $O/steps.txt; return 1;; esac; echo "HEAD $(git rev-parse --short=10 HEAD)" >> $O/steps.txt; rm -rf flyDiy/tools/.joincache; (cd flyDiy && node tools/build.js > $O/build_$2.txt 2>&1; echo "  build rc $? $(date +%T)" >> $O/steps.txt); }
co $CURE cure || exit 3
cd flyDiy
NOTG=""
for g in $GATES; do timeout 2400 node tools/$g > $O/gate_cure_$g.txt 2>&1; rc=$?; v=$(grep -E "^GATE [A-Z0-9-]+: " $O/gate_cure_$g.txt | tail -1); echo "  cure $g rc $rc ${v:-NO VERDICT} $(date +%T)" >> $O/steps.txt; case "$v" in *": PASS"*) ;; *) NOTG="$NOTG $g";; esac; done
timeout 3000 node tools/_dmg_heal_check.js --selftest > $O/gate_cure_heal_selftest.txt 2>&1; echo "  cure DMGHEAL --selftest rc $? $(grep -E '^GATE ' $O/gate_cure_heal_selftest.txt | tail -1) $(date +%T)" >> $O/steps.txt
timeout 2400 node --max-old-space-size=6000 /tmp/b12probe.js > $O/probe_cure.txt 2>&1; echo "  probe rc $? $(date +%T)" >> $O/steps.txt
cd $R
if [ -n "$NOTG" ]; then co $BASE base && { cd flyDiy; for g in $NOTG; do timeout 2400 node tools/$g > $O/gate_base_$g.txt 2>&1; rc=$?; echo "  base $g rc $rc $(grep -E '^GATE [A-Z0-9-]+: ' $O/gate_base_$g.txt | tail -1) $(date +%T)" >> $O/steps.txt; done; cd $R; }; fi
git checkout -q -f $CURE
{ echo "DONE deform-b12b"; cat $O/steps.txt; echo "== not green on the cure:${NOTG:- none}"; for f in $O/gate_cure__dmg_heal_check.js.txt $O/gate_cure_heal_selftest.txt; do echo "== $(basename $f)"; grep -E "ok|FAIL|GATE|C the cowl" $f | cut -c1-700 | tail -14; done; echo "== probe_cure.txt"; grep -v '^\s*$' $O/probe_cure.txt | cut -c1-300 | tail -12; for g in $NOTG; do echo "== cure $g"; grep -E "FAIL|GATE" $O/gate_cure_$g.txt | head -8 | cut -c1-300; done; } > $O/summary.txt; cat $O/summary.txt
