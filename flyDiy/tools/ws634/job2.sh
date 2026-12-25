#!/bin/bash
# WS-634 SCRATCH -2: what moves in the certificates. From flyDiy/: bash tools/ws634/job2.sh old|new
#   old = WS634_OLD=1 (the old law on this same tree), new = the scratch default (the budget 0.5 / 1)
set -u; L=$1; W=$(pwd)/tools/ws634; R=$W/out2_$L; mkdir -p $R
[ $L = old ] && export WS634_OLD=1
date -u +"START %T"
node tools/build.js > $R/build.log 2>&1 || { echo BUILD-FAIL; tail -5 $R/build.log; exit 2; }
node $W/certdiff.js --out $R/cert.json > $R/cert.log 2>&1; tail -25 $R/cert.log; date -u +"CERT-END %T"
node tools/run_gates.js --no-build --jobs=2 --verbose --only=REALBAND,ENGCONFIG,FLOATKIT,ENGTORQUE,CERTPACE,CERTGATES > $R/gates.log 2>&1
grep -E "^(PASS|FAIL|GATE|  *(PASS|FAIL))|PASS |FAIL " $R/gates.log | tail -60; date -u +"END %T"
echo DONE-$L
