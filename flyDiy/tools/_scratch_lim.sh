#!/bin/bash
# WORKER: OUT=<dir> bash tools/_scratch_lim.sh <master side tree>/flyDiy   (in the branch side's flyDiy): every listed plane static on both sides, then the moved ones flown; one node process at a time
M=$1; A=$(pwd); O=${OUT:-$A/lim_out}; mkdir -p $O; S=1,2,8,9,10,12,25,41,47,50,53,54,61,85,97,6,13,17,18,21,22,23,27,26,57,58,102,103,104,105,106,107,108,109,110,111,4,7,11,24,113,114,115,116,117,118,119,120,121,122
(cd $A && node tools/build.js | tail -1) > $O/build.log 2>&1
(cd $M && node tools/_scratch_lim.js static $O/m_static.json $S) > $O/m_static.log 2>&1
(cd $A && node tools/_scratch_lim.js static $O/a_static.json $S) > $O/a_static.log 2>&1
node tools/_scratch_lim.js cmp $O/m_static.json $O/a_static.json > $O/moved.txt; echo STATIC DONE >> $O/progress.txt
L=$(grep ^LIST= $O/moved.txt | cut -d= -f2); [ -n "$L" ] || { echo NOTHING MOVED >> $O/progress.txt; exit 0; }
(cd $A && node tools/_scratch_lim.js fly $O/a_fly.json $L) > $O/a_fly.log 2>&1; echo FLY a DONE >> $O/progress.txt
(cd $M && node tools/_scratch_lim.js fly $O/m_fly.json $L) > $O/m_fly.log 2>&1; echo FLY m DONE >> $O/progress.txt
