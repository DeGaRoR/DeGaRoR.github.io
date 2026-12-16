#!/bin/bash
# WORKER: bash tools/_scratch_lim.sh <tree of the master side>/flyDiy   (run in the branch side's flyDiy; both sides, static then flown; one node process at a time)
M=$1; A=$(pwd); O=${OUT:-$A/lim_out}; mkdir -p $O
(cd $A && node tools/build.js | tail -1)
(cd $M && node tools/_scratch_lim.js static $O/m_static.json) > $O/m_static.log 2>&1
(cd $A && node tools/_scratch_lim.js static $O/a_static.json) > $O/a_static.log 2>&1
node tools/_scratch_lim.js cmp $O/m_static.json $O/a_static.json > $O/moved.txt; echo STATIC DONE >> $O/progress.txt
L=$(grep ^LIST= $O/moved.txt | cut -d= -f2); [ -n "$L" ] || { echo NOTHING MOVED >> $O/progress.txt; exit 0; }
(cd $A && node tools/_scratch_lim.js fly $O/a_fly.json $L) > $O/a_fly.log 2>&1; echo FLY a DONE >> $O/progress.txt
(cd $M && node tools/_scratch_lim.js fly $O/m_fly.json $L) > $O/m_fly.log 2>&1; echo FLY m DONE >> $O/progress.txt
