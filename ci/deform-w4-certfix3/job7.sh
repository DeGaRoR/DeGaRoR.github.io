#!/bin/bash
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/c3
G=RPM,GEN,POD,DMGCERTCOST,ENGCONFIG,ENGINE,ENGINEDIALS,PROPFIT,IDLEPROP,ROLLSND,ATMOS,FLOATKIT,DMGDRIVE,CERTGATES,REALBAND,REALREFS,DRAFTING
date -u +%FT%TZ > $L/p_start.txt
cd $W/c3_P/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G ; } > $L/p_run.log 2>&1; echo $? > $L/p_exit.txt
date -u +%FT%TZ > $L/p_end.txt
cd $W/c3_M/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --only=$G ; } > $L/master_run.log 2>&1; echo $? > $L/m_exit.txt
date -u +%FT%TZ > $L/m_end.txt
echo done > $L/gates_done.txt
