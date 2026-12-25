#!/bin/bash
# W26 SCRATCH job d: the water walls (tools/w26/walls.js). From flyDiy/: bash tools/w26/jobd.sh
set -u; R=$(pwd)/tools/w26/outd; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; exit 2; }
node tools/w26/walls.js > $R/walls.log 2>&1; cat $R/walls.log | cut -c1-260; date -u +"END %T"; echo DONE-W26D
