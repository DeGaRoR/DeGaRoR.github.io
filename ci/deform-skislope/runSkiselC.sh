# SKISEL again, alone, one side at a time (A's run was OOM-killed: child SIGKILL on both sides = NO VERDICT); then C (runC.sh)
O=/workspace/wt/tm/ci/deform-skislope/out
for s in "fix tk" "base fc"; do set -- $s
  ( cd /workspace/wt/$2/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=1 --verbose --only=SKISEL > $O/A2_SKISEL_$1.log 2>&1; echo "exit $?" >> $O/A2_SKISEL_$1.log )
done; echo > $O/SKISELDONE
bash /workspace/wt/tm/ci/deform-skislope/runC.sh
