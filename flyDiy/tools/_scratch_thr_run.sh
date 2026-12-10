#!/bin/bash
# thr_run.sh - after the 16:32 GPU turn, on a CPU token: the static thrusts with the fade, then the 2 broken parts. The scratch files sit in the tree only while it runs.
T=D:/Dev/_wt/planes-glass/flyDiy/tools; C=D:/Dev/_tmp/planes/fleet/cloud; O=D:/Dev/_tmp/planes/fleet/cloud
[ $(date +%H%M) -ge 1650 ] || { echo "before 16:50, nothing started"; exit 2; }
for f in _scratch_fin_thr.js _scratch_page_power.js _scratch_fin_probe.js; do [ -e $T/$f ] && { echo "$f is already in the tree"; exit 2; }; done
cp $C/_scratch_fin_thr.js $C/_scratch_page_power.js $C/_scratch_fin_probe.js $T/
cd $T/.. && node --max-old-space-size=4096 tools/_scratch_fin_thr.js table > $O/thr_table.log 2>&1; echo "table exit $?"
node --max-old-space-size=4096 tools/_scratch_fin_thr.js one > $O/thr_one.log 2>&1; echo "one exit $?"
rm $T/_scratch_fin_thr.js $T/_scratch_page_power.js $T/_scratch_fin_probe.js
git -C $T status --short
# TO DO BEFORE THIS RUNS (* Planes 10 Dec 15:07): the Archaeopteryx joins the table, from list 85's file on claude/planes-archaeo-tow (d2118eaaa, wing moved aft, the version the user approved),
# not master's file; show its tailplane's jet force too (60 % of the jet today). Expected with a jet limit: fin 0 N (fin starts 0.71 m above the jet's axis, pusher 0.95 m); with the keel strip the low part
# reaches down to about 0.54 m from the axis and may catch the jet's edge. Log: D:/Dev/_tmp/planes/archaeo/jetgeom.log
