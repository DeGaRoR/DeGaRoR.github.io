# deform-skiplough-gates. FIX = /workspace/wt/sp (f57a00a72d, built locally, the build not committed); BASE = /workspace/wt/fc (master 9bc7a13a5, built).
O=/workspace/wt/tm/ci/deform-skiplough-gates/out; D=/workspace/wt/tm/ci/deform-skiplough-gates; PUSH=/tmp/claude-0/s/656458915344/scratchpad/r6/pushSpg.sh
A=SKIS,SKISFLY,SKISEL,SKISARDENT,SNOWFLY,SOFTGROUND,SNOWMUDFX,MUDFLY,MUDLADDER,SLOPE,ROUGHWHEEL
# A on FIX: the brief's command exactly
[ -f $O/A_fix.log ] && grep -q '^exit' $O/A_fix.log || ( cd /workspace/wt/sp/flyDiy && node --max-old-space-size=6144 tools/run_gates.js --no-build --jobs=1 --verbose --only=$A > $O/A_fix.log 2>&1; echo "exit $?" >> $O/A_fix.log )
# A on BASE: only the 2 new gates (the other 9 = skislope A_base, the same master tree)
[ -f $O/A_base_mud.log ] && grep -q '^exit' $O/A_base_mud.log || ( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=6144 tools/run_gates.js --no-build --jobs=1 --verbose --only=MUDFLY,MUDLADDER > $O/A_base_mud.log 2>&1; echo "exit $?" >> $O/A_base_mud.log )
bash $PUSH "A" > /dev/null 2>&1; echo > $O/ADONE
# SKISEL killed? alone, heap 8192, nothing beside it
if grep -q "SIGKILL\|exit null\|exit code null" <(sed -n '/=== SKISEL ===/,/^=== /p' $O/A_fix.log) && ! grep -q "^GATE SKISEL: PASS" $O/A_fix.log; then
  ( cd /workspace/wt/sp/flyDiy && node --max-old-space-size=8192 tools/run_gates.js --no-build --jobs=1 --verbose --only=SKISEL > $O/A2_SKISEL_fix.log 2>&1; echo "exit $?" >> $O/A2_SKISEL_fix.log ); bash $PUSH "A SKISEL alone" > /dev/null 2>&1; fi
# B: the core NODE battery on FIX only, chunks (--jobs=2, one tree), a push per chunk; then INSTANT alone
for c in $D/C_chunk_*; do n=$(basename $c); L=$(paste -sd, $c)
  [ -f $O/C_${n}_fix.log ] && grep -q '^exit' $O/C_${n}_fix.log && continue
  ( cd /workspace/wt/sp/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$L > $O/C_${n}_fix.log 2>&1; echo "exit $?" >> $O/C_${n}_fix.log )
  bash $PUSH "B $n" > /dev/null 2>&1
done
[ -f $O/C_INSTANT_fix.log ] && grep -q '^exit' $O/C_INSTANT_fix.log || ( cd /workspace/wt/sp/flyDiy && node --max-old-space-size=11000 tools/run_gates.js --no-build --jobs=1 --verbose --only=INSTANT > $O/C_INSTANT_fix.log 2>&1; echo "exit $?" >> $O/C_INSTANT_fix.log )
bash $PUSH "B INSTANT" > /dev/null 2>&1; echo > $O/BDONE
