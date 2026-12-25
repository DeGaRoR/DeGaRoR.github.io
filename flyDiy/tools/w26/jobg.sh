#!/bin/bash
# W26 SCRATCH job g: GATE FLOATS old vs new; the water tours of the validated floatplanes (works = STOL's 'floats',
# twinf) with the game's own certificate stamped (a float build certified on makeWorld()), old vs new: breaks.
set -u; W=$(pwd)/tools/w26; R=$W/outg; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; exit 2; }
( W26_OLD=1 node tools/_floats_check.js > $R/floats_old.log 2>&1; echo "rc $?" >> $R/floats_old.log ) &
( node tools/_floats_check.js > $R/floats_new.log 2>&1; echo "rc $?" >> $R/floats_new.log ) &
for p in works twinf; do for L in old new; do O=0; [ $L = old ] && O=1
  ( W26_OLD=$O timeout 1500 node $W/tour.js --plane $p --gamecert > $R/tour_${p}_$L.log 2>&1 ) & done; done
wait
echo "== FLOATS"; for L in old new; do echo "-- $L"; grep -E "FAIL|GATE FLOATS|rc " $R/floats_$L.log | cut -c1-200; done
echo "== TOURS"; grep -h "^LEG\|^EVENTS\|^DAMAGE\|^TOUR\|rror" $R/tour_*.log | cut -c1-420
date -u +"END %T"; echo DONE-W26G
