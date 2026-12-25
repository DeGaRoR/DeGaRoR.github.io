#!/bin/bash
# W26 SCRATCH job c: GATE PROCURE and GATE STOL (its fixture pins the floats / twinFloats builds) (the fiche's measured effects - the float designs c172f / twinf take-off deltas are
# pinned in 76_procure) old vs new, the gate's own text. From flyDiy/: bash tools/w26/jobc.sh
set -u; R=$(pwd)/tools/w26/outc; mkdir -p $R; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; tail -5 $R/build.log; exit 2; }
( W26_OLD=1 node tools/_procure_check.js > $R/procure_old.log 2>&1; echo "rc $?" >> $R/procure_old.log ) &
( node tools/_procure_check.js > $R/procure_new.log 2>&1; echo "rc $?" >> $R/procure_new.log ) &
( W26_OLD=1 node tools/_stol_check.js --selftest > $R/stol_old.log 2>&1; echo "rc $?" >> $R/stol_old.log ) &
( node tools/_stol_check.js --selftest > $R/stol_new.log 2>&1; echo "rc $?" >> $R/stol_new.log ) &
wait; diff $R/stol_old.log $R/stol_new.log > $R/stol.diff; echo "== STOL DIFF old -> new"; cut -c1-300 $R/stol.diff | head -60; echo "== STOL NEW tail"; tail -15 $R/stol_new.log | cut -c1-300
diff $R/procure_old.log $R/procure_new.log > $R/procure.diff; echo "== DIFF old -> new"; cut -c1-300 $R/procure.diff | head -80
echo "== NEW tail"; tail -25 $R/procure_new.log | cut -c1-300; date -u +"END %T"; echo DONE-W26C
