#!/bin/bash
# W26 SCRATCH job b: GATE FLOATSCLASSIC-WATER (the float kit on the DC-3 among others) old vs new, the gate's own text.
# From flyDiy/: bash tools/w26/jobb.sh
set -u; R=$(pwd)/tools/w26/outb; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; tail -5 $R/build.log; exit 2; }
( W26_OLD=1 node tools/_floatsclassic_check.js --only=water > $R/fcw_old.log 2>&1; echo "rc $?" >> $R/fcw_old.log ) &
( node tools/_floatsclassic_check.js --only=water > $R/fcw_new.log 2>&1; echo "rc $?" >> $R/fcw_new.log ) &
wait; diff $R/fcw_old.log $R/fcw_new.log > $R/fcw.diff; echo "== DIFF old -> new"; cut -c1-300 $R/fcw.diff | head -80
echo "== NEW tail"; tail -30 $R/fcw_new.log | cut -c1-300; date -u +"END %T"; echo DONE-W26B
