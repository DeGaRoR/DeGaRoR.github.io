#!/bin/bash
# WS-652 SCRATCH job 3 (part 2): the Utility / cargo births judged + quickshot side / q, then the gates that read the
# touched files. From flyDiy/: bash tools/ws652/job3.sh
set -u; R=$(pwd)/tools/ws652/out3; mkdir -p $R/util; date -u +"START %T"
node tools/build.js > $R/build.log 2>&1; echo "build rc $?"
node tools/ws652/births.js $R/util --set=util > $R/births_util.log 2>&1
for f in $R/util/*.json; do b=$(basename $f .json); timeout 300 node tools/quickshot.js $f $R/util/$b --views side,q > /dev/null 2>> $R/qs.err || echo "QS-FAIL $b" >> $R/qs.err; done
node tools/run_gates.js --no-build --jobs=2 --verbose --only=NEWPLANE,NEWPLANE-BUILDS,DESIGN,PARTS,STARTER,COMMITHYGIENE > $R/gates.log 2>&1; echo "gates rc $?"
cut -c1-700 $R/births_util.log; grep -E "FAIL|GATE |BATTERY" $R/gates.log | tail -40; tail -5 $R/qs.err 2>/dev/null
date -u +"END %T"; echo DONE-WS652-3
