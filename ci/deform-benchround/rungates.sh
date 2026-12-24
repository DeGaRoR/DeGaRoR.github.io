# deform-benchround: FIX = /workspace/wt/tk @ 61a07f2290, BASE = /workspace/wt/fc @ c361a101f4, both built; the two sides run at the same time
O=/workspace/wt/tm/ci/deform-benchround/out
G="BENCHTORN,BENCH,BENCHREPORT,PHYSPAGES,WINGSTRUCT,DMGCERT"
( cd /workspace/wt/tk/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > $O/fix.log 2>&1; echo "exit $?" >> $O/fix.log ) &
( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$G > $O/base.log 2>&1; echo "exit $?" >> $O/base.log ) &
wait; echo ALLDONE > $O/ALLDONE
