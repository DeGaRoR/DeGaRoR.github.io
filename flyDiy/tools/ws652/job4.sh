#!/bin/bash
# WS-652 SCRATCH job 4 (part 2): the Utility balance map (diag.js). From flyDiy/: bash tools/ws652/job4.sh
set -u; R=$(pwd)/tools/ws652/out4; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1; echo "build rc $?"
timeout 2400 node tools/ws652/diag.js > $R/diag.log 2>&1; echo "diag rc $?"
cut -c1-900 $R/diag.log
date -u +"END %T"; echo DONE-WS652-4
