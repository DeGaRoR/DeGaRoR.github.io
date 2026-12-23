#!/bin/bash
# re-runs (A0 default 3): one gate alone, --jobs=1, uncapped where it timed out; nothing else running
W=/tmp/claude-0/s/508612108181/scratchpad; R=$W/rr
unset FLYDIY_CERT FLYDIY_CERT_STRICT FLYDIY_CERT_CACHE
env | grep FLYDIY > $R/env.txt; echo "(end)" >> $R/env.txt
mk() { # $1 tree, $2 gate, $3 sed expr
  cp $W/$1/flyDiy/tools/run_gates.js $W/$1/flyDiy/tools/run_gates_long.js
  sed -i "$3" $W/$1/flyDiy/tools/run_gates_long.js
  diff $W/$1/flyDiy/tools/run_gates.js $W/$1/flyDiy/tools/run_gates_long.js > $R/long_diff_$1_$2.txt
}
run() { # $1 name, $2 tree, $3 script, $4 gate
  date -u +%FT%TZ > $R/$1_start.txt
  cd $W/$2/flyDiy && { time node --max-old-space-size=4096 tools/$3 --no-build --verbose --jobs=1 --only=$4 ; } > $R/$1.log 2>&1; echo $? > $R/$1_exit.txt
  date -u +%FT%TZ > $R/$1_end.txt
}
AP="/id: 'APSMOOTH'/s/timeout: 1800_000/timeout: 10800_000/"
GE="/id: 'DMGGEAR'/s/weight: 3,/timeout: 10800_000, weight: 3,/"
mk ca_card APSMOOTH "$AP"; run rerun_apsmooth_card ca_card run_gates_long.js APSMOOTH; rm -f $W/ca_card/flyDiy/tools/run_gates_long.js
mk ca_M APSMOOTH "$AP";    run rerun_apsmooth_master ca_M run_gates_long.js APSMOOTH; rm -f $W/ca_M/flyDiy/tools/run_gates_long.js
echo a > $R/a_done.txt
run rerun_dmgcertcost_card ca_card run_gates.js DMGCERTCOST
run rerun_dmgcertcost_master ca_M run_gates.js DMGCERTCOST
echo b > $R/b_done.txt
mk tg_T DMGGEAR "$GE"; run rerun_dmggear_t tg_T run_gates_long.js DMGGEAR; rm -f $W/tg_T/flyDiy/tools/run_gates_long.js
mk c3_P DMGGEAR "$GE"; run rerun_dmggear_p c3_P run_gates_long.js DMGGEAR; rm -f $W/c3_P/flyDiy/tools/run_gates_long.js
echo c > $R/c_done.txt
