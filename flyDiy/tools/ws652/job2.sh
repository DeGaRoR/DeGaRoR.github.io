#!/bin/bash
# WS-652 SCRATCH job 2: the AFTER side only (the before side is ci-results-ws652-1b), judged + quickshot; then the gates
# that read the touched files. From flyDiy/: bash tools/ws652/job2.sh
set -u; R=$(pwd)/tools/ws652/out2; mkdir -p $R/new; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1; echo "build rc $?"
node tools/ws652/births.js $R/new > $R/births_new.log 2>&1
for f in $R/new/*.json; do b=$(basename $f .json); timeout 300 node tools/quickshot.js $f $R/new/$b --views side,q,front > /dev/null 2>> $R/qs_new.err || echo "QS-FAIL $b" >> $R/qs_new.err; done
node tools/run_gates.js --no-build --jobs=2 --verbose --only=NEWPLANE,NEWPLANE-BUILDS,PARTS,COWL,COMMITHYGIENE > $R/gates.log 2>&1; echo "gates rc $?"
cut -c1-600 $R/births_new.log; grep -E "FAIL|GATE |BATTERY" $R/gates.log | tail -30; tail -3 $R/qs_new.err 2>/dev/null
date -u +"END %T"; echo DONE-WS652-2
