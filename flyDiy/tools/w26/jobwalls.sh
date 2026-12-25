#!/bin/bash
# PLANES SCRATCH: the water walls before/after BOX-LIVE split A, on ONE tree: the old read (waterH) vs the live read (waterHLive).
set -u; R=$(pwd)/tools/w26/outw; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; exit 2; }
( node tools/w26/walls.js --read waterH > $R/walls_old.log 2>&1 ) & ( node tools/w26/walls.js --read waterHLive > $R/walls_new.log 2>&1 ) & wait
for L in old new; do echo "== $L"; cut -c1-260 $R/walls_$L.log; done; date -u +"END %T"; echo DONE-WALLS
