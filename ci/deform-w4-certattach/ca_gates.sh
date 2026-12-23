#!/bin/bash
# certattach part 1: the 10 gates, card then master, clean env, alone (after the bits / cert probes)
W=/tmp/claude-0/s/508612108181/scratchpad; L=$W/ca
while [ ! -f $L/bits_done.txt ]; do sleep 20; done
unset FLYDIY_CERT FLYDIY_CERT_STRICT FLYDIY_CERT_CACHE
G=TOUR,ALTIPORT,CESSNAVREF,JOINPARITY,UNIFY,APSMOOTH,SIMWORKER,DMGCERTCOST,COMMITHYGIENE,BUILT
for s in card M; do
  env | grep FLYDIY > $L/env_gates_$s.txt; echo "(end)" >> $L/env_gates_$s.txt
  date -u +%FT%TZ > $L/g_${s}_start.txt
  cd $W/ca_$s/flyDiy && { time node --max-old-space-size=4096 tools/run_gates.js --no-build --verbose --jobs=2 --only=$G ; } > $L/${s}_run.log 2>&1; echo $? > $L/g_${s}_exit.txt
  date -u +%FT%TZ > $L/g_${s}_end.txt
done
echo done > $L/gates_done.txt
