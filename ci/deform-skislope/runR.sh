# deform-skislope C re-run: the 20 gates with no verdict in the chunked run (a child OOM-killed: exit null / SIGKILL, or CUT at 1800 s under the
# two-tree load), now --jobs=1, the two trees at once (2 processes, not 4). DERIVED is not re-run (its per-plane SIGKILLs hit both sides; see summary).
O=/workspace/wt/tm/ci/deform-skislope/out
while [ ! -f $O/CDONE ]; do sleep 30; done
( cd /workspace/wt/tk/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=PHONETRIP,DMGGEAR,DMGWIND,DMGPAGEW,FRAMECOST,CABINFAR,GAUGECULL,ROUNDTRIP,PAVEXACT,STRIPWORKER,STRIPINC,PATCHWORKER,COMPSTEPS,TERRAINMATCH,SHEDSHADOW,ROOMMERGE,APHONEST,PREMCOOK,COOKRETRY,PARKED > $O/R_fix.log 2>&1; echo "exit $?" >> $O/R_fix.log ) &
( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=PHONETRIP,DMGGEAR,DMGWIND,DMGPAGEW,FRAMECOST,CABINFAR,GAUGECULL,ROUNDTRIP,PAVEXACT,STRIPWORKER,STRIPINC,PATCHWORKER,COMPSTEPS,TERRAINMATCH,SHEDSHADOW,ROOMMERGE,APHONEST,PREMCOOK,COOKRETRY,PARKED > $O/R_base.log 2>&1; echo "exit $?" >> $O/R_base.log ) &
wait; bash /tmp/claude-0/s/656458915344/scratchpad/r6/pushSki.sh "deform-skislope C re-run" > /dev/null 2>&1; echo > $O/RDONE
