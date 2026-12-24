# deform-skislope C: the core NODE gates (classify.js; C_list.txt = NODE minus INSTANT minus the 11 gates of A, which A ran with the same command),
# 45 gates a chunk, both trees at once (--jobs=2 each), a push after each chunk; then INSTANT alone (--jobs=1), fix then base (one at a time: ~10 GB)
O=/workspace/wt/tm/ci/deform-skislope/out; D=/workspace/wt/tm/ci/deform-skislope; PUSH=/tmp/claude-0/s/656458915344/scratchpad/r6/pushSki.sh
for c in $D/C_chunk_*; do n=$(basename $c); L=$(paste -sd, $c)
  [ -f $O/C_${n}_fix.log ] && grep -q '^exit' $O/C_${n}_fix.log && grep -q '^exit' $O/C_${n}_base.log && continue
  ( cd /workspace/wt/tk/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$L > $O/C_${n}_fix.log 2>&1; echo "exit $?" >> $O/C_${n}_fix.log ) &
  ( cd /workspace/wt/fc/flyDiy && node --max-old-space-size=4096 tools/run_gates.js --no-build --jobs=2 --verbose --only=$L > $O/C_${n}_base.log 2>&1; echo "exit $?" >> $O/C_${n}_base.log ) &
  wait; bash $PUSH "deform-skislope C $n" > /dev/null 2>&1
done
for s in "fix tk" "base fc"; do set -- $s
  ( cd /workspace/wt/$2/flyDiy && node --max-old-space-size=11000 tools/run_gates.js --no-build --jobs=1 --verbose --only=INSTANT > $O/C_INSTANT_$1.log 2>&1; echo "exit $?" >> $O/C_INSTANT_$1.log )
done; bash $PUSH "deform-skislope C INSTANT" > /dev/null 2>&1
echo CDONE > $O/CDONE
