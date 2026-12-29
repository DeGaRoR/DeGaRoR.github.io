#!/bin/bash
# WS-652 SCRATCH job 3p (part 2, round 8's pictures only): the same build, births and quickshot as job3.sh on c8d0fac01, no
# gates (round 8 passed them); the 20 PNGs leave as ONE text file (a base64 tar.gz), since a worker pushes no media.
# From flyDiy/: bash ci_input/ws652/job3p.sh <out dir>
set -u; O=${1:-../ci/ws652-3p}; mkdir -p $O; O=$(cd $O && pwd); R=$(pwd)/tools/ws652/out3p; mkdir -p $R/util; date -u +"START %T" | tee $O/run.txt
node tools/build.js > $O/build.log 2>&1; echo "build rc $?" | tee -a $O/run.txt
node tools/ws652/births.js $R/util --set=util > $O/births_util.log 2>&1; echo "births rc $?" | tee -a $O/run.txt
for f in $R/util/*.json; do b=$(basename $f .json); timeout 300 node tools/quickshot.js $f $R/util/$b --views side,q > /dev/null 2>> $O/qs.err || echo "QS-FAIL $b" >> $O/qs.err; done
n=$(find $R/util -name '*.png' | wc -l); echo "png $n" | tee -a $O/run.txt
(cd $R/util && find . -name '*.png' | sort | tar czf - -T -) | base64 -w 0 > $O/pngs.tgz.b64; echo "b64 bytes $(wc -c < $O/pngs.tgz.b64)" | tee -a $O/run.txt
grep -o -E '"id":"[^"]*","ok":(true|false)' $O/births_util.log | tr '\n' ' ' >> $O/run.txt; echo >> $O/run.txt
date -u +"ALL DONE %Y-%m-%dT%H:%M:%SZ" | tee -a $O/run.txt
