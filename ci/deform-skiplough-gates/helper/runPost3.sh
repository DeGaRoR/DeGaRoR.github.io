# after runPost2: (1) FIX, --jobs=1 alone: the 6 gates whose child was OOM-killed in B's chunks (--jobs=2);
# (2) BASE, --jobs=1 alone: the gates that failed in skislope's two-tree BASE run on a killed child / a perf or budget row, and pass on FIX
O=/workspace/wt/tm/ci/deform-skiplough-gates/out; PUSH=/tmp/claude-0/s/656458915344/scratchpad/r6/pushSpg.sh
while [ ! -f $O/P2DONE ]; do sleep 60; done
( cd /workspace/wt/sp/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=ROUNDTRIP,PAVEXACT,STRIPWORKER,STRIPINC,PARKED,HITBOX > $O/R_fix.log 2>&1; echo "exit $?" >> $O/R_fix.log )
bash $PUSH "R fix" > /dev/null 2>&1
( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=HOUSEWORKER,CREWLOAD,BIOME,SETTLE,GPSFACE > $O/P3_base.log 2>&1; echo "exit $?" >> $O/P3_base.log )
bash $PUSH "P3 base" > /dev/null 2>&1; echo > $O/P3DONE
