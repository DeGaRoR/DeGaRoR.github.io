#!/bin/bash
# b6f_cmp.sh <job worktree>: on a COPY, node tools/build.js; cmp the 4 built files against the tested tree; delete the copy. The tested tree is never built.
W=$1; C=/workspace/wt-cmp-b6final; R=$W/ci/b6final-delta/cmp.txt
rm -rf $C; cp -a $W $C || { echo "copy failed" > $R; exit 1; }
( cd $C/flyDiy && rm -rf tools/.joincache && T0=$(date +%s); node tools/build.js > $W/ci/b6final-delta/cmp_build.txt 2>&1; echo "BUILD (on the copy) exit $?, wall $(($(date +%s)-T0)) s" ) | tee $R
for f in index.html sw.js version.json tools/flight_core.js; do if cmp -s $W/flyDiy/$f $C/flyDiy/$f; then echo "cmp flyDiy/$f: IDENTICAL" ; else echo "cmp flyDiy/$f: DIFFERS: $(cmp $W/flyDiy/$f $C/flyDiy/$f 2>&1 | head -1)"; diff $W/flyDiy/$f $C/flyDiy/$f | head -6 | cut -c1-300; fi; done | tee -a $R
rm -rf $C; echo "copy deleted" | tee -a $R
