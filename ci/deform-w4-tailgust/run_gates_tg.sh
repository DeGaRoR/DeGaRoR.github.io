#!/bin/bash
# tailgust (3): the 16 gates, T then P, alone (after the storms), clean env
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/tg
while [ ! -f $L/storm_done.txt ]; do sleep 20; done
unset FLYDIY_CERT FLYDIY_CERT_STRICT FLYDIY_CERT_CACHE
G=DMGCERT,DMGCERTCOST,CERTGATES,REALBAND,REALREFS,DRAFTING,LOADS,LOAD,BENCH,PLANEFICHE,DMGGEAR,DMGWRECK,DMGNOSE,SAILPLANE,ULTRALIGHT,LIGHTWING
for s in t p; do D=$([ $s = t ] && echo $W/tg_T || echo $W/c3_P)
  env | grep FLYDIY > $L/env_gates_$s.txt; echo "(end)" >> $L/env_gates_$s.txt
  date -u +%FT%TZ > $L/g_${s}_start.txt
  cd $D/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --verbose --jobs=2 --only=$G ; } > $L/${s}_run.log 2>&1; echo $? > $L/g_${s}_exit.txt
  date -u +%FT%TZ > $L/g_${s}_end.txt
done
echo done > $L/gates_done.txt
