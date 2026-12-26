# FLYPOSE twice on BASE (is the capture hash stable on one tree?) and RWYTREES on BASE alone (a skislope BASE shard ended ETIMEDOUT, no verdict)
O=/workspace/wt/tm/ci/deform-skiplough-gates/out
for i in 1 2; do ( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=FLYPOSE > $O/P4_base_FLYPOSE_$i.log 2>&1; echo "exit $?" >> $O/P4_base_FLYPOSE_$i.log ); done
( cd /workspace/wt/sp/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=FLYPOSE > $O/P4_fix_FLYPOSE.log 2>&1; echo "exit $?" >> $O/P4_fix_FLYPOSE.log )
( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=RWYTREES > $O/P4_base_RWYTREES.log 2>&1; echo "exit $?" >> $O/P4_base_RWYTREES.log )
bash /tmp/claude-0/s/656458915344/scratchpad/r6/pushSpg.sh "P4" > /dev/null 2>&1; echo > $O/P4DONE
