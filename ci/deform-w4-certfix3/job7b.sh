#!/bin/bash
# resume after the container restart at ~00:50Z: the probes on the builds each side had not done, then the gates (P, then master), alone
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/c3
G=RPM,GEN,POD,DMGCERTCOST,ENGCONFIG,ENGINE,ENGINEDIALS,PROPFIT,IDLEPROP,ROLLSND,ATMOS,FLOATKIT,DMGDRIVE,CERTGATES,REALBAND,REALREFS,DRAFTING
date -u +%FT%TZ > $L/resume_start.txt
( cd $W/c3_R/flyDiy && node $L/certfix3_probe_RP.js R $L/keys_rest_R.txt 0 1 $L/results_R.jsonl $L/env_R >> $L/probe_R.log 2>&1; echo $? > $L/probe_R_exit.txt; date -u +%FT%TZ > $L/probe_R_end.txt ) &
( cd $W/c3_P/flyDiy && node $L/certfix3_probe_RP.js P $L/keys_rest_P.txt 0 1 $L/results_P.jsonl $L/env_P >> $L/probe_P.log 2>&1; echo $? > $L/probe_P_exit.txt; date -u +%FT%TZ > $L/probe_P_end.txt ) &
( cd $W/c3_M/flyDiy && node $L/certfix3_probe_master.js master $L/keys_rest_M.txt 0 1 $L/results_M.jsonl $L/env_M >> $L/probe_M.log 2>&1; echo $? > $L/probe_M_exit.txt; date -u +%FT%TZ > $L/probe_M_end.txt ) &
wait
date -u +%FT%TZ > $L/p_start.txt
cd $W/c3_P/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G ; } > $L/p_run.log 2>&1; echo $? > $L/p_exit.txt
date -u +%FT%TZ > $L/p_end.txt
cd $W/c3_M/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G ; } > $L/master_run.log 2>&1; echo $? > $L/m_exit.txt
date -u +%FT%TZ > $L/m_end.txt
echo done > $L/gates_done.txt
