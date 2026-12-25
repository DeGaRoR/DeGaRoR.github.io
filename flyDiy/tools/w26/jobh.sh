#!/bin/bash
# W26 SCRATCH job h: the firm water touchdowns with the game's float certificate, old vs new (A0).
set -u; R=$(pwd)/tools/w26/outh; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; exit 2; }
( W26_OLD=1 node tools/w26/landing.js > $R/land_old.log 2>&1 ) & ( node tools/w26/landing.js > $R/land_new.log 2>&1 ) & wait
cat $R/land_old.log $R/land_new.log | cut -c1-400; date -u +"END %T"; echo DONE-W26H
